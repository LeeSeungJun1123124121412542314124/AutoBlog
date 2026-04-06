"use client";

import { useState, useRef, useCallback } from "react";
import EditorToolbar, { type FormatType } from "./EditorToolbar";
import ImageUploader from "./ImageUploader";
import AdSenseInserter from "./AdSenseInserter";
import MarkdownPreview from "./MarkdownPreview";

interface PostEditorProps {
  value: string;
  onChange: (value: string) => void;
  slug: string;
  placeholder?: string;
  minHeight?: number;
}

export default function PostEditor({
  value,
  onChange,
  slug,
  placeholder = "마크다운 본문...",
  minHeight = 500,
}: PostEditorProps) {
  const [activeTab, setActiveTab] = useState<"write" | "preview">("write");
  const [showImageUploader, setShowImageUploader] = useState(false);
  const [showAdSenseInserter, setShowAdSenseInserter] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Insert text at cursor position with proper newlines for block elements
  const insertAtCursor = useCallback(
    (text: string, isBlock = false) => {
      const textarea = textareaRef.current;
      if (!textarea) {
        onChange(value + text);
        return;
      }

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const before = value.substring(0, start);
      const after = value.substring(end);

      let prefix = "";
      let suffix = "";

      if (isBlock) {
        if (before.length > 0 && !before.endsWith("\n\n")) {
          prefix = before.endsWith("\n") ? "\n" : "\n\n";
        }
        if (after.length > 0 && !after.startsWith("\n\n")) {
          suffix = after.startsWith("\n") ? "\n" : "\n\n";
        }
      }

      const newValue = before + prefix + text + suffix + after;
      onChange(newValue);

      const newCursor = start + prefix.length + text.length;
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        textarea.focus();
      });
    },
    [value, onChange]
  );

  // Wrap selected text with before/after markers
  const wrapSelection = useCallback(
    (beforeMark: string, afterMark: string, fallback: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selected = value.substring(start, end);

      if (selected) {
        const newText = beforeMark + selected + afterMark;
        const before = value.substring(0, start);
        const after = value.substring(end);
        onChange(before + newText + after);

        requestAnimationFrame(() => {
          textarea.selectionStart = start + beforeMark.length;
          textarea.selectionEnd = start + beforeMark.length + selected.length;
          textarea.focus();
        });
      } else {
        const before = value.substring(0, start);
        const after = value.substring(end);
        const newText = beforeMark + fallback + afterMark;
        onChange(before + newText + after);

        requestAnimationFrame(() => {
          textarea.selectionStart = start + beforeMark.length;
          textarea.selectionEnd = start + beforeMark.length + fallback.length;
          textarea.focus();
        });
      }
    },
    [value, onChange]
  );

  // Prefix current line(s)
  const prefixLine = useCallback(
    (prefix: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      // Find line start
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = value.indexOf("\n", end);
      const actualEnd = lineEnd === -1 ? value.length : lineEnd;
      const selectedLines = value.substring(lineStart, actualEnd);

      const prefixed = selectedLines
        .split("\n")
        .map((line) => prefix + line)
        .join("\n");

      const before = value.substring(0, lineStart);
      const after = value.substring(actualEnd);
      onChange(before + prefixed + after);

      requestAnimationFrame(() => {
        textarea.selectionStart = lineStart;
        textarea.selectionEnd = lineStart + prefixed.length;
        textarea.focus();
      });
    },
    [value, onChange]
  );

  // Handle toolbar format actions
  const handleFormat = useCallback(
    (type: FormatType) => {
      switch (type) {
        case "bold":
          wrapSelection("**", "**", "텍스트");
          break;
        case "italic":
          wrapSelection("*", "*", "텍스트");
          break;
        case "h2":
          prefixLine("## ");
          break;
        case "h3":
          prefixLine("### ");
          break;
        case "code":
          wrapSelection("```\n", "\n```", "코드");
          break;
        case "quote":
          prefixLine("> ");
          break;
        case "ul":
          prefixLine("- ");
          break;
        case "ol": {
          const textarea = textareaRef.current;
          if (!textarea) return;
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          const lineStart = value.lastIndexOf("\n", start - 1) + 1;
          const lineEnd = value.indexOf("\n", end);
          const actualEnd = lineEnd === -1 ? value.length : lineEnd;
          const lines = value.substring(lineStart, actualEnd).split("\n");
          const prefixed = lines.map((line, idx) => `${idx + 1}. ${line}`).join("\n");
          const before = value.substring(0, lineStart);
          const after = value.substring(actualEnd);
          onChange(before + prefixed + after);
          break;
        }
        case "hr":
          insertAtCursor("---", true);
          break;
      }
    },
    [wrapSelection, prefixLine, insertAtCursor, value, onChange]
  );

  // Handle image upload complete
  const handleImageUpload = useCallback(
    (markdown: string) => {
      insertAtCursor(markdown, true);
      setShowImageUploader(false);
    },
    [insertAtCursor]
  );

  // Handle AdSense insert
  const handleAdSenseInsert = useCallback(
    (marker: string) => {
      insertAtCursor(marker, true);
      setShowAdSenseInserter(false);
    },
    [insertAtCursor]
  );

  // Handle drag-and-drop image upload
  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const file = e.dataTransfer.files[0];
      if (!file || !file.type.startsWith("image/")) return;

      const formData = new FormData();
      formData.append("slug", slug);
      formData.append("file", file);

      try {
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = await res.json();
        if (res.ok && data.url) {
          const alt = file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ");
          insertAtCursor(`![${alt}](${data.url})`, true);
        }
      } catch {
        // silently fail for drag-and-drop
      }
    },
    [slug, insertAtCursor]
  );

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 12,
        border: "1px solid #e8e8e8",
        overflow: "visible",
        position: "relative",
      }}
    >
      {/* Toolbar */}
      <div style={{ position: "relative" }}>
        <EditorToolbar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onFormat={handleFormat}
          onImageClick={() => {
            setShowAdSenseInserter(false);
            setShowImageUploader(!showImageUploader);
          }}
          onAdSenseClick={() => {
            setShowImageUploader(false);
            setShowAdSenseInserter(!showAdSenseInserter);
          }}
          disabled={activeTab === "preview"}
        />

        {/* Popover: Image Uploader */}
        {showImageUploader && (
          <ImageUploader
            slug={slug}
            onUpload={handleImageUpload}
            onClose={() => setShowImageUploader(false)}
          />
        )}

        {/* Popover: AdSense Inserter */}
        {showAdSenseInserter && (
          <AdSenseInserter
            onInsert={handleAdSenseInsert}
            onClose={() => setShowAdSenseInserter(false)}
          />
        )}
      </div>

      {/* Editor Content */}
      {activeTab === "write" ? (
        <div
          style={{ position: "relative" }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
        >
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            style={{
              width: "100%",
              minHeight,
              padding: 20,
              fontSize: 14,
              lineHeight: 1.8,
              border: "none",
              outline: "none",
              resize: "vertical",
              fontFamily: "monospace",
              background: "transparent",
              boxSizing: "border-box",
            }}
            placeholder={placeholder}
          />

          {/* Drag overlay */}
          {isDragOver && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(70,71,211,0.05)",
                border: "2px dashed #4647d3",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <div style={{ textAlign: "center" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 36, color: "#4647d3" }}>cloud_upload</span>
                <p style={{ fontSize: 14, fontWeight: 700, color: "#4647d3", marginTop: 8 }}>
                  여기에 놓으면 이미지가 삽입됩니다
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <MarkdownPreview content={value} style={{ minHeight }} />
      )}
    </div>
  );
}
