# post-editor Planning Document

> **Summary**: 마크다운 + 블록 하이브리드 에디터 (이미지 삽입 + AdSense 태그 삽입)
>
> **Project**: wp-auto-blog (Web UI 확장)
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Related**: [web-ui.plan.md](web-ui.plan.md)

---

## 1. Overview

### 1.1 Purpose

현재 글 수정 페이지(`/admin/posts/[slug]/edit`)의 단순 textarea를 **마크다운 + 블록 하이브리드 에디터**로 업그레이드하여:
1. **이미지 삽입** - 원하는 위치에 사진을 업로드/삽입하고 미리보기 확인
2. **AdSense 태그 삽입** - 원하는 위치에 구글 애드센스 광고 블록 삽입
3. **실시간 미리보기** - 마크다운 편집과 동시에 렌더링 결과 확인

### 1.2 Background

- 현재 에디터: 단순 `<textarea>`로 마크다운만 편집 가능
- 글은 Claude API가 마크다운으로 생성 → 사용자가 이미지/광고 위치를 직접 지정 필요
- `parseContent`(커스텀 마크다운 파서)에 이미지/AdSense 렌더링 미지원
- `AdSlot` 컴포넌트는 존재하지만 글 본문에 미연동

### 1.3 Editor Concept: 마크다운 + 블록 하이브리드

```
기본 편집: 마크다운 textarea (기존과 동일)
블록 삽입: 이미지/AdSense만 시각적 블록 UI로 삽입
저장 형식: 마크다운 (기존 호환 100%)

┌─────────────────────────────────────────────────┐
│ [B] [I] [H2] [H3] [📷 이미지] [💰 AdSense]     │
├─────────────────────────────────────────────────┤
│                                                  │
│  ## 이런 불편함, 있지 않으셨나요?                │
│                                                  │
│  본문 마크다운 텍스트...                         │
│                                                  │
│  ┌─ 이미지 블록 ────────────────────┐            │
│  │ 🖼 screenshot.png   [X삭제]     │            │
│  │ alt: 스크린샷 설명               │            │
│  └──────────────────────────────────┘            │
│                                                  │
│  더 많은 마크다운 텍스트...                      │
│                                                  │
│  ┌─ AdSense 블록 ───────────────────┐            │
│  │ 💰 광고 슬롯 (rectangle)         │            │
│  └──────────────────────────────────┘            │
│                                                  │
└─────────────────────────────────────────────────┘
```

**핵심 원칙**: 마크다운 형식 유지 → 기존 글과 100% 호환

---

## 2. Scope

### 2.1 In Scope

- [ ] 마크다운 에디터 업그레이드 (toolbar + 블록 삽입)
- [ ] 이미지 업로드 기능 (드래그앤드롭 + 버튼 클릭)
- [ ] 이미지 저장: `content/posts/images/{slug}/` 폴더
- [ ] AdSense 태그 삽입 (커스텀 마크다운 마커)
- [ ] 실시간 미리보기 패널 (split-pane 또는 탭 전환)
- [ ] `parseContent` 파서 확장 (이미지 + AdSense 렌더링)
- [ ] 이미지 업로드 API (`/api/upload`)
- [ ] 글 생성 페이지(`/admin/create`)에도 동일 에디터 적용

### 2.2 Out of Scope

