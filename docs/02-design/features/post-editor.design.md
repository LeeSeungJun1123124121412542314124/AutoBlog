# post-editor Design Document

> **Summary**: 마크다운 + 블록 하이브리드 에디터 상세 설계
>
> **Feature**: post-editor
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Plan Reference**: [post-editor.plan.md](../../01-plan/features/post-editor.plan.md)

---

## 1. Architecture Overview

### 1.1 System Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Admin Pages (Client)                       │
│                                                               │
│  /admin/posts/[slug]/edit          /admin/create              │
│         │                              │                      │
│         └──────────┬───────────────────┘                      │
│                    ▼                                          │
│  ┌─────────────────────────────────┐                          │
│  │         PostEditor.tsx           │                          │
│  │  ┌───────────────────────────┐  │                          │
│  │  │    EditorToolbar.tsx      │  │                          │
│  │  │ [B][I][H2][📷][💰][👁]  │  │                          │
│  │  └───────────────────────────┘  │                          │
│  │  ┌────────────┬──────────────┐  │                          │
│  │  │  Write Tab │ Preview Tab  │  │                          │
│  │  ├────────────┼──────────────┤  │                          │
│  │  │ <textarea> │ Markdown     │  │                          │
│  │  │  markdown  │ Preview.tsx  │  │                          │
│  │  │  editing   │ (rendered)   │  │                          │
│  │  └────────────┴──────────────┘  │                          │
│  └──────────┬──────────────────────┘                          │
│             │ upload                                          │
│             ▼                                                 │
│  ┌──────────────────┐    ┌──────────────────┐                 │
│  │ POST /api/upload  │    │ GET /api/images/  │                │
│  │ (이미지 업로드)   │    │ [slug]/[filename] │                │
│  └────────┬─────────┘    └────────┬─────────┘                 │
│           │                       │                           │
└───────────┼───────────────────────┼───────────────────────────┘
            ▼                       ▼
┌─────────────────────────────────────────────┐
│  content/posts/images/{slug}/{filename}      │
│  (파일 시스템 저장)                           │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                 Public Blog (SSR/SSG)                         │
│                                                               │
│  /posts/[slug]                                                │
│         │                                                     │
│         ▼                                                     │
│  parseContent() ─── 확장 ──┐                                  │
│  (기존 마크다운 파서)       │                                  │
│                             ├─ ![alt](url) → <img>            │
│                             ├─ <!-- adsense --> → <AdSlot>    │
│                             └─ <!-- adsense:fmt --> → <AdSlot>│
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Data Flow

```
[이미지 삽입 플로우]
파일 선택/드롭 → POST /api/upload (slug, file)
                     │
                     ├─ 파일 타입 검증 (jpg/png/gif/webp)
                     ├─ 파일명 sanitize
                     ├─ 5MB 크기 제한 체크
                     ├─ content/posts/images/{slug}/ 에 저장
                     │
                     └─ 응답: { url: "/api/images/{slug}/{filename}" }
                              │
                              ▼
            textarea 커서 위치에 ![alt](url) 삽입

[AdSense 삽입 플로우]
AdSense 버튼 클릭 → 포맷 선택 (auto/rectangle/horizontal)
                         │
                         ▼
          textarea 커서 위치에 <!-- adsense:format --> 삽입

[글 저장 플로우 (기존과 동일)]
저장 → PUT /api/posts/[slug] → .md 파일 저장
       (마크다운에 이미지/adsense 마커 포함된 채로 저장)

[글 렌더링 플로우]
.md 파일 → parseContent() → ![alt](url) → <img> 렌더링
                           → <!-- adsense --> → <AdSlot> 렌더링
```

---

## 2. Component Design

### 2.1 Component Tree

