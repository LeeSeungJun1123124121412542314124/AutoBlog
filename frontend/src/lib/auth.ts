import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE = "admin_sid";
const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24시간
const SESSION_MAX_AGE_SECONDS = SESSION_MAX_AGE_MS / 1000;

// 파일 기반 세션 저장소 (HMR 재시작에도 유지)
const SESSION_FILE = path.join(process.cwd(), "content/.sessions.json");

interface SessionData {
  [token: string]: { userId: string; createdAt: number };
}

function readSessions(): SessionData {
  try {
    if (fs.existsSync(SESSION_FILE)) {
      return JSON.parse(fs.readFileSync(SESSION_FILE, "utf-8"));
    }
  } catch {
    // corrupted file — reset
  }
  return {};
}

function writeSessions(sessions: SessionData): void {
  try {
    const dir = path.dirname(SESSION_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SESSION_FILE, JSON.stringify(sessions), "utf-8");
  } catch {
    // silent fail
  }
}

/** 세션 토큰 생성 및 저장 */
export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString("hex");
  const sessions = readSessions();
  sessions[token] = { userId, createdAt: Date.now() };
  // 만료 세션 정리
  const now = Date.now();
  for (const key of Object.keys(sessions)) {
    if (now - sessions[key].createdAt > SESSION_MAX_AGE_MS) {
      delete sessions[key];
    }
  }
  writeSessions(sessions);
  return token;
}

/** 세션 토큰 유효성 검증 */
export function validateSession(token: string): boolean {
  const sessions = readSessions();
  const session = sessions[token];
  if (!session) return false;
  if (Date.now() - session.createdAt > SESSION_MAX_AGE_MS) {
    delete sessions[token];
    writeSessions(sessions);
    return false;
  }
  return true;
}

/** 세션 삭제 */
export function deleteSession(token: string): void {
  const sessions = readSessions();
  delete sessions[token];
  writeSessions(sessions);
}

/** 현재 요청의 세션 쿠키 값 반환 */
export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

/** 관리자 인증 여부 확인 (서버 컴포넌트 / API 라우트용) */
export async function isAdminAuthenticated(): Promise<boolean> {
  const token = await getSessionToken();
  if (!token) return false;
  return validateSession(token);
}

/** API 라우트에서 인증 확인 — 미인증 시 401 반환 */
export async function requireAdmin(): Promise<NextResponse | null> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  return null;
}

/** 관리자 자격증명 환경변수에서 반환 */
export function getAdminCredentials(): { id: string; pw: string } {
  return {
    id: process.env.ADMIN_ID || "admin",
    pw: process.env.ADMIN_PW || "admin1234",
  };
}

/** 로그인 응답에 세션 쿠키 설정 */
export function setSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });
  return response;
}

/** 로그아웃 응답에서 세션 쿠키 삭제 */
export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 0,
    path: "/",
  });
  return response;
}

// Edge-compatible cookie check (middleware.ts용 — Node crypto 없이 쿠키 존재만 확인)
export const SESSION_COOKIE_NAME = SESSION_COOKIE;
