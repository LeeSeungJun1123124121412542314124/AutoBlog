import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireAdmin } from "@/lib/auth";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const IMAGES_DIR = path.join(process.cwd(), "content/posts/images");

// 파일 매직넘버 시그니처 (파일 앞 바이트로 실제 타입 검증)
const MAGIC_SIGNATURES: { mime: string; bytes: number[]; offset?: number }[] = [
  { mime: "image/jpeg", bytes: [0xFF, 0xD8, 0xFF] },
  { mime: "image/png",  bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] },
  { mime: "image/gif",  bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: "image/webp", bytes: [0x52, 0x49, 0x46, 0x46], offset: 0 },  // RIFF
];

function detectMimeFromBuffer(buffer: Buffer): string | null {
  for (const sig of MAGIC_SIGNATURES) {
    const offset = sig.offset ?? 0;
    const match = sig.bytes.every((b, i) => buffer[offset + i] === b);
    if (match) return sig.mime;
  }
  // WebP 추가 검증: RIFF????WEBP
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9가-힣._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .slice(0, 100);
}

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const slug = formData.get("slug") as string;
    const file = formData.get("file") as File;

    if (!slug || !file) {
      return NextResponse.json({ error: "slug와 파일이 필요합니다." }, { status: 400 });
    }

    // slug 검증 (path traversal 방지)
    if (!/^[가-힣a-zA-Z0-9-]+$/.test(slug)) {
      return NextResponse.json({ error: "잘못된 slug입니다." }, { status: 400 });
    }

    // MIME 타입 검증 (1차: 선언값)
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "이미지 파일만 업로드할 수 있습니다. (jpg, png, gif, webp)" }, { status: 400 });
    }

    // 파일 크기 검증
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "파일 크기는 5MB를 초과할 수 없습니다." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 매직넘버 검증 (2차: 실제 파일 내용)
    const detectedMime = detectMimeFromBuffer(buffer);
    if (!detectedMime || !ALLOWED_TYPES.includes(detectedMime)) {
      return NextResponse.json({ error: "파일 내용이 이미지 형식과 일치하지 않습니다." }, { status: 400 });
    }

    const safeName = sanitizeFilename(file.name);
    const dir = path.join(IMAGES_DIR, slug);

    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const filePath = path.join(dir, safeName);
    fs.writeFileSync(filePath, buffer);

    const url = `/api/images/${encodeURIComponent(slug)}/${encodeURIComponent(safeName)}`;

    return NextResponse.json({ success: true, url, filename: safeName, size: file.size });
  } catch {
    return NextResponse.json({ error: "파일 업로드 중 오류가 발생했습니다." }, { status: 500 });
  }
}