```
PostEditor (메인 에디터)
├── EditorToolbar (서식 + 미디어 버튼)
│   ├── FormatButtons (Bold, Italic, H2, H3, Code, Quote, List)
│   ├── ImageUploadButton → triggers ImageUploader
│   ├── AdSenseButton → triggers AdSenseInserter
│   └── PreviewToggle (편집/미리보기 탭 전환)
├── [Write 탭] textarea (마크다운 편집)
│   └── drag-and-drop overlay (이미지 드롭존)
├── [Preview 탭] MarkdownPreview
│   └── parseContent() 결과 렌더링
├── ImageUploader (이미지 업로드 팝오버)
│   ├── FileInput (파일 선택)
│   ├── AltTextInput (대체 텍스트)
│   └── UploadProgress (업로드 진행바)
└── AdSenseInserter (AdSense 삽입 팝오버)
    └── FormatSelector (auto/rectangle/horizontal)
```

### 2.2 PostEditor.tsx

**위치**: `frontend/src/components/admin/PostEditor.tsx`

**역할**: 에디터 메인 컴포넌트. toolbar + textarea + preview를 통합 관리.

```typescript
interface PostEditorProps {
  value: string;                          // 마크다운 텍스트
  onChange: (value: string) => void;      // 변경 콜백
  slug: string;                           // 이미지 저장용 slug
  placeholder?: string;
  minHeight?: number;
}

interface PostEditorState {
  activeTab: "write" | "preview";         // 현재 탭
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  isUploading: boolean;                   // 이미지 업로드 중
  showImageUploader: boolean;             // 이미지 팝오버 표시
  showAdSenseInserter: boolean;           // AdSense 팝오버 표시
}
```

**핵심 메서드**:

| 메서드 | 역할 |
|--------|------|
| `insertAtCursor(text: string)` | textarea 커서 위치에 텍스트 삽입 |
| `wrapSelection(before: string, after: string)` | 선택 텍스트를 before/after로 감싸기 |
| `handleImageUpload(file: File)` | 이미지 업로드 후 마크다운 삽입 |
| `handleAdSenseInsert(format: string)` | AdSense 마커 삽입 |
| `handleDrop(e: DragEvent)` | 드래그앤드롭 이미지 처리 |

**커서 위치 관리**:

```typescript
// textarea의 selectionStart/selectionEnd 활용
function insertAtCursor(textarea: HTMLTextAreaElement, text: string) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const before = textarea.value.substring(0, start);
  const after = textarea.value.substring(end);

  // 이미지/AdSense는 독립 라인이므로 앞뒤 빈 줄 추가
  const needNewlineBefore = before.length > 0 && !before.endsWith("\n\n");
  const needNewlineAfter = after.length > 0 && !after.startsWith("\n\n");

  const prefix = needNewlineBefore ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
  const suffix = needNewlineAfter ? (after.startsWith("\n") ? "\n" : "\n\n") : "";

  const newValue = before + prefix + text + suffix + after;
  onChange(newValue);

  // 커서를 삽입된 텍스트 뒤로 이동
  requestAnimationFrame(() => {
    textarea.selectionStart = textarea.selectionEnd =
      start + prefix.length + text.length;
    textarea.focus();
  });
}
```

### 2.3 EditorToolbar.tsx

**위치**: `frontend/src/components/admin/EditorToolbar.tsx`

**역할**: 서식 버튼 + 이미지/AdSense 삽입 버튼 + 탭 전환.

```typescript
interface EditorToolbarProps {
  activeTab: "write" | "preview";
  onTabChange: (tab: "write" | "preview") => void;
  onFormat: (type: FormatType) => void;
  onImageClick: () => void;
  onAdSenseClick: () => void;
  disabled?: boolean;  // preview 모드에서 서식 버튼 비활성화
}

type FormatType =
  | "bold"        // **text**
  | "italic"      // *text*
  | "h2"          // ## heading
  | "h3"          // ### heading
  | "code"        // ```code```
  | "quote"       // > quote
  | "ul"          // - item
  | "ol"          // 1. item
  | "hr";         // ---
```

**버튼 배치**:

