import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const memosDir = path.join(process.cwd(), "../wp-auto-blog/memos");

export async function GET() {
  if (!fs.existsSync(memosDir)) {
    return NextResponse.json({ folders: [] });
  }

  const entries = fs.readdirSync(memosDir, { withFileTypes: true });
  const folders = entries
    .filter((e) => e.isDirectory())
    .map((dir) => {
      const dirPath = path.join(memosDir, dir.name);
      const files = fs.readdirSync(dirPath).filter((f) => {
        const ext = path.extname(f).toLowerCase();
        return [".py", ".js", ".ts", ".java", ".go", ".rs", ".c", ".cpp", ".rb", ".php", ".md", ".txt"].includes(ext);
      });

      let memo = "";
      const txtFiles = fs.readdirSync(dirPath).filter((f) => path.extname(f).toLowerCase() === ".txt");
      for (const tf of txtFiles) {
        memo += fs.readFileSync(path.join(dirPath, tf), "utf-8").slice(0, 500) + "\n";
      }
      memo = memo.trim();

      const hasImages = fs.readdirSync(dirPath).some((f) =>
        [".png", ".jpg", ".jpeg", ".gif"].includes(path.extname(f).toLowerCase())
      );

      return {
        name: dir.name,
        files,
        memo,
        hasImages,
        fileCount: files.length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return NextResponse.json({ folders });
}
