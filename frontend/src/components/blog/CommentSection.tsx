"use client";

import { useState, useEffect, useCallback } from "react";

interface PublicComment {
  id: string;
  nickname: string;
  content: string;
  parentId: string | null;
  createdAt: string;
}

interface CommentSectionProps {
  slug: string;
}

// ── Main Component ──

export default function CommentSection({ slug }: CommentSectionProps) {
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchComments = useCallback(async () => {
    try {
      const res = await fetch(`/api/comments/${encodeURIComponent(slug)}`);
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } catch {
      // silent fail
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const topLevel = comments.filter((c) => c.parentId === null);
  const getReplies = (parentId: string) =>
    comments.filter((c) => c.parentId === parentId);

  const totalCount = comments.length;

  return (
    <div style={{ marginTop: 48, borderTop: "1px solid #e8e8e8", paddingTop: 40 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 32 }}>
        <span
          className="material-symbols-outlined"
          style={{ fontSize: 22, color: "#1a1a1a" }}
        >
          chat_bubble_outline
        </span>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: "#1a1a1a", margin: 0 }}>
          Comments
        </h2>
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: "#999",
            background: "#f0f0f0",
            borderRadius: 999,
            padding: "2px 10px",
          }}
        >
          {totalCount}
        </span>
      </div>

      {/* Write Form */}
      <CommentForm slug={slug} onSuccess={fetchComments} />

      {/* List */}
      {loading ? (
        <p style={{ fontSize: 14, color: "#999", textAlign: "center", padding: 32 }}>
          댓글을 불러오는 중...
        </p>
      ) : topLevel.length === 0 ? (
        <p style={{ fontSize: 14, color: "#999", textAlign: "center", padding: 32 }}>
          아직 댓글이 없습니다. 첫 번째 댓글을 남겨보세요.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {topLevel.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              replies={getReplies(comment.id)}
              slug={slug}
              onDelete={fetchComments}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Comment Form ──

function CommentForm({
  slug,
  parentId,
  onSuccess,
  onCancel,
}: {
  slug: string;
  parentId?: string;
  onSuccess: () => void;
  onCancel?: () => void;
}) {
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    setError("");
    if (!nickname.trim()) {
      setError("닉네임을 입력해주세요.");
      return;
    }
    if (!/^\d{4}$/.test(password)) {
      setError("비밀번호는 숫자 4자리로 입력해주세요.");
      return;
    }
    if (!content.trim()) {
      setError("댓글 내용을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/comments/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim(),
          password,
          content: content.trim(),
          parentId: parentId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "댓글 등록에 실패했습니다.");
        return;
      }

      setNickname("");
      setPassword("");
      setContent("");
      onSuccess();
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        border: "1px solid #e8e8e8",
        borderRadius: 8,
        padding: 20,
        marginBottom: parentId ? 0 : 24,
        background: parentId ? "#fafafa" : "#fff",
      }}
    >
      {parentId && (
        <div style={{ fontSize: 13, fontWeight: 700, color: "#666", marginBottom: 12 }}>
          답글 작성
        </div>
      )}

      <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <input
            type="text"
            placeholder="닉네임"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={20}
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid #e8e8e8",
              borderRadius: 6,
              fontSize: 13,
              outline: "none",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
        </div>
        <div style={{ width: 120 }}>
          <input
            type="password"
            placeholder="비밀번호 (4자리)"
            value={password}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, "").slice(0, 4);
              setPassword(val);
            }}
            maxLength={4}
            inputMode="numeric"
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid #e8e8e8",
              borderRadius: 6,
              fontSize: 13,
              outline: "none",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
        </div>
      </div>

      <textarea
        placeholder={parentId ? "답글을 작성해주세요..." : "댓글을 작성해주세요..."}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        maxLength={500}
        rows={parentId ? 2 : 3}
        style={{
          width: "100%",
          padding: "10px 12px",
          border: "1px solid #e8e8e8",
          borderRadius: 6,
          fontSize: 14,
          outline: "none",
          fontFamily: "inherit",
          resize: "vertical",
          lineHeight: 1.6,
          boxSizing: "border-box",
        }}
      />

      {error && (
        <p style={{ fontSize: 12, color: "#e53e3e", marginTop: 8, marginBottom: 0 }}>
          {error}
        </p>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
        {onCancel && (
          <button
            onClick={onCancel}
            style={{
              padding: "8px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: "#666",
              border: "1px solid #e8e8e8",
              borderRadius: 6,
              background: "#fff",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            취소
          </button>
        )}
        <button
          onClick={handleSubmit}
          disabled={submitting}
          style={{
            padding: "8px 20px",
            fontSize: 13,
            fontWeight: 700,
            color: "#fff",
            border: "none",
            borderRadius: 6,
            background: submitting ? "#999" : "#1a1a1a",
            cursor: submitting ? "not-allowed" : "pointer",
            fontFamily: "inherit",
          }}
        >
          {submitting ? "등록 중..." : parentId ? "답글 등록" : "댓글 등록"}
        </button>
      </div>
    </div>
  );
}

// ── Comment Item ──

function CommentItem({
  comment,
  replies,
  slug,
  onDelete,
  isReply = false,
}: {
  comment: PublicComment;
  replies?: PublicComment[];
  slug: string;
  onDelete: () => void;
  isReply?: boolean;
}) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${year}.${month}.${day} ${hours}:${minutes}`;
  };

  const handleDelete = async () => {
    if (!/^\d{4}$/.test(deletePassword)) {
      setDeleteError("비밀번호는 숫자 4자리입니다.");
      return;
    }

    setDeleting(true);
    setDeleteError("");

    try {
      const res = await fetch(
        `/api/comments/${encodeURIComponent(slug)}/${comment.id}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: deletePassword }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || "삭제에 실패했습니다.");
        return;
      }

      setShowDeleteModal(false);
      setDeletePassword("");
      onDelete();
    } catch {
      setDeleteError("네트워크 오류가 발생했습니다.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      style={{
        padding: isReply ? "16px 0 16px 0" : "20px 0",
        borderBottom: isReply ? "none" : "1px solid #f0f0f0",
      }}
    >
      {/* Comment Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div
          style={{
            width: isReply ? 28 : 32,
            height: isReply ? 28 : 32,
            borderRadius: "50%",
            background: "#f0f0f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{ fontSize: isReply ? 14 : 16, color: "#bbb" }}
          >
            person
          </span>
        </div>
        <div>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a" }}>
            {comment.nickname}
          </span>
          <span style={{ fontSize: 12, color: "#bbb", marginLeft: 8 }}>
            {formatDate(comment.createdAt)}
          </span>
        </div>
      </div>

      {/* Comment Content */}
      <div
        style={{
          fontSize: 14,
          color: "#444",
          lineHeight: 1.7,
          marginLeft: isReply ? 36 : 40,
          marginBottom: 8,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {comment.content}
      </div>

      {/* Actions */}
      <div style={{ marginLeft: isReply ? 36 : 40, display: "flex", gap: 12 }}>
        {!isReply && (
          <button
            onClick={() => setShowReplyForm(!showReplyForm)}
            style={{
              fontSize: 12,
              color: "#999",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              fontFamily: "inherit",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
              reply
            </span>
            답글
          </button>
        )}
        <button
          onClick={() => setShowDeleteModal(!showDeleteModal)}
          style={{
            fontSize: 12,
            color: "#ccc",
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
            fontFamily: "inherit",
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
            delete_outline
          </span>
          삭제
        </button>
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <div
          style={{
            marginLeft: isReply ? 36 : 40,
            marginTop: 12,
            padding: 16,
            border: "1px solid #e8e8e8",
            borderRadius: 8,
            background: "#fafafa",
          }}
        >
          <p style={{ fontSize: 13, color: "#666", marginBottom: 8 }}>
            삭제하려면 비밀번호를 입력해주세요.
          </p>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="password"
              placeholder="비밀번호 (4자리)"
              value={deletePassword}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                setDeletePassword(val);
              }}
              maxLength={4}
              inputMode="numeric"
              onKeyDown={(e) => e.key === "Enter" && handleDelete()}
              style={{
                padding: "8px 12px",
                border: "1px solid #e8e8e8",
                borderRadius: 6,
                fontSize: 13,
                outline: "none",
                width: 140,
                fontFamily: "inherit",
              }}
            />
            <button
              onClick={handleDelete}
              disabled={deleting}
              style={{
                padding: "8px 14px",
                fontSize: 12,
                fontWeight: 700,
                color: "#fff",
                background: deleting ? "#ccc" : "#e53e3e",
                border: "none",
                borderRadius: 6,
                cursor: deleting ? "not-allowed" : "pointer",
                fontFamily: "inherit",
              }}
            >
              {deleting ? "삭제 중..." : "삭제"}
            </button>
            <button
              onClick={() => {
                setShowDeleteModal(false);
                setDeletePassword("");
                setDeleteError("");
              }}
              style={{
                padding: "8px 14px",
                fontSize: 12,
                color: "#666",
                background: "none",
                border: "1px solid #e8e8e8",
                borderRadius: 6,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              취소
            </button>
          </div>
          {deleteError && (
            <p style={{ fontSize: 12, color: "#e53e3e", marginTop: 6, marginBottom: 0 }}>
              {deleteError}
            </p>
          )}
        </div>
      )}

      {/* Reply Form */}
      {showReplyForm && (
        <div style={{ marginLeft: 40, marginTop: 12 }}>
          <CommentForm
            slug={slug}
            parentId={comment.id}
            onSuccess={() => {
              setShowReplyForm(false);
              onDelete(); // refresh
            }}
            onCancel={() => setShowReplyForm(false)}
          />
        </div>
      )}

      {/* Replies */}
      {replies && replies.length > 0 && (
        <div
          style={{
            marginLeft: 40,
            marginTop: 8,
            borderLeft: "2px solid #f0f0f0",
            paddingLeft: 16,
          }}
        >
          {replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              slug={slug}
              onDelete={onDelete}
              isReply
            />
          ))}
        </div>
      )}
    </div>
  );
}
