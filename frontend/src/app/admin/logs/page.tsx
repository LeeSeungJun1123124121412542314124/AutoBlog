"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/admin/TopBar";
import { adminFetch } from "@/lib/adminFetch";

interface LogEntry {
  timestamp: string;
  level: "info" | "error" | "warn";
  source: string;
  message: string;
  detail?: string;
}

const LEVEL_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  error: { bg: "#fef2f2", color: "#dc2626", label: "ERROR" },
  warn: { bg: "#fffbeb", color: "#d97706", label: "WARN" },
  info: { bg: "#f0f9ff", color: "#2563eb", label: "INFO" },
};

export default function LogsPage() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const fetchLogs = async () => {
    try {
      const params = filter !== "all" ? `?level=${filter}` : "";
      const res = await adminFetch(`/api/logs${params}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filter]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, filter]);

  const formatTime = (ts: string) => {
    try {
      const d = new Date(ts);
      return d.toLocaleString("ko-KR", { hour12: false });
    } catch {
      return ts;
    }
  };

  const errorCount = logs.filter((l) => l.level === "error").length;
  const warnCount = logs.filter((l) => l.level === "warn").length;

  return (
    <>
      <TopBar title="로그" />

      <div style={{ paddingTop: 88, padding: "88px 32px 48px", maxWidth: 900, margin: "0 auto" }}>
        {/* Summary */}
        <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
          <div style={{ flex: 1, padding: 20, background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#1a1a1a" }}>{logs.length}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#999", marginTop: 4 }}>전체 로그</div>
          </div>
          <div style={{ flex: 1, padding: 20, background: errorCount > 0 ? "#fef2f2" : "#fff", borderRadius: 12, border: `1px solid ${errorCount > 0 ? "#fecaca" : "#e8e8e8"}`, textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 900, color: errorCount > 0 ? "#dc2626" : "#1a1a1a" }}>{errorCount}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#999", marginTop: 4 }}>에러</div>
          </div>
          <div style={{ flex: 1, padding: 20, background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 900, color: warnCount > 0 ? "#d97706" : "#1a1a1a" }}>{warnCount}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#999", marginTop: 4 }}>경고</div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {["all", "error", "warn", "info"].map((level) => (
              <button
                key={level}
                onClick={() => setFilter(level)}
                style={{
                  padding: "6px 14px", borderRadius: 6, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600,
                  background: filter === level ? "#1a1a1a" : "#f0f0f0",
                  color: filter === level ? "#fff" : "#666",
                }}
              >
                {level === "all" ? "전체" : level.toUpperCase()}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label
              onClick={() => setAutoRefresh(!autoRefresh)}
              style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12, color: "#666" }}
            >
              <div style={{ width: 32, height: 18, borderRadius: 9, background: autoRefresh ? "#22c55e" : "#ddd", position: "relative", transition: "background 0.2s" }}>
                <div style={{ width: 14, height: 14, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, transition: "left 0.2s", left: autoRefresh ? 16 : 2, boxShadow: "0 1px 2px rgba(0,0,0,0.2)" }} />
              </div>
              자동 갱신
            </label>
            <button
              onClick={fetchLogs}
              style={{ padding: "6px 12px", borderRadius: 6, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, background: "#f0f0f0", color: "#666" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 14, verticalAlign: "middle" }}>refresh</span>
            </button>
          </div>
        </div>

        {/* Log List */}
        <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", overflow: "hidden" }}>
          {loading ? (
            <p style={{ padding: 32, textAlign: "center", color: "#999", fontSize: 13 }}>로딩 중...</p>
          ) : logs.length === 0 ? (
            <div style={{ padding: 48, textAlign: "center", color: "#999" }}>
              <span className="material-symbols-outlined" style={{ fontSize: 48, color: "#ddd", display: "block", marginBottom: 12 }}>receipt_long</span>
              <p style={{ fontSize: 13 }}>로그가 없습니다</p>
              <p style={{ fontSize: 11, marginTop: 4 }}>글을 생성하면 로그가 기록됩니다</p>
            </div>
          ) : (
            logs.map((log, i) => {
              const style = LEVEL_STYLE[log.level] || LEVEL_STYLE.info;
              const isExpanded = expandedIdx === i;

              return (
                <div
                  key={i}
                  onClick={() => setExpandedIdx(isExpanded ? null : i)}
                  style={{
                    padding: "12px 20px",
                    borderBottom: "1px solid #f0f0f0",
                    cursor: log.detail ? "pointer" : "default",
                    background: isExpanded ? "#fafafa" : "transparent",
                    transition: "background 0.15s",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{
                      fontSize: 10, fontWeight: 800, padding: "2px 6px", borderRadius: 4,
                      background: style.bg, color: style.color, flexShrink: 0,
                    }}>
                      {style.label}
                    </span>
                    <span style={{ fontSize: 11, color: "#999", flexShrink: 0, fontFamily: "monospace" }}>
                      {formatTime(log.timestamp)}
                    </span>
                    <span style={{ fontSize: 10, color: "#bbb", flexShrink: 0 }}>
                      [{log.source}]
                    </span>
                    <span style={{ fontSize: 13, color: "#333", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {log.message}
                    </span>
                    {log.detail && (
                      <span className="material-symbols-outlined" style={{ fontSize: 16, color: "#ccc", flexShrink: 0 }}>
                        {isExpanded ? "expand_less" : "expand_more"}
                      </span>
                    )}
                  </div>
                  {isExpanded && log.detail && (
                    <pre style={{
                      marginTop: 10, padding: 12, background: "#1e1e2e", color: "#f8f8f2", borderRadius: 8,
                      fontSize: 11, fontFamily: "monospace", whiteSpace: "pre-wrap", wordBreak: "break-all",
                      maxHeight: 300, overflowY: "auto",
                    }}>
                      {log.detail}
                    </pre>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </>
  );
}
