# auto-publish Design Document

> **Summary**: 자동 발행 예약 상세 설계 (날짜 지정 + 대기열 간격 발행)
>
> **Feature**: auto-publish
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Plan Reference**: [auto-publish.plan.md](../../01-plan/features/auto-publish.plan.md)

---

## 1. Architecture Overview

### 1.1 System Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Admin Pages (Client)                       │
│                                                               │
│  /admin/create                    /admin/schedule             │
│  ┌───────────────────┐            ┌───────────────────┐       │
│  │ 발행 모드 선택     │            │ 예약 현황 목록     │       │
│  │ ○ 즉시 발행       │            │ - slug-1  3/31 21h│       │
│  │ ○ 날짜 예약       │            │ - slug-2  4/1  9h │       │
│  │ ○ 대기열 추가     │            │ [취소] [즉시발행]  │       │
│  │                   │            └─────────┬─────────┘       │
│  │ datetime picker   │                      │                 │
│  │ [예약 발행]       │                      │                 │
│  └─────────┬─────────┘                      │                 │
│            │                                │                 │
└────────────┼────────────────────────────────┼─────────────────┘
             │ POST /api/schedule             │ GET/DELETE
             ▼                                ▼
┌─────────────────────────────────────────────────────────────┐
│                    API Routes (Server)                        │
│                                                               │
│  POST /api/schedule         ← 예약 등록                      │
│  GET  /api/schedule         ← 예약 목록 조회                 │
│  DELETE /api/schedule/[slug]← 예약 취소                      │
│  GET  /api/schedule/process ← Cron 호출 (발행 처리)          │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  content/scheduled/                                          │
│  ├── queue.json        (예약 메타데이터 + 설정)              │
│  └── drafts/           (예약 대기 .md 파일)                  │
│                                                               │
│  발행 시: drafts/{slug}.md → content/posts/{slug}.md         │
└─────────────────────────────────────────────────────────────┘
                       │
                 Vercel Cron
              (매일 09:00 KST)
                       │
                       ▼
              GET /api/schedule/process
```

### 1.2 Data Flow

```
[날짜 예약 플로우]
글 생성 → 미리보기 → "날짜 예약" 선택 → datetime 입력
  → POST /api/schedule { mode: "datetime", publishAt: "..." }
  → queue.json에 항목 추가 + drafts/{slug}.md 저장
  → Cron이 process 호출 → 시간 도래 시 posts/로 이동

[대기열 플로우]
글 생성 → 미리보기 → "대기열 추가" 선택
  → POST /api/schedule { mode: "queue" }
  → 서버가 마지막 예약 시간 + interval 자동 계산
  → queue.json에 항목 추가 + drafts/{slug}.md 저장

[즉시 발행 플로우 (기존 유지)]
글 생성 → 미리보기 → "발행" 클릭
  → POST /api/posts (기존과 동일, 변경 없음)
```

---

## 2. Data Design

### 2.1 queue.json

**위치**: `frontend/content/scheduled/queue.json`

```typescript
interface QueueData {
  settings: {
    queueInterval: number;      // 대기열 간격 (시간, 기본 24)
    defaultPublishHour: number;  // 대기열 기본 발행 시각 (기본 9 = 오전 9시)
  };
  scheduled: ScheduledItem[];
}

