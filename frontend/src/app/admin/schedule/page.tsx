"use client";

import { useState, useEffect, useCallback } from "react";
import TopBar from "@/components/admin/TopBar";
import { useToast, Toasts } from "@/components/admin/Toast";
import { adminFetch } from "@/lib/adminFetch";

interface ScheduledItem {
  slug: string;
  title: string;
  publishAt: string;
  mode: "datetime" | "queue";
  createdAt: string;
}

interface QueueSettings {
  queueInterval: number;
  defaultPublishHour: number;
}

function formatDate(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleString("ko-KR", {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function SchedulePage() {
  const [items, setItems] = useState<ScheduledItem[]>([]);
  const [settings, setSettings] = useState<QueueSettings>({ queueInterval: 24, defaultPublishHour: 9 });
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [processResult, setProcessResult] = useState<{ published: string[]; remaining: number } | null>(null);
  const [cancellingSlug, setCancellingSlug] = useState<string | null>(null);
  const { toasts, toast } = useToast();

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch("/api/schedule");
      if (res.ok) {
        const data = await res.json();
        setItems(data.scheduled || []);
        setSettings(data.settings || { queueInterval: 24, defaultPublishHour: 9 });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleCancel = async (slug: string) => {
    if (!confirm(`"${slug}" 예약을 취소하시겠습니까?`)) return;
    setCancellingSlug(slug);
    try {
      const res = await fetch(`/api/schedule/${encodeURIComponent(slug)}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.slug !== slug));
        toast("예약이 취소되었습니다.", "success");
      } else {
        const data = await res.json();
        toast(data.error || "취소 실패", "error");
      }
    } finally {
      setCancellingSlug(null);
    }
  };

  const handlePublishNow = async (item: ScheduledItem) => {
    if (!confirm(`"${item.title}" 글을 즉시 발행하시겠습니까?`)) return;
    try {
      const res = await fetch(`/api/schedule/${encodeURIComponent(item.slug)}`, { method: "POST" });
      if (res.ok) {
        setItems((prev) => prev.filter((i) => i.slug !== item.slug));
        toast("즉시 발행되었습니다.", "success");
      } else {
        const data = await res.json();
        toast(data.error || "발행 실패", "error");
      }
    } catch {
      toast("발행 실패. 네트워크를 확인하세요.", "error");
    }
  };

  const handleProcess = async () => {
    setProcessing(true);
    setProcessResult(null);
    try {
      const res = await adminFetch("/api/schedule/process");
      if (res.ok) {
        const data = await res.json();
        setProcessResult(data);
        await loadSchedule();
      } else {
        toast("처리 실패", "error");
      }
    } finally {
      setProcessing(false);
    }
  };

  const sortedItems = [...items].sort(
    (a, b) => new Date(a.publishAt).getTime() - new Date(b.publishAt).getTime()
  );

  return (
    <>
      <Toasts toasts={toasts} />
      <TopBar title="예약 현황" />

      <div style={{ paddingTop: 88, padding: "88px 32px 48px", maxWidth: 800, margin: "0 auto" }}>
        {/* Settings */}
        <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", padding: 24, marginBottom: 24 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16 }}>대기열 설정</h3>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13, color: "#666" }}>대기열 간격:</span>
              <strong style={{ fontSize: 14 }}>{settings.queueInterval}시간</strong>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13, color: "#666" }}>기본 발행 시각:</span>
              <strong style={{ fontSize: 14 }}>오전 {settings.defaultPublishHour}시</strong>
            </div>
          </div>
        </section>

        {/* Schedule List */}
        <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", overflow: "hidden", marginBottom: 24 }}>
          <div style={{ padding: "20px 24px", borderBottom: "1px solid #e8e8e8", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>schedule</span>
              예약 목록
              <span style={{ fontSize: 12, fontWeight: 600, color: "#999", background: "#f0f0f0", padding: "2px 8px", borderRadius: 99 }}>
                {items.length}건
              </span>
            </h3>
            <button
              onClick={loadSchedule}
              style={{ padding: "6px 12px", fontSize: 12, fontWeight: 600, color: "#999", background: "#f0f0f0", border: "none", borderRadius: 6, cursor: "pointer" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 14, verticalAlign: "middle" }}>refresh</span> 새로고침
            </button>
          </div>

          {loading ? (
            <div style={{ padding: 40, textAlign: "center", color: "#999", fontSize: 14 }}>로딩 중...</div>
          ) : sortedItems.length === 0 ? (
            <div style={{ padding: 48, textAlign: "center" }}>
              <span className="material-symbols-outlined" style={{ fontSize: 48, color: "#ddd", display: "block", marginBottom: 12 }}>event_busy</span>
              <p style={{ fontSize: 14, color: "#999" }}>예약된 글이 없습니다.</p>
              <p style={{ fontSize: 12, color: "#ccc", marginTop: 4 }}>글 생성 시 날짜 예약 또는 대기열 추가를 선택하세요.</p>
            </div>
          ) : (
            <div>
              {sortedItems.map((item, i) => (
                <div
                  key={item.slug}
                  style={{
                    padding: "20px 24px",
                    borderBottom: i < sortedItems.length - 1 ? "1px solid #f0f0f0" : "none",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 16,
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: 22, color: item.mode === "datetime" ? "#4647d3" : "#22c55e", marginTop: 2, flexShrink: 0 }}
                  >
                    {item.mode === "datetime" ? "calendar_today" : "list"}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 4 }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: "#666", display: "flex", gap: 12, flexWrap: "wrap" }}>
                      <span>
                        <strong style={{ color: item.mode === "datetime" ? "#4647d3" : "#22c55e" }}>
                          {item.mode === "datetime" ? "날짜 예약" : "대기열"}
                        </strong>
                      </span>
                      <span>발행 예정: <strong>{formatDate(item.publishAt)}</strong></span>
                      <span style={{ color: "#bbb" }}>slug: {item.slug}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button
                      onClick={() => handlePublishNow(item)}
                      style={{ padding: "6px 12px", fontSize: 12, fontWeight: 600, color: "#1a1a1a", background: "#f0f0f0", border: "none", borderRadius: 6, cursor: "pointer" }}
                    >
                      즉시 발행
                    </button>
                    <button
                      onClick={() => handleCancel(item.slug)}
                      disabled={cancellingSlug === item.slug}
                      style={{ padding: "6px 12px", fontSize: 12, fontWeight: 600, color: "#dc2626", background: "#fef2f2", border: "none", borderRadius: 6, cursor: "pointer" }}
                    >
                      {cancellingSlug === item.slug ? "취소 중..." : "취소"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Manual Process */}
        <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", padding: 24 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16 }}>수동 처리</h3>
          <p style={{ fontSize: 13, color: "#666", marginBottom: 16 }}>
            발행 예정 시간이 지난 글을 즉시 처리합니다. (Cron이 매일 09:00 KST에 자동 실행됩니다)
          </p>
          <button
            onClick={handleProcess}
            disabled={processing}
            style={{
              padding: "12px 24px",
              background: processing ? "#ccc" : "#1a1a1a",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontWeight: 700,
              fontSize: 13,
              cursor: processing ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>play_arrow</span>
            {processing ? "처리 중..." : "예약 처리 실행"}
          </button>

          {processResult && (
            <div style={{ marginTop: 16, padding: 16, background: processResult.published.length > 0 ? "#f0fdf4" : "#f8f8f8", borderRadius: 8, border: `1px solid ${processResult.published.length > 0 ? "#bbf7d0" : "#e8e8e8"}` }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: processResult.published.length > 0 ? "#16a34a" : "#666", marginBottom: 4 }}>
                처리 완료: {processResult.published.length}건 발행, 대기 {processResult.remaining}건 남음
              </p>
              {processResult.published.length > 0 && (
                <p style={{ fontSize: 12, color: "#666" }}>발행됨: {processResult.published.join(", ")}</p>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
