# web-ui Design Document

> **Summary**: Next.js 블로그(SSG) + 관리자 UI(code.html) + FastAPI 백엔드 상세 설계
>
> **Project**: wp-auto-blog (Web UI)
> **Version**: 0.2.0
> **Author**: USER-L
> **Date**: 2026-03-27
> **Status**: Draft
> **Planning Doc**: [web-ui.plan.md](../../01-plan/features/web-ui.plan.md)

---

## 1. Overview

### 1.1 Design Goals

1. **독자 경험**: SSG로 빠른 페이지 로드 + SEO 최적화
2. **관리자 경험**: code.html Architect 디자인을 그대로 적용한 글 생성 UI
3. **비용 최소화**: Vercel(무료) + Railway(무료) 배포
4. **기존 자산 활용**: Python core/ 모듈 + code.html 디자인 재사용

### 1.2 Design Principles

- **SSG First**: 블로그 페이지는 빌드 시 정적 생성 (SEO + 성능)
- **모듈 재사용**: 기존 Python core/ 모듈을 FastAPI로 감싸서 그대로 사용
- **디자인 일관성**: code.html의 색상, 폰트, 레이아웃을 그대로 유지

---

## 2. Architecture

### 2.1 System Diagram

```
┌──────────── Vercel (무료) ────────────────┐
│                                            │
│  Next.js App Router                        │
│                                            │
│  [공개 블로그]        [관리자 /admin]       │
│  SSG 정적 페이지      CSR 클라이언트        │
│  /, /posts/[slug]     /admin/create        │
│  /tags/[tag]          /admin/posts         │
│                                            │
│  [API Routes - 프록시]                     │
│  /api/* -> FastAPI                         │
│                                            │
└─────────────────┬──────────────────────────┘
                  │ HTTPS
                  ▼
┌──────────── Railway (무료) ───────────────┐
│                                            │
│  FastAPI                                   │
│  POST /generate  (Claude API 글 생성)      │
│  POST /publish   (MDX 파일 생성 + 배포)    │
│  GET  /posts     (글 목록)                 │
│  POST /crosspost (네이버/티스토리 원고)     │
│                                            │
│  core/ 모듈 직접 import                    │
│  (sanitizer, generator, converter, etc.)   │
│                                            │
└────────────────────────────────────────────┘
```

### 2.2 Data Flow

```
[관리자] 코드+메모 입력
    │
    ▼ POST /api/generate
[FastAPI] sanitizer.mask_all() -> analyzer -> generator.generate_post()
    │
    ▼ JSON response
[관리자] 미리보기 표시 (PreviewModal)
    │
    ▼ POST /api/publish (확인 후)
[FastAPI] converter -> MDX 파일 저장 -> Vercel 재빌드 트리거
    │
    ▼ ISR 재검증
[공개 블로그] 새 글 반영
```

### 2.3 Dependencies

| Frontend | Backend | Shared |
|----------|---------|--------|
| next 14+ | fastapi | - |
| tailwindcss | uvicorn | - |
| @next/mdx | anthropic | - |
| gray-matter | nh3 | - |
| next-themes | cryptography | - |

---

## 3. Design Tokens (code.html 추출)

### 3.1 tailwind.config.ts

```typescript
const config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: "#4647d3",
        "primary-dim": "#3939c7",
        "primary-container": "#9396ff",
        secondary: "#8126cf",
        "secondary-container": "#e5c6ff",
        tertiary: "#006a34",
        "tertiary-container": "#6dfe9c",
        error: "#b41340",
        background: "#f5f7f9",
        surface: "#f5f7f9",
        "surface-container": "#e5e9eb",
        "surface-container-low": "#eef1f3",
        "surface-container-lowest": "#ffffff",
        "on-surface": "#2c2f31",
        "on-surface-variant": "#595c5e",
        outline: "#747779",
      },
      fontFamily: {
        headline: ["Manrope", "sans-serif"],
        body: ["Manrope", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "1rem",
        lg: "2rem",
        xl: "3rem",
        full: "9999px",
      },
    },
  },
};
```

### 3.2 Global Styles

```css
/* code.html에서 추출 */
.glass-card {
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(20px);
}
.bento-inner-shadow {
  box-shadow: inset 0 2px 4px 0 rgba(0, 0, 0, 0.05);
}
```

---

## 4. Page & Component Design

### 4.1 공개 블로그 페이지

#### `/` - 메인 페이지

