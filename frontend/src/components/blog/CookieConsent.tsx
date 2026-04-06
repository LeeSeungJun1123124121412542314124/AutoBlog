"use client";

import { useState, useEffect } from "react";

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("cookie_consent");
    if (!consent) {
      // Delay showing to avoid layout shift on load
      const timer = setTimeout(() => setVisible(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem("cookie_consent", "accepted");
    setVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem("cookie_consent", "declined");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        background: "var(--color-surface, #fff)",
        borderTop: "1px solid var(--color-border, #e8e8e8)",
        padding: "16px 32px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
        boxShadow: "0 -2px 12px rgba(0,0,0,0.06)",
      }}
    >
      <p style={{ fontSize: 13, color: "var(--color-text-muted, #666)", lineHeight: 1.6, flex: 1, minWidth: 240 }}>
        이 사이트는 사용자 경험 향상을 위해 쿠키를 사용합니다. 계속 이용하시면 쿠키 사용에 동의하는 것으로 간주합니다.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={handleDecline}
          style={{
            padding: "8px 20px",
            border: "1px solid var(--color-border, #e8e8e8)",
            borderRadius: 8,
            background: "transparent",
            color: "var(--color-text-secondary, #999)",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          거부
        </button>
        <button
          onClick={handleAccept}
          style={{
            padding: "8px 20px",
            border: "none",
            borderRadius: 8,
            background: "var(--color-text, #1a1a1a)",
            color: "var(--color-bg, #fff)",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          동의
        </button>
      </div>
    </div>
  );
}
