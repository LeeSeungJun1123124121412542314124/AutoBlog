import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getSettings, getPublicSettings } from "@/lib/settings";
import { requireAdmin } from "@/lib/auth";

const settingsPath = path.join(process.cwd(), "content/settings.json");

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(getPublicSettings());
  } catch {
    return NextResponse.json({ error: "설정을 불러오는 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const allowed = ["blogName", "blogDescription", "blogSubtitle", "defaultCharCount", "claudeApiKey", "backendUrl"];
    const current = getSettings();
    const settings: Record<string, unknown> = { ...current };

    for (const key of allowed) {
      if (key in body) {
        // API 키가 마스킹 값이면 업데이트 안 함
        if (key === "claudeApiKey" && typeof body[key] === "string" && body[key].includes("...")) {
          continue;
        }
        settings[key] = body[key];
      }
    }

    const dir = path.dirname(settingsPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), "utf-8");

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "설정 저장 중 오류가 발생했습니다." }, { status: 500 });
  }
}
