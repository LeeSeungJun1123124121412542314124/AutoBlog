import fs from "fs";
import path from "path";
import matter from "gray-matter";

export interface Post {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  thumbnail: string;
  aiFeatures: string[];
  charCount: number;
  content: string;
}

const postsDirectory = path.join(process.cwd(), "content/posts");

// ── 인메모리 캐시 (30초 TTL) ──
let cache: { posts: Post[]; cachedAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidatePostsCache(): void {
  cache = null;
}

export function getAllPosts(): Post[] {
  if (!fs.existsSync(postsDirectory)) return [];

  // 캐시 유효성 확인
  if (cache && Date.now() - cache.cachedAt < CACHE_TTL_MS) {
    return cache.posts;
  }

  const files = fs.readdirSync(postsDirectory).filter((f) => f.endsWith(".md"));

  const posts = files
    .map((filename) => {
      const slug = filename.replace(/\.md$/, "");
      return getPostBySlug(slug);
    })
    .filter((p): p is Post => p !== null)
    .sort((a, b) => (a.date > b.date ? -1 : 1));

  cache = { posts, cachedAt: Date.now() };
  return posts;
}

export function getPostBySlug(slug: string): Post | null {
  const filePath = path.join(postsDirectory, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;

  try {
    const fileContent = fs.readFileSync(filePath, "utf-8");
    const { data, content } = matter(fileContent);

    return {
      slug,
      title: data.title || slug,
      date: data.date || "",
      tags: data.tags || [],
      summary: data.summary || "",
      thumbnail: data.thumbnail || "",
      aiFeatures: data.aiFeatures || [],
      charCount: data.charCount || content.length,
      content,
    };
  } catch {
    return null;
  }
}

export function getPostsByTag(tag: string): Post[] {
  return getAllPosts().filter((p) => p.tags.includes(tag));
}

export function getAllTags(): string[] {
  const posts = getAllPosts();
  const tagSet = new Set<string>();
  posts.forEach((p) => p.tags.forEach((t) => tagSet.add(t)));
  return Array.from(tagSet).sort();
}

export function getAllSlugs(): string[] {
  if (!fs.existsSync(postsDirectory)) return [];
  return fs
    .readdirSync(postsDirectory)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""));
}
