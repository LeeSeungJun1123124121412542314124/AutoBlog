import { NextResponse } from "next/server";
import {
  readComments,
  writeComments,
  isValidSlug,
  hashPassword,
  isAdminRequest,
} from "@/lib/comments";

// DELETE /api/comments/[slug]/[commentId] - 댓글 삭제 (비밀번호 확인 or 어드민)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string; commentId: string }> }
) {
  const { slug: rawSlug, commentId } = await params;
  const slug = decodeURIComponent(rawSlug);

  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
  }

  if (!commentId) {
    return NextResponse.json({ error: "댓글 ID가 필요합니다." }, { status: 400 });
  }

  const comments = readComments(slug);
  const commentIndex = comments.findIndex((c) => c.id === commentId);

  if (commentIndex === -1) {
    return NextResponse.json({ error: "댓글을 찾을 수 없습니다." }, { status: 404 });
  }

  const comment = comments[commentIndex];

  // Admin can delete without password
  if (isAdminRequest(request)) {
    // Also delete replies to this comment
    const filtered = comments.filter(
      (c) => c.id !== commentId && c.parentId !== commentId
    );
    writeComments(slug, filtered);
    return NextResponse.json({ success: true, message: "삭제되었습니다." });
  }

  // Regular user: password required
  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "비밀번호가 필요합니다." }, { status: 400 });
  }

  if (!body.password) {
    return NextResponse.json({ error: "비밀번호를 입력해주세요." }, { status: 400 });
  }

  const inputHash = hashPassword(body.password);
  if (inputHash !== comment.passwordHash) {
    return NextResponse.json({ error: "비밀번호가 일치하지 않습니다." }, { status: 403 });
  }

  // Delete the comment and its replies
  const filtered = comments.filter(
    (c) => c.id !== commentId && c.parentId !== commentId
  );
  writeComments(slug, filtered);

  return NextResponse.json({ success: true, message: "삭제되었습니다." });
}
