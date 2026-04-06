/**
 * 글 생성/저장에 공통으로 사용되는 유틸리티 함수
 * api/posts/route.ts, api/schedule/route.ts, api/posts/[slug]/route.ts 에서 공유
 */

/** 제목 → URL-safe slug 생성 */
export function generateSlug(title: string): string {
  return (
    title
      .replace(/[^가-힣a-zA-Z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60)
      .toLowerCase() || `post-${Date.now()}`
  );
}

/** 마크다운 frontmatter 문자열 생성 */
export function buildFrontmatter(
  title: string,
  content: string,
  tags: string[],
  aiFeatures: string[],
  charCount: number,
  dateStr: string
): string {
  const summary = content
    .replace(/^!\[[^\]]*\]\([^)]+\)\n*/gm, "")
    .replace(/^<!--.*-->\n*/gm, "")
    .trim()
    .slice(0, 100)
    .replace(/"/g, '\\"')
    .replace(/\n/g, " ");

  return [
    "---",
    `title: "${title.replace(/"/g, '\\"')}"`,
    `date: "${dateStr}"`,
    `tags: [${tags.map((t) => `"${t}"`).join(", ")}]`,
    `summary: "${summary}..."`,
    `thumbnail: ""`,
    `aiFeatures: [${aiFeatures.map((f) => `"${f.replace(/"/g, '\\"')}"`).join(", ")}]`,
    `charCount: ${charCount}`,
    "---",
  ].join("\n");
}