```
┌──────────────────────────────────────────────────────────┐
│ [B][I] | [H2][H3] | [<>][❝][-][•][1.] | [📷][💰] | [편집|미리보기] │
│  서식     제목      블록 요소             미디어       탭 전환         │
└──────────────────────────────────────────────────────────┘
```

**서식 동작 매핑**:

| 버튼 | 선택 없음 | 텍스트 선택 시 |
|------|-----------|--------------|
| **B** | `**텍스트**` 삽입 + "텍스트" 선택 | `**선택텍스트**` 감싸기 |
| *I* | `*텍스트*` 삽입 + "텍스트" 선택 | `*선택텍스트*` 감싸기 |
| H2 | `## ` 줄 앞에 삽입 | `## 선택텍스트` 변환 |
| H3 | `### ` 줄 앞에 삽입 | `### 선택텍스트` 변환 |
| Code | ` ```\n\n``` ` 삽입 | ` ```\n선택텍스트\n``` ` 감싸기 |
| Quote | `> ` 줄 앞에 삽입 | `> 선택텍스트` 변환 |
| HR | `\n---\n` 삽입 | 동일 |
| UL | `- ` 줄 앞에 삽입 | 각 줄에 `- ` 추가 |
| OL | `1. ` 줄 앞에 삽입 | 각 줄에 번호 추가 |

### 2.4 ImageUploader.tsx

**위치**: `frontend/src/components/admin/ImageUploader.tsx`

**역할**: 이미지 파일 선택 + alt 텍스트 입력 + 업로드.

```typescript
interface ImageUploaderProps {
  slug: string;                              // 이미지 저장 폴더명
  onUpload: (markdown: string) => void;      // 업로드 완료 → 마크다운 반환
  onClose: () => void;
}

interface UploadState {
  file: File | null;
  altText: string;
  uploading: boolean;
  progress: number;     // 0-100
  error: string | null;
}
```

**UI 레이아웃** (팝오버):

```
┌─ 이미지 삽입 ─────────────────────┐
│                                    │
│  ┌──────────────────────────────┐  │
│  │  📷 이미지를 선택하세요      │  │
│  │     또는 드래그앤드롭         │  │
│  │  [파일 선택]                  │  │
│  └──────────────────────────────┘  │
│                                    │
│  파일: screenshot.png (240KB)      │
│                                    │
│  대체 텍스트 (alt):                │
│  ┌──────────────────────────────┐  │
│  │ 프로그램 메인 화면 스크린샷  │  │
│  └──────────────────────────────┘  │
│                                    │
│         [취소]  [삽입]             │
└────────────────────────────────────┘
```

**업로드 흐름**:

```
1. 파일 선택 (input[type=file] 또는 드래그앤드롭)
2. 클라이언트 검증:
   - 파일 타입: image/jpeg, image/png, image/gif, image/webp
   - 파일 크기: <= 5MB
3. alt 텍스트 입력 (선택사항, 기본값: 파일명)
4. FormData 전송: POST /api/upload { slug, file }
5. 응답: { url: "/api/images/{slug}/{filename}" }
6. 콜백: onUpload(`![${altText}](${url})`)
```

### 2.5 AdSenseInserter.tsx

**위치**: `frontend/src/components/admin/AdSenseInserter.tsx`

**역할**: AdSense 포맷 선택 + 마커 삽입.

```typescript
interface AdSenseInserterProps {
  onInsert: (marker: string) => void;     // 마커 문자열 반환
  onClose: () => void;
}

type AdFormat = "auto" | "rectangle" | "horizontal";
```

**UI 레이아웃** (팝오버):

```
┌─ AdSense 삽입 ──────────────────┐
│                                   │
│  광고 포맷 선택:                  │
│                                   │
│  ○ 자동 (auto)        ← default  │
│  ○ 사각형 (rectangle)            │
│  ○ 가로형 (horizontal)           │
│                                   │
│  미리보기:                        │
│  ┌───── AD SLOT (auto) ────────┐  │
│  │                              │  │
│  └──────────────────────────────┘  │
│                                   │
│          [취소]  [삽입]           │
└───────────────────────────────────┘
```

