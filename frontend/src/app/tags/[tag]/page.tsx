import { getAllTags, getPostsByTag } from "@/lib/posts";
import { getSettings } from "@/lib/settings";
import Link from "next/link";
import type { Metadata } from "next";
import Header from "@/components/blog/Header";
import Footer from "@/components/blog/Footer";

export async function generateStaticParams() {
  return getAllTags().map((tag) => ({ tag }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const { tag } = await params;
  return { title: `#${decodeURIComponent(tag)}` };
}

export default async function TagPage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);
  const posts = getPostsByTag(decoded);
  const allTags = getAllTags();
  const settings = getSettings();

  return (
    <div style={{ background: "var(--color-bg)", minHeight: "100vh" }}>
      <Header blogName={settings.blogName} />

      {/* Title */}
      <section style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="container" style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 32px" }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--color-text-secondary)", marginBottom: 12 }}>Collection</p>
          <h1 style={{ fontSize: 42, fontWeight: 900, color: "var(--color-text)", letterSpacing: "-0.02em" }}>
            #{decoded}
          </h1>
          <p style={{ marginTop: 8, fontSize: 15, color: "var(--color-text-muted)" }}>{posts.length}개의 글</p>
        </div>
      </section>

      {/* Tags */}
      <section style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="tags-scroll" style={{ maxWidth: 1140, margin: "0 auto", padding: "14px 32px", display: "flex", gap: 20, alignItems: "center", overflowX: "auto" }}>
          <Link href="/" style={{ fontSize: 12, color: "var(--color-text-secondary)", whiteSpace: "nowrap", textDecoration: "none" }}>All</Link>
          {allTags.map((t) => (
            <Link
              key={t}
              href={`/tags/${t}`}
              style={{
                fontSize: 12,
                whiteSpace: "nowrap",
                textDecoration: "none",
                ...(t === decoded
                  ? { fontWeight: 700, color: "var(--color-text)", borderBottom: "1px solid var(--color-text)", paddingBottom: 4 }
                  : { color: "var(--color-text-secondary)" }),
              }}
            >
              #{t}
            </Link>
          ))}
        </div>
      </section>

      {/* Posts */}
      <section className="container" style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 32px 64px" }}>
        {posts.length === 0 ? (
          <p style={{ textAlign: "center", padding: "80px 0", color: "var(--color-text-secondary)" }}>이 태그의 글이 없습니다.</p>
        ) : (
          <div className="posts-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 32 }}>
            {posts.map((post) => (
              <Link key={post.slug} href={`/posts/${post.slug}`} style={{ textDecoration: "none" }}>
                <article>
                  <div style={{ aspectRatio: "4/3", background: "linear-gradient(135deg, var(--color-card-gradient-start, #f0f0f0), var(--color-card-gradient-end, #e5e5e5))", borderRadius: 4, marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span className="material-symbols-outlined" style={{ color: "rgba(0,0,0,0.08)", fontSize: 48 }}>code</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                    {post.tags.slice(0, 2).map((tag) => (
                      <span key={tag} style={{ fontSize: 10, color: "var(--color-text-secondary)", border: "1px solid var(--color-border)", borderRadius: 999, padding: "4px 12px", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h2 style={{ fontSize: 20, fontWeight: 800, color: "var(--color-text)", lineHeight: 1.35, marginBottom: 8 }}>
                    {post.title}
                  </h2>
                  <p style={{ fontSize: 14, color: "var(--color-text-muted)", lineHeight: 1.6, marginBottom: 12, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {post.summary}
                  </p>
                  <time style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{post.date}</time>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>

      <Footer blogName={settings.blogName} />
    </div>
  );
}
