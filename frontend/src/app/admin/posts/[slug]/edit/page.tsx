"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import TopBar from "@/components/admin/TopBar";
import PostEditor from "@/components/admin/PostEditor";
import { useToast, Toasts } from "@/components/admin/Toast";

export default function EditPostPage() {
  const params = useParams();
  const router = useRouter();
  const slug = decodeURIComponent(params.slug as string);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [date, setDate] = useState("");
  const [aiFeatures, setAiFeatures] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { toasts, toast } = useToast();

  useEffect(() => {
    fetch(`/api/posts/${encodeURIComponent(slug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          toast(data.error, "error");
          router.push("/admin/posts");
          return;
        }
        setTitle(data.title);
        setContent(data.content);
        setTags(data.tags || []);
        setDate(data.date || "");
        setAiFeatures(data.aiFeatures || []);
      })
      .catch(() => toast("글을 불러올 수 없습니다.", "error"))
      .finally(() => setLoading(false));
  }, [slug, router]);

  const charCount = content.replace(/\n/g, "").replace(/ /g, "").replace(/#/g, "").length;

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, tags, date, aiFeatures }),
      });
      if (res.ok) {
        setSaved(true);
        toast("저장되었습니다.", "success");
        setTimeout(() => setSaved(false), 3000);
      } else {
        const data = await res.json();
        toast(data.error || "저장 실패", "error");
      }
    } catch {
      toast("저장 실패. 네트워크를 확인하세요.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = () => {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) {
      setTags([...tags, t]);
    }
    setTagInput("");
  };

  if (loading) {
    return (
      <>
        <TopBar title="글 수정" />
        <div style={{ paddingTop: 88, padding: "88px 32px", maxWidth: 900, margin: "0 auto" }}>
          <p style={{ color: "#999" }}>불러오는 중...</p>
        </div>
      </>
    );
  }

  return (
    <>
      <Toasts toasts={toasts} />
      <TopBar title="글 수정" />

      <div style={{ paddingTop: 88, padding: "88px 32px 48px", maxWidth: 900, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 280px", gap: 24 }}>
        {/* Editor */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Title */}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: "14px 18px", fontSize: 20, fontWeight: 800, border: "1px solid #e8e8e8", borderRadius: 10, outline: "none", background: "#fff" }}
            placeholder="제목"
          />

          {/* Content - PostEditor */}
          <PostEditor
            value={content}
            onChange={setContent}
            slug={slug}
            placeholder="마크다운 본문..."
            minHeight={500}
          />

          {/* Bottom Bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{
              fontSize: 13, fontWeight: 700,
              color: charCount < 1000 ? "#dc2626" : charCount > 2000 ? "#d97706" : "#22c55e",
            }}>
              {charCount.toLocaleString()}자
              {charCount < 1000 && " (1,000자 미달)"}
              {charCount >= 1000 && charCount <= 2000 && " (적정)"}
              {charCount > 2000 && " (초과)"}
            </span>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => router.push("/admin/posts")}
                style={{ padding: "10px 20px", background: "#f0f0f0", color: "#666", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                취소
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                style={{ padding: "10px 24px", background: saving ? "#999" : "#1a1a1a", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}
              >
                {saving ? "저장 중..." : "저장"}
              </button>
              {saved && <span style={{ fontSize: 13, color: "#22c55e", fontWeight: 600, alignSelf: "center" }}>저장됨!</span>}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Date */}
          <section style={{ background: "#fff", padding: 20, borderRadius: 10, border: "1px solid #e8e8e8" }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase" as const, letterSpacing: "0.1em", display: "block", marginBottom: 8 }}>날짜</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", border: "1px solid #e8e8e8", borderRadius: 6, fontSize: 13, outline: "none" }}
            />
          </section>

          {/* Tags */}
          <section style={{ background: "#fff", padding: 20, borderRadius: 10, border: "1px solid #e8e8e8" }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase" as const, letterSpacing: "0.1em", display: "block", marginBottom: 8 }}>태그</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {tags.map((tag) => (
                <span
                  key={tag}
                  onClick={() => setTags(tags.filter((t) => t !== tag))}
                  style={{ fontSize: 11, background: "#f0f0f0", padding: "4px 10px", borderRadius: 99, cursor: "pointer", color: "#666" }}
                >
                  {tag} &times;
                </span>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddTag())}
                placeholder="태그 추가"
                style={{ flex: 1, padding: "6px 10px", border: "1px solid #e8e8e8", borderRadius: 6, fontSize: 12, outline: "none" }}
              />
              <button onClick={handleAddTag} style={{ padding: "6px 12px", background: "#f0f0f0", border: "none", borderRadius: 6, fontSize: 12, cursor: "pointer" }}>+</button>
            </div>
          </section>

          {/* AI Features */}
          {aiFeatures.length > 0 && (
            <section style={{ background: "#fff", padding: 20, borderRadius: 10, border: "1px solid #e8e8e8" }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase" as const, letterSpacing: "0.1em", display: "block", marginBottom: 8 }}>AI 파악 기능</label>
              {aiFeatures.map((f, i) => (
                <p key={i} style={{ fontSize: 12, color: "#666", marginBottom: 4 }}>- {f}</p>
              ))}
            </section>
          )}

          {/* Link */}
          <a
            href={`/posts/${encodeURIComponent(slug)}`}
            target="_blank"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: 12, background: "#fff", border: "1px solid #e8e8e8", borderRadius: 10, fontSize: 13, color: "#666", textDecoration: "none" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>open_in_new</span>
            글 페이지 보기
          </a>
        </div>
      </div>
    </>
  );
}