- 이미지 리사이즈/최적화 (향후 확장)
- 이미지 갤러리/미디어 라이브러리
- WYSIWYG 전체 전환 (마크다운 기반 유지)
- 드래그로 블록 순서 변경
- 외부 이미지 호스팅 (Cloudinary 등)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | 에디터 툴바: Bold, Italic, H2, H3, 코드블록, 인용, 리스트 | High | Pending |
| FR-02 | 이미지 삽입 버튼 → 파일 선택 → 업로드 → 커서 위치에 마크다운 삽입 | High | Pending |
| FR-03 | 이미지 드래그앤드롭 업로드 (textarea에 드롭) | Medium | Pending |
| FR-04 | 이미지 저장 경로: `content/posts/images/{slug}/{filename}` | High | Pending |
| FR-05 | 이미지 마크다운 형식: `![alt텍스트](/content/images/{slug}/{filename})` | High | Pending |
| FR-06 | AdSense 삽입 버튼 → 커서 위치에 `<!-- adsense -->` 마커 삽입 | High | Pending |
| FR-07 | AdSense 포맷 선택: auto / rectangle / horizontal | Medium | Pending |
| FR-08 | 미리보기 패널: 마크다운 → 렌더링 실시간 표시 | High | Pending |
| FR-09 | 미리보기에서 이미지 실제 표시 | High | Pending |
| FR-10 | 미리보기에서 AdSense 플레이스홀더 표시 | Medium | Pending |
| FR-11 | `parseContent` 확장: `![alt](url)` → `<img>` 렌더링 | High | Pending |
| FR-12 | `parseContent` 확장: `<!-- adsense -->` → `<AdSlot>` 렌더링 | High | Pending |
| FR-13 | 이미지 업로드 API: `POST /api/upload` | High | Pending |
| FR-14 | 에디터를 글 생성 페이지 미리보기 편집에도 적용 | Medium | Pending |
| FR-15 | 블록 삽입 시 시각적 피드백 (삽입 위치 표시) | Low | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Method |
|----------|----------|--------|
| Compatibility | 기존 마크다운 글 100% 호환 | 기존 글 편집 테스트 |
| Performance | 이미지 업로드 < 3초 (5MB 이하) | 수동 테스트 |
| UX | 에디터 → 미리보기 전환 < 100ms | 체감 테스트 |
| Security | 업로드 파일 타입 제한 (jpg, png, gif, webp) | 코드 검증 |
| Security | 파일명 sanitize (XSS 방어) | 코드 검증 |

---

## 4. Technical Design

### 4.1 마크다운 내 블록 표현 방식

```markdown
## 제목

본문 텍스트...

![스크린샷 설명](./images/post-slug/screenshot.png)

더 많은 텍스트...

<!-- adsense:rectangle -->

마무리 텍스트...
```

**이미지**: 표준 마크다운 `![alt](url)` 사용
**AdSense**: HTML 주석 `<!-- adsense -->` 또는 `<!-- adsense:format -->` 사용

### 4.2 이미지 저장 구조

```
frontend/content/
├── posts/
│   ├── file-renamer.md
│   └── images/
│       ├── file-renamer/
│       │   ├── screenshot1.png
│       │   └── screenshot2.jpg
│       └── another-post/
│           └── hero.png
```

- 글의 slug 기준으로 이미지 폴더 분리
- 상대 경로로 참조: `./images/{slug}/{filename}`
- 정적 서빙: Next.js에서 content/posts/images를 public으로 서빙하거나 API route로 제공

### 4.3 에디터 컴포넌트 구조

```
components/admin/
├── PostEditor.tsx          # 메인 에디터 (toolbar + textarea + preview)
├── EditorToolbar.tsx       # 툴바 (서식 + 이미지 + AdSense 버튼)
├── ImageUploader.tsx       # 이미지 업로드 모달/팝업
├── AdSenseInserter.tsx     # AdSense 삽입 UI (포맷 선택)
└── MarkdownPreview.tsx     # 미리보기 렌더링 (parseContent 재사용)
```

### 4.4 이미지 서빙 방식

Next.js에서 `content/posts/images/`를 서빙하는 API route:

```
GET /api/images/[slug]/[filename]
→ content/posts/images/{slug}/{filename} 파일 반환
```

### 4.5 parseContent 확장

현재 미지원 → 추가할 파서:

```
1. 이미지: ![alt](url) → <img src={url} alt={alt} />
2. AdSense: <!-- adsense --> → <AdSlot />
3. AdSense with format: <!-- adsense:rectangle --> → <AdSlot format="rectangle" />
```

---

## 5. Success Criteria

### 5.1 Definition of Done