interface ScheduledItem {
  slug: string;                 // 글 slug (파일명)
  title: string;                // 글 제목
  publishAt: string;            // 발행 예정 시간 (ISO 8601, KST)
  mode: "datetime" | "queue";   // 예약 모드
  createdAt: string;            // 예약 등록 시간
}
```

**초기 상태**:
```json
{
  "settings": {
    "queueInterval": 24,
    "defaultPublishHour": 9
  },
  "scheduled": []
}
```

### 2.2 대기열 시간 계산 로직

```typescript
function calculateNextQueueTime(queue: QueueData): string {
  const { queueInterval, defaultPublishHour } = queue.settings;
  const existing = queue.scheduled
    .map(item => new Date(item.publishAt).getTime())
    .sort((a, b) => a - b);

  if (existing.length === 0) {
    // 대기열 비어있으면: 내일 defaultPublishHour시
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
```

---

## 3. API Design

### 3.1 POST /api/schedule — 예약 등록

**위치**: `frontend/src/app/api/schedule/route.ts`

**Request**:
```json
{
  "title": "글 제목",
  "content": "마크다운 본문...",
  "tags": ["태그1", "태그2"],
  "aiFeatures": ["기능1"],
  "charCount": 1500,
  "mode": "datetime",
  "publishAt": "2026-03-31T21:00:00+09:00"
}
```

- `mode: "datetime"`: `publishAt` 필수
- `mode: "queue"`: `publishAt` 없음 (서버가 자동 계산)

**Response (성공)**:
```json
{
  "success": true,
  "slug": "my-post-title",
  "publishAt": "2026-03-31T21:00:00+09:00",
  "mode": "datetime"
}
```

**구현 로직**:
```
1. title, content 유효성 검증
2. slug 생성 (기존 POST /api/posts와 동일 로직)
3. mode === "queue"이면 publishAt 자동 계산
4. drafts/{slug}.md에 frontmatter + content 저장
5. queue.json의 scheduled 배열에 항목 추가
6. 응답 반환
```

### 3.2 GET /api/schedule — 예약 목록 조회

**위치**: `frontend/src/app/api/schedule/route.ts` (같은 파일)

**Response**:
```json
{
  "settings": {
    "queueInterval": 24,
    "defaultPublishHour": 9
  },
  "scheduled": [
    {
      "slug": "my-post",
      "title": "글 제목",
      "publishAt": "2026-03-31T21:00:00+09:00",
      "mode": "datetime",
      "createdAt": "2026-03-30T14:00:00+09:00"
    }
  ],
  "nextQueueSlot": "2026-04-01T09:00:00+09:00"
}
```

`nextQueueSlot`: 대기열 모드에서 다음 발행 시간 미리보기용

### 3.3 DELETE /api/schedule/[slug] — 예약 취소

**위치**: `frontend/src/app/api/schedule/[slug]/route.ts`

**구현**:
```
1. queue.json에서 해당 slug 제거
2. drafts/{slug}.md 삭제
3. 성공 응답
```

**Response**:
```json
{ "success": true, "message": "예약이 취소되었습니다." }
```

### 3.4 GET /api/schedule/process — 예약 처리

**위치**: `frontend/src/app/api/schedule/process/route.ts`

**보안**: Vercel Cron은 `Authorization: Bearer {CRON_SECRET}` 헤더 전송. 로컬에서는 체크 스킵.

**구현 로직**:
```typescript
export async function GET(request: Request) {
  // 1. Cron 인증 체크 (production에서만)
  if (process.env.VERCEL && request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. queue.json 읽기
  const queue = readQueue();
  const now = new Date();
  const toPublish: ScheduledItem[] = [];
  const remaining: ScheduledItem[] = [];

  // 3. 발행 대상 분류
  for (const item of queue.scheduled) {
    if (new Date(item.publishAt) <= now) {
      toPublish.push(item);
    } else {
      remaining.push(item);
    }
  }

  // 4. 발행 처리: drafts/ → posts/
  const published: string[] = [];
  for (const item of toPublish) {
    const draftPath = path.join(DRAFTS_DIR, `${item.slug}.md`);
    const postPath = path.join(POSTS_DIR, `${item.slug}.md`);

    if (fs.existsSync(draftPath)) {
      // 발행일을 오늘로 업데이트
      let content = fs.readFileSync(draftPath, "utf-8");
      content = content.replace(/^date: ".*"$/m, `date: "${now.toISOString().split("T")[0]}"`);
      fs.writeFileSync(postPath, content, "utf-8");
      fs.unlinkSync(draftPath);
      published.push(item.slug);
    }
  }

  // 5. queue.json 업데이트
  queue.scheduled = remaining;
  writeQueue(queue);

  return NextResponse.json({
    processed: published.length,
    published,
    remaining: remaining.length,
  });
}
```

---

## 4. Component Design

### 4.1 글 생성 페이지 수정 (create/page.tsx)

기존 "발행" 버튼 영역을 **발행 모드 선택**으로 교체:

```
┌─ 미리보기 ──────────────────────────────┐
│  제목: 글 제목                          │
│  본문...                                 │
│                                          │
│  ┌── 발행 모드 ─────────────────────┐   │
│  │ ○ 즉시 발행                      │   │
│  │ ○ 날짜 예약   [2026-03-31 21:00] │   │
│  │ ○ 대기열 추가  → 4/1 09:00 예정  │   │
│  └──────────────────────────────────┘   │
│                                          │
│  [다시 생성]  [발행/예약]               │
└──────────────────────────────────────────┘
```

**상태 추가**:
```typescript
type PublishMode = "immediate" | "datetime" | "queue";

const [publishMode, setPublishMode] = useState<PublishMode>("immediate");
const [scheduledDate, setScheduledDate] = useState("");   // datetime-local value
const [nextQueueSlot, setNextQueueSlot] = useState("");   // 서버에서 조회
```

**동작**:
- `publishMode === "immediate"`: 기존 `handlePublish` 호출 (POST /api/posts)
- `publishMode === "datetime"`: POST /api/schedule { mode: "datetime", publishAt }
- `publishMode === "queue"`: POST /api/schedule { mode: "queue" }

**대기열 슬롯 미리보기**: 페이지 로드 시 `GET /api/schedule`로 `nextQueueSlot` 조회

### 4.2 예약 현황 페이지 (/admin/schedule)

**위치**: `frontend/src/app/admin/schedule/page.tsx`

```
┌─ 예약 현황 ─────────────────────────────────────┐
│                                                   │
│  TopBar: "예약 현황"                              │
│                                                   │
│  ┌── 설정 ────────────────────────────────────┐  │
│  │ 대기열 간격: [24]시간   발행 시각: [09]:00 │  │
│  └────────────────────────────────────────────┘  │
│                                                   │
│  ┌── 예약 목록 ───────────────────────────────┐  │
│  │ 📅 my-post-title                           │  │
│  │    3월 31일 21:00 발행 (날짜 예약)          │  │
│  │    [취소] [즉시 발행]                       │  │
│  │ ─────────────────────────────────────────── │  │
│  │ 📋 another-post                            │  │
│  │    4월 1일 09:00 발행 (대기열)              │  │
│  │    [취소] [즉시 발행]                       │  │
│  └────────────────────────────────────────────┘  │
│                                                   │
│  ┌── 수동 처리 ──────────────────────────────┐   │
│  │ [예약 처리 실행] ← process API 수동 호출   │   │
│  └────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────┘
```

### 4.3 Sidebar 수정

**변경**: NAV_ITEMS에 예약 현황 추가

```typescript
{ icon: "schedule", label: "예약 현황", href: "/admin/schedule" },
```

**아이콘 추가**: `layout.tsx`의 Material Symbols URL에 `schedule` 아이콘 추가

---

## 5. File Structure

### 5.1 New Files

```
frontend/
├── src/app/api/schedule/
│   ├── route.ts                    # [NEW] POST (예약 등록) + GET (목록 조회)
│   ├── process/
│   │   └── route.ts                # [NEW] GET (Cron 발행 처리)
│   └── [slug]/
│       └── route.ts                # [NEW] DELETE (예약 취소)
├── src/app/admin/schedule/
│   └── page.tsx                    # [NEW] 예약 현황 페이지
├── src/lib/schedule.ts             # [NEW] queue.json 읽기/쓰기 유틸
├── content/scheduled/
│   ├── queue.json                  # [NEW] 예약 메타데이터
│   └── drafts/                     # [NEW] 예약 대기 글 저장
└── vercel.json                     # [NEW] Cron 설정
```

### 5.2 Modified Files

```
frontend/src/
├── app/admin/create/page.tsx       # [MOD] 발행 모드 선택 UI 추가
├── app/layout.tsx                  # [MOD] schedule 아이콘 추가
└── components/admin/Sidebar.tsx    # [MOD] 예약 현황 네비 추가
```

---

## 6. Implementation Order

### Phase 1: 유틸 + 데이터 (기반)

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 1 | `content/scheduled/queue.json` | 초기 데이터 생성 | 없음 |
| 2 | `lib/schedule.ts` | readQueue, writeQueue, calculateNextQueueTime 유틸 | #1 |

### Phase 2: API

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 3 | `api/schedule/route.ts` | POST (예약 등록) + GET (목록 조회) | #2 |
| 4 | `api/schedule/[slug]/route.ts` | DELETE (예약 취소) | #2 |
| 5 | `api/schedule/process/route.ts` | GET (Cron 발행 처리) | #2 |

### Phase 3: UI

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 6 | `admin/create/page.tsx` | 발행 모드 선택 UI (즉시/예약/대기열) | #3 |
| 7 | `admin/schedule/page.tsx` | 예약 현황 페이지 | #3, #4 |
| 8 | `components/admin/Sidebar.tsx` | 예약 현황 네비 추가 | 없음 |
| 9 | `app/layout.tsx` | schedule 아이콘 추가 | 없음 |

### Phase 4: Cron

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 10 | `vercel.json` | Cron 설정 (매일 00:00 UTC = 09:00 KST) | #5 |

---

## 7. lib/schedule.ts 상세 설계

**위치**: `frontend/src/lib/schedule.ts`

```typescript
import fs from "fs";
import path from "path";

const SCHEDULED_DIR = path.join(process.cwd(), "content/scheduled");
const QUEUE_PATH = path.join(SCHEDULED_DIR, "queue.json");
const DRAFTS_DIR = path.join(SCHEDULED_DIR, "drafts");
const POSTS_DIR = path.join(process.cwd(), "content/posts");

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

// 디렉토리 + 초기 파일 보장
export function ensureScheduleDir(): void;

// queue.json 읽기
export function readQueue(): QueueData;

// queue.json 쓰기
export function writeQueue(data: QueueData): void;

// 대기열 다음 발행 시간 계산
export function calculateNextQueueTime(queue: QueueData): string;

// 예약 항목 추가
export function addScheduledItem(
  item: Omit<ScheduledItem, "createdAt">
): void;

// 예약 항목 제거
export function removeScheduledItem(slug: string): boolean;

// slug 생성 (기존 posts route와 동일 로직)
export function generateSlug(title: string): string;
```

---

## 8. Vercel Cron 설정

**위치**: `frontend/vercel.json`

```json
{
  "crons": [
    {
      "path": "/api/schedule/process",
      "schedule": "0 0 * * *"
    }
  ]
}
```

- `"0 0 * * *"` = 매일 00:00 UTC = **09:00 KST**
- Vercel Hobby 플랜: 최대 1일 1회 (무료)
- 관리자 페이지에서 수동 트리거도 가능

---

## 9. Security

| 체크 | 구현 |
|------|------|
| Cron 엔드포인트 인증 | `CRON_SECRET` 환경변수로 Bearer 토큰 체크 |
| slug 검증 | 기존 posts API와 동일한 정규식 |
| 파일 경로 검증 | path traversal 방지 (slug에 `..` 차단) |

---

## 10. Testing Strategy

### 수동 테스트 체크리스트

**예약 등록**:
- [ ] 날짜 예약 모드: datetime 입력 → drafts/에 파일 생성 + queue.json 업데이트
- [ ] 대기열 모드: publishAt 자동 계산 → 기대 시간과 일치
- [ ] 즉시 발행: 기존과 동일하게 동작 (변경 없음)

**예약 처리**:
- [ ] process API 호출 → 시간 도래 글만 posts/로 이동
- [ ] 미도래 글은 queue에 유지
- [ ] 발행된 글의 date가 발행일로 업데이트

**예약 취소**:
- [ ] DELETE 호출 → drafts/ 파일 삭제 + queue.json에서 제거

**예약 현황 페이지**:
- [ ] 예약 목록 정상 표시
- [ ] 취소 버튼 동작
- [ ] 수동 처리 버튼 동작

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 - API/컴포넌트/데이터 상세 설계 | USER-L |
