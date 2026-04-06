import { notFound } from "next/navigation";
import { getAllSlugs, getAllPosts, getPostBySlug } from "@/lib/posts";
import { getSettings } from "@/lib/settings";
import { parseContent, extractHeadings, extractFirstImage } from "@/lib/parseContent";
import Link from "next/link";
import type { Metadata } from "next";
import CommentSection from "@/components/blog/CommentSection";
import Header from "@/components/blog/Header";
import Footer from "@/components/blog/Footer";
import SocialShare from "@/components/blog/SocialShare";

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

const _siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const BASE_URL = _siteUrl.startsWith("http") ? _siteUrl : `https://${_siteUrl}`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const post = getPostBySlug(slug);
  if (!post) return {};

  const heroImage = extractFirstImage(post.content);
  const ogImage = heroImage
    ? heroImage.src.startsWith("http") ? heroImage.src : `${BASE_URL}${heroImage.src}`
    : `${BASE_URL}/og-default.png`;

  const postUrl = `${BASE_URL}/posts/${encodeURIComponent(slug)}`;

  return {
    title: post.title,
    description: post.summary?.replace(/\.\.\.$/, ""),
    alternates: { canonical: postUrl },
    openGraph: {
      title: post.title,
      description: post.summary?.replace(/\.\.\.$/, ""),
      type: "article",
      url: postUrl,
      publishedTime: post.date,
      tags: post.tags,
      images: [{ url: ogImage, width: 1200, height: 630, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.summary?.replace(/\.\.\.$/, ""),
      images: [ogImage],
    },
  };
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const settings = getSettings();
  const readTime = Math.ceil(post.charCount / 500);
  const heroImage = extractFirstImage(post.content);
  const sections = parseContent(post.content, { skipFirstImage: !!heroImage });
  const headings = extractHeadings(post.content);

  // Related posts based on matching tags
  const allPosts = getAllPosts();
  const relatedPosts = allPosts
    .filter((p) => p.slug !== post.slug && p.tags.some((t) => post.tags.includes(t)))
    .slice(0, 3);

  const postUrl = `${BASE_URL}/posts/${encodeURIComponent(slug)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary?.replace(/\.\.\.$/, ""),
    datePublished: post.date,
    dateModified: post.date,
    author: { "@type": "Person", name: settings.blogName || "Architect" },
    publisher: { "@type": "Organization", name: settings.blogName || "Architect Editorial" },
    url: postUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl },
    keywords: post.tags.join(", "),
    ...(heroImage ? { image: heroImage.src.startsWith("http") ? heroImage.src : `${BASE_URL}${heroImage.src}` } : {}),
  };

  return (
    <div style={{ background: "var(--color-bg)", minHeight: "100vh" }}>
      {/* JSON-LD 구조화 데이터 */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Header */}
      <Header blogName={settings.blogName} />

      {/* Article */}
      <div className="post-layout" style={{ maxWidth: 1140, margin: "0 auto", padding: "40px 32px 80px", display: "grid", gridTemplateColumns: "1fr 320px", gap: 48 }}>
        {/* Left: Content */}
        <article>
          {/* Tags */}
          <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
            {post.tags.map((tag) => (
              <Link key={tag} href={`/tags/${tag}`} style={{ fontSize: 12, color: "var(--color-text-muted)", border: "1px solid var(--color-border)", borderRadius: 999, padding: "5px 14px", textDecoration: "none" }}>
                #{tag}
              </Link>
            ))}
          </div>

          {/* Title */}
          <h1 className="post-title" style={{ fontSize: 42, fontWeight: 900, color: "var(--color-text)", lineHeight: 1.2, letterSpacing: "-0.02em", marginBottom: 24 }}>
            {post.title}
          </h1>

          {/* Author */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32, paddingBottom: 32, borderBottom: "1px solid var(--color-border)" }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--color-card-gradient-start, #f0f0f0)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className="material-symbols-outlined" style={{ color: "var(--color-text-secondary)", fontSize: 20 }}>person</span>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--color-text)" }}>Architect</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>프로그램 소개 블로그 &middot; {post.date}</div>
            </div>
          </div>

          {/* Hero Image */}
          {heroImage ? (
            <div style={{ width: "100%", borderRadius: 4, marginBottom: 40, overflow: "hidden" }}>
              <img
                src={heroImage.src}
                alt={heroImage.alt}
                style={{ width: "100%", display: "block", borderRadius: 4 }}
                loading="lazy"
              />
            </div>
          ) : (
            <div style={{ width: "100%", aspectRatio: "16/9", background: "linear-gradient(135deg, #2d2d2d 0%, #1a1a2e 50%, #16213e 100%)", borderRadius: 4, marginBottom: 40, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, background: "url('data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><text y=\".9em\" font-size=\"90\" opacity=\"0.03\">💻</text></svg>') center/contain no-repeat" }} />
              <span className="material-symbols-outlined" style={{ color: "rgba(255,255,255,0.15)", fontSize: 72 }}>code</span>
            </div>
          )}

          {/* Body */}
          <div className="post-body" style={{ maxWidth: 640 }}>
            {sections}
          </div>

          {/* Social Share */}
          <div style={{ maxWidth: 640, marginTop: 48 }}>
            <SocialShare title={post.title} slug={post.slug} />
          </div>

          {/* Comments */}
          <div style={{ maxWidth: 640, marginTop: 48 }}>
            <CommentSection slug={slug} />
          </div>
        </article>

        {/* Right: Sidebar */}
        <aside className="post-sidebar" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {/* Table of Contents */}
          {headings.length > 0 && (
            <div style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 24 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <span className="material-symbols-outlined" style={{ fontSize: 18, color: "var(--color-text-secondary)" }}>list</span>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase" as const, color: "var(--color-text)" }}>목차</div>
              </div>
              <nav style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {headings.map((h, i) => (
                  <a
                    key={i}
                    href={`#heading-${i}`}
                    style={{
                      fontSize: 13,
                      color: "var(--color-text-muted)",
                      textDecoration: "none",
                      lineHeight: 1.5,
                      paddingLeft: h.level === 3 ? 16 : 0,
                    }}
                  >
                    {h.text}
                  </a>
                ))}
              </nav>
            </div>
          )}

          {/* Post Insights */}
          <div style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 18, color: "var(--color-text-secondary)" }}>bar_chart</span>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase" as const, color: "var(--color-text)" }}>Post Insights</div>
                <div style={{ fontSize: 10, color: "var(--color-text-secondary)", letterSpacing: "0.1em", textTransform: "uppercase" as const }}>Metadata Summary</div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
              <div style={{ border: "1px solid var(--color-border)", borderRadius: 6, padding: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "var(--color-text-secondary)", marginBottom: 4 }}>Characters</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--color-text)" }}>{post.charCount.toLocaleString()}</div>
              </div>
              <div style={{ border: "1px solid var(--color-border)", borderRadius: 6, padding: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "var(--color-text-secondary)", marginBottom: 4 }}>Read Time</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--color-text)" }}>{readTime} min</div>
              </div>
            </div>
            <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "var(--color-text-secondary)", marginBottom: 6 }}>Publish Date</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text)", display: "flex", alignItems: "center", gap: 6 }}>
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>calendar_today</span>
                {post.date}
              </div>
            </div>
          </div>

          {/* Author Card */}
          <div style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div style={{ width: 48, height: 48, borderRadius: "50%", background: "linear-gradient(135deg, #374151, #111827)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span className="material-symbols-outlined" style={{ color: "#fff", fontSize: 22 }}>person</span>
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--color-text)" }}>Architect</div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" as const, color: "var(--color-text-secondary)" }}>Program Curator</div>
              </div>
            </div>
            <p style={{ fontSize: 14, color: "var(--color-text-muted)", lineHeight: 1.7, marginBottom: 20 }}>
              직접 만든 프로그램들을 일반인도 이해할 수 있게 소개하는 블로그입니다.
            </p>
          </div>

          {/* Related Posts */}
          {relatedPosts.length > 0 && (
            <div style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 24 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <span className="material-symbols-outlined" style={{ fontSize: 18, color: "var(--color-text-secondary)" }}>recommend</span>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase" as const, color: "var(--color-text)" }}>관련 글</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {relatedPosts.map((rp) => (
                  <Link key={rp.slug} href={`/posts/${rp.slug}`} style={{ textDecoration: "none" }}>
                    <div style={{ paddingBottom: 16, borderBottom: "1px solid var(--color-border)" }}>
                      <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                        {rp.tags.slice(0, 2).map((t) => (
                          <span key={t} style={{ fontSize: 9, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: "0.08em" }}>#{t}</span>
                        ))}
                      </div>
                      <h4 style={{ fontSize: 14, fontWeight: 700, color: "var(--color-text)", lineHeight: 1.4 }}>{rp.title}</h4>
                      <time style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>{rp.date}</time>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Footer */}
      <Footer blogName={settings.blogName} />
    </div>
  );
}

