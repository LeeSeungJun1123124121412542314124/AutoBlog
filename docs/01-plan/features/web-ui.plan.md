# web-ui Planning Document

> **Summary**: Next.js 블로그 + 관리자 UI (WordPress 대체, code.html 디자인 기반)
>
> **Project**: wp-auto-blog (Web UI 확장)
> **Version**: 0.2.0
> **Author**: USER-L
> **Date**: 2026-03-27
> **Status**: Draft
> **Related**: [wp-auto-blog.plan.md](wp-auto-blog.plan.md), [code.html](../../../code.html)

---

## 1. Overview

### 1.1 Purpose

기존 Python CLI 백엔드(wp-auto-blog)에 Next.js 웹 프론트엔드를 추가하여:
1. **블로그** - 방문자가 보는 공개 블로그 (SEO 최적화, SSG)
2. **관리자** - 글 생성/발행을 관리하는 어드민 UI (code.html 디자인)
3. **WordPress 대체** - 호스팅 비용 제거, Vercel 무료 배포 가능

### 1.2 Background

- 기존 계획: Python CLI -> WordPress (자체 호스팅, 월 ~7,000원)
- 변경 이유: Next.js가 블로그 자체가 되면 WordPress 호스팅 불필요
- SEO: SSG로 검색엔진 최적화 자동
- UI: code.html (Architect) 디자인을 관리자 화면에 그대로 적용
- 네이버/티스토리 크로스포스팅은 기존 Python 모듈 유지

### 1.3 Architecture Change

```
기존:  Python CLI -> WordPress REST API -> 독자
변경:  Next.js (블로그+관리자) + FastAPI (글 생성 엔진) -> 독자

┌─────────────────────────────────────────────────┐
│               Next.js (Vercel)                   │
│                                                   │
│  [공개 블로그]          [관리자 페이지]            │
│  /                     /admin                     │
│  /posts/[slug]         /admin/create              │
│  /tags/[tag]           /admin/posts               │
│                        /admin/settings            │
│  SSG (정적 생성)       CSR (클라이언트)            │
│  SEO 최적화            code.html 디자인            │
└──────────────┬──────────────────────┬────────────┘
               │                      │
               ▼                      ▼
┌──────────────────────────────────────────────────┐
│           FastAPI (Python Backend)                 │
│                                                    │
│  POST /api/generate    - Claude API 글 생성       │
│  POST /api/publish     - 발행 (JSON 파일 저장)     │
│  GET  /api/posts       - 글 목록 조회             │
│  POST /api/crosspost   - 네이버/티스토리 원고 생성 │
│  GET  /api/logs        - 발행 이력                │
│                                                    │
│  기존 core/ 모듈 직접 import                       │
└──────────────────────────────────────────────────┘
```

---

## 2. Scope

### 2.1 In Scope

- [ ] Next.js App Router 기반 블로그 (공개 페이지)
- [ ] SSG 정적 생성 (글 페이지, 태그 페이지)
- [ ] SEO (메타태그, OG 이미지, sitemap.xml, robots.txt)
- [ ] 관리자 UI (code.html Architect 디자인 적용)
- [ ] 글 생성 폼 (코드 입력 + 메모 + 프로젝트 스캔)
- [ ] 미리보기 + 발행 기능
- [ ] FastAPI 백엔드 (기존 core/ 모듈 래핑)
- [ ] 네이버/티스토리 크로스포스팅 원고 다운로드
- [ ] 다크모드 지원
- [ ] 모바일 반응형 (code.html 모바일 네비 포함)

### 2.2 Out of Scope

