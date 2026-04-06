import fs from "fs";
import path from "path";

const SCHEDULED_DIR = path.join(process.cwd(), "content/scheduled");
const QUEUE_PATH = path.join(SCHEDULED_DIR, "queue.json");
export const DRAFTS_DIR = path.join(SCHEDULED_DIR, "drafts");
export const POSTS_DIR = path.join(process.cwd(), "content/posts");

export interface ScheduledItem {
  slug: string;
  title: string;
  publishAt: string;
  mode: "datetime" | "queue";
  createdAt: string;
}

export interface QueueData {
  settings: {
    queueInterval: number;
    defaultPublishHour: number;
  };
  scheduled: ScheduledItem[];
}

const DEFAULT_QUEUE: QueueData = {
  settings: {
    queueInterval: 24,
    defaultPublishHour: 9,
  },
  scheduled: [],
};

export function ensureScheduleDir(): void {
  if (!fs.existsSync(SCHEDULED_DIR)) {
    fs.mkdirSync(SCHEDULED_DIR, { recursive: true });
  }
  if (!fs.existsSync(DRAFTS_DIR)) {
    fs.mkdirSync(DRAFTS_DIR, { recursive: true });
  }
  if (!fs.existsSync(QUEUE_PATH)) {
    fs.writeFileSync(QUEUE_PATH, JSON.stringify(DEFAULT_QUEUE, null, 2), "utf-8");
  }
}

export function readQueue(): QueueData {
  ensureScheduleDir();
  try {
    const raw = fs.readFileSync(QUEUE_PATH, "utf-8");
    return JSON.parse(raw) as QueueData;
  } catch {
    return { ...DEFAULT_QUEUE, scheduled: [] };
  }
}

export function writeQueue(data: QueueData): void {
  ensureScheduleDir();
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function calculateNextQueueTime(queue: QueueData): string {
  const { queueInterval, defaultPublishHour } = queue.settings;
  const existing = queue.scheduled
    .map((item) => new Date(item.publishAt).getTime())
    .sort((a, b) => a - b);

  if (existing.length === 0) {
    // 대기열 비어있으면: 내일 defaultPublishHour시 (KST 기준)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(defaultPublishHour, 0, 0, 0);
    return tomorrow.toISOString();
  }

  // 마지막 예약 시간 + interval 시간
  const lastTime = existing[existing.length - 1];
  const next = new Date(lastTime + queueInterval * 60 * 60 * 1000);
  return next.toISOString();
}

export function addScheduledItem(item: Omit<ScheduledItem, "createdAt">): void {
  const queue = readQueue();
  const newItem: ScheduledItem = {
    ...item,
    createdAt: new Date().toISOString(),
  };
  queue.scheduled.push(newItem);
  writeQueue(queue);
}

export function removeScheduledItem(slug: string): boolean {
  const queue = readQueue();
  const before = queue.scheduled.length;
  queue.scheduled = queue.scheduled.filter((item) => item.slug !== slug);
  if (queue.scheduled.length < before) {
    writeQueue(queue);
    return true;
  }
  return false;
}

export function generateSlug(title: string): string {
  return (
    title
      .replace(/[^가-힣a-zA-Z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60)
      .toLowerCase() || `post-${Date.now()}`
  );
}
