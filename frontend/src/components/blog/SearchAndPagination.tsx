"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

interface PostSummary {
  slug: string;
  title: string;
  summary: string;
  date: string;
  tags: string[];
  thumbnail?: string | null;
}

const POSTS_PER_PAGE = 9;

export default function SearchAndPagination({ posts }: { posts: PostSummary[] }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const pageParam = searchParams.get("page");
  const currentPage = Math.max(1, parseInt(pageParam || "1", 10));

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Filter posts by search
  const filtered = useMemo(() => {
    if (!debouncedSearch.trim()) return posts;
    const q = debouncedSearch.toLowerCase();
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [posts, debouncedSearch]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * POSTS_PER_PAGE, safePage * POSTS_PER_PAGE);

  const goToPage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (page <= 1) {
      params.delete("page");
    } else {
      params.set("page", String(page));
    }
    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  return (
    <section className="container" style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 32px 64px" }}>
      {/* Search Bar */}
      <div style={{ marginBottom: 32, position: "relative", maxWidth: 480 }}>
        <span className="material-symbols-outlined" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 20, color: "var(--color-text-secondary)" }}>search</span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="제목이나 태그로 검색..."
          style={{
            width: "100%",
            padding: "12px 16px 12px 44px",
            border: "1px solid var(--color-border)",
            borderRadius: 10,
            fontSize: 14,
            outline: "none",
            fontFamily: "inherit",
            background: "var(--color-surface)",
            color: "var(--color-text)",
          }}
        />
      </div>

      {paginated.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 0" }}>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: 16 }}>
            {debouncedSearch ? "검색 결과가 없습니다" : "아직 발행된 글이 없습니다"}
          </p>
          {!debouncedSearch && (
            <Link href="/admin/create" style={{ display: "inline-block", padding: "12px 24px", background: "var(--color-text)", color: "var(--color-bg)", fontSize: 11, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>
              Create First Post
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="posts-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 32 }}>
            {paginated.map((post) => (
              <Link key={post.slug} href={`/posts/${post.slug}`}>
                <article>
                  <div style={{ aspectRatio: "4/3", background: "linear-gradient(135deg, var(--color-card-gradient-start, #f0f0f0), var(--color-card-gradient-end, #e5e5e5))", borderRadius: 4, marginBottom: 20, overflow: "hidden", position: "relative" }}>
                    {post.thumbnail ? (
                      <img src={post.thumbnail} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} loading="lazy" />
                    ) : (
                      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span className="material-symbols-outlined" style={{ color: "rgba(0,0,0,0.08)", fontSize: 48 }}>code</span>
                      </div>
                    )}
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

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="pagination" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 48 }}>
              <button
                onClick={() => goToPage(safePage - 1)}
                disabled={safePage <= 1}
                style={{
                  padding: "8px 14px",
                  border: "1px solid var(--color-border)",
                  borderRadius: 8,
                  background: "var(--color-surface)",
                  color: safePage <= 1 ? "var(--color-text-secondary)" : "var(--color-text)",
                  cursor: safePage <= 1 ? "not-allowed" : "pointer",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                이전
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => goToPage(page)}
                  style={{
                    padding: "8px 14px",
                    border: page === safePage ? "1px solid var(--color-text)" : "1px solid var(--color-border)",
                    borderRadius: 8,
                    background: page === safePage ? "var(--color-text)" : "var(--color-surface)",
                    color: page === safePage ? "var(--color-bg)" : "var(--color-text)",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: page === safePage ? 800 : 500,
                    minWidth: 40,
                  }}
                >
                  {page}
                </button>
              ))}
              <button
                onClick={() => goToPage(safePage + 1)}
                disabled={safePage >= totalPages}
                style={{
                  padding: "8px 14px",
                  border: "1px solid var(--color-border)",
                  borderRadius: 8,
                  background: "var(--color-surface)",
                  color: safePage >= totalPages ? "var(--color-text-secondary)" : "var(--color-text)",
                  cursor: safePage >= totalPages ? "not-allowed" : "pointer",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                다음
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