- 사용자 인증/회원가입 (1인 블로그, 환경변수로 관리자 보호)
- 댓글 시스템 (향후 확장)
- 다국어 (한국어만)
- 실시간 알림
- AI 이미지 생성

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | 블로그 메인 페이지 (최신 글 목록) | High | Pending |
| FR-02 | 글 상세 페이지 (SSG, SEO 메타태그) | High | Pending |
| FR-03 | 태그별 글 목록 페이지 | Medium | Pending |
| FR-04 | 관리자 대시보드 (발행 통계) | Medium | Pending |
| FR-05 | 글 생성 페이지 (코드 에디터 + 메모 입력) | High | Pending |
| FR-06 | Claude API 글 생성 + 미리보기 | High | Pending |
| FR-07 | 글 발행 (JSON 파일 저장 + SSG 재빌드) | High | Pending |
| FR-08 | 네이버/티스토리 원고 다운로드 | Medium | Pending |
| FR-09 | 발행 이력 조회 페이지 | Low | Pending |
| FR-10 | 설정 페이지 (API 키, 블로그 스타일) | Low | Pending |
| FR-11 | sitemap.xml + robots.txt 자동 생성 | High | Pending |
| FR-12 | OG 이미지 자동 생성 (썸네일) | Medium | Pending |
| FR-13 | 다크모드 토글 | Low | Pending |
| FR-14 | 모바일 반응형 레이아웃 | High | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Method |
|----------|----------|--------|
| Performance | 블로그 페이지 LCP < 1.5s | Lighthouse |
| SEO | Google 검색 인덱싱 가능 | SSG + sitemap |
| Security | 관리자 페이지 접근 제어 | 환경변수 비밀번호 or Basic Auth |
| Security | 기존 보안 모듈 유지 (마스킹, sanitize) | 코드 검증 |
| Accessibility | 기본 접근성 (alt, semantic HTML) | 수동 점검 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] 블로그 메인 + 글 상세 페이지 SSG 동작
- [ ] Google 검색 콘솔에 sitemap 제출 가능
- [ ] 관리자에서 글 생성 -> 미리보기 -> 발행 전체 흐름 동작
- [ ] 네이버/티스토리 원고 다운로드 동작
- [ ] Lighthouse Performance 90+ / SEO 90+
- [ ] Vercel 배포 성공

### 4.2 Quality Criteria

- [ ] 모바일 + 데스크톱 반응형
- [ ] 다크모드 정상 동작
- [ ] code.html 디자인과 관리자 UI 일관성

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Python 백엔드 + Next.js 2개 서버 관리 | Medium | High | Vercel (Next.js) + Railway/Render (FastAPI) 분리 배포 |
| SSG 재빌드 시간 | Low | Medium | ISR(Incremental Static Regeneration) 적용 |
| 관리자 보안 (1인 블로그) | Medium | Low | 환경변수 비밀번호 + IP 제한 |
| FastAPI-Next.js CORS | Low | High | Next.js API Routes를 프록시로 활용 |
| Claude API 비용 | Medium | Low | dry-run 미리보기 + 사용량 표시 |

---

## 6. Architecture Considerations

### 6.1 Project Level Selection

| Level | Selected |
|-------|:--------:|
| **Dynamic** | ✅ |

> Next.js + FastAPI 풀스택, 외부 API 연동, 다중 페이지 구조

### 6.2 Key Architectural Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| Frontend | Next.js / Remix / Astro | **Next.js 14+ App Router** | SSG + SSR + ISR 유연성, Vercel 최적 |
| Styling | Tailwind / CSS Modules | **Tailwind CSS** | code.html이 이미 Tailwind 사용 |
| Font | Manrope / Inter | **Manrope** | code.html 디자인 일관성 |
| Backend API | FastAPI / Flask | **FastAPI** | async, 자동 docs, 타입 검증 |
| Data Storage | DB / JSON Files | **JSON Files (MDX)** | 1인 블로그, DB 불필요 |
| Deployment | Vercel / Netlify | **Vercel** | Next.js 최적, 무료 티어 |
| Backend Deploy | Railway / Render | **Railway** | Python FastAPI, 무료 티어 |
| Icon | Material Symbols | **Material Symbols** | code.html 기존 아이콘 |

