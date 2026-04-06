interface AdSlotProps {
  slot?: string;
  format?: "auto" | "rectangle" | "horizontal" | "vertical";
  style?: React.CSSProperties;
}

/**
 * AdSense placeholder component.
 * TODO: Replace with actual Google AdSense script when ad account is approved.
 * Usage: <AdSlot slot="1234567890" format="auto" />
 */
export default function AdSlot({ slot, format = "auto", style }: AdSlotProps) {
  if (process.env.NODE_ENV === "development") {
    return (
      <div
        style={{
          background: "var(--color-card-gradient-start, #f0f0f0)",
          border: "1px dashed var(--color-border)",
          borderRadius: 8,
          padding: 24,
          textAlign: "center",
          color: "var(--color-text-secondary)",
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: "0.1em",
          ...style,
        }}
        data-ad-slot={slot}
        data-ad-format={format}
      >
        AD SLOT ({format})
      </div>
    );
  }

  // Production: render empty container for AdSense to fill
  return (
    <div
      style={{ minHeight: 90, ...style }}
      data-ad-slot={slot}
      data-ad-format={format}
    />
  );
}
