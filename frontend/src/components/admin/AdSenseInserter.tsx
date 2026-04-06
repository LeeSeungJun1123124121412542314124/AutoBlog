"use client";

import { useState } from "react";

type AdFormat = "auto" | "rectangle" | "horizontal";

interface AdSenseInserterProps {
  onInsert: (marker: string) => void;
  onClose: () => void;
}

const FORMATS: { id: AdFormat; label: string; desc: string }[] = [
  { id: "auto", label: "자동 (auto)", desc: "크기와 형태를 자동 결정" },
  { id: "rectangle", label: "사각형 (rectangle)", desc: "300x250 등 사각형 광고" },
  { id: "horizontal", label: "가로형 (horizontal)", desc: "728x90 등 배너형 광고" },
];

export default function AdSenseInserter({ onInsert, onClose }: AdSenseInserterProps) {
  const [format, setFormat] = useState<AdFormat>("auto");

  const handleInsert = () => {
    const marker = format === "auto"
      ? "<!-- adsense -->"
      : `<!-- adsense:${format} -->`;
    onInsert(marker);
  };

  return (
    <div
      style={{
        position: "absolute",
        top: "100%",
        left: 0,
        zIndex: 100,
        background: "#fff",
        border: "1px solid #e8e8e8",
        borderRadius: 12,
        boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
        padding: 24,
        width: 320,
        marginTop: 4,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h4 style={{ fontSize: 14, fontWeight: 800, color: "#1a1a1a" }}>AdSense 삽입</h4>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
          <span className="material-symbols-outlined" style={{ fontSize: 18, color: "#999" }}>close</span>
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {FORMATS.map((f) => (
          <label
            key={f.id}
            onClick={() => setFormat(f.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: 12,
              borderRadius: 8,
              border: format === f.id ? "2px solid #1a1a1a" : "1px solid #e8e8e8",
              background: format === f.id ? "#f8f8f8" : "#fff",
              cursor: "pointer",
            }}
          >
            <div
              style={{
                width: 18,
                height: 18,
                borderRadius: "50%",
                border: format === f.id ? "5px solid #1a1a1a" : "2px solid #ccc",
                boxSizing: "border-box",
                flexShrink: 0,
              }}
            />
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#1a1a1a" }}>{f.label}</div>
              <div style={{ fontSize: 11, color: "#999" }}>{f.desc}</div>
            </div>
          </label>
        ))}
      </div>

      {/* Preview */}
      <div style={{ marginTop: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#999", marginBottom: 6 }}>미리보기</div>
        <div
          style={{
            background: "#f0f0f0",
            border: "1px dashed #ccc",
            borderRadius: 8,
            padding: 16,
            textAlign: "center",
            color: "#999",
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.1em",
          }}
        >
          AD SLOT ({format})
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          style={{ padding: "8px 16px", background: "#f0f0f0", border: "none", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", color: "#666" }}
        >
          취소
        </button>
        <button
          onClick={handleInsert}
          style={{
            padding: "8px 20px",
            background: "#1a1a1a",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          삽입
        </button>
      </div>
    </div>
  );
}
