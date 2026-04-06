import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { removeScheduledItem, DRAFTS_DIR, POSTS_DIR } from "@/lib/schedule";
import { requireAdmin } from "@/lib/auth";

// 즉시 발행: drafts/ → posts/ 이동
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { slug } = await params;

  if (!slug || /[./\\]/.test(slug)) {
    return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
  }

  const draftPath = path.join(DRAFTS_DIR, `${slug}.md`);
  const postPath = path.join(POSTS_DIR, `${slug}.md`);

  if (!fs.existsSync(draftPath)) {
    return NextResponse.json({ error: "예약 글을 찾을 수 없습니다." }, { status: 404 });
  }

  if (fs.existsSync(postPath)) {
    return NextResponse.json({ error: "이미 발행된 slug입니다." }, { status: 409 });
  }

  // 발행일을 오늘로 업데이트 후 이동
  let content = fs.readFileSync(draftPath, "utf-8");
  content = content.replace(/^date: ".*"$/m, `date: "${new Date().toISOString().split("T")[0]}"`);
  fs.writeFileSync(postPath, content, "utf-8");
  fs.unlinkSync(draftPath);

  // queue.json에서 제거
  removeScheduledItem(slug);

  return NextResponse.json({ success: true, slug, message: "즉시 발행되었습니다." });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { slug } = await params;

  // slug 유효성 검사 (path traversal 방지)
  if (!slug || /[./\\]/.test(slug)) {
    return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
  }

  const draftPath = path.join(DRAFTS_DIR, `${slug}.md`);

  // queue.json에서 제거
  const removed = removeScheduledItem(slug);

  // drafts 파일 삭제
  if (fs.existsSync(draftPath)) {
    fs.unlinkSync(draftPath);
  }

  if (!removed) {
    return NextResponse.json({ error: "예약을 찾을 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ success: true, message: "예약이 취소되었습니다." });
}