- [ ] 에디터에서 이미지 업로드 + 마크다운 삽입 동작
- [ ] 에디터에서 AdSense 마커 삽입 동작
- [ ] 미리보기에서 이미지 + AdSense 플레이스홀더 렌더링
- [ ] 공개 블로그 글 페이지에서 이미지 + AdSense 렌더링
- [ ] 기존 글 편집 시 깨짐 없음
- [ ] 이미지 파일 content/posts/images/에 정상 저장

### 5.2 Quality Criteria

- [ ] 업로드 파일 타입 검증 (이미지만 허용)
- [ ] 파일명 sanitize (특수문자 제거)
- [ ] 5MB 이상 파일 거부 + 안내 메시지

---

## 6. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| content/ 이미지가 Git에 포함되어 저장소 비대화 | Medium | High | .gitignore로 이미지 폴더 제외 or Git LFS |
| Vercel 배포 시 content/ 이미지 서빙 | Medium | Medium | API route로 파일 서빙 or build 시 public/으로 복사 |
| 대용량 이미지 업로드 속도 | Low | Medium | 5MB 제한 + 향후 리사이즈 기능 추가 |
| textarea 커서 위치 관리 복잡성 | Medium | Medium | `selectionStart`/`selectionEnd` 활용 |

---

## 7. Architecture Considerations

### 7.1 Project Level Selection

| Level | Selected |
|-------|:--------:|
| **Dynamic** | ✅ |

> 기존 web-ui 프로젝트의 일부로 Dynamic 레벨 유지

### 7.2 Key Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| Editor 기반 | textarea 강화 / TipTap / Lexical | **textarea 강화** | 마크다운 호환, 의존성 최소, 1인 블로그 |
| 이미지 저장 | public/ / content/ / 외부 서비스 | **content/posts/images/** | 글과 함께 관리, 버전 관리 가능 |
| AdSense 마커 | HTML 주석 / 커스텀 문법 / frontmatter | **HTML 주석** | 표준 호환, 파서 확장 간단 |
| 미리보기 | split-pane / 탭 전환 / 모달 | **탭 전환** | 모바일 대응 쉬움, 구현 간단 |

---

## 8. Implementation Plan

### Phase 1: parseContent 확장 + 이미지 서빙

```
1. parseContent에 이미지 렌더링 추가: ![alt](url) → <img>
2. parseContent에 AdSense 렌더링 추가: <!-- adsense --> → <AdSlot>
3. 이미지 서빙 API route: GET /api/images/[slug]/[filename]
4. content/posts/images/ 디렉토리 구조 생성
```

### Phase 2: 이미지 업로드 API + 에디터 컴포넌트

```
5. POST /api/upload API (파일 저장 + 경로 반환)
6. EditorToolbar 컴포넌트 (서식 버튼 + 이미지/AdSense 버튼)
7. ImageUploader 컴포넌트 (파일 선택 + 업로드 + 마크다운 삽입)
8. AdSenseInserter 컴포넌트 (포맷 선택 + 마커 삽입)
```

### Phase 3: PostEditor 통합 + 미리보기

```
9.  PostEditor 메인 컴포넌트 (toolbar + textarea + preview 탭)
10. MarkdownPreview 컴포넌트 (parseContent 재사용)
11. 드래그앤드롭 이미지 업로드
12. 글 수정 페이지에 PostEditor 적용
```

### Phase 4: 글 생성 페이지 연동 + 테스트

```
13. 글 생성 페이지 미리보기에 PostEditor 적용
14. 기존 글 호환성 테스트
15. 이미지 + AdSense 포함 글 전체 플로우 테스트
```

---

## 9. Next Steps

1. [ ] Design 문서 작성 (`post-editor.design.md`)
2. [ ] Phase 1부터 구현 시작 (parseContent 확장)
3. [ ] 기존 글에 테스트용 이미지 마크다운 추가하여 렌더링 확인

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 - 마크다운 + 블록 하이브리드 에디터 계획 | USER-L |