### 6.3 Project Structure

```
autoblog/
├── frontend/                    # Next.js App
│   ├── app/
│   │   ├── layout.tsx           # Root layout (Manrope font, Tailwind)
│   │   ├── page.tsx             # 블로그 메인 (최신 글 목록)
│   │   ├── posts/
│   │   │   └── [slug]/
│   │   │       └── page.tsx     # 글 상세 (SSG)
│   │   ├── tags/
│   │   │   └── [tag]/
│   │   │       └── page.tsx     # 태그별 목록
│   │   └── admin/
│   │       ├── layout.tsx       # 관리자 레이아웃 (Sidebar)
│   │       ├── page.tsx         # 대시보드
│   │       ├── create/
│   │       │   └── page.tsx     # 글 생성 (Generator Engine)
│   │       ├── posts/
│   │       │   └── page.tsx     # 글 관리
│   │       └── settings/
│   │           └── page.tsx     # 설정
│   ├── components/
│   │   ├── blog/                # 블로그 공개 컴포넌트
│   │   │   ├── PostCard.tsx
│   │   │   ├── PostContent.tsx
│   │   │   └── TagList.tsx
│   │   ├── admin/               # 관리자 컴포넌트
│   │   │   ├── Sidebar.tsx      # code.html 사이드바
│   │   │   ├── TopBar.tsx       # code.html 상단바
│   │   │   ├── CodeEditor.tsx   # 코드 입력 영역
│   │   │   ├── MemoInput.tsx    # 메모 입력
│   │   │   ├── PlatformSelector.tsx  # WP/네이버/티스토리
│   │   │   ├── TuningPanel.tsx  # Creativity/Conciseness
│   │   │   └── PreviewModal.tsx # 미리보기 + 발행
│   │   └── ui/                  # 공통 UI
│   │       ├── Button.tsx
│   │       ├── Card.tsx
│   │       └── ThemeToggle.tsx
│   ├── lib/
│   │   ├── api.ts               # FastAPI 호출 클라이언트
│   │   ├── posts.ts             # 글 데이터 로드 (SSG용)
│   │   └── seo.ts               # SEO 메타태그 유틸
│   ├── content/
│   │   └── posts/               # 발행된 글 (MDX/JSON)
│   │       ├── image-extractor.mdx
│   │       └── file-renamer.mdx
│   ├── public/
│   │   ├── og/                  # OG 이미지
│   │   └── images/              # 블로그 이미지
│   ├── tailwind.config.ts       # code.html 디자인 토큰
│   ├── next.config.ts
│   └── package.json
│
├── backend/                     # FastAPI (Python)
│   ├── api/
│   │   ├── main.py              # FastAPI 앱
│   │   ├── routes/
│   │   │   ├── generate.py      # POST /api/generate
│   │   │   ├── publish.py       # POST /api/publish
│   │   │   ├── posts.py         # GET /api/posts
│   │   │   └── crosspost.py     # POST /api/crosspost
│   │   └── deps.py              # 의존성 주입
│   ├── core/                    # 기존 wp-auto-blog/core/ 복사
│   │   ├── secrets.py
│   │   ├── sanitizer.py
│   │   ├── generator.py
│   │   ├── converter.py
│   │   ├── html_sanitizer.py
│   │   ├── log_sanitizer.py
│   │   ├── analyzer.py
│   │   ├── image_processor.py
│   │   ├── exporter.py
│   │   ├── publish_log.py
│   │   └── temp_manager.py
│   └── requirements.txt
│
├── docs/                        # PDCA 문서
└── 최종_계획서_v4_취약점검증.md
```

---

## 7. Page Design (code.html 매핑)

### 7.1 공개 블로그 페이지

| Page | Route | Rendering | 설명 |
|------|-------|-----------|------|
| 메인 | `/` | SSG | 최신 글 카드 목록, 태그 필터 |
| 글 상세 | `/posts/[slug]` | SSG | 본문 + 태그 + OG 메타 |
| 태그 | `/tags/[tag]` | SSG | 태그별 글 목록 |

