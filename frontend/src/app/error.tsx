"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ background: "#f5f5f5", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", maxWidth: 480, padding: "0 32px" }}>
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "#999", marginBottom: 16 }}>
          오류 발생
        </p>
        <h1 style={{ fontSize: 48, fontWeight: 900, color: "#1a1a1a", letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: 16 }}>
          문제가 발생했습니다
        </h1>
        <p style={{ fontSize: 16, color: "#666", lineHeight: 1.6, marginBottom: 12 }}>
          페이지를 불러오는 중 오류가 발생했습니다.
        </p>
        {error.message && (
          <p style={{ fontSize: 13, color: "#999", fontFamily: "monospace", background: "#fff", border: "1px solid #e8e8e8", borderRadius: 8, padding: "12px 16px", marginBottom: 32, wordBreak: "break-all" }}>
            {error.message}
          </p>
        )}
        <button
          onClick={reset}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "14px 32px",
            background: "#1a1a1a",
            color: "#fff",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            borderRadius: 8,
            border: "none",
            cursor: "pointer",
          }}
        >
          다시 시도
        </button>
      </div>
    </div>
  );
}