```
┌──────────────────────────────────────────┐
│  Header: "Architect" 로고 + 네비 + 다크모드│
├──────────────────────────────────────────┤
│  Hero: 블로그 소개 (한 줄)                 │
├──────────────────────────────────────────┤
│  태그 필터 바: [전체] [OCR] [자동화] ...    │
├──────────────────────────────────────────┤
│  ┌─────────┐ ┌─────────┐ ┌─────────┐   │
│  │ PostCard│ │ PostCard│ │ PostCard│   │
│  │ 썸네일   │ │ 썸네일   │ │ 썸네일   │   │
│  │ 제목     │ │ 제목     │ │ 제목     │   │
│  │ 요약     │ │ 요약     │ │ 요약     │   │
│  │ 태그     │ │ 태그     │ │ 태그     │   │
│  └─────────┘ └─────────┘ └─────────┘   │
│  (3열 그리드, 모바일 1열)                  │
├──────────────────────────────────────────┤
│  Footer: 링크 + 저작권                     │
└──────────────────────────────────────────┘
```

#### `/posts/[slug]` - 글 상세

```
┌──────────────────────────────────────────┐
│  Header                                   │
├──────────────────────────────────────────┤
│  썸네일 이미지 (OG: 1200x630)             │
├──────────────────────────────────────────┤
│  제목 (h1)                                │
│  날짜 + 태그                              │
├──────────────────────────────────────────┤
│  본문 (prose 스타일)                       │
│  - 도입                                   │
│  - 해결                                   │
│  - 히스토리                               │
│  - 사용법                                 │
│  - 마무리                                 │
├──────────────────────────────────────────┤
│  AI가 파악한 기능 목록                      │
├──────────────────────────────────────────┤
│  관련 글 추천 (같은 태그)                   │
└──────────────────────────────────────────┘
```

### 4.2 관리자 페이지 (code.html 기반)

#### `/admin/create` - 글 생성 (핵심 페이지)

```
┌───────────┬──────────────────────────────────────────┐
│           │  TopBar: "Content Generator" + AI상태     │
│ Sidebar   ├─────────────────────┬────────────────────┤
│           │  [8열] Editor        │ [4열] Controls     │
│ Dashboard │                     │                    │
│ Content*  │  ┌ Generator Engine┐ │ Target Platform    │
│ Automation│  │ [code][article] │ │ [블로그][네이버]    │
│ Analytics │  │ 코드 에디터 영역  │ │ [티스토리][전체]    │
│ Settings  │  │ (다크 배경)      │ │                    │
│           │  │                 │ │ Personal Notes     │
│           │  │ ┌─프롬프트 입력─┐│ │ [메모 textarea]    │
│           │  │ │ 파일첨부 생성 ││ │                    │
│           │  │ └──────────────┘│ │ Tuning             │
│ [Create   │  └────────────────┘ │ Creativity [==--]   │
│  New Post]│                     │ Conciseness [=-]    │
│           │  Info Cards (3열)   │                    │
│           │  [최적화][톤][크레딧]│ [Include Emoji]     │
│           │                     │ [Auto-Schedule]     │
└───────────┴─────────────────────┴────────────────────┘
```

### 4.3 Component Specifications

#### `Sidebar.tsx` (code.html aside 변환)

```typescript
interface SidebarProps {
  activeItem: "dashboard" | "content" | "automation" | "analytics" | "settings";
}

// 네비 항목
const NAV_ITEMS = [
  { icon: "dashboard", label: "Dashboard", href: "/admin" },
  { icon: "edit_note", label: "Content", href: "/admin/create" },
  { icon: "auto_awesome", label: "Automation", href: "/admin/automation" },
  { icon: "insights", label: "Analytics", href: "/admin/analytics" },
  { icon: "settings", label: "Settings", href: "/admin/settings" },
];

// 하단: "Create New Post" 버튼 + Help Center
```

#### `CodeEditor.tsx` (code.html Generator Engine 변환)

```typescript
interface CodeEditorProps {
  mode: "code" | "article";        // 탭 전환
  onGenerate: (input: GenerateInput) => void;
  isGenerating: boolean;
}

interface GenerateInput {
  code: string;                    // 코드 또는 프로젝트 경로
  memo: string;                    // 프롬프트 입력 (floating textarea)
  attachments?: File[];            // 파일 첨부
}

// code 모드: 다크 배경 코드 에디터 (min-h-[500px], bg-[#1e1e2e])
// article 모드: 마크다운 직접 작성
// 하단 floating: textarea + 첨부 + "Generate with Claude" 버튼
```

#### `PlatformSelector.tsx` (code.html Target Platform 변환)

