import { NextResponse } from "next/server";
import { readComments, writeComments, isValidSlug } from "@/lib/comments";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string; commentId: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { slug: rawSlug, commentId } = await params;
    const slug = decodeURIComponent(rawSlug);

    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
    }
    if (!commentId) {
      return NextResponse.json({ error: "댓글 ID가 필요합니다." }, { status: 400 });
    }

    const comments = readComments(slug);
    const exists = comments.find((c) => c.id === commentId);

    if (!exists) {
      return NextResponse.json({ error: "댓글을 찾을 수 없습니다." }, { status: 404 });
    }

    const filtered = comments.filter((c) => c.id !== commentId && c.parentId !== commentId);
    writeComments(slug, filtered);

    return NextResponse.json({ success: true, message: "삭제되었습니다." });
  } catch {
    return NextResponse.json({ error: "댓글 삭제 중 오류가 발생했습니다." }, { status: 500 });
  }
}
