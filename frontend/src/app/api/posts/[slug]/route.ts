import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { requireAdmin } from "@/lib/auth";
import { buildFrontmatter } from "@/lib/content-utils";
import { invalidatePostsCache } from "@/lib/posts";

const postsDirectory = path.join(process.cwd(), "content/posts");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const decoded = decodeURIComponent(slug);

    if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
      return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
    }

    const filePath = path.join(postsDirectory, `${decoded}.md`);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "글을 찾을 수 없습니다." }, { status: 404 });
    }

    const raw = fs.readFileSync(filePath, "utf-8");
    const { data, content } = matter(raw);

    return NextResponse.json({
      slug: decoded,
      title: data.title || decoded,
      date: data.date || "",
      tags: data.tags || [],
      summary: data.summary || "",
      aiFeatures: data.aiFeatures || [],
      charCount: data.charCount || content.length,
      content,
    });
  } catch {
    return NextResponse.json({ error: "글을 불러오는 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { slug } = await params;
    const decoded = decodeURIComponent(slug);

    if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
      return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
    }

    const filePath = path.join(postsDirectory, `${decoded}.md`);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "글을 찾을 수 없습니다." }, { status: 404 });
    }

    const body = await request.json();
    const { title, content, tags } = body;

    if (!title || !content) {
      return NextResponse.json({ error: "제목과 본문이 필요합니다." }, { status: 400 });
    }

    const charCount = content.replace(/[\n #]/g, "").length;
    const frontmatter = buildFrontmatter(
      title,
      content,
      tags || [],
      body.aiFeatures || [],
      charCount,
      body.date || new Date().toISOString().split("T")[0]
    );

    fs.writeFileSync(filePath, `${frontmatter}\n\n${content}\n`, "utf-8");
    invalidatePostsCache();

    return NextResponse.json({ success: true, charCount });
  } catch {
    return NextResponse.json({ error: "글 수정 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { slug } = await params;

    if (!slug || slug.includes("..") || slug.includes("/") || slug.includes("\\")) {
      return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
    }

    const filePath = path.join(postsDirectory, `${slug}.md`);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "글을 찾을 수 없습니다." }, { status: 404 });
    }

    fs.unlinkSync(filePath);
    invalidatePostsCache();

    return NextResponse.json({ success: true, message: "삭제되었습니다." });
  } catch {
    return NextResponse.json({ error: "글 삭제 중 오류가 발생했습니다." }, { status: 500 });
  }
}
