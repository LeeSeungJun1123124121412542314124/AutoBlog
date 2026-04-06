import { NextResponse } from "next/server";
import {
  readComments,
  writeComments,
  toPublicComments,
  isValidSlug,
  validateCommentInput,
  escapeHtml,
  hashPassword,
  hashIp,
  generateId,
  isSpam,
  getClientIp,
} from "@/lib/comments";

// GET /api/comments/[slug] - 특정 글의 댓글 목록
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);

  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
  }

  const comments = readComments(slug);
  return NextResponse.json({ comments: toPublicComments(comments) });
}

// POST /api/comments/[slug] - 댓글 작성
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);

  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
  }

  let body: { nickname?: string; password?: string; content?: string; parentId?: string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  // Validate input
  const validation = validateCommentInput(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const comments = readComments(slug);

  // Spam check
  const clientIp = getClientIp(request);
  const ipHash = hashIp(clientIp);
  if (isSpam(comments, ipHash)) {
    return NextResponse.json(
      { error: "너무 빠른 요청입니다. 10초 후에 다시 시도해주세요." },
      { status: 429 }
    );
  }

  // Validate parentId if provided
  if (body.parentId) {
    const parent = comments.find((c) => c.id === body.parentId);
    if (!parent) {
      return NextResponse.json({ error: "원본 댓글을 찾을 수 없습니다." }, { status: 400 });
    }
    // Only allow 1-level replies (no reply to reply)
    if (parent.parentId !== null) {
      return NextResponse.json(
        { error: "대댓글에는 답글을 달 수 없습니다." },
        { status: 400 }
      );
    }
  }

  const newComment = {
    id: generateId(),
    nickname: escapeHtml(body.nickname!.trim()),
    passwordHash: hashPassword(body.password!),
    content: escapeHtml(body.content!.trim()),
    parentId: body.parentId || null,
    createdAt: new Date().toISOString(),
    ipHash,
  };

  comments.push(newComment);
  writeComments(slug, comments);

  return NextResponse.json({
    success: true,
    comment: {
      id: newComment.id,
      nickname: newComment.nickname,
      content: newComment.content,
      parentId: newComment.parentId,
      createdAt: newComment.createdAt,
    },
  });
}
