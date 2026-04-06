"use client";

import { useState, useCallback, useRef } from "react";

export type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return { toasts, toast };
}

const STYLES: Record<ToastType, { bg: string; border: string; text: string; icon: string }> = {
  success: { bg: "#f0fdf4", border: "#86efac", text: "#16a34a", icon: "check_circle" },
  error:   { bg: "#fef2f2", border: "#fca5a5", text: "#dc2626", icon: "error" },
  info:    { bg: "#eff6ff", border: "#93c5fd", text: "#2563eb", icon: "info" },
};

export function Toasts({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return (
    <>
      <style>{`
        @keyframes toast-in {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .toast-item { animation: toast-in 0.2s ease; }
      `}</style>
      <div style={{
        position: "fixed", top: 80, right: 24, zIndex: 9999,
        display: "flex", flexDirection: "column", gap: 10, pointerEvents: "none",
      }}>
        {toasts.map((t) => {
          const s = STYLES[t.type];
          return (
            <div
              key={t.id}
              className="toast-item"
              style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "12px 18px", background: s.bg, border: `1px solid ${s.border}`,
                borderRadius: 10, boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                minWidth: 240, maxWidth: 360,
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontSize: 18, color: s.text, flexShrink: 0, fontVariationSettings: "'FILL' 1" }}
              >
                {s.icon}
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#1a1a1a", lineHeight: 1.4 }}>
                {t.message}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}
