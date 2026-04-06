import fs from "fs";
import path from "path";

export interface Settings {
  blogName: string;
  blogDescription: string;
  blogSubtitle: string;
  defaultCharCount: number;
  claudeApiKey: string;
  backendUrl: string;
}

const settingsPath = path.join(process.cwd(), "content/settings.json");

const defaults: Settings = {
  blogName: "Architect Editorial",
  blogDescription: "프로그램 소개 블로그",
  blogSubtitle: "직접 만든 프로그램들을 일반인도 이해할 수 있게 소개합니다.",
  defaultCharCount: 2000,
  claudeApiKey: "",
  backendUrl: "http://localhost:8000",
};

export function getSettings(): Settings {
  const base: Settings = fs.existsSync(settingsPath)
    ? { ...defaults, ...JSON.parse(fs.readFileSync(settingsPath, "utf-8")) }
    : { ...defaults };

  // 환경변수 CLAUDE_API_KEY가 있으면 settings.json보다 우선 사용
  if (process.env.CLAUDE_API_KEY) {
    base.claudeApiKey = process.env.CLAUDE_API_KEY;
  }
  return base;
}

/** API 키를 마스킹하여 반환 (클라이언트 노출 방지) */
export function getPublicSettings(): Omit<Settings, "claudeApiKey"> & { claudeApiKey: string } {
  const s = getSettings();
  const key = s.claudeApiKey;
  const masked = key
    ? key.length > 10
      ? `${key.slice(0, 8)}...${key.slice(-4)}`
      : "****"
    : "";
  return { ...s, claudeApiKey: masked };
}