**삽입 결과**:

| 선택 | 삽입되는 마크다운 |
|------|-------------------|
| auto | `<!-- adsense -->` |
| rectangle | `<!-- adsense:rectangle -->` |
| horizontal | `<!-- adsense:horizontal -->` |

### 2.6 MarkdownPreview.tsx

**위치**: `frontend/src/components/admin/MarkdownPreview.tsx`

**역할**: 마크다운을 렌더링하여 미리보기로 표시. `parseContent` 로직 재사용.

```typescript
interface MarkdownPreviewProps {
  content: string;
  style?: React.CSSProperties;
}
```

**구현 방식**:
- `parseContent`를 별도 유틸 함수로 추출 (현재 `posts/[slug]/page.tsx` 안에 인라인)
- `frontend/src/lib/parseContent.tsx` 로 분리
- 에디터 미리보기와 공개 블로그 페이지에서 동일 파서 공유

---

## 3. parseContent 확장 설계

### 3.1 현재 지원 문법 (변경 없음)

| 문법 | 렌더링 | 위치 |
|------|--------|------|
| `## ~ ######` | `<h2>` ~ `<h6>` | L290-312 |
| ` ``` ` | 코드 블록 | L322-344 |
| `\|...\|` | 테이블 | L347-386 |
| `> ` | 인용 | L390-398 |
| `- ` | 비순서 리스트 | L401-426 |
| `1. ` | 순서 리스트 | L429-445 |
| `---` | 수평선 | L315-318 |
| `**bold**` | 볼드 (인라인) | parseInline |
| `*italic*` | 이탤릭 (인라인) | parseInline |
| `` `code` `` | 인라인 코드 | parseInline |
| `[text](url)` | 링크 (인라인) | parseInline |

### 3.2 추가할 문법

#### 3.2.1 이미지: `![alt](url)`

**파싱 위치**: paragraph 파싱 전에 체크 (단독 라인인 경우)

```typescript
// 이미지 라인 (단독)
const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
if (imageMatch) {
  const alt = imageMatch[1];
  const src = imageMatch[2];
  elements.push(
    <figure key={i} style={{
      margin: "32px 0",
      textAlign: "center",
    }}>
      <img
        src={src}
        alt={alt}
        style={{
          maxWidth: "100%",
          borderRadius: 8,
          border: "1px solid var(--color-border)",
        }}
        loading="lazy"
      />
      {alt && (
        <figcaption style={{
          fontSize: 13,
          color: "var(--color-text-secondary)",
          marginTop: 12,
          fontStyle: "italic",
        }}>
          {alt}
        </figcaption>
      )}
    </figure>
  );
  i++;
  continue;
}
```

**인라인 이미지** (텍스트 중간에 있는 경우):
- 현 단계에서는 미지원 (이미지는 항상 단독 라인)
- parseInline에서 이미지 문법을 만나면 그대로 텍스트로 표시

#### 3.2.2 AdSense: `<!-- adsense -->` / `<!-- adsense:format -->`

**파싱 위치**: 모든 다른 파서 전에 체크 (HTML 주석이므로 최우선)

```typescript
// AdSense 마커
const adsenseMatch = line.trim().match(/^<!--\s*adsense(?::(\w+))?\s*-->$/);
if (adsenseMatch) {
  const format = (adsenseMatch[1] || "auto") as "auto" | "rectangle" | "horizontal";
  elements.push(
    <div key={`ad-${i}`} style={{ margin: "32px 0" }}>
      <AdSlot format={format} />
    </div>
  );
  i++;
  continue;
}
```

### 3.3 parseContent 리팩토링: 유틸 분리

**현재**: `frontend/src/app/posts/[slug]/page.tsx` 안에 `parseContent()`, `parseInline()`, `extractHeadings()` 인라인 정의

**변경**: `frontend/src/lib/parseContent.tsx` 로 분리

```typescript
// frontend/src/lib/parseContent.tsx
export function parseContent(content: string): React.ReactNode[];
export function parseInline(text: string): React.ReactNode[];
export function extractHeadings(content: string): Heading[];
```

**사용처**:
- `app/posts/[slug]/page.tsx` → import { parseContent, extractHeadings }
- `components/admin/MarkdownPreview.tsx` → import { parseContent }

---

## 4. API Design

### 4.1 POST /api/upload — 이미지 업로드

**위치**: `frontend/src/app/api/upload/route.ts`

**Request**:
```
POST /api/upload
Content-Type: multipart/form-data