### 7.2 관리자 페이지 (code.html Architect 디자인)

| Page | Route | code.html 요소 | 설명 |
|------|-------|---------------|------|
| 대시보드 | `/admin` | Dashboard nav | 발행 통계, 최근 글 |
| 글 생성 | `/admin/create` | Content nav + Generator Engine | 코드 에디터 + 메모 + Generate |
| 글 관리 | `/admin/posts` | - | 발행/임시 글 목록 |
| 설정 | `/admin/settings` | Settings nav | API 키, 스타일 설정 |

### 7.3 code.html -> 컴포넌트 매핑

| code.html 영역 | Next.js 컴포넌트 | 용도 |
|----------------|-----------------|------|
| Sidebar (aside) | `Sidebar.tsx` | 관리자 네비게이션 |
| Top App Bar (header) | `TopBar.tsx` | 검색, AI 상태, 프로필 |
| Generator Engine (section) | `CodeEditor.tsx` | 코드/메모 입력 |
| "Generate with Claude" btn | `GenerateButton` | Claude API 호출 |
| Target Platform selector | `PlatformSelector.tsx` | 블로그/네이버/티스토리 선택 |
| Personal Notes | `MemoInput.tsx` | 메모/컨텍스트 입력 |
| Tuning sliders | `TuningPanel.tsx` | Creativity, Conciseness |
| Mobile bottom nav | `MobileNav.tsx` | 모바일 하단 네비 |
| Info cards (3열) | `StatusCards.tsx` | Optimization, Tone, Credits |

---

## 8. Cost Comparison

| 항목 | 기존 (WordPress) | 변경 (Next.js + FastAPI) |
|------|:-:|:-:|
| 호스팅 | ~5,500원/월 (카페24) | **0원** (Vercel 무료) |
| 도메인 | ~1,200원/월 | ~1,200원/월 |
| Python 백엔드 | - | **0원** (Railway 무료) |
| Claude API | 사용량 | 사용량 (동일) |
| **합계** | **~7,000원/월** | **~1,200원/월** (도메인만) |

> 월 5,800원 절감

---

## 9. Implementation Plan

### Phase 1: Next.js 프로젝트 세팅 + 블로그

```
1. Next.js 14 App Router 프로젝트 생성
2. Tailwind + code.html 디자인 토큰 설정
3. 블로그 메인 페이지 (/) - 글 카드 목록
4. 글 상세 페이지 (/posts/[slug]) - SSG
5. 태그 페이지 (/tags/[tag])
6. SEO (sitemap.xml, robots.txt, OG 메타)
```

### Phase 2: 관리자 UI (code.html 기반)

```
7. 관리자 레이아웃 (Sidebar + TopBar)
8. 글 생성 페이지 (CodeEditor + MemoInput)
9. PlatformSelector + TuningPanel
10. 미리보기 모달
11. 글 관리 페이지
12. 모바일 반응형 + 다크모드
```

### Phase 3: FastAPI 백엔드

```
13. FastAPI 앱 + CORS 설정
14. POST /api/generate (core/generator.py 래핑)
15. POST /api/publish (글 저장 + ISR 트리거)
16. POST /api/crosspost (네이버/티스토리 원고)
17. GET /api/posts, GET /api/logs
```

### Phase 4: 연동 + 배포

```
18. Next.js <-> FastAPI 연동 테스트
19. Vercel 배포 (Next.js)
20. Railway 배포 (FastAPI)
21. 커스텀 도메인 연결
22. 실전 글 발행 테스트
```

---

## 10. Next Steps

1. [ ] Design 문서 작성 (`web-ui.design.md`)
2. [ ] Next.js 프로젝트 초기화
3. [ ] Phase 1부터 구현 시작

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-27 | 초안 - WordPress -> Next.js 전환 계획 | USER-L |
