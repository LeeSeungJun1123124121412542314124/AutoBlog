import { NextResponse } from "next/server";
import {
  createSession,
  getAdminCredentials,
  setSessionCookie,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, pw } = body;

    if (!id || !pw) {
      return NextResponse.json({ error: "아이디와 비밀번호를 입력하세요." }, { status: 400 });
    }

    const creds = getAdminCredentials();
    if (id !== creds.id || pw !== creds.pw) {
      return NextResponse.json({ error: "아이디 또는 비밀번호가 틀렸습니다." }, { status: 401 });
    }

    const token = createSession(id);
    const response = NextResponse.json({ success: true });
    return setSessionCookie(response, token);
  } catch {
    return NextResponse.json({ error: "로그인 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
