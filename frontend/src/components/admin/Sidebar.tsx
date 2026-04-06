"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV_ITEMS = [
  { icon: "dashboard", label: "대시보드", href: "/admin" },
  { icon: "edit_note", label: "글 생성", href: "/admin/create" },
  { icon: "article", label: "글 관리", href: "/admin/posts" },
  { icon: "schedule", label: "예약 현황", href: "/admin/schedule" },
  { icon: "chat_bubble", label: "댓글 관리", href: "/admin/comments" },
  { icon: "receipt_long", label: "로그", href: "/admin/logs" },
  { icon: "settings", label: "설정", href: "/admin/settings" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  };

  return (
    <aside style={{ display: "flex", flexDirection: "column", padding: 24, gap: 16, height: "100vh", width: 280, background: "#f8f8f8", borderRight: "1px solid #e8e8e8", position: "fixed", left: 0, top: 0, zIndex: 40 }}>
      {/* Logo */}
      <Link href="/" style={{ marginBottom: 24, paddingLeft: 16, textDecoration: "none", display: "block" }}>
        <h1 style={{ fontSize: 20, fontWeight: 900, color: "#1a1a1a" }}>Architect</h1>
        <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.15em", textTransform: "uppercase", color: "#999" }}>
          관리자
        </p>
      </Link>

      {/* Navigation */}
      <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "14px 20px",
                borderRadius: 12,
                textDecoration: "none",
                transition: "all 0.2s",
                background: isActive ? "#1a1a1a" : "transparent",
                color: isActive ? "#fff" : "#666",
                fontWeight: isActive ? 700 : 500,
                fontSize: 14,
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{
                  fontSize: 20,
                  ...(isActive ? { fontVariationSettings: "'FILL' 1" } : {}),
                }}
              >
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div style={{ marginTop: "auto", paddingTop: 24, borderTop: "1px solid #e0e0e0", display: "flex", flexDirection: "column", gap: 8 }}>
        <Link
          href="/admin/create"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "14px 0",
            background: "#1a1a1a",
            color: "#fff",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>add</span>
          새 글 작성
        </Link>
        <Link
          href="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "12px 20px",
            color: "#999",
            fontSize: 13,
            textDecoration: "none",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>public</span>
          블로그 보기
        </Link>
        <button
          onClick={handleLogout}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "12px 20px",
            color: "#999",
            fontSize: 13,
            background: "none",
            border: "none",
            cursor: "pointer",
            width: "100%",
            textAlign: "left",
            fontFamily: "inherit",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>logout</span>
          로그아웃
        </button>
      </div>
    </aside>
  );
}
