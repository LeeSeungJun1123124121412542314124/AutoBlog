import TopBar from "@/components/admin/TopBar";
import { getAllPosts } from "@/lib/posts";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default function AdminDashboard() {
  const posts = getAllPosts();
  const tagCount = new Set(posts.flatMap((p) => p.tags)).size;
  const avgLength = posts.length
    ? Math.round(posts.reduce((a, p) => a + p.charCount, 0) / posts.length)
    : 0;

  return (
    <>
      <TopBar title="대시보드" />
      <div style={{ paddingTop: 88, padding: "88px 32px 32px", maxWidth: 960, margin: "0 auto" }}>
        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 32 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>전체 글</p>
            <p style={{ fontSize: 36, fontWeight: 900, color: "#1a1a1a" }}>{posts.length}</p>
          </div>
          <div style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>전체 태그</p>
            <p style={{ fontSize: 36, fontWeight: 900, color: "#1a1a1a" }}>{tagCount}</p>
          </div>
          <div style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>평균 글자수</p>
            <p style={{ fontSize: 36, fontWeight: 900, color: "#1a1a1a" }}>{avgLength.toLocaleString()}</p>
          </div>
        </div>

        {/* Recent Posts */}
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8" }}>
          <div style={{ padding: "20px 24px", borderBottom: "1px solid #e8e8e8", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: 15, fontWeight: 800, color: "#1a1a1a" }}>최근 글</h3>
            <Link href="/admin/create" style={{ padding: "8px 16px", background: "#1a1a1a", color: "#fff", fontSize: 12, fontWeight: 700, borderRadius: 8, textDecoration: "none" }}>
              + 새 글 작성
            </Link>
          </div>
          {posts.length === 0 ? (
            <p style={{ padding: 32, textAlign: "center", color: "#999", fontSize: 14 }}>
              아직 글이 없습니다. 첫 글을 작성해보세요!
            </p>
          ) : (
            posts.slice(0, 5).map((post, i) => (
              <Link key={post.slug} href={`/posts/${post.slug}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px", borderTop: i > 0 ? "1px solid #f0f0f0" : "none", textDecoration: "none" }}>
                <div>
                  <p style={{ fontSize: 14, fontWeight: 600, color: "#1a1a1a" }}>{post.title}</p>
                  <p style={{ fontSize: 12, color: "#999", marginTop: 4 }}>{post.date} &middot; {post.charCount.toLocaleString()}자</p>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {post.tags.slice(0, 2).map((tag) => (
                    <span key={tag} style={{ fontSize: 10, color: "#999", border: "1px solid #e0e0e0", borderRadius: 999, padding: "3px 10px" }}>{tag}</span>
                  ))}
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </>
  );
}
