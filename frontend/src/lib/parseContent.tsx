import React from "react";
import AdSlot from "@/components/blog/AdSlot";

/* ── Types ── */
export interface Heading {
  level: number;
  text: string;
}

/* ── Extract first image URL from content ── */
export function extractFirstImage(content: string): { src: string; alt: string } | null {
  const lines = content.split("\n");
  for (const line of lines) {
    const match = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (match) {
      return { alt: match[1], src: match[2] };
    }
  }
  return null;
}

/* ── Heading extraction for TOC ── */
export function extractHeadings(content: string): Heading[] {
  const headings: Heading[] = [];
  const lines = content.split("\n");
  for (const line of lines) {
    const match = line.match(/^(#{2,3})\s+(.+)/);
    if (match) {
      headings.push({ level: match[1].length, text: match[2] });
    }
  }
  return headings;
}

/* ── Inline Markdown Parser ── */
export function parseInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[([^\]]+)\]\(([^)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      nodes.push(
        <code key={match.index} style={{ background: "var(--color-code-bg, #f0f0f0)", padding: "2px 6px", borderRadius: 4, fontSize: "0.9em", fontFamily: "monospace", color: "var(--color-code-text, #d63384)" }}>
          {match[1].slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      nodes.push(<strong key={match.index} style={{ fontWeight: 700, color: "var(--color-text)" }}>{match[2].slice(2, -2)}</strong>);
    } else if (match[3]) {
      nodes.push(<em key={match.index}>{match[3].slice(1, -1)}</em>);
    } else if (match[4]) {
      nodes.push(
        <a key={match.index} href={match[6]} target="_blank" rel="noopener noreferrer" style={{ color: "#2563eb", textDecoration: "underline" }}>
          {match[5]}
        </a>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}

/* ── Block-level Markdown Parser ── */
export function parseContent(content: string, options?: { skipFirstImage?: boolean }): React.ReactNode[] {
  let firstImageSkipped = false;
  const elements: React.ReactNode[] = [];
  const lines = content.split("\n");
  let i = 0;
  let headingIdx = 0;

  while (i < lines.length) {
    const line = lines[i];

    // AdSense marker: <!-- adsense --> or <!-- adsense:format -->
    const adsenseMatch = line.trim().match(/^<!--\s*adsense(?::(\w+))?\s*-->$/);
    if (adsenseMatch) {
      const format = (adsenseMatch[1] || "auto") as "auto" | "rectangle" | "horizontal" | "vertical";
      elements.push(
        <div key={`ad-${i}`} style={{ margin: "32px 0" }}>
          <AdSlot format={format} />
        </div>
      );
      i++;
      continue;
    }

    // Image: ![alt](url) — standalone line only
    const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imageMatch) {
      // Skip the first image if used as hero
      if (options?.skipFirstImage && !firstImageSkipped) {
        firstImageSkipped = true;
        i++;
        continue;
      }
      const alt = imageMatch[1];
      const src = imageMatch[2];
      elements.push(
        <figure key={`img-${i}`} style={{ margin: "32px 0", textAlign: "center" }}>
          <img
            src={src}
            alt={alt}
            style={{
              maxWidth: "100%",
              borderRadius: 8,
              border: "1px solid var(--color-border)",
            }}
            loading="lazy"
          />
          {alt && (
            <figcaption style={{
              fontSize: 13,
              color: "var(--color-text-secondary)",
              marginTop: 12,
              fontStyle: "italic",
            }}>
              {alt}
            </figcaption>
          )}
        </figure>
      );
      i++;
      continue;
    }

    // Headings ## through ######
    const headingMatch = line.match(/^(#{2,6})\s+(.+)/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const sizes: Record<number, number> = { 2: 24, 3: 20, 4: 18, 5: 16, 6: 14 };
      const margins: Record<number, number> = { 2: 48, 3: 36, 4: 28, 5: 24, 6: 20 };
      const id = level <= 3 ? `heading-${headingIdx++}` : undefined;
      const hStyle = { fontSize: sizes[level] || 14, fontWeight: 800, color: "var(--color-text)", marginTop: margins[level] || 20, marginBottom: 20, lineHeight: 1.3 };
      const inlined = parseInline(text);
      if (level === 2) {
        elements.push(<h2 key={i} id={id} style={hStyle}>{inlined}</h2>);
      } else if (level === 3) {
        elements.push(<h3 key={i} id={id} style={hStyle}>{inlined}</h3>);
      } else if (level === 4) {
        elements.push(<h4 key={i} style={hStyle}>{inlined}</h4>);
      } else if (level === 5) {
        elements.push(<h5 key={i} style={hStyle}>{inlined}</h5>);
      } else {
        elements.push(<h6 key={i} style={hStyle}>{inlined}</h6>);
      }
      i++;
      continue;
    }

    // Horizontal rule
    if (line.trim() === "---" || line.trim() === "***" || line.trim() === "___") {
      elements.push(<hr key={i} style={{ border: "none", borderTop: "1px solid var(--color-border)", margin: "32px 0" }} />);
      i++;
      continue;
    }

    // Code blocks ```
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(
        <div key={`code-${i}`} style={{ margin: "24px 0", borderRadius: 8, overflow: "hidden" }}>
          {lang && (
            <div style={{ background: "#2d2d2d", padding: "8px 16px", fontSize: 11, fontWeight: 700, color: "#999", letterSpacing: "0.1em", textTransform: "uppercase" }}>{lang}</div>
          )}
          <pre style={{ background: "#1e1e2e", padding: 20, overflowX: "auto", margin: 0 }}>
            <code style={{ fontSize: 13, fontFamily: "monospace", color: "#f8f8f2", lineHeight: 1.7 }}>
              {codeLines.join("\n")}
            </code>
          </pre>
        </div>
      );
      continue;
    }

    // Table
    if (line.includes("|") && line.trim().startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      if (tableLines.length >= 2) {
        const parseRow = (row: string) =>
          row.split("|").filter((_, idx, arr) => idx > 0 && idx < arr.length - 1).map((c) => c.trim());
        const headerCells = parseRow(tableLines[0]);
        const bodyRows = tableLines.slice(2).map(parseRow);
        elements.push(
          <div key={`table-${i}`} style={{ margin: "24px 0", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr>
                  {headerCells.map((cell, ci) => (
                    <th key={ci} style={{ padding: "10px 14px", borderBottom: "2px solid var(--color-border)", textAlign: "left", fontWeight: 700, color: "var(--color-text)", fontSize: 13 }}>
                      {parseInline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} style={{ padding: "10px 14px", borderBottom: "1px solid var(--color-border)", color: "var(--color-text-muted)", fontSize: 14 }}>
                        {parseInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Blockquote
    if (line.startsWith("> ")) {
      elements.push(
        <blockquote key={i} style={{ background: "var(--color-blockquote-bg, #f5f5f5)", padding: "24px 32px", borderRadius: 4, margin: "32px 0", fontSize: 15, color: "var(--color-text-muted)", fontStyle: "italic", lineHeight: 1.8, borderLeft: "3px solid var(--color-border)" }}>
          &ldquo;{parseInline(line.slice(2))}&rdquo;
        </blockquote>
      );
      i++;
      continue;
    }

    // Unordered list
    if (line.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) {
        items.push(lines[i].slice(2));
        i++;
      }
      elements.push(
        <div key={`list-${i}`} style={{ margin: "24px 0" }}>
          {items.map((item, j) => {
            const colonIdx = item.indexOf(":");
            const hasBold = colonIdx > 0 && colonIdx < 20;
            return (
              <div key={j} style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-text)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: 3, flexShrink: 0 }}><polyline points="20 6 9 17 4 12" /></svg>
                <span style={{ fontSize: 15, color: "var(--color-text-muted)", lineHeight: 1.7 }}>
                  {hasBold ? (
                    <><strong style={{ fontWeight: 700, color: "var(--color-text)" }}>{item.slice(0, colonIdx)}:</strong>{parseInline(item.slice(colonIdx + 1))}</>
                  ) : parseInline(item)}
                </span>
              </div>
            );
          })}
        </div>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ""));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} style={{ margin: "24px 0", paddingLeft: 24, listStyleType: "decimal" }}>
          {items.map((item, j) => (
            <li key={j} style={{ fontSize: 15, color: "var(--color-text-muted)", lineHeight: 1.85, marginBottom: 8 }}>
              {parseInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    if (line.trim()) {
      elements.push(
        <p key={i} style={{ fontSize: 15.5, color: "var(--color-text-muted)", lineHeight: 1.85, marginBottom: 20 }}>
          {parseInline(line)}
        </p>
      );
    }
    i++;
  }
  return elements;
}