```typescript
type Platform = "blog" | "naver" | "tistory" | "all";

interface PlatformSelectorProps {
  selected: Platform;
  onChange: (platform: Platform) => void;
}

// 2x2 그리드 버튼
// blog: "블로그" (language 아이콘) - 기본 선택
// naver: "네이버" (edit_note 아이콘)
// tistory: "티스토리" (article 아이콘)
// all: "전체 발행" (select_all 아이콘)
```

#### `TuningPanel.tsx` (code.html Tuning 변환)

```typescript
interface TuningPanelProps {
  creativity: number;    // 0.0 ~ 1.0 (Claude temperature)
  conciseness: number;   // 0.0 ~ 1.0 (max_length 비례)
  includeEmoji: boolean;
  autoSchedule: boolean;
  onChange: (settings: TuningSettings) => void;
}

// Creativity 슬라이더: Low(0.2) ~ High(0.8) - 기본 0.8
// Conciseness 슬라이더: Short(500자) ~ Long(2000자) - 기본 0.5
// Include Emoji 토글
// Auto-Schedule 토글 (draft vs publish)
```

#### `PreviewModal.tsx`

```typescript
interface PreviewModalProps {
  post: GeneratedPost;
  onPublish: () => void;
  onRegenerate: () => void;
  onEdit: (edited: GeneratedPost) => void;
  onClose: () => void;
}

interface GeneratedPost {
  title: string;
  content: string;         // 마크다운
  aiFeatures: string[];
  tags: string[];
  charCount: number;
  maskingSummary: string;
}

// 미리보기: 제목 + 본문 + AI 기능 목록 + 마스킹 요약
// 하단 버튼: [발행] [재생성] [수동 수정] [취소]
```

#### `PostCard.tsx` (블로그 메인용)

```typescript
interface PostCardProps {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  date: string;
  thumbnail?: string;
}

// glass-card 스타일
// 썸네일 (next/image 최적화)
// 제목 + 요약(2줄) + 태그 + 날짜
```

---

## 5. API Specification (FastAPI)

### 5.1 Endpoints

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/generate` | Claude API 글 생성 | Required |
| POST | `/publish` | 글 발행 (MDX 저장) | Required |
| GET | `/posts` | 글 목록 조회 | Public |
| GET | `/posts/{slug}` | 글 상세 조회 | Public |
| POST | `/crosspost` | 네이버/티스토리 원고 생성 | Required |
| GET | `/logs` | 발행 이력 | Required |
| POST | `/scan` | 프로젝트 폴더 스캔 | Required |

### 5.2 POST /generate

**Request:**
```json
{
  "code": "import os\ndef main(): ...",
  "memo": "회사에서 반복 작업 자동화하려고 만든 프로그램",
  "creativity": 0.8,
  "maxLength": 2000
}
```

**Response (200):**
```json
{
  "title": "반복 작업을 자동으로 처리해주는 프로그램",
  "content": "## 이런 불편함, 있지 않으셨나요?\n...",
  "aiFeatures": ["CSV 파일 자동 처리", "보고서 생성"],
  "tags": ["자동화", "업무효율"],
  "charCount": 1847,
  "maskingSummary": "마스킹된 항목: 2건 (API키 1, DB접속 1)"
}
```

### 5.3 POST /publish

**Request:**
```json
{
  "title": "반복 작업을 자동으로 처리해주는 프로그램",
  "slug": "auto-task-processor",
  "content": "## 이런 불편함...",
  "tags": ["자동화", "업무효율"],
  "platform": "blog"
}
```

**Response (201):**
```json
{
  "slug": "auto-task-processor",
  "url": "/posts/auto-task-processor",
  "status": "published",
  "publishedAt": "2026-03-27T12:00:00Z"
}
```

### 5.4 POST /crosspost

**Request:**
```json
{
  "slug": "auto-task-processor",
  "platforms": ["naver", "tistory"]
}
```

**Response (200):**
```json
{
  "naver": { "content": "■ 이런 불편함...", "filename": "auto-task-processor.txt" },
  "tistory": { "content": "## 이런 불편함...", "filename": "auto-task-processor.md" }
}
```

---

## 6. Data Model

### 6.1 MDX Post File

```
content/posts/auto-task-processor.mdx
```

```mdx
---
title: "반복 작업을 자동으로 처리해주는 프로그램"
slug: "auto-task-processor"
date: "2026-03-27"
tags: ["자동화", "업무효율"]
summary: "CSV 파일 처리부터 보고서 생성까지 한 번에"
thumbnail: "/og/auto-task-processor.png"
aiFeatures:
  - "CSV 파일 자동 처리"
  - "보고서 생성"