Fields:
  - slug: string (필수, 이미지 저장 폴더명)
  - file: File (필수, 이미지 파일)
```

**Response (성공)**:
```json
{
  "success": true,
  "url": "/api/images/file-renamer/screenshot.png",
  "filename": "screenshot.png",
  "size": 245760
}
```

**Response (에러)**:
```json
{ "error": "이미지 파일만 업로드할 수 있습니다. (jpg, png, gif, webp)" }
{ "error": "파일 크기는 5MB를 초과할 수 없습니다." }
{ "error": "slug가 필요합니다." }
```

**구현 로직**:

```typescript
export async function POST(request: Request) {
  const formData = await request.formData();
  const slug = formData.get("slug") as string;
  const file = formData.get("file") as File;

  // 1. 입력 검증
  if (!slug || !file) → 400
  if (!/^[가-힣a-zA-Z0-9-]+$/.test(slug)) → 400 (path traversal 방지)

  // 2. 파일 타입 검증
  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  if (!allowedTypes.includes(file.type)) → 400

  // 3. 파일 크기 검증
  if (file.size > 5 * 1024 * 1024) → 400  // 5MB

  // 4. 파일명 sanitize
  const safeName = sanitizeFilename(file.name);

  // 5. 디렉토리 생성 + 파일 저장
  const dir = path.join(process.cwd(), "content/posts/images", slug);
  mkdirSync(dir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  writeFileSync(path.join(dir, safeName), buffer);

  // 6. URL 반환
  return { url: `/api/images/${slug}/${safeName}` };
}
```

**파일명 sanitize 규칙**:
```typescript
function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9가-힣._-]/g, "_")  // 허용 문자만
    .replace(/\.{2,}/g, ".")                   // 연속 점 방지
    .slice(0, 100);                            // 길이 제한
}
```

### 4.2 GET /api/images/[slug]/[filename] — 이미지 서빙

**위치**: `frontend/src/app/api/images/[slug]/[filename]/route.ts`

**Request**:
```
GET /api/images/file-renamer/screenshot.png
```

**Response**: 이미지 바이너리 (Content-Type 자동 감지)

**구현 로직**:

```typescript
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; filename: string }> }
) {
  const { slug, filename } = await params;

  // path traversal 방지
  if (slug.includes("..") || filename.includes("..")) → 400

  const filePath = path.join(
    process.cwd(), "content/posts/images",
    decodeURIComponent(slug),
    decodeURIComponent(filename)
  );

  if (!existsSync(filePath)) → 404

  const buffer = readFileSync(filePath);
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".png": "image/png", ".gif": "image/gif",
    ".webp": "image/webp",
  };

  return new Response(buffer, {
    headers: {
      "Content-Type": mimeTypes[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
```

---

## 5. File Structure

### 5.1 New Files

```
frontend/src/
├── lib/
│   └── parseContent.tsx          # [NEW] 파서 유틸 분리
├── components/admin/
│   ├── PostEditor.tsx            # [NEW] 메인 에디터 컴포넌트
│   ├── EditorToolbar.tsx         # [NEW] 툴바
│   ├── ImageUploader.tsx         # [NEW] 이미지 업로드 팝오버
│   ├── AdSenseInserter.tsx       # [NEW] AdSense 삽입 팝오버
│   └── MarkdownPreview.tsx       # [NEW] 미리보기 렌더링
├── app/api/
│   ├── upload/
│   │   └── route.ts              # [NEW] 이미지 업로드 API
│   └── images/
│       └── [slug]/
│           └── [filename]/
│               └── route.ts      # [NEW] 이미지 서빙 API
└── content/posts/
    └── images/                   # [NEW] 이미지 저장 디렉토리
```

### 5.2 Modified Files

```
frontend/src/
├── app/posts/[slug]/page.tsx     # [MOD] parseContent → lib/parseContent import로 변경
└── app/admin/posts/[slug]/edit/
    └── page.tsx                  # [MOD] textarea → PostEditor 교체
```

---

## 6. Implementation Order

### Phase 1: 파서 분리 + 확장 (기반)

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 1 | `lib/parseContent.tsx` | parseContent/parseInline/extractHeadings를 유틸로 분리 | 없음 |
| 2 | `lib/parseContent.tsx` | 이미지 렌더링 추가: `![alt](url)` → `<figure><img>` | #1 |
| 3 | `lib/parseContent.tsx` | AdSense 렌더링 추가: `<!-- adsense -->` → `<AdSlot>` | #1 |
| 4 | `app/posts/[slug]/page.tsx` | 인라인 파서 → `lib/parseContent` import로 교체 | #1 |

### Phase 2: API (서버)

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 5 | `app/api/upload/route.ts` | 이미지 업로드 API (검증 + 저장) | 없음 |
| 6 | `app/api/images/[slug]/[filename]/route.ts` | 이미지 서빙 API | 없음 |

### Phase 3: 에디터 컴포넌트 (클라이언트)

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 7 | `components/admin/EditorToolbar.tsx` | 툴바 UI + 서식 콜백 | 없음 |
| 8 | `components/admin/ImageUploader.tsx` | 이미지 업로드 팝오버 | #5 |
| 9 | `components/admin/AdSenseInserter.tsx` | AdSense 삽입 팝오버 | 없음 |
| 10 | `components/admin/MarkdownPreview.tsx` | 미리보기 렌더링 | #1 |
| 11 | `components/admin/PostEditor.tsx` | 메인 에디터 통합 | #7,8,9,10 |

### Phase 4: 페이지 연동

| 순서 | 파일 | 작업 | 의존성 |
|:----:|------|------|--------|
| 12 | `app/admin/posts/[slug]/edit/page.tsx` | textarea → PostEditor 교체 | #11 |
| 13 | `app/admin/create/page.tsx` | 미리보기에 PostEditor 적용 (선택) | #11 |

---

## 7. UI/UX Specifications

### 7.1 에디터 전체 레이아웃

```
┌─ 글 수정 ──────────────────────────────────────────────┐
│ TopBar                                                   │
├──────────────────────────────────────┬───────────────────┤
│                                      │                   │
│  ┌── EditorToolbar ───────────────┐  │  날짜, 태그,     │
│  │ [B][I]|[H2][H3]|[<>][❝][-]   │  │  AI 기능 등      │
│  │ [•][1.]|[📷 이미지][💰 광고]  │  │  (기존 사이드바)  │
│  │              [✏️ 편집|👁 미리보기]│  │                   │
│  ├────────────────────────────────┤  │                   │
│  │                                │  │                   │
│  │  textarea (편집 모드)          │  │                   │
│  │  또는                          │  │                   │
│  │  MarkdownPreview (미리보기)    │  │                   │
│  │                                │  │                   │
│  │  min-height: 500px             │  │                   │
│  │                                │  │                   │
│  ├────────────────────────────────┤  │                   │
│  │ 1,380자 (적정)    [취소][저장] │  │                   │
│  └────────────────────────────────┘  │                   │
│                                      │                   │
└──────────────────────────────────────┴───────────────────┘
```

### 7.2 스타일 가이드

**툴바**:
- 배경: `#fff`, 하단 border: `1px solid #e8e8e8`
- 버튼: 32x32px, border-radius 6px, hover시 `#f0f0f0`
- 구분선: `|` → 1px solid #e8e8e8, margin 0 8px
- 활성 탭: `font-weight: 700`, 하단 2px 인디케이터

**이미지 블록** (미리보기에서):
- `<figure>`: margin 32px 0, text-align center
- `<img>`: max-width 100%, border-radius 8px, border 1px solid #e8e8e8
- `<figcaption>`: font-size 13px, color secondary, italic

**AdSense 블록** (미리보기에서):
- 기존 `AdSlot` 컴포넌트 그대로 사용
- 개발 환경: dashed border + "AD SLOT" 텍스트
- 운영 환경: 빈 div (AdSense가 채움)

### 7.3 드래그앤드롭 UX

```
[평상시]
┌───────────────────────────┐
│  마크다운 텍스트 편집...   │
│                           │
└───────────────────────────┘

[파일 드래그 중 - 오버레이 표시]
┌───────────────────────────┐
│  ┌─────────────────────┐  │
│  │                     │  │
│  │  📷 여기에 놓으면   │  │
│  │    이미지가 삽입됩니다│  │
│  │                     │  │
│  └─────────────────────┘  │
└───────────────────────────┘
border: 2px dashed #4647d3
background: rgba(70,71,211,0.05)
```

---

## 8. Security Considerations

### 8.1 파일 업로드 보안

| 체크 | 구현 |
|------|------|
| MIME 타입 검증 | `file.type` 화이트리스트: `image/jpeg`, `image/png`, `image/gif`, `image/webp` |
| 파일 크기 제한 | 5MB 초과 시 거부 |
| 파일명 sanitize | 허용: `a-zA-Z0-9가-힣._-`, 나머지 → `_` 치환 |
| Path traversal 방지 | slug/filename에 `..` 포함 시 거부 |
| slug 검증 | 정규식: `/^[가-힣a-zA-Z0-9-]+$/` |

### 8.2 이미지 서빙 보안

| 체크 | 구현 |
|------|------|
| Path traversal | slug, filename에 `..`, `/`, `\` 포함 시 거부 |
| Content-Type 강제 | 확장자 기반 MIME 매핑, 비이미지 확장자 거부 |
| Cache 헤더 | `Cache-Control: public, max-age=31536000, immutable` |

---

## 9. Testing Strategy

### 9.1 수동 테스트 체크리스트

**parseContent 확장**:
- [ ] 기존 글 렌더링 깨짐 없음 확인
- [ ] `![alt](url)` 이미지 렌더링 확인
- [ ] `<!-- adsense -->` AdSlot 렌더링 확인
- [ ] `<!-- adsense:rectangle -->` 포맷 지정 렌더링 확인

**이미지 업로드**:
- [ ] jpg, png, gif, webp 파일 업로드 성공
- [ ] txt, exe 등 비이미지 파일 거부
- [ ] 6MB 파일 거부 + 에러 메시지
- [ ] 한글 파일명 정상 처리
- [ ] 특수문자 파일명 sanitize 확인
- [ ] 같은 이름 파일 재업로드 시 덮어쓰기

**에디터**:
- [ ] 툴바 서식 버튼 동작 (bold, italic, h2 등)
- [ ] 이미지 삽입 → 커서 위치에 마크다운 삽입
- [ ] AdSense 삽입 → 커서 위치에 마커 삽입
- [ ] 드래그앤드롭 이미지 업로드
- [ ] 편집/미리보기 탭 전환
- [ ] 미리보기에서 이미지 + AdSense 표시

---

## 10. Dependency Changes

**추가 의존성**: 없음 (외부 라이브러리 추가 없이 구현)

기존 프로젝트의 Next.js API Routes + React만으로 구현.

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 - 컴포넌트/API/파서 상세 설계 | USER-L |
