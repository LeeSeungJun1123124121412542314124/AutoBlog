import { Suspense } from "react";
import { getAllPosts, getAllTags } from "@/lib/posts";
import { getSettings } from "@/lib/settings";
import { extractFirstImage } from "@/lib/parseContent";
import Link from "next/link";
import Header from "@/components/blog/Header";
import Footer from "@/components/blog/Footer";
import SearchAndPagination from "@/components/blog/SearchAndPagination";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const posts = getAllPosts();
  const tags = getAllTags();
  const settings = getSettings();

  return (
    <div style={{ background: "var(--color-bg)", minHeight: "100vh" }}>
      <Header blogName={settings.blogName} />

      {/* Hero */}
      <section style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="container hero-section" style={{ maxWidth: 1140, margin: "0 auto", padding: "64px 32px 64px" }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--color-text-secondary)", marginBottom: 16 }}>
            {posts.length} Programs Published
          </p>
          <h1 className="hero-title" style={{ fontSize: 48, fontWeight: 900, color: "var(--color-text)", letterSpacing: "-0.02em", lineHeight: 1.1, maxWidth: 600 }}>
            {settings.blogDescription}
          </h1>
          <p style={{ marginTop: 20, fontSize: 17, color: "var(--color-text-muted)", maxWidth: 480, lineHeight: 1.6 }}>
            {settings.blogSubtitle}
          </p>
        </div>
      </section>

      {/* Tags */}
      <section style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="tags-scroll" style={{ maxWidth: 1140, margin: "0 auto", padding: "14px 32px", display: "flex", gap: 20, alignItems: "center", overflowX: "auto" }}>
          <Link href="/" style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text)", textTransform: "uppercase", letterSpacing: "0.1em", borderBottom: "1px solid var(--color-text)", paddingBottom: 4, whiteSpace: "nowrap" }}>
            All
          </Link>
          {tags.map((tag) => (
            <Link key={tag} href={`/tags/${tag}`} style={{ fontSize: 12, color: "var(--color-text-secondary)", whiteSpace: "nowrap" }}>
              #{tag}
            </Link>
          ))}
        </div>
      </section>

      {/* Posts Grid with Search + Pagination (client component) */}
      <Suspense fallback={<div style={{ padding: "48px 32px", textAlign: "center" }}><div className="loading-spinner" /></div>}>
        <SearchAndPagination
          posts={posts.map((post) => ({
            slug: post.slug,
            title: post.title,
            summary: post.summary,
            date: post.date,
            tags: post.tags,
            thumbnail: extractFirstImage(post.content)?.src || null,
          }))}
        />
      </Suspense>

      <Footer blogName={settings.blogName} />
    </div>
  );
}
