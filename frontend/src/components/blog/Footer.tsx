interface FooterProps {
  blogName: string;
}

export default function Footer({ blogName }: FooterProps) {
  return (
    <footer style={{ borderTop: "1px solid var(--color-border)" }}>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "24px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" as const, gap: 16 }}>
        <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--color-text)" }}>{blogName}</span>
        <span style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>&copy; 2026 Architect. All rights reserved.</span>
      </div>
    </footer>
  );
}
