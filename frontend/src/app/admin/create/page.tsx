"use client";

import { useState, useEffect } from "react";
import TopBar from "@/components/admin/TopBar";
import MarkdownPreview from "@/components/admin/MarkdownPreview";
import { useToast, Toasts } from "@/components/admin/Toast";
import { adminFetch } from "@/lib/adminFetch";

type Platform = "blog" | "naver" | "tistory" | "all";
type InputMode = "memo" | "code";
type PublishMode = "immediate" | "datetime" | "queue";

interface MemoFolder {
  name: string;
  files: string[];
  memo: string;
  hasImages: boolean;
  fileCount: number;
}

const PLATFORMS = [
  { id: "blog" as Platform, icon: "language", label: "블로그" },
  { id: "naver" as Platform, icon: "edit_note", label: "네이버" },
  { id: "tistory" as Platform, icon: "article", label: "티스토리" },
  { id: "all" as Platform, icon: "select_all", label: "전체 발행" },
];

const PATTERNS = [
  { id: "", label: "자동 매칭" },
  { id: "tutorial", label: "튜토리얼" },
  { id: "program-intro", label: "프로그램 소개" },
  { id: "comparison", label: "비교 리뷰" },
  { id: "usage-guide", label: "사용 가이드" },
  { id: "update-notice", label: "업데이트 공지" },
];

