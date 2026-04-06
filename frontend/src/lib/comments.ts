import fs from "fs";
import path from "path";
import crypto from "crypto";

// ── Types ──

export interface Comment {
  id: string;
  nickname: string;
  passwordHash: string;
  content: string;
  parentId: string | null;
  createdAt: string;
  ipHash: string;
}

export interface CommentFile {
  comments: Comment[];
}

export interface PublicComment {
  id: string;
  nickname: string;
  content: string;
  parentId: string | null;
  createdAt: string;
}

// ── Constants ──

const COMMENTS_DIR = path.join(process.cwd(), "content/comments");
const MAX_NICKNAME_LENGTH = 20;
const MAX_CONTENT_LENGTH = 500;
const SPAM_COOLDOWN_MS = 10_000;
const MAX_WRITE_RETRIES = 3;

// ── XSS Escape ──

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

// ── Hashing ──

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip).digest("hex");
}

export function generateId(): string {
  return crypto.randomUUID();
}

// ── Slug Validation ──

export function isValidSlug(slug: string): boolean {
  if (!slug || slug.length === 0 || slug.length > 200) return false;
  if (/[\/\\]/.test(slug)) return false;
  if (slug.includes("..")) return false;
  return true;
}

// ── Input Validation ──

export function validateCommentInput(body: {
  nickname?: string;
  password?: string;
  content?: string;
  parentId?: string | null;
}): { valid: false; error: string } | { valid: true } {
  const { nickname, password, content } = body;

  if (!nickname || typeof nickname !== "string" || nickname.trim().length === 0) {
    return { valid: false, error: "닉네임을 입력해주세요." };
  }
  if (nickname.trim().length > MAX_NICKNAME_LENGTH) {
    return { valid: false, error: `닉네임은 ${MAX_NICKNAME_LENGTH}자 이내로 입력해주세요.` };
  }

  if (!password || typeof password !== "string") {
    return { valid: false, error: "비밀번호를 입력해주세요." };
  }
  if (!/^\d{4}$/.test(password)) {
    return { valid: false, error: "비밀번호는 숫자 4자리로 입력해주세요." };
  }

  if (!content || typeof content !== "string" || content.trim().length === 0) {
    return { valid: false, error: "댓글 내용을 입력해주세요." };
  }
  if (content.trim().length > MAX_CONTENT_LENGTH) {
    return { valid: false, error: `댓글은 ${MAX_CONTENT_LENGTH}자 이내로 입력해주세요.` };
  }

  return { valid: true };
}

// ── File Operations ──

function ensureCommentsDir(): void {
  if (!fs.existsSync(COMMENTS_DIR)) {
    fs.mkdirSync(COMMENTS_DIR, { recursive: true });
  }
}

function getFilePath(slug: string): string {
  return path.join(COMMENTS_DIR, `${slug}.json`);
}

export function readComments(slug: string): Comment[] {
  ensureCommentsDir();
  const filePath = getFilePath(slug);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const data: CommentFile = JSON.parse(raw);
    return data.comments || [];
  } catch {
    return [];
  }
}

export function writeComments(slug: string, comments: Comment[]): void {
  ensureCommentsDir();
  const filePath = getFilePath(slug);
  const tmpPath = filePath + ".tmp";
  const data: CommentFile = { comments };
  const json = JSON.stringify(data, null, 2);

  for (let attempt = 0; attempt < MAX_WRITE_RETRIES; attempt++) {
    try {
      fs.writeFileSync(tmpPath, json, "utf-8");
      fs.renameSync(tmpPath, filePath);
      return;
    } catch {
      if (attempt === MAX_WRITE_RETRIES - 1) {
        // Last attempt: write directly as fallback
        fs.writeFileSync(filePath, json, "utf-8");
      }
    }
  }
}

// ── Spam Check ──

export function isSpam(comments: Comment[], ipHash: string): boolean {
  const now = Date.now();
  const recent = comments.find(
    (c) => c.ipHash === ipHash && now - new Date(c.createdAt).getTime() < SPAM_COOLDOWN_MS
  );
  return !!recent;
}

// ── Public Projection ──

export function toPublicComment(comment: Comment): PublicComment {
  return {
    id: comment.id,
    nickname: comment.nickname,
    content: comment.content,
    parentId: comment.parentId,
    createdAt: comment.createdAt,
  };
}

export function toPublicComments(comments: Comment[]): PublicComment[] {
  return comments.map(toPublicComment);
}

// ── All Comments (Admin) ──

export function readAllComments(): { slug: string; comments: Comment[] }[] {
  ensureCommentsDir();
  const files = fs.readdirSync(COMMENTS_DIR).filter((f) => f.endsWith(".json"));
  return files.map((file) => {
    const slug = file.replace(/\.json$/, "");
    const comments = readComments(slug);
    return { slug, comments };
  });
}

// ── Client IP Extraction ──

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const real = request.headers.get("x-real-ip");
  if (real) return real;
  return "unknown";
}

// ── Admin Check ──

export function isAdminRequest(_request: Request): boolean {
  return false;
}