charCount: 1847
---

## 이런 불편함, 있지 않으셨나요?

(본문...)
```

### 6.2 Posts 로드 (lib/posts.ts)

```typescript
interface Post {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  thumbnail: string;
  aiFeatures: string[];
  charCount: number;
  content: string;     // MDX 본문
}

function getAllPosts(): Post[]          // 전체 글 (SSG용)
function getPostBySlug(slug: string): Post  // 단일 글
function getPostsByTag(tag: string): Post[] // 태그별
function getAllTags(): string[]         // 전체 태그
```

---

## 7. SEO Design

### 7.1 메타태그 (per page)

```html
<title>{post.title} | Architect Blog</title>
<meta name="description" content="{post.summary}" />
<meta property="og:title" content="{post.title}" />
<meta property="og:description" content="{post.summary}" />
<meta property="og:image" content="/og/{post.slug}.png" />
<meta property="og:type" content="article" />
<link rel="canonical" href="https://yourdomain.com/posts/{slug}" />
```

### 7.2 sitemap.xml (자동 생성)

```typescript
// app/sitemap.ts
export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  return [
    { url: "https://yourdomain.com", lastModified: new Date() },
    ...posts.map(post => ({
      url: `https://yourdomain.com/posts/${post.slug}`,
      lastModified: new Date(post.date),
    })),
  ];
}
```

### 7.3 robots.txt

```
User-agent: *
Allow: /
Disallow: /admin
Sitemap: https://yourdomain.com/sitemap.xml
```

---

## 8. Security

| # | 항목 | 방법 |
|---|------|------|
| 1 | 관리자 접근 제어 | 환경변수 `ADMIN_PASSWORD` + middleware 체크 |
| 2 | /admin 검색 차단 | robots.txt Disallow + noindex |
| 3 | API 인증 | Bearer token (환경변수 `API_SECRET`) |
| 4 | CORS | Next.js API Routes 프록시 (동일 도메인) |
| 5 | 코드 마스킹 | 기존 sanitizer.py 그대로 사용 |
| 6 | HTML Sanitize | 기존 html_sanitizer.py 그대로 사용 |
| 7 | API 키 보호 | FastAPI 서버 환경변수 (클라이언트 미노출) |

---

## 9. Implementation Order

### Phase 1: Next.js 프로젝트 + 블로그 (6개 파일)

```
1. frontend/ Next.js 프로젝트 초기화 (npx create-next-app)
2. tailwind.config.ts (code.html 디자인 토큰)
3. app/layout.tsx (Manrope 폰트 + 글로벌 스타일)
4. lib/posts.ts (MDX 로드 유틸)
5. app/page.tsx (메인 - PostCard 그리드)
6. app/posts/[slug]/page.tsx (글 상세 - SSG)
7. app/tags/[tag]/page.tsx (태그별 목록)
8. app/sitemap.ts + robots.ts (SEO)
9. components/blog/PostCard.tsx + PostContent.tsx + TagList.tsx
```

### Phase 2: 관리자 UI (8개 컴포넌트)

```
10. app/admin/layout.tsx (Sidebar + TopBar)
11. components/admin/Sidebar.tsx
12. components/admin/TopBar.tsx
13. app/admin/page.tsx (대시보드)
14. app/admin/create/page.tsx (글 생성)
15. components/admin/CodeEditor.tsx
16. components/admin/PlatformSelector.tsx + TuningPanel.tsx + MemoInput.tsx
17. components/admin/PreviewModal.tsx
18. app/admin/posts/page.tsx (글 관리)
```

### Phase 3: FastAPI 백엔드 (5개 라우트)

```
19. backend/api/main.py (FastAPI 앱 + CORS)
20. backend/api/routes/generate.py (POST /generate)
21. backend/api/routes/publish.py (POST /publish)
22. backend/api/routes/crosspost.py (POST /crosspost)
23. backend/api/routes/posts.py (GET /posts)
24. backend/core/ (기존 모듈 복사 + 경로 조정)
```

### Phase 4: 연동 + 배포

```
25. lib/api.ts (FastAPI 호출 클라이언트)
26. Next.js API Routes 프록시 (/api/* -> FastAPI)
27. 예시 글 MDX 2편
28. Vercel 배포 설정
29. Railway 배포 설정
30. 커스텀 도메인 + HTTPS
```

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-27 | 초안 | USER-L |
