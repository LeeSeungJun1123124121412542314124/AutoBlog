"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/admin/TopBar";
import { useToast, Toasts } from "@/components/admin/Toast";
import { adminFetch } from "@/lib/adminFetch";

interface Settings {
  blogName: string;
  blogDescription: string;
  blogSubtitle: string;
  defaultCharCount: number;
  claudeApiKey: string;
  backendUrl: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saving, setSaving] = useState<"api" | "blog" | null>(null);
  const { toasts, toast } = useToast();

  useEffect(() => {
    adminFetch("/api/settings")
      .then((res) => res.json())
      .then((data) => setSettings(data))
      .catch(() => {});
  }, []);

  const handleSave = async (section: "api" | "blog") => {
    if (!settings) return;
    setSaving(section);
    try {
      const res = await adminFetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast("저장되었습니다.", "success");
      } else {
        toast("저장에 실패했습니다.", "error");
      }
    } catch {
      toast("네트워크 오류가 발생했습니다.", "error");
    }
    setSaving(null);
  };

  if (!settings) {
    return (
      <>
        <TopBar title="설정" />
        <div style={{ paddingTop: 88, padding: "88px 32px 32px", maxWidth: 640, margin: "0 auto" }}>
          <p style={{ color: "#999" }}>불러오는 중...</p>
        </div>
      </>
    );
  }

  const inputStyle = { width: "100%", padding: "10px 14px", border: "1px solid #e8e8e8", borderRadius: 8, fontSize: 13, outline: "none", fontFamily: "inherit" };
  const labelStyle = { display: "block" as const, fontSize: 13, fontWeight: 600, color: "#666", marginBottom: 6 };

  return (
    <>
      <Toasts toasts={toasts} />
      <TopBar title="설정" />
      <div style={{ paddingTop: 88, padding: "88px 32px 32px", maxWidth: 640, margin: "0 auto" }}>
        {/* API Settings */}
        <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", padding: 32, marginBottom: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20 }}>API 설정</h3>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Claude API 키</label>
            <input
              type="password"
              placeholder="sk-..."
              value={settings.claudeApiKey}
              onChange={(e) => setSettings({ ...settings, claudeApiKey: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>백엔드 URL</label>
            <input
              type="text"
              placeholder="http://localhost:8000"
              value={settings.backendUrl}
              onChange={(e) => setSettings({ ...settings, backendUrl: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={() => handleSave("api")}
              disabled={saving === "api"}
              style={{ padding: "10px 24px", background: "#1a1a1a", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: saving === "api" ? "not-allowed" : "pointer", opacity: saving === "api" ? 0.6 : 1 }}
            >
              {saving === "api" ? "저장 중..." : "저장"}
            </button>
          </div>
        </section>

        {/* Blog Settings */}
        <section style={{ background: "#fff", borderRadius: 12, border: "1px solid #e8e8e8", padding: 32 }}>
          <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20 }}>블로그 설정</h3>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>블로그 이름</label>
            <input
              type="text"
              value={settings.blogName}
              onChange={(e) => setSettings({ ...settings, blogName: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>블로그 설명</label>
            <input
              type="text"
              value={settings.blogDescription}
              onChange={(e) => setSettings({ ...settings, blogDescription: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>블로그 소개글</label>
            <input
              type="text"
              value={settings.blogSubtitle}
              onChange={(e) => setSettings({ ...settings, blogSubtitle: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>기본 글 분량 (자)</label>
            <input
              type="number"
              value={settings.defaultCharCount}
              onChange={(e) => setSettings({ ...settings, defaultCharCount: Number(e.target.value) })}
              style={inputStyle}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={() => handleSave("blog")}
              disabled={saving === "blog"}
              style={{ padding: "10px 24px", background: "#1a1a1a", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: saving === "blog" ? "not-allowed" : "pointer", opacity: saving === "blog" ? 0.6 : 1 }}
            >
              {saving === "blog" ? "저장 중..." : "저장"}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
