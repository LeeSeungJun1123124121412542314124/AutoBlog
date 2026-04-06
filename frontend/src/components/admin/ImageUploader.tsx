"use client";

import { useState, useRef } from "react";

interface ImageUploaderProps {
  slug: string;
  onUpload: (markdown: string) => void;
  onClose: () => void;
}

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
const MAX_SIZE = 5 * 1024 * 1024;

export default function ImageUploader({ slug, onUpload, onClose }: ImageUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = (f: File): string | null => {
    const ext = "." + f.name.split(".").pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return "이미지 파일만 업로드할 수 있습니다. (jpg, png, gif, webp)";
    }
    if (f.size > MAX_SIZE) {
      return "파일 크기는 5MB를 초과할 수 없습니다.";
    }
    return null;
  };

  const handleFileChange = (f: File) => {
    const err = validateFile(f);
    if (err) {
      setError(err);
      setFile(null);
      return;
    }
    setError(null);
    setFile(f);
    if (!altText) {
      setAltText(f.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " "));
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("slug", slug);
      formData.append("file", file);

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();

      if (res.ok && data.url) {
        const alt = altText.trim() || file.name;
        onUpload(`![${alt}](${data.url})`);
      } else {
        setError(data.error || "업로드 실패");
      }
    } catch {
      setError("업로드 실패. 네트워크를 확인하세요.");
    } finally {
      setUploading(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + "B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + "KB";
    return (bytes / (1024 * 1024)).toFixed(1) + "MB";
  };

  return (
    <div
      style={{
        position: "absolute",
        top: "100%",
        left: 0,
        zIndex: 100,
        background: "#fff",
        border: "1px solid #e8e8e8",
        borderRadius: 12,
        boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
        padding: 24,
        width: 360,
        marginTop: 4,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h4 style={{ fontSize: 14, fontWeight: 800, color: "#1a1a1a" }}>이미지 삽입</h4>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
          <span className="material-symbols-outlined" style={{ fontSize: 18, color: "#999" }}>close</span>
        </button>
      </div>

      {/* File drop zone */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const f = e.dataTransfer.files[0];
          if (f) handleFileChange(f);
        }}
        style={{
          border: "2px dashed #ddd",
          borderRadius: 10,
          padding: 24,
          textAlign: "center",
          cursor: "pointer",
          background: file ? "#f8f8f8" : "#fafafa",
          transition: "border-color 0.2s",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFileChange(f);
          }}
        />
        {file ? (
          <div>
            <span className="material-symbols-outlined" style={{ fontSize: 32, color: "#22c55e" }}>check_circle</span>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#1a1a1a", marginTop: 8 }}>{file.name}</p>
            <p style={{ fontSize: 11, color: "#999" }}>{formatSize(file.size)}</p>
          </div>
        ) : (
          <div>
            <span className="material-symbols-outlined" style={{ fontSize: 32, color: "#ccc" }}>cloud_upload</span>
            <p style={{ fontSize: 13, color: "#999", marginTop: 8 }}>클릭 또는 드래그앤드롭</p>
            <p style={{ fontSize: 11, color: "#ccc" }}>jpg, png, gif, webp (최대 5MB)</p>
          </div>
        )}
      </div>

      {/* Alt text */}
      <div style={{ marginTop: 16 }}>
        <label style={{ fontSize: 11, fontWeight: 700, color: "#999", letterSpacing: "0.1em", display: "block", marginBottom: 6 }}>
          대체 텍스트 (alt)
        </label>
        <input
          value={altText}
          onChange={(e) => setAltText(e.target.value)}
          placeholder="이미지 설명을 입력하세요"
          style={{
            width: "100%",
            padding: "8px 12px",
            border: "1px solid #e8e8e8",
            borderRadius: 8,
            fontSize: 13,
            outline: "none",
            boxSizing: "border-box",
          }}
        />
      </div>

      {/* Error */}
      {error && (
        <p style={{ fontSize: 12, color: "#dc2626", marginTop: 12, fontWeight: 600 }}>{error}</p>
      )}

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          style={{ padding: "8px 16px", background: "#f0f0f0", border: "none", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", color: "#666" }}
        >
          취소
        </button>
        <button
          onClick={handleUpload}
          disabled={!file || uploading}
          style={{
            padding: "8px 20px",
            background: !file || uploading ? "#ccc" : "#1a1a1a",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: !file || uploading ? "not-allowed" : "pointer",
          }}
        >
          {uploading ? "업로드 중..." : "삽입"}
        </button>
      </div>
    </div>
  );
}
