import { NextResponse } from "next/server";
import { execFile } from "child_process";
import path from "path";
import { getPostBySlug } from "@/lib/posts";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const wpAutoDir = path.join(process.cwd(), "../wp-auto-blog");

export async function GET(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  const platform = searchParams.get("platform");

  if (!slug || !platform || !["naver", "tistory"].includes(platform)) {
    return NextResponse.json({ error: "slug와 platform(naver|tistory) 파라미터가 필요합니다." }, { status: 400 });
  }

  const post = getPostBySlug(slug);
  if (!post) {
    return NextResponse.json({ error: "포스트를 찾을 수 없습니다." }, { status: 404 });
  }

  const script = `
import sys, json
sys.path.insert(0, '.')
input_data = json.loads(sys.stdin.read())
from core.converter import to_naver_text, to_markdown

content = input_data['content']
tags = input_data['tags']
platform = input_data['platform']

if platform == 'naver':
    result = to_naver_text(content, tags)
else:
    result = to_markdown(content, tags)

print(json.dumps({'result': result}, ensure_ascii=False))
`;

  const inputData = JSON.stringify({
    content: post.content,
    tags: post.tags,
    platform,
  });

  return new Promise<NextResponse>((resolve) => {
    const proc = execFile("python", ["-c", script], {
      cwd: wpAutoDir,
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      timeout: 30000,
    }, (error, stdout, stderr) => {
      if (error) {
        console.error("Python 변환 오류:", stderr);
        resolve(NextResponse.json({ error: "변환 실패", detail: stderr?.slice(0, 300) }, { status: 500 }));
        return;
      }

      try {
        const { result } = JSON.parse(stdout.trim());
        const safeTitle = post.title.replace(/[/\\?%*:|"<>]/g, "-");

        if (platform === "naver") {
          resolve(new NextResponse(result, {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeTitle)}.txt`,
            },
          }));
        } else {
          resolve(new NextResponse(result, {
            headers: {
              "Content-Type": "text/markdown; charset=utf-8",
              "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeTitle)}.md`,
            },
          }));
        }
      } catch {
        resolve(NextResponse.json({ error: "응답 파싱 실패" }, { status: 500 }));
      }
    });

    proc.stdin?.write(inputData);
    proc.stdin?.end();
  });
}
