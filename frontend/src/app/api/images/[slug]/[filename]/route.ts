import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const IMAGES_DIR = path.resolve(process.cwd(), "content/posts/images");

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; filename: string }> }
) {
  try {
    const { slug, filename } = await params;

    const decodedSlug = decodeURIComponent(slug);
    const decodedFilename = decodeURIComponent(filename);

    // path.resolve로 실제 경로 확인 후 IMAGES_DIR 내부인지 검증
    const resolvedPath = path.resolve(IMAGES_DIR, decodedSlug, decodedFilename);

    if (!resolvedPath.startsWith(IMAGES_DIR + path.sep) && resolvedPath !== IMAGES_DIR) {
      return NextResponse.json({ error: "잘못된 경로입니다." }, { status: 400 });
    }

    const ext = path.extname(decodedFilename).toLowerCase();
    const contentType = MIME_TYPES[ext];

    if (!contentType) {
      return NextResponse.json({ error: "지원하지 않는 파일 형식입니다." }, { status: 400 });
    }

    if (!fs.existsSync(resolvedPath)) {
      return NextResponse.json({ error: "이미지를 찾을 수 없습니다." }, { status: 404 });
    }

    const buffer = fs.readFileSync(resolvedPath);

    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "이미지를 불러오는 중 오류가 발생했습니다." }, { status: 500 });
  }
}
