"use client";

import Link from "next/link";

interface HeaderProps {
  blogName: string;
}

export default function Header({ blogName }: HeaderProps) {
  return (
    <header className="blog-header" style={{ borderBottom: "1px solid var(--color-border)", background: "var(--color-bg)", position: "sticky", top: 0, zIndex: 50 }}>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "0 32px", height: 56, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Link href="/" style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--color-text)", textDecoration: "none" }}>
          {blogName}
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <DarkModeToggle />
          <Link href="/admin" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#2d2d2d", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className="material-symbols-outlined" style={{ color: "#fff", fontSize: 16 }}>person</span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text)" }}>Admin</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function DarkModeToggle() {
  return (
    <button
      className="dark-mode-toggle"
      onClick={() => {
        const html = document.documentElement;
        const current = html.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        html.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
      }}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 36,
        height: 36,
        borderRadius: "50%",
        border: "1px solid var(--color-border)",
        background: "transparent",
        cursor: "pointer",
        color: "var(--color-text-secondary)",
      }}
      aria-label="다크 모드 전환"
    >
      <span className="material-symbols-outlined dark-icon" style={{ fontSize: 18 }}>dark_mode</span>
      <span className="material-symbols-outlined light-icon" style={{ fontSize: 18 }}>light_mode</span>
    </button>
  );
}
