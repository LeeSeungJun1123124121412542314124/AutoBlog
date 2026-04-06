import { NextResponse } from "next/server";
import { getAllPosts, invalidatePostsCache } from "@/lib/posts";
import { requireAdmin } from "@/lib/auth";
import { buildFrontmatter, generateSlug } from "@/lib/content-utils";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const postsDirectory = path.join(process.cwd(), "content/posts");

export async function GET() {
  try {
    const posts = getAllPosts();
    return NextResponse.json(posts);
  } catch {
    return NextResponse.json({ error: "글 목록을 불러오는 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await req.json();
    const { title, content, tags, aiFeatures, charCount, slug: customSlug } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "제목이 필요합니다." }, { status: 400 });
    }
    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "본문이 필요합니다." }, { status: 400 });
    }

    const slug = customSlug || generateSlug(title);
    const now = new Date().toISOString().split("T")[0];
    const frontmatter = buildFrontmatter(title, content, tags || [], aiFeatures || [], charCount || content.length, now);
    const fileContent = `${frontmatter}\n\n${content}\n`;

    if (!fs.existsSync(postsDirectory)) {
      fs.mkdirSync(postsDirectory, { recursive: true });
    }

    fs.writeFileSync(path.join(postsDirectory, `${slug}.md`), fileContent, "utf-8");
    invalidatePostsCache();

    return NextResponse.json({ success: true, slug, message: "발행되었습니다." });
  } catch {
    return NextResponse.json({ error: "글 저장 중 오류가 발생했습니다." }, { status: 500 });
  }
}
