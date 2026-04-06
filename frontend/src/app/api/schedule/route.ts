import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireAdmin } from "@/lib/auth";
import { buildFrontmatter, generateSlug } from "@/lib/content-utils";
import {
  readQueue,
  writeQueue,
  calculateNextQueueTime,
  DRAFTS_DIR,
} from "@/lib/schedule";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { title, content, tags, aiFeatures, charCount, mode, publishAt: rawPublishAt, slug: customSlug } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "제목이 필요합니다." }, { status: 400 });
    }
    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "본문이 필요합니다." }, { status: 400 });
    }
    if (mode !== "datetime" && mode !== "queue") {
      return NextResponse.json({ error: "mode는 datetime 또는 queue여야 합니다." }, { status: 400 });
    }
    if (mode === "datetime" && !rawPublishAt) {
      return NextResponse.json({ error: "datetime 모드에서는 publishAt이 필요합니다." }, { status: 400 });
    }

    const slug = customSlug || generateSlug(title);

    if (slug.includes("..") || slug.includes("/") || slug.includes("\\")) {
      return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
    }

    const queue = readQueue();
    const publishAt = mode === "queue" ? calculateNextQueueTime(queue) : rawPublishAt;

    // slug 중복 체크
    const postsDir = path.join(process.cwd(), "content/posts");
    if (fs.existsSync(path.join(postsDir, `${slug}.md`))) {
      return NextResponse.json({ error: "이미 발행된 글과 slug가 겹칩니다." }, { status: 409 });
    }
    if (fs.existsSync(path.join(DRAFTS_DIR, `${slug}.md`))) {
      return NextResponse.json({ error: "이미 예약된 글과 slug가 겹칩니다." }, { status: 409 });
    }

    const resolvedCharCount = charCount || content.replace(/[\n #]/g, "").length;
    const frontmatter = buildFrontmatter(title, content, tags || [], aiFeatures || [], resolvedCharCount, publishAt.split("T")[0]);
    const fileContent = `${frontmatter}\n\n${content}\n`;

    if (!fs.existsSync(DRAFTS_DIR)) fs.mkdirSync(DRAFTS_DIR, { recursive: true });
    fs.writeFileSync(path.join(DRAFTS_DIR, `${slug}.md`), fileContent, "utf-8");

    queue.scheduled.push({ slug, title, publishAt, mode, createdAt: new Date().toISOString() });
    writeQueue(queue);

    return NextResponse.json({ success: true, slug, publishAt, mode });
  } catch {
    return NextResponse.json({ error: "예약 저장 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const queue = readQueue();
    const nextQueueSlot = calculateNextQueueTime(queue);
    return NextResponse.json({ ...queue, nextQueueSlot });
  } catch {
    return NextResponse.json({ error: "예약 정보를 불러오는 중 오류가 발생했습니다." }, { status: 500 });
  }
}
