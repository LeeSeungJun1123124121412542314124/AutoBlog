"use client";

import { parseContent } from "@/lib/parseContent";

interface MarkdownPreviewProps {
  content: string;
  style?: React.CSSProperties;
}

export default function MarkdownPreview({ content, style }: MarkdownPreviewProps) {
  const rendered = parseContent(content);

  return (
    <div
      className="post-body"
      style={{
        padding: 20,
        fontSize: 15,
        lineHeight: 1.8,
        color: "#333",
        minHeight: 400,
        ...style,
      }}
    >
      {rendered.length > 0 ? (
        rendered
      ) : (
        <p style={{ color: "#ccc", fontStyle: "italic" }}>미리보기할 내용이 없습니다...</p>
      )}
    </div>
  );
}
