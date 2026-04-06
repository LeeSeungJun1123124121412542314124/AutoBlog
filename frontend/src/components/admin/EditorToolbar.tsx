"use client";

export type FormatType =
  | "bold"
  | "italic"
  | "h2"
  | "h3"
  | "code"
  | "quote"
  | "ul"
  | "ol"
  | "hr";

interface EditorToolbarProps {
  activeTab: "write" | "preview";
  onTabChange: (tab: "write" | "preview") => void;
  onFormat: (type: FormatType) => void;
  onImageClick: () => void;
  onAdSenseClick: () => void;
  disabled?: boolean;
}

const BTN = {
  padding: "6px 8px",
  background: "none",
  border: "none",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700 as const,
  color: "#666",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: 32,
  height: 32,
};

const SEP = {
  width: 1,
  height: 20,
  background: "#e8e8e8",
  margin: "0 6px",
  flexShrink: 0 as const,
};

export default function EditorToolbar({
  activeTab,
  onTabChange,
  onFormat,
  onImageClick,
  onAdSenseClick,
  disabled,
}: EditorToolbarProps) {
  const isWrite = activeTab === "write";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: "8px 12px",
        borderBottom: "1px solid #e8e8e8",
        background: "#fff",
        flexWrap: "wrap",
        gap: 2,
      }}
    >
      {/* Format buttons */}
      <button
        style={{ ...BTN, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("bold")}
        title="Bold (**텍스트**)"
      >
        B
      </button>
      <button
        style={{ ...BTN, fontStyle: "italic", opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("italic")}
        title="Italic (*텍스트*)"
      >
        I
      </button>

      <div style={SEP} />

      <button
        style={{ ...BTN, fontSize: 12, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("h2")}
        title="Heading 2 (##)"
      >
        H2
      </button>
      <button
        style={{ ...BTN, fontSize: 11, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("h3")}
        title="Heading 3 (###)"
      >
        H3
      </button>

      <div style={SEP} />

      <button
        style={{ ...BTN, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("code")}
        title="Code Block (```)"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>code</span>
      </button>
      <button
        style={{ ...BTN, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("quote")}
        title="Blockquote (>)"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>format_quote</span>
      </button>
      <button
        style={{ ...BTN, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("hr")}
        title="Horizontal Rule (---)"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>horizontal_rule</span>
      </button>
      <button
        style={{ ...BTN, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("ul")}
        title="Bullet List (-)"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>format_list_bulleted</span>
      </button>
      <button
        style={{ ...BTN, opacity: disabled ? 0.4 : 1 }}
        disabled={disabled}
        onClick={() => onFormat("ol")}
        title="Numbered List (1.)"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>format_list_numbered</span>
      </button>

      <div style={SEP} />

      {/* Media buttons */}
      <button
        style={{
          ...BTN,
          gap: 4,
          padding: "6px 12px",
          background: disabled ? "transparent" : "#f0f0f0",
          opacity: disabled ? 0.4 : 1,
        }}
        disabled={disabled}
        onClick={onImageClick}
        title="이미지 삽입"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>image</span>
        <span style={{ fontSize: 11 }}>이미지</span>
      </button>
      <button
        style={{
          ...BTN,
          gap: 4,
          padding: "6px 12px",
          background: disabled ? "transparent" : "#f0f0f0",
          opacity: disabled ? 0.4 : 1,
        }}
        disabled={disabled}
        onClick={onAdSenseClick}
        title="AdSense 광고 삽입"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>ad_units</span>
        <span style={{ fontSize: 11 }}>광고</span>
      </button>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Tab toggle */}
      <div
        style={{
          display: "flex",
          background: "#f0f0f0",
          borderRadius: 8,
          padding: 3,
        }}
      >
        <button
          onClick={() => onTabChange("write")}
          style={{
            padding: "5px 14px",
            borderRadius: 6,
            border: "none",
            cursor: "pointer",
            fontSize: 12,
            fontWeight: isWrite ? 700 : 500,
            color: isWrite ? "#1a1a1a" : "#999",
            background: isWrite ? "#fff" : "transparent",
            boxShadow: isWrite ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
          }}
        >
          편집
        </button>
        <button
          onClick={() => onTabChange("preview")}
          style={{
            padding: "5px 14px",
            borderRadius: 6,
            border: "none",
            cursor: "pointer",
            fontSize: 12,
            fontWeight: !isWrite ? 700 : 500,
            color: !isWrite ? "#1a1a1a" : "#999",
            background: !isWrite ? "#fff" : "transparent",
            boxShadow: !isWrite ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
          }}
        >
          미리보기
        </button>
      </div>
    </div>
  );
}
