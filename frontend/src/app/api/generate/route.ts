import { NextResponse } from "next/server";
import { execFile } from "child_process";
import path from "path";
import fs from "fs";
import { getSettings } from "@/lib/settings";
import { addLog } from "@/app/api/logs/route";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const wpAutoDir = path.join(process.cwd(), "../wp-auto-blog");

// ── Rate Limiting (IP당 분당 5회) ──
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

function getClientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim()
    || req.headers.get("x-real-ip")
    || "unknown";
}

export async function POST(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const { mode, programName, code, memo, pattern, creativity, conciseness, includeEmoji, platform } = body;

    if (!mode) {
      return NextResponse.json({ error: "mode 파라미터가 필요합니다." }, { status: 400 });
    }

    const opts: GenerateOptions = { pattern, creativity, conciseness, includeEmoji, platform };

    if (mode === "memo" && programName) {
      return generateFromMemo(programName, opts);
    }
    if (mode === "code" && (code || memo)) {
      return generateFromCode(code, memo, opts);
    }

    return NextResponse.json({ error: "mode와 필수 파라미터를 확인하세요." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "요청 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}

interface GenerateOptions {
  pattern?: string;
  creativity?: number;
  conciseness?: number;
  includeEmoji?: boolean;
  platform?: string;
}

async function generateFromMemo(programName: string, opts: GenerateOptions = {}) {
  const { pattern } = opts;
  const memoDir = path.join(wpAutoDir, "memos", programName);

  if (!memoDir.startsWith(path.join(wpAutoDir, "memos"))) {
    return NextResponse.json({ error: "잘못된 경로입니다." }, { status: 400 });
  }
  if (!fs.existsSync(memoDir)) {
    return NextResponse.json({ error: `memos/${programName}/ 폴더가 없습니다.` }, { status: 404 });
  }

  let memoText = "";
  const allFiles = fs.readdirSync(memoDir);
  for (const tf of allFiles.filter((f) => path.extname(f).toLowerCase() === ".txt")) {
    memoText += fs.readFileSync(path.join(memoDir, tf), "utf-8") + "\n";
  }

  const codeExts = [".py", ".js", ".ts", ".java", ".go", ".rs", ".c", ".cpp", ".rb", ".php", ".md"];
  let combinedCode = "";
  for (const f of allFiles.filter((f) => {
    const ext = path.extname(f).toLowerCase();
    return ext !== ".txt" && codeExts.includes(ext);
  })) {
    const content = fs.readFileSync(path.join(memoDir, f), "utf-8");
    combinedCode += `\n# === ${f} ===\n${content}\n`;
  }

  return callPythonGenerate(combinedCode, memoText, opts);
}

async function generateFromCode(code: string, memo: string, opts: GenerateOptions = {}) {
  return callPythonGenerate(code, memo, opts);
}

function callPythonGenerate(code: string, memo: string, opts: GenerateOptions = {}): Promise<NextResponse> {
  const { pattern, creativity, conciseness, includeEmoji, platform } = opts;
  return new Promise((resolve) => {
    const settings = getSettings();
    const apiKey = settings.claudeApiKey;

    if (!apiKey) {
      addLog("error", "generate", "API 키 없음 — 설정 페이지에서 입력 필요");
      resolve(NextResponse.json({
        error: "Claude API 키가 설정되지 않았습니다.",
      }, { status: 400 }));
      return;
    }

    addLog("info", "generate", `글 생성 시작 (pattern: ${pattern || "auto"})`);

    const script = `
import sys, json, os
sys.path.insert(0, ${JSON.stringify(wpAutoDir)})
os.chdir(${JSON.stringify(wpAutoDir)})

from core.analyzer import analyze_code
from core.sanitizer import mask_all
from core.generator import generate_post

code = sys.stdin.read()
input_data = json.loads(code)

masked_code, _ = mask_all(input_data.get("code", ""))
analysis = analyze_code(masked_code, input_data.get("memo", ""))
analysis["files"] = [{"path": "input", "content": masked_code, "language": "mixed"}]

kwargs = dict(
    analysis=analysis,
    memo=input_data.get("memo", ""),
    api_key=input_data.get("api_key", ""),
)

kwargs["creativity"] = float(input_data.get("creativity", 0.7))
kwargs["conciseness"] = float(input_data.get("conciseness", 0.5))
kwargs["include_emoji"] = bool(input_data.get("include_emoji", False))
kwargs["platform"] = input_data.get("platform", "blog")

pattern_name = input_data.get("pattern")
if pattern_name:
    from core.pattern_library import load_pattern
    pattern_config = load_pattern(pattern_name)
    if pattern_config:
        kwargs["pattern_config"] = pattern_config

result = generate_post(**kwargs)
print(json.dumps(result, ensure_ascii=False))
`;

    const inputData = JSON.stringify({
      code,
      memo,
      pattern,
      api_key: apiKey,
      creativity: creativity ?? 0.7,
      conciseness: conciseness ?? 0.5,
      include_emoji: includeEmoji ?? false,
      platform: platform ?? "blog",
    });

    const proc = execFile("python", ["-c", script], {
      cwd: wpAutoDir,
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      timeout: 120000,
      maxBuffer: 10 * 1024 * 1024,
    }, (error, stdout, stderr) => {
      if (error) {
        console.error("Python error:", stderr);
        addLog("error", "generate", "Python 실행 실패", stderr?.slice(0, 500));
        resolve(NextResponse.json({
          error: "글 생성 실패. Python 오류를 확인하세요.",
          detail: stderr?.slice(0, 500),
        }, { status: 500 }));
        return;
      }

      try {
        const result = JSON.parse(stdout.trim());
        addLog("info", "generate", `글 생성 완료: ${result.title} (${result.char_count}자)`);
        resolve(NextResponse.json({
          title: result.title,
          content: result.content,
          aiFeatures: result.ai_features || [],
          charCount: result.char_count || 0,
          tags: result.tags || [],
          patternUsed: result.pattern_used || null,
          fitnessScore: result.fitness_score || null,
        }));
      } catch {
        addLog("error", "generate", "응답 파싱 실패", stdout?.slice(0, 300));
        resolve(NextResponse.json({
          error: "응답 파싱 실패",
          raw: stdout?.slice(0, 1000),
        }, { status: 500 }));
      }
    });

    if (proc.stdin) {
      proc.stdin.write(inputData);
      proc.stdin.end();
    }
  });
}
