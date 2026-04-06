import { NextResponse } from "next/server";
import { readAllComments, toPublicComment } from "@/lib/comments";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const allComments = readAllComments();
    const flatList = allComments.flatMap(({ slug, comments }) =>
      comments.map((c) => ({ slug, ...toPublicComment(c) }))
    );
    flatList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({ comments: flatList, total: flatList.length });
  } catch {
    return NextResponse.json({ error: "댓글을 불러오는 중 오류가 발생했습니다." }, { status: 500 });
  }
}
