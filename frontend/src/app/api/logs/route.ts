import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const wpAutoDir = path.join(process.cwd(), "../wp-auto-blog");
const logsDir = path.join(wpAutoDir, "logs");

// 최근 generate API 호출 로그를 메모리에 저장
const recentLogs: LogEntry[] = [];
const MAX_LOGS = 200;

export interface LogEntry {
  timestamp: string;
  level: "info" | "error" | "warn";
  source: string;
  message: string;
  detail?: string;
}

export function addLog(level: LogEntry["level"], source: string, message: string, detail?: string) {
  recentLogs.unshift({
    timestamp: new Date().toISOString(),
    level,
    source,
    message,
    detail,
  });
  if (recentLogs.length > MAX_LOGS) recentLogs.length = MAX_LOGS;
}

export async function GET(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get("level") || "all";
  const source = searchParams.get("source") || "all";

  // 1. 메모리 로그
  let logs = [...recentLogs];

  // 2. wp-auto-blog/logs/ 파일 로그 병합
  if (fs.existsSync(logsDir)) {
    const logFiles = fs.readdirSync(logsDir)
      .filter((f) => f.endsWith(".log"))
      .sort()
      .reverse()
      .slice(0, 5);

    for (const file of logFiles) {
      try {
        const content = fs.readFileSync(path.join(logsDir, file), "utf-8");
        const lines = content.split("\n").filter((l) => l.trim());
        for (const line of lines.slice(-50)) {
          const level = line.includes("ERROR") ? "error" : line.includes("WARN") ? "warn" : "info";
          logs.push({
            timestamp: extractTimestamp(line) || file.replace(".log", ""),
            level,
            source: "python",
            message: line.slice(0, 200),
          });
        }
      } catch {
        // skip
      }
    }
  }

  // 필터
  if (filter !== "all") {
    logs = logs.filter((l) => l.level === filter);
  }
  if (source !== "all") {
    logs = logs.filter((l) => l.source === source);
  }

  // 시간순 정렬
  logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return NextResponse.json({ logs: logs.slice(0, 100) });
}

function extractTimestamp(line: string): string | null {
  const match = line.match(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/);
  return match ? match[0] : null;
}
