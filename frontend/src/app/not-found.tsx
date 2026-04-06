import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ background: "#f5f5f5", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", maxWidth: 480, padding: "0 32px" }}>
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "#999", marginBottom: 16 }}>
          Error 404
        </p>
        <h1 style={{ fontSize: 64, fontWeight: 900, color: "#1a1a1a", letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: 16 }}>
          페이지를 찾을 수 없습니다
        </h1>
        <p style={{ fontSize: 16, color: "#666", lineHeight: 1.6, marginBottom: 40 }}>
          요청하신 페이지가 존재하지 않거나, 이동되었을 수 있습니다.
        </p>
        <Link
          href="/"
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
            textDecoration: "none",
          }}
        >
          홈으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
