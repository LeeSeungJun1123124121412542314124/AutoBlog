import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readQueue, writeQueue, DRAFTS_DIR, POSTS_DIR, ScheduledItem } from "@/lib/schedule";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Cron 인증 체크 (Vercel 배포 환경에서만)
  if (process.env.VERCEL) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const queue = readQueue();
  const now = new Date();
  const toPublish: ScheduledItem[] = [];
  const remaining: ScheduledItem[] = [];

  // 발행 대상 분류
  for (const item of queue.scheduled) {
    if (new Date(item.publishAt) <= now) {
      toPublish.push(item);
    } else {
      remaining.push(item);
    }
  }

  // 발행 처리: drafts/ → posts/
  const published: string[] = [];
  const errors: string[] = [];

  for (const item of toPublish) {
    const draftPath = path.join(DRAFTS_DIR, `${item.slug}.md`);
    const postPath = path.join(POSTS_DIR, `${item.slug}.md`);

    if (!fs.existsSync(draftPath)) {
      errors.push(`${item.slug}: draft 파일 없음`);
      continue;
    }

    // slug 충돌 체크
    if (fs.existsSync(postPath)) {
      errors.push(`${item.slug}: 이미 발행된 slug`);
      remaining.push(item);
      continue;
    }

    // 발행일을 오늘로 업데이트
    let content = fs.readFileSync(draftPath, "utf-8");
    content = content.replace(/^date: ".*"$/m, `date: "${now.toISOString().split("T")[0]}"`);

    fs.writeFileSync(postPath, content, "utf-8");
    fs.unlinkSync(draftPath);
    published.push(item.slug);
  }

  // queue.json 업데이트 (발행 완료된 항목 제거)
  queue.scheduled = remaining;
  writeQueue(queue);

  return NextResponse.json({
    processed: published.length,
    published,
    remaining: remaining.length,
    errors,
  });
}
