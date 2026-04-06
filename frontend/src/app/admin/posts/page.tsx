"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/admin/TopBar";
import Link from "next/link";
import { useToast, Toasts } from "@/components/admin/Toast";

interface Post {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  charCount: number;
}

export default function AdminPostsPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);
  const { toasts, toast } = useToast();

  const fetchPosts = () => {
    fetch("/api/posts")
      .then((res) => res.json())
      .then((data) => setPosts(data))
      .catch(() => toast("글 목록을 불러올 수 없습니다.", "error"));
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleDelete = async (slug: string, title: string) => {
    if (!confirm(`"${title}" 글을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) return;

    setDeleting(slug);
    try {
      const res = await fetch(`/api/posts/${slug}`, { method: "DELETE" });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.slug !== slug));
        toast("글이 삭제되었습니다.", "success");
      } else {
        toast("삭제에 실패했습니다.", "error");
      }
    } catch {
      toast("네트워크 오류가 발생했습니다.", "error");
    }
    setDeleting(null);
  };

  return (
    <>
      <Toasts toasts={toasts} />
      <TopBar title="글 관리" />
      <div style={{ paddingTop: 88, padding: "88px 32px 32px", maxWidth: 960, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <p style={{ fontSize: 14, color: "#999" }}>전체 {posts.length}개</p>
          <Link href="/admin/create" style={{ padding: "10px 20px", background: "#1a1a1a", color: "#fff", fontSize: 13, fontWeight: 700, borderRadius: 8, textDecoration: "none" }}>
            + 새 글 작성
          </Link>
        </div>

        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", overflow: "hidden" }}>
          {posts.length === 0 ? (
            <p style={{ padding: 48, textAlign: "center", color: "#999" }}>아직 글이 없습니다.</p>
          ) : (
            posts.map((post, i) => (
              <div key={post.slug} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 24px", borderTop: i > 0 ? "1px solid #f0f0f0" : "none" }}>
                <div style={{ flex: 1 }}>
                  <Link href={`/posts/${post.slug}`} style={{ fontSize: 15, fontWeight: 700, color: "#1a1a1a", textDecoration: "none" }}>
                    {post.title}
                  </Link>
                  <div style={{ display: "flex", gap: 8, marginTop: 6, alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: "#999" }}>{post.date}</span>
                    <span style={{ fontSize: 12, color: "#ddd" }}>|</span>
                    <span style={{ fontSize: 12, color: "#999" }}>{post.charCount.toLocaleString()}자</span>
                    <span style={{ fontSize: 12, color: "#ddd" }}>|</span>
                    {post.tags.map((tag) => (
                      <span key={tag} style={{ fontSize: 10, color: "#999", border: "1px solid #e0e0e0", borderRadius: 999, padding: "2px 8px" }}>{tag}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Link href={`/posts/${post.slug}`} style={{ padding: "6px 14px", fontSize: 12, color: "#666", border: "1px solid #e0e0e0", borderRadius: 6, textDecoration: "none" }}>보기</Link>
                  <Link href={`/admin/posts/${encodeURIComponent(post.slug)}/edit`} style={{ padding: "6px 14px", fontSize: 12, color: "#2563eb", border: "1px solid #bfdbfe", borderRadius: 6, textDecoration: "none", background: "#eff6ff" }}>수정</Link>
                  <a
                    href={`/api/crosspost?slug=${encodeURIComponent(post.slug)}&platform=naver`}
                    download
                    style={{ padding: "6px 14px", fontSize: 12, color: "#16a34a", border: "1px solid #bbf7d0", borderRadius: 6, textDecoration: "none", background: "#f0fdf4" }}
                  >네이버</a>
                  <a
                    href={`/api/crosspost?slug=${encodeURIComponent(post.slug)}&platform=tistory`}
                    download
                    style={{ padding: "6px 14px", fontSize: 12, color: "#9333ea", border: "1px solid #e9d5ff", borderRadius: 6, textDecoration: "none", background: "#faf5ff" }}
                  >티스토리</a>
                  <button
                    onClick={() => handleDelete(post.slug, post.title)}
                    disabled={deleting === post.slug}
                    style={{ padding: "6px 14px", fontSize: 12, color: deleting === post.slug ? "#ccc" : "#e53e3e", border: "1px solid", borderColor: deleting === post.slug ? "#eee" : "#fecaca", borderRadius: 6, background: "transparent", cursor: deleting === post.slug ? "not-allowed" : "pointer" }}
                  >
                    {deleting === post.slug ? "삭제 중..." : "삭제"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
