"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/admin/TopBar";
import Link from "next/link";
import { useToast, Toasts } from "@/components/admin/Toast";
import { adminFetch } from "@/lib/adminFetch";


interface AdminComment {
  slug: string;
  id: string;
  nickname: string;
  content: string;
  parentId: string | null;
  createdAt: string;
}

export default function AdminCommentsPage() {
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const { toasts, toast } = useToast();

  const fetchComments = async () => {
    try {
      const res = await adminFetch("/api/admin/comments");
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } catch {
      // silent fail
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, []);

  const handleDelete = async (slug: string, commentId: string, nickname: string) => {
    if (!confirm(`"${nickname}"님의 댓글을 삭제하시겠습니까?`)) return;

    setDeleting(commentId);
    try {
      const res = await adminFetch(
        `/api/admin/comments/${encodeURIComponent(slug)}/${commentId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setComments((prev) =>
          prev.filter((c) => c.id !== commentId && c.parentId !== commentId)
        );
        toast("댓글이 삭제되었습니다.", "success");
      } else {
        toast("삭제에 실패했습니다.", "error");
      }
    } catch {
      toast("네트워크 오류가 발생했습니다.", "error");
    } finally {
      setDeleting(null);
    }
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${year}.${month}.${day} ${hours}:${minutes}`;
  };

  const filtered = filter
    ? comments.filter(
        (c) =>
          c.nickname.toLowerCase().includes(filter.toLowerCase()) ||
          c.content.toLowerCase().includes(filter.toLowerCase()) ||
          c.slug.toLowerCase().includes(filter.toLowerCase())
      )
    : comments;

  return (
    <>
      <Toasts toasts={toasts} />
      <TopBar title="댓글 관리" />
      <div style={{ paddingTop: 88, padding: "88px 32px 32px", maxWidth: 960, margin: "0 auto" }}>
        {/* Stats + Search */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 24,
            gap: 16,
          }}
        >
          <p style={{ fontSize: 14, color: "#999", whiteSpace: "nowrap" }}>
            전체 {comments.length}개
            {filter && ` / 검색 결과 ${filtered.length}개`}
          </p>
          <input
            type="text"
            placeholder="닉네임, 내용, 글 slug로 검색..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{
              padding: "10px 14px",
              border: "1px solid #e8e8e8",
              borderRadius: 8,
              fontSize: 13,
              outline: "none",
              width: 280,
              fontFamily: "inherit",
            }}
          />
        </div>

        {/* Comment List */}
        <div
          style={{
            background: "#fff",
            borderRadius: 12,
            border: "1px solid #e8e8e8",
            overflow: "hidden",
          }}
        >
          {loading ? (
            <p style={{ padding: 48, textAlign: "center", color: "#999" }}>
              댓글을 불러오는 중...
            </p>
          ) : filtered.length === 0 ? (
            <p style={{ padding: 48, textAlign: "center", color: "#999" }}>
              {filter ? "검색 결과가 없습니다." : "댓글이 없습니다."}
            </p>
          ) : (
            filtered.map((comment, i) => (
              <div
                key={comment.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  padding: "18px 24px",
                  borderTop: i > 0 ? "1px solid #f0f0f0" : "none",
                  gap: 16,
                }}
              >
                {/* Left: Comment Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    {comment.parentId && (
                      <span
                        className="material-symbols-outlined"
                        style={{ fontSize: 14, color: "#ccc" }}
                      >
                        subdirectory_arrow_right
                      </span>
                    )}
                    <span style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a" }}>
                      {comment.nickname}
                    </span>
                    <span style={{ fontSize: 12, color: "#ccc" }}>|</span>
                    <Link
                      href={`/posts/${encodeURIComponent(comment.slug)}`}
                      style={{
                        fontSize: 12,
                        color: "#2563eb",
                        textDecoration: "none",
                      }}
                    >
                      {decodeURIComponent(comment.slug)}
                    </Link>
                    <span style={{ fontSize: 12, color: "#ccc" }}>|</span>
                    <span style={{ fontSize: 12, color: "#999" }}>
                      {formatDate(comment.createdAt)}
                    </span>
                  </div>
                  <p
                    style={{
                      fontSize: 13,
                      color: "#666",
                      lineHeight: 1.6,
                      margin: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {comment.content}
                  </p>
                </div>

                {/* Right: Delete */}
                <button
                  onClick={() =>
                    handleDelete(comment.slug, comment.id, comment.nickname)
                  }
                  disabled={deleting === comment.id}
                  style={{
                    padding: "6px 14px",
                    fontSize: 12,
                    color: deleting === comment.id ? "#ccc" : "#e53e3e",
                    border: "1px solid",
                    borderColor: deleting === comment.id ? "#eee" : "#fecaca",
                    borderRadius: 6,
                    background: "transparent",
                    cursor: deleting === comment.id ? "not-allowed" : "pointer",
                    whiteSpace: "nowrap",
                    fontFamily: "inherit",
                    flexShrink: 0,
                  }}
                >
                  {deleting === comment.id ? "삭제 중..." : "삭제"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