export default function CreatePage() {
  const [inputMode, setInputMode] = useState<InputMode>("memo");
  const [code, setCode] = useState("");
  const [memo, setMemo] = useState("");
  const [platform, setPlatform] = useState<Platform>("blog");
  const [pattern, setPattern] = useState("");
  const [creativity, setCreativity] = useState(0.8);
  const [conciseness, setConciseness] = useState(0.5);
  const [includeEmoji, setIncludeEmoji] = useState(false);
  const [publishMode, setPublishMode] = useState<PublishMode>("immediate");
  const [scheduledDate, setScheduledDate] = useState("");
  const [nextQueueSlot, setNextQueueSlot] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [published, setPublished] = useState<{ slug: string; scheduled?: boolean; publishAt?: string } | null>(null);
  const [preview, setPreview] = useState<{
    title: string;
    content: string;
    aiFeatures: string[];
    charCount: number;
    tags?: string[];
    patternUsed?: string;
    fitnessScore?: number;
  } | null>(null);

  // Memo folders
  const [memoFolders, setMemoFolders] = useState<MemoFolder[]>([]);
  const [selectedMemo, setSelectedMemo] = useState<string>("");
  const [loadingMemos, setLoadingMemos] = useState(false);
  const { toasts, toast } = useToast();

  useEffect(() => {
    loadMemoFolders();
    loadNextQueueSlot();
  }, []);

  const loadNextQueueSlot = async () => {
    try {
      const res = await adminFetch("/api/schedule");
      if (res.ok) {
        const data = await res.json();
        setNextQueueSlot(data.nextQueueSlot || "");
      }
    } catch {
      // 무시
    }
  };

  const loadMemoFolders = async () => {
    setLoadingMemos(true);
    try {
      const res = await adminFetch("/api/memos");
      if (res.ok) {
        const data = await res.json();
        setMemoFolders(data.folders || []);
      }
    } catch {
      // 무시
    } finally {
      setLoadingMemos(false);
    }
  };

  const handleSelectMemo = (name: string) => {
    setSelectedMemo(name);
    const folder = memoFolders.find((f) => f.name === name);
    if (folder?.memo) {
      setMemo(folder.memo);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setPreview(null);
    try {
      const baseBody =
        inputMode === "memo" && selectedMemo
          ? { mode: "memo", programName: selectedMemo, pattern: pattern || undefined }
          : { mode: "code", code, memo, pattern: pattern || undefined };

      const body = {
        ...baseBody,
        creativity,
        conciseness,
        includeEmoji,
        platform,
      };

      const res = await adminFetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (res.ok && data.title) {
        setPreview(data);
      } else {
        toast(data.error || "생성 실패. 백엔드가 실행 중인지 확인하세요.", "error");
      }
    } catch {
      toast("생성 실패. 네트워크 연결을 확인하세요.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!preview) return;
    setIsPublishing(true);
    try {
      if (publishMode === "immediate") {
        const res = await adminFetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: preview.title,
            content: preview.content,
            tags: preview.tags || [],
            aiFeatures: preview.aiFeatures,
            charCount: preview.charCount,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setPublished({ slug: data.slug });
        } else {
          toast(data.error || "발행 실패", "error");
        }
      } else {
        const body: Record<string, unknown> = {
          title: preview.title,
          content: preview.content,
          tags: preview.tags || [],
          aiFeatures: preview.aiFeatures,
          charCount: preview.charCount,
          mode: publishMode,
        };
        if (publishMode === "datetime" && scheduledDate) {
          body.publishAt = new Date(scheduledDate).toISOString();
        }
        const res = await adminFetch("/api/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setPublished({ slug: data.slug, scheduled: true, publishAt: data.publishAt });
          loadNextQueueSlot();
        } else {
          toast(data.error || "예약 실패", "error");
        }
      }
    } catch {
      toast("요청 실패. 네트워크를 확인하세요.", "error");
    } finally {
      setIsPublishing(false);
    }
  };

  const canGenerate =
    inputMode === "memo" ? !!selectedMemo : !!(code || memo);

  return (
    <>
      <Toasts toasts={toasts} />
      <TopBar title="글 생성" />

      <div className="admin-create-layout" style={{ paddingTop: 88, padding: "88px 32px 48px", maxWidth: 1100, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 320px", gap: 32 }}>
        {/* Editor Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {/* Input Mode Tabs */}
          <div style={{ display: "flex", gap: 4, background: "#f0f0f0", borderRadius: 10, padding: 4 }}>
            <button
              onClick={() => setInputMode("memo")}
              style={{
                flex: 1, padding: "10px 0", borderRadius: 8, border: "none", cursor: "pointer",
                background: inputMode === "memo" ? "#fff" : "transparent",
                fontWeight: inputMode === "memo" ? 700 : 500,
                fontSize: 13, color: inputMode === "memo" ? "#1a1a1a" : "#999",
                boxShadow: inputMode === "memo" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16, verticalAlign: "middle", marginRight: 6 }}>folder_open</span>
              Memo 폴더에서
            </button>
            <button
              onClick={() => setInputMode("code")}
              style={{
                flex: 1, padding: "10px 0", borderRadius: 8, border: "none", cursor: "pointer",
                background: inputMode === "code" ? "#fff" : "transparent",
                fontWeight: inputMode === "code" ? 700 : 500,
                fontSize: 13, color: inputMode === "code" ? "#1a1a1a" : "#999",
                boxShadow: inputMode === "code" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16, verticalAlign: "middle", marginRight: 6 }}>code</span>
              직접 입력
            </button>
          </div>

          {/* Memo Folder Selector */}
          {inputMode === "memo" && (
            <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", overflow: "hidden" }}>
              <div style={{ padding: "16px 24px", borderBottom: "1px solid #e8e8e8", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: "#1a1a1a" }}>Memo 폴더 선택</h3>
                <button onClick={loadMemoFolders} style={{ padding: "6px 12px", fontSize: 12, fontWeight: 600, color: "#999", background: "#f0f0f0", border: "none", borderRadius: 6, cursor: "pointer" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14, verticalAlign: "middle" }}>refresh</span> 새로고침
                </button>
              </div>

              <div style={{ padding: 16, maxHeight: 400, overflowY: "auto" }}>
                {loadingMemos ? (
                  <p style={{ color: "#999", fontSize: 13, textAlign: "center", padding: 32 }}>로딩 중...</p>
                ) : memoFolders.length === 0 ? (
                  <div style={{ textAlign: "center", padding: 32, color: "#999" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 48, color: "#ddd", display: "block", marginBottom: 12 }}>folder_off</span>
                    <p style={{ fontSize: 13, marginBottom: 8 }}>memos/ 폴더가 비어 있습니다</p>
                    <p style={{ fontSize: 11 }}>wp-auto-blog/memos/프로그램명/ 에 파일을 넣어주세요</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {memoFolders.map((folder) => (
                      <button
                        key={folder.name}
                        onClick={() => handleSelectMemo(folder.name)}
                        style={{
                          display: "flex", alignItems: "center", gap: 16, padding: 16, borderRadius: 10,
                          border: selectedMemo === folder.name ? "2px solid #1a1a1a" : "1px solid #e8e8e8",
                          background: selectedMemo === folder.name ? "#f8f8f8" : "#fff",
                          cursor: "pointer", textAlign: "left", width: "100%",
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 28, color: selectedMemo === folder.name ? "#1a1a1a" : "#ccc" }}>folder</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a" }}>{folder.name}</div>
                          <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
                            {folder.fileCount}개 파일
                            {folder.hasImages && " + 이미지"}
                          </div>
                          {folder.memo && (
                            <div style={{ fontSize: 11, color: "#666", marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {folder.memo.slice(0, 80)}...
                            </div>
                          )}
                        </div>
                        {selectedMemo === folder.name && (
                          <span className="material-symbols-outlined" style={{ fontSize: 20, color: "#1a1a1a" }}>check_circle</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected memo info */}
              {selectedMemo && (
                <div style={{ padding: "12px 24px", background: "#f8f8f8", borderTop: "1px solid #e8e8e8", fontSize: 12, color: "#666" }}>
                  <strong>{selectedMemo}</strong> 선택됨 — 아래 버튼으로 글을 생성하세요
                </div>
              )}
            </section>
          )}

          {/* Code Editor (직접 입력 모드) */}
          {inputMode === "code" && (
            <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", overflow: "hidden" }}>
              <div style={{ padding: "16px 24px", borderBottom: "1px solid #e8e8e8", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: "#1a1a1a" }}>글 생성기</h3>
                <button
                  onClick={() => { setCode(""); setMemo(""); setPreview(null); }}
                  style={{ padding: "8px 16px", fontSize: 13, fontWeight: 600, color: "#999", background: "none", border: "none", cursor: "pointer", borderRadius: 8 }}
                >
                  초기화
                </button>
              </div>

              <div style={{ minHeight: 400, background: "#1e1e2e", padding: 24, fontFamily: "monospace", fontSize: 13, position: "relative" }}>
                <div style={{ position: "absolute", top: 16, left: 16, display: "flex", gap: 6 }}>
                  <div style={{ width: 12, height: 12, borderRadius: "50%", background: "#ff5f56" }} />
                  <div style={{ width: 12, height: 12, borderRadius: "50%", background: "#ffbd2e" }} />
                  <div style={{ width: 12, height: 12, borderRadius: "50%", background: "#27c93f" }} />
                </div>

                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  style={{ width: "100%", height: 300, marginTop: 32, background: "transparent", border: "none", color: "#f8f8f2", fontFamily: "monospace", fontSize: 13, resize: "none", outline: "none" }}
                  placeholder="// 코드를 붙여넣거나 프로젝트를 설명하세요..."
                />
              </div>
            </section>
          )}

          {/* Memo + Generate Button */}
          <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", padding: 20 }}>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              style={{ width: "100%", height: 60, background: "transparent", border: "none", fontSize: 14, resize: "none", outline: "none", color: "#333" }}
              placeholder="생성할 글에 대한 추가 설명을 입력하세요..."
            />
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
              <button
                onClick={handleGenerate}
                disabled={isGenerating || !canGenerate}
                style={{
                  padding: "12px 32px",
                  background: isGenerating || !canGenerate ? "#ccc" : "linear-gradient(135deg, #4647d3, #8126cf)",
                  color: "#fff", border: "none", borderRadius: 999, fontWeight: 800, fontSize: 14,
                  cursor: isGenerating || !canGenerate ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", gap: 8,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>bolt</span>
                {isGenerating ? "생성 중..." : "Claude로 생성"}
              </button>
            </div>
          </section>

          {/* Preview */}
          {preview && (
            <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", padding: 32 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>preview</span>
                  미리보기
                </h3>
                {preview.patternUsed && (
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#666", background: "#f0f0f0", padding: "4px 10px", borderRadius: 99 }}>
                    {preview.patternUsed} 패턴 | 적합도 {((preview.fitnessScore || 0) * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <h4 style={{ fontSize: 24, fontWeight: 900, marginBottom: 16 }}>{preview.title}</h4>
              <MarkdownPreview content={preview.content} />
              {preview.aiFeatures.length > 0 && (
                <div style={{ marginTop: 24, padding: 20, background: "#f8f8f8", borderRadius: 8 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>AI가 파악한 기능:</p>
                  {preview.aiFeatures.map((f, i) => (
                    <p key={i} style={{ fontSize: 13, color: "#666", marginBottom: 4 }}>- {f}</p>
                  ))}
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16 }}>
                <span style={{
                  fontSize: 13, fontWeight: 700,
                  color: preview.charCount < 1000 ? "#dc2626" : preview.charCount > 2200 ? "#dc2626" : preview.charCount > 2000 ? "#d97706" : "#22c55e",
                }}>
                  {preview.charCount.toLocaleString()}자
                  {preview.charCount < 1000 && " — 1,000자 미달!"}
                  {preview.charCount >= 1000 && preview.charCount <= 2000 && " — 적정"}
                  {preview.charCount > 2000 && preview.charCount <= 2200 && " — 약간 초과"}
                  {preview.charCount > 2200 && " — 2,000자 초과!"}
                </span>
                <div style={{ flex: 1, height: 6, background: "#f0f0f0", borderRadius: 3 }}>
                  <div style={{
                    height: 6, borderRadius: 3, transition: "width 0.3s",
                    width: `${Math.min((preview.charCount / 2000) * 100, 100)}%`,
                    background: preview.charCount > 2200 ? "#dc2626" : preview.charCount > 2000 ? "#d97706" : "#22c55e",
                  }} />
                </div>
              </div>

              {/* 발행 모드 선택 */}
              {!published && (
                <div style={{ marginTop: 20, padding: 20, background: "#f8f8f8", borderRadius: 10, border: "1px solid #e8e8e8" }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#999", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>발행 모드</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {/* 즉시 발행 */}
                    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="publishMode"
                        value="immediate"
                        checked={publishMode === "immediate"}
                        onChange={() => setPublishMode("immediate")}
                        style={{ accentColor: "#1a1a1a" }}
                      />
                      <span className="material-symbols-outlined" style={{ fontSize: 18, color: "#1a1a1a" }}>bolt</span>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>즉시 발행</span>
                    </label>

                    {/* 날짜 예약 */}
                    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", flexWrap: "wrap" }}>
                      <input
                        type="radio"
                        name="publishMode"
                        value="datetime"
                        checked={publishMode === "datetime"}
                        onChange={() => setPublishMode("datetime")}
                        style={{ accentColor: "#4647d3" }}
                      />
                      <span className="material-symbols-outlined" style={{ fontSize: 18, color: "#4647d3" }}>calendar_today</span>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>날짜 예약</span>
                      {publishMode === "datetime" && (
                        <input
                          type="datetime-local"
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          min={new Date().toISOString().slice(0, 16)}
                          style={{ marginLeft: 8, padding: "6px 10px", border: "1px solid #e8e8e8", borderRadius: 6, fontSize: 12, outline: "none", background: "#fff" }}
                        />
                      )}
                    </label>

                    {/* 대기열 추가 */}
                    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="publishMode"
                        value="queue"
                        checked={publishMode === "queue"}
                        onChange={() => setPublishMode("queue")}
                        style={{ accentColor: "#22c55e" }}
                      />
                      <span className="material-symbols-outlined" style={{ fontSize: 18, color: "#22c55e" }}>list</span>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>대기열 추가</span>
                      {publishMode === "queue" && nextQueueSlot && (
                        <span style={{ fontSize: 12, color: "#666", marginLeft: 8 }}>
                          → {new Date(nextQueueSlot).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })} 발행 예정
                        </span>
                      )}
                    </label>
                  </div>
                </div>
              )}

              {published ? (
                <div style={{ marginTop: 20, padding: 16, background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
                  {published.scheduled ? (
                    <>
                      <p style={{ fontSize: 14, fontWeight: 700, color: "#16a34a" }}>예약 완료!</p>
                      <p style={{ fontSize: 13, color: "#666", marginTop: 4 }}>
                        {published.publishAt && new Date(published.publishAt).toLocaleString("ko-KR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}에 발행됩니다.
                      </p>
                      <a href="/admin/schedule" style={{ fontSize: 13, color: "#2563eb", textDecoration: "underline", display: "inline-block", marginTop: 6 }}>
                        예약 현황 보기 →
                      </a>
                    </>
                  ) : (
                    <>
                      <p style={{ fontSize: 14, fontWeight: 700, color: "#16a34a" }}>발행 완료!</p>
                      <a href={`/posts/${published.slug}`} style={{ fontSize: 13, color: "#2563eb", textDecoration: "underline" }}>
                        글 보기 →
                      </a>
                    </>
                  )}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                  <button
                    onClick={handlePublish}
                    disabled={isPublishing || (publishMode === "datetime" && !scheduledDate)}
                    style={{ padding: "12px 24px", background: isPublishing || (publishMode === "datetime" && !scheduledDate) ? "#999" : "#1a1a1a", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: isPublishing || (publishMode === "datetime" && !scheduledDate) ? "not-allowed" : "pointer" }}
                  >
                    {isPublishing ? "처리 중..." : publishMode === "immediate" ? "발행" : "예약"}
                  </button>
                  <button onClick={() => { setPublished(null); handleGenerate(); }} style={{ padding: "12px 24px", background: "#f0f0f0", color: "#1a1a1a", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                    다시 생성
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Controls Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Platform Selector */}
          <section style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16 }}>발행 플랫폼</h4>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPlatform(p.id)}
                  style={{
                    padding: 16, borderRadius: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                    border: platform === p.id ? "2px solid #1a1a1a" : "1px solid #e8e8e8",
                    background: platform === p.id ? "#f8f8f8" : "#fff", cursor: "pointer",
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 22, color: platform === p.id ? "#1a1a1a" : "#bbb" }}>{p.icon}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: platform === p.id ? "#1a1a1a" : "#999" }}>{p.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Pattern Selector */}
          <section style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>글쓰기 패턴</h4>
            <select
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", border: "1px solid #e8e8e8", borderRadius: 8, fontSize: 13, outline: "none", cursor: "pointer", background: "#fff" }}
            >
              {PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </section>

          {/* Notes */}
          <section style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>참고 메모</h4>
            <textarea
              style={{ width: "100%", height: 100, padding: 12, border: "1px solid #e8e8e8", borderRadius: 8, fontSize: 13, resize: "none", outline: "none", fontFamily: "inherit" }}
              placeholder="링크, 참고자료, 간단한 메모를 입력하세요..."
            />
          </section>

          {/* Tuning */}
          <section style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e8e8e8" }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16 }}>글 설정</h4>

            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "#999", marginBottom: 8 }}>
                <span>창의성</span>
                <span style={{ color: "#1a1a1a" }}>{creativity >= 0.7 ? "높음" : creativity >= 0.4 ? "보통" : "낮음"} ({creativity})</span>
              </div>
              <input type="range" min="0.1" max="1.0" step="0.1" value={creativity} onChange={(e) => setCreativity(parseFloat(e.target.value))} style={{ width: "100%", accentColor: "#1a1a1a" }} />
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "#999", marginBottom: 8 }}>
                <span>글 길이</span>
                <span style={{ color: "#1a1a1a" }}>{conciseness >= 0.7 ? "길게" : conciseness >= 0.4 ? "보통" : "짧게"} ({conciseness})</span>
              </div>
              <input type="range" min="0.1" max="1.0" step="0.1" value={conciseness} onChange={(e) => setConciseness(parseFloat(e.target.value))} style={{ width: "100%", accentColor: "#1a1a1a" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label onClick={() => setIncludeEmoji(!includeEmoji)} style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "#f8f8f8", borderRadius: 8, cursor: "pointer" }}>
                <div style={{ width: 40, height: 22, borderRadius: 11, background: includeEmoji ? "#1a1a1a" : "#ddd", position: "relative", transition: "background 0.2s" }}>
                  <div style={{ width: 16, height: 16, borderRadius: "50%", background: "#fff", position: "absolute", top: 3, transition: "left 0.2s", left: includeEmoji ? 21 : 3, boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600 }}>이모지 포함</span>
              </label>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
