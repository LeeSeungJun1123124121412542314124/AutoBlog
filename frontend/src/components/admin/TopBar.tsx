"use client";

export default function TopBar({ title }: { title: string }) {
  return (
    <header style={{ position: "fixed", top: 0, right: 0, left: 280, zIndex: 30, background: "rgba(255,255,255,0.9)", backdropFilter: "blur(12px)", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 32px", height: 64, borderBottom: "1px solid #e8e8e8" }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: "#1a1a1a" }}>
        {title}
      </h2>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg, #374151, #111827)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span className="material-symbols-outlined" style={{ color: "#fff", fontSize: 16 }}>person</span>
          </div>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#1a1a1a" }}>Admin</span>
        </div>
        <button
          onClick={async () => {
            await fetch("/api/admin/logout", { method: "POST" });
            window.location.href = "/admin/login";
          }}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", background: "transparent", border: "1px solid #e0e0e0", borderRadius: 8, fontSize: 12, fontWeight: 600, color: "#999", cursor: "pointer" }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>logout</span>
          로그아웃
        </button>
      </div>
    </header>
  );
}
