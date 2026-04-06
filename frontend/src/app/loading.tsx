export default function Loading() {
  return (
    <div style={{ background: "#f5f5f5", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div className="loading-spinner" />
        <p style={{ marginTop: 20, fontSize: 13, fontWeight: 600, color: "#999", letterSpacing: "0.1em" }}>
          로딩 중...
        </p>
      </div>
    </div>
  );
}
