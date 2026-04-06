# Autoblog - 프로젝트 전체 구조 정리서

> 최종 정리일: 2026-03-31
> 목적: 프로젝트 재분석 및 업그레이드를 위한 현황 파악 문서
> **업데이트: 2026-03-31** — Phase 1 전체 완료 / Phase 2 진행 중 (12개 항목 해결)

> 현재 기준 운영 방식: 완성 전까지는 **로컬 환경 기준**으로 실행한다.
> 즉, `frontend/`와 `wp-auto-blog/`가 같은 워크스페이스에 공존하고, Next.js가 Python CLI를 직접 호출하는 개발 구성을 전제로 한다.

---

## 1. 프로젝트 개요

**Autoblog**는 AI 기반 자동 블로그 글 생성·관리·발행 시스템이다.

- **Python CLI** (`wp-auto-blog/`): 코드 분석 → Claude API로 글 생성 → 다중 플랫폼 발행
- **Next.js 웹** (`frontend/`): 블로그 뷰어 + 관리자 대시보드 + 글 생성 UI

### 핵심 가치

| 기능 | 설명 |
|------|------|
| AI 글 생성 | 메모/코드 → Claude API → 블로그 글 자동 생성 |
| 패턴 시스템 | YAML 기반 글쓰기 패턴으로 일관된 품질 유지 |
| 트렌드 분석 | 타 블로그 크롤링 → 키워드/구조 분석 → 글 생성에 반영 |
| 다중 플랫폼 | WordPress, Naver, Tistory 동시 발행 |
| 예약 발행 | 큐 기반 자동 예약 발행 (Vercel cron) |
| 댓글 시스템 | 파일 기반 댓글 + 대댓글 + 스팸 방지 |

---

## 2. 기술 스택

### Frontend

| 항목 | 버전/기술 |
|------|-----------|
| 프레임워크 | Next.js 16.2.1 (App Router) |
| UI | React 19.2.4 |
| 스타일링 | Tailwind CSS 4.2.2 |
| 언어 | TypeScript 6.0.2 |
| 마크다운 | gray-matter + 커스텀 파서 (parseContent.tsx) |
| 빌드 | Turbopack (dev), standalone output |
| 배포 | Vercel |

### Backend (Python CLI)

| 항목 | 기술 |
|------|------|
| 언어 | Python 3.x |
| AI API | Anthropic Claude (스트리밍) |
| 암호화 | cryptography (Fernet + PBKDF2) |
| 키 관리 | OS keychain (keyring) / 환경변수 fallback |
| 패턴 설정 | YAML |
| 웹 크롤링 | urllib + robots.txt 준수 |

### 데이터 저장소 (전부 파일 기반, DB 없음)

| 데이터 | 형식 | 경로 |
|--------|------|------|
| 블로그 글 | Markdown (.md) | `frontend/content/posts/` |
| 설정 | JSON | `frontend/content/settings.json` |
| 댓글 | JSON (글별 파일) | `frontend/content/comments/` |
| 예약 큐 | JSON | `frontend/content/scheduled/queue.json` |
| 예약 초안 | Markdown | `frontend/content/scheduled/drafts/` |
| 발행 로그 | JSON | `wp-auto-blog/data/publish_log.json` |
| 패턴 통계 | JSON | `wp-auto-blog/data/pattern_stats.json` |
| 트렌드 캐시 | JSON (24시간 TTL) | `wp-auto-blog/data/trends/` |
| 글쓰기 패턴 | YAML | `wp-auto-blog/patterns/` |

---

## 3. 디렉토리 구조

```
Autoblog/
├── frontend/                       # Next.js 웹 애플리케이션
│   ├── src/
│   │   ├── app/                    # App Router 페이지 + API
│   │   │   ├── page.tsx            # 홈페이지 (글 목록)
│   │   │   ├── layout.tsx          # 루트 레이아웃
│   │   │   ├── posts/[slug]/       # 글 상세 페이지
│   │   │   ├── tags/[tag]/         # 태그 필터 페이지
│   │   │   ├── admin/              # 관리자 페이지들
│   │   │   │   ├── page.tsx        # 대시보드
│   │   │   │   ├── create/         # 글 생성
│   │   │   │   ├── posts/          # 글 관리 (목록/편집)
│   │   │   │   ├── schedule/       # 예약 관리
│   │   │   │   ├── logs/           # 활동 로그
│   │   │   │   └── comments/       # 댓글 관리
│   │   │   ├── api/                # API Routes
│   │   │   │   ├── posts/          # 글 CRUD
│   │   │   │   ├── generate/       # AI 글 생성 (Python 브릿지)
│   │   │   │   ├── schedule/       # 예약 발행
│   │   │   │   ├── settings/       # 설정 관리
│   │   │   │   ├── comments/       # 댓글 API
│   │   │   │   ├── memos/          # 메모 폴더 목록
│   │   │   │   ├── logs/           # 로그 조회
│   │   │   │   ├── upload/         # 이미지 업로드
│   │   │   │   └── images/         # 이미지 서빙
│   │   │   ├── feed.xml/           # RSS 피드
│   │   │   ├── robots.ts           # robots.txt
│   │   │   └── sitemap.ts          # sitemap.xml
│   │   ├── components/
│   │   │   ├── blog/               # 블로그 UI 컴포넌트
│   │   │   │   ├── Header.tsx
│   │   │   │   ├── Footer.tsx
│   │   │   │   ├── PostCard.tsx
│   │   │   │   ├── SearchAndPagination.tsx
│   │   │   │   ├── CommentSection.tsx
│   │   │   │   ├── SocialShare.tsx
│   │   │   │   ├── AdSlot.tsx
│   │   │   │   ├── CookieConsent.tsx
│   │   │   │   └── ThemeInit.tsx
│   │   │   └── admin/              # 관리자 UI 컴포넌트
│   │   │       ├── TopBar.tsx
│   │   │       ├── Sidebar.tsx
│   │   │       ├── PostEditor.tsx
│   │   │       ├── EditorToolbar.tsx
│   │   │       ├── ImageUploader.tsx
│   │   │       ├── AdSenseInserter.tsx
│   │   │       └── MarkdownPreview.tsx
│   │   └── lib/                    # 유틸리티 라이브러리
│   │       ├── posts.ts            # 글 파일 읽기/쓰기 (30s TTL 캐시)
│   │       ├── settings.ts         # 설정 관리 (getPublicSettings 마스킹)
│   │       ├── comments.ts         # 댓글 시스템
│   │       ├── parseContent.tsx    # 마크다운 → React 변환
│   │       ├── schedule.ts         # 예약 큐 관리
│   │       ├── auth.ts             # 서버 세션 인증 (requireAdmin, httpOnly 쿠키)
│   │       └── content-utils.ts    # 공유 유틸 (generateSlug, buildFrontmatter)
│   ├── content/                    # 런타임 콘텐츠
│   │   ├── posts/                  # 발행된 글 (.md)
│   │   ├── scheduled/              # 예약 글
│   │   │   ├── drafts/             # 예약 초안
│   │   │   └── queue.json          # 예약 큐
│   │   ├── comments/               # 댓글 데이터
│   │   └── settings.json           # 블로그 설정
│   ├── public/                     # 정적 파일
│   ├── next.config.ts              # Next.js 설정
│   ├── tsconfig.json               # TypeScript 설정
│   └── package.json                # 의존성
│
├── wp-auto-blog/                   # Python CLI 백엔드
│   ├── main.py                     # CLI 진입점 (693줄)
│   ├── core/                       # 핵심 모듈 (18개 파일)
│   │   ├── analyzer.py             # 코드 분석
│   │   ├── generator.py            # Claude API 글 생성
│   │   ├── sanitizer.py            # 민감정보 마스킹
│   │   ├── secrets.py              # 암호화/키 관리
│   │   ├── converter.py            # 포맷 변환 (HTML/MD/텍스트)
│   │   ├── html_sanitizer.py       # HTML XSS 방지
│   │   ├── pattern_library.py      # 패턴 로드/매칭
│   │   ├── pattern_engine.py       # 패턴 → 프롬프트 변환
│   │   ├── pattern_learner.py      # 기존 글 → 패턴 학습
│   │   ├── trend_collector.py      # 블로그 크롤링
│   │   ├── trend_analyzer.py       # 트렌드 분석
│   │   ├── trend_cache.py          # 트렌드 캐시 (24h)
│   │   ├── image_processor.py      # 썸네일 생성
│   │   ├── temp_manager.py         # 임시 파일 관리
│   │   ├── publish_log.py          # 발행 로그
│   │   ├── log_sanitizer.py        # 로그 민감정보 제거
│   │   ├── exporter.py             # 플랫폼별 내보내기
│   │   └── __init__.py
│   ├── patterns/                   # 글쓰기 패턴 YAML
│   │   ├── program-intro.yaml
│   │   ├── tutorial.yaml
│   │   ├── comparison.yaml
│   │   ├── usage-guide.yaml
│   │   ├── update-notice.yaml
│   │   └── _learned/              # 학습된 패턴
│   ├── memos/                      # 사용자 입력 폴더
│   ├── data/                       # 데이터 저장소
│   │   ├── publish_log.json
│   │   ├── pattern_stats.json
│   │   └── trends/                 # 트렌드 캐시
│   └── temp/                       # 임시 파일
│
└── docs/                           # 문서
    ├── PROJECT-OVERVIEW.md         # ← 이 문서
    ├── 01-plan/features/           # 기능별 Plan 문서
    ├── 02-design/features/         # 기능별 Design 문서
    └── 03-analysis/                # 분석 문서
```

---

## 4. Frontend 상세 분석

### 4.1 페이지 구조

#### 공개 페이지

| 경로 | 파일 | 설명 |
|------|------|------|
| `/` | `app/page.tsx` | 홈 - 히어로 + 태그 네비 + 글 목록 그리드 (3열) |
| `/posts/[slug]` | `app/posts/[slug]/page.tsx` (228줄) | 글 상세 - TOC, 소셜공유, 댓글, 관련글 |
| `/tags/[tag]` | `app/tags/[tag]/page.tsx` | 태그별 글 필터링 |
| `/feed.xml` | `app/feed.xml/route.ts` | RSS 피드 |

#### 관리자 페이지

| 경로 | 설명 | 주요 기능 |
|------|------|-----------|
| `/admin` | 대시보드 | 통계 (총 글수, 태그수, 평균 글자수), 최근 5개 글 |
| `/admin/login` | 관리자 로그인 | `ADMIN_ID` / `ADMIN_PW`로 세션 생성 |
| `/admin/create` | 글 생성 (580줄) | 메모폴더/코드 입력, 패턴 선택, 창작성/간결성 슬라이더, 미리보기 |
| `/admin/posts` | 글 목록 | 조회/삭제 |
| `/admin/posts/[slug]/edit` | 글 편집 | 마크다운 에디터 + 툴바 |
| `/admin/schedule` | 예약 관리 | 예약 큐 확인 |
| `/admin/logs` | 활동 로그 | 발행 기록 |
| `/admin/comments` | 댓글 관리 | 모더레이션 |
| `/admin/settings` | 설정 관리 | 블로그 메타데이터, Claude API 키, 백엔드 URL |

참고:
- `/admin` 대시보드는 현재 Server Component이고, 나머지 관리자 입력/편집 페이지는 주로 Client Component로 구성되어 있다.
- `/admin/*` 경로는 `middleware.ts`에서 `admin_sid` 쿠키 존재 여부를 확인해 보호한다.

### 4.2 API Routes

#### 콘텐츠 관리

| 엔드포인트 | 메서드 | 기능 |
|------------|--------|------|
| `/api/posts` | GET | 전체 글 목록 반환 (공개) |
| `/api/posts` | POST | 새 글 생성 → `content/posts/{slug}.md` 저장 (관리자) |
| `/api/posts/[slug]` | GET | 단일 글 원문/메타데이터 조회 (관리자 편집용) |
| `/api/posts/[slug]` | PUT | 글 수정 (관리자) |
| `/api/posts/[slug]` | DELETE | 글 삭제 (관리자) |
| `/api/generate` | POST | Python 실행 → Claude API → 글 생성 (관리자, rate limit 적용) |
| `/api/memos` | GET | 메모 폴더 목록 (파일 수, 스니펫 포함) |

#### 예약 발행

| 엔드포인트 | 메서드 | 기능 |
|------------|--------|------|
| `/api/schedule` | GET | 큐 데이터 + 다음 예약 슬롯 계산 |
| `/api/schedule` | POST | 초안 저장 + 큐 등록 (datetime/queue 모드, 관리자) |
| `/api/schedule/[slug]` | POST | 예약 초안 즉시 발행 (관리자) |
| `/api/schedule/[slug]` | DELETE | 예약 취소 + 초안 제거 (관리자) |
| `/api/schedule/process` | GET | 예약 발행 처리. 로컬에서는 수동 호출 가능, 배포 환경에서는 Cron 인증 사용 |

#### 기타

| 엔드포인트 | 메서드 | 기능 |
|------------|--------|------|
| `/api/settings` | GET | 블로그 설정 조회. API 키는 마스킹되어 반환 |
| `/api/settings` | PUT | 블로그 설정 저장 (관리자) |
| `/api/comments/[slug]` | GET/POST | 댓글 읽기/쓰기 |
| `/api/comments/[slug]/[commentId]` | DELETE | 댓글 삭제 (작성자 비밀번호 확인) |
| `/api/admin/comments` | GET | 전체 댓글 조회 (관리자) |
| `/api/admin/comments/[slug]/[commentId]` | DELETE | 관리자 댓글 삭제 |
| `/api/admin/login` | POST | 관리자 로그인 → 세션 쿠키 발급 |
| `/api/admin/logout` | POST | 관리자 로그아웃 |
| `/api/upload` | POST | 이미지 업로드 |
| `/api/images/[slug]/[filename]` | GET | 이미지 서빙 |
| `/api/logs` | GET | 활동 로그 조회 (관리자) |

#### 권한 구분 요약

| 구분 | 해당 API |
|------|----------|
| 공개 | `/api/posts` GET, `/api/comments/[slug]` GET/POST, `/api/comments/[slug]/[commentId]` DELETE, `/api/settings` GET, `/api/images/[slug]/[filename]` GET |
| 관리자 세션 필요 | `/api/posts` POST, `/api/posts/[slug]` GET/PUT/DELETE, `/api/generate` POST, `/api/settings` PUT, `/api/schedule` POST, `/api/schedule/[slug]` POST/DELETE, `/api/admin/comments/*`, `/api/upload` POST, `/api/logs` GET |
| 배포 환경용 Cron 보호 | `/api/schedule/process` GET (`CRON_SECRET`) |

### 4.3 핵심 라이브러리

#### `lib/posts.ts` (73줄) - 글 파일 관리
- `getAllPosts()` — `content/posts/` 전체 .md 읽기, frontmatter 파싱
- `getPostBySlug(slug)` — 단일 글 조회
- `getPostsByTag(tag)` — 태그별 필터
- `getAllTags()` — 고유 태그 목록
- `getAllSlugs()` — 정적 생성용 slug 목록

#### `lib/parseContent.tsx` (307줄) - 마크다운 파서
- 마크다운 → React JSX 직접 변환 (외부 라이브러리 미사용)
- 지원: H2~H6, 이미지, 코드블록, 테이블, 리스트, 인용, 수평선
- 인라인: **볼드**, *이탤릭*, `코드`, [링크](url)
- AdSense 마커: `<!-- adsense -->`, `<!-- adsense:format -->`
- TOC용 heading ID 자동 생성
- 이미지 lazy loading

#### `lib/comments.ts` (212줄) - 댓글 시스템
- 닉네임 20자, 비밀번호 4자리, 내용 500자 제한
- SHA-256 비밀번호 해싱
- IP 해시 기반 10초 스팸 쿨다운
- XSS 방지 (HTML 이스케이프)
- 원자적 파일 쓰기 (temp file fallback)

#### `lib/schedule.ts` (111줄) - 예약 시스템
- 큐 비었으면 → 내일 오전 9시 (KST) 부터
- 큐 있으면 → 마지막 예약 + 간격 (기본 24시간)
- slug 생성: 한글 제거, URL-safe 변환

### 4.4 컴포넌트 목록

#### 블로그 컴포넌트 (`components/blog/`)

| 컴포넌트 | 역할 |
|----------|------|
| Header | 로고, 네비게이션, 테마 토글 |
| Footer | 푸터 링크, 저작권 |
| PostCard | 글 카드 (썸네일 그리드 아이템) |
| SearchAndPagination | 클라이언트 검색 + 페이지네이션 (10개/페이지) |
| TagList | 태그 표시 |
| CommentSection | 댓글 트리 (대댓글 지원) |
| SocialShare | 소셜 공유 버튼 |
| AdSlot | AdSense 광고 (auto/rectangle/horizontal/vertical) |
| CookieConsent | GDPR 쿠키 동의 |
| ThemeInit | 다크/라이트 테마 초기화 |

#### 관리자 컴포넌트 (`components/admin/`)

| 컴포넌트 | 역할 |
|----------|------|
| TopBar | 관리자 헤더 + 뒤로가기 |
| Sidebar | 관리자 네비게이션 (로그아웃 포함) |
| PostEditor | 마크다운 에디터 |
| EditorToolbar | 서식 버튼 (볼드, 이탤릭, 링크 등) |
| ImageUploader | 이미지 업로드 위젯 |
| AdSenseInserter | AdSense 마커 삽입 |
| MarkdownPreview | 실시간 마크다운 미리보기 |
| Toast | Toast 알림 시스템 (`useToast` 훅 + `Toasts` 컴포넌트) |

---

## 5. Backend (Python CLI) 상세 분석

### 5.1 CLI 명령어

```bash
# 초기 설정
python main.py setup                    # 마스터키 + API키 암호화 설정

# 글 생성
python main.py memo <프로그램명>         # 메모 폴더 → 글 생성
python main.py scan <프로젝트경로>       # 프로젝트 스캔 → 글 생성
python main.py post <프로그램명>         # 직접 발행

# 트렌드
python main.py research <주제>          # 블로그 트렌드 수집·분석

# 패턴 관리
python main.py patterns list           # 패턴 목록
python main.py patterns show <이름>     # 패턴 상세
python main.py patterns train          # 기존 글 → 패턴 학습
python main.py patterns approve <이름>  # 학습 패턴 승인
python main.py patterns stats          # 패턴 사용 통계

# 유틸리티
python main.py log                     # 발행 기록 조회
python main.py cleanup                 # 임시 파일 정리
```

#### 공통 옵션

| 옵션 | 설명 |
|------|------|
| `--draft` | WordPress 임시저장 |
| `--dry-run` | API 호출 없이 테스트 |
| `--wp-only` | WordPress만 발행 |
| `--no-wp` | WordPress 제외, 텍스트만 출력 |
| `--pattern <name>` | 특정 패턴 지정 |
| `--auto-pattern` | 주제 기반 자동 매칭 |
| `--with-trend` | 캐시된 트렌드 활용 |
| `--category` | WP 카테고리 (기본: "소개") |
| `--clipboard` | 클립보드 복사 |
| `--open-browser` | 플랫폼 페이지 열기 |
| `--verbose` | 상세 로그 |

### 5.2 핵심 모듈 상세

#### 코드 분석 (`analyzer.py`)

```
입력 파일/폴더 → 언어 감지 → 함수/클래스 추출 → 기술 스택 탐지
```

- 지원 언어: Python, JS/TS, Java, Go, Rust, C/C++, C#, Ruby, PHP, Swift, Kotlin, Shell
- 500줄 초과 파일: 시그니처만 추출
- 기술 스택: requirements.txt, package.json, Cargo.toml 등에서 자동 탐지
- 건너뛰기: node_modules, __pycache__, .git, .env 등

#### 글 생성 (`generator.py`)

```
분석 결과 + 메모 + 패턴 + 트렌드 → 시스템 프롬프트 구성 → Claude API (스트리밍) → 파싱
```

- 시스템 프롬프트: "일반 대중 대상 프로그램 소개 글 작가"
- 규칙: 코드블록 금지, 친근한 톤, 2000자 이내, 기술 용어 설명
- 구조: 도입 → 해결책 → 역사 → 사용법 → 결론
- 출력: title, content, tags, aiFeatures, charCount, pattern_used, fitness_score
- 재시도: 3회, 5초 간격

#### 보안 마스킹 (`sanitizer.py`)

```
코드 입력 → Stage 1 (정규식 패턴) → Stage 2 (엔트로피 분석) → 마스킹된 코드
```

**Stage 1 패턴:**
- API_KEY, 알려진 접두사 (sk-, ghp_, AIza)
- DB_URL, IP_ADDR, EMAIL, URL_TOKEN, COMMENT_SECRET

**Stage 2:**
- 섀넌 엔트로피 > 3.5 bits인 문자열 탐지

**제외:** .env, node_modules, __pycache__, *.pyc, 바이너리

#### 패턴 시스템 (`pattern_library.py` + `pattern_engine.py` + `pattern_learner.py`)

```yaml
# 패턴 YAML 구조
name: program-intro
display_name: "프로그램 소개"
status: "active"
matching:
  tags: [소개, 프로그램, 앱]
  keywords: [프로그램, 소개, 만들었]
  priority: 2
structure:
  sections:
    - name: "문제 제기"
      target_length: "200-300자"
      required: true
tone:
  style: "enthusiastic"
  emoji_usage: "moderate"
length:
  target_chars: 1800
  min_chars: 1500
  max_chars: 2200
```

**현재 활성 패턴 5개:**

| 패턴 | 용도 | 목표 글자수 |
|------|------|-------------|
| program-intro | 프로그램 소개 | 1800자 |
| tutorial | 단계별 가이드 | - |
| comparison | 제품/기능 비교 | - |
| usage-guide | 사용법 안내 | - |
| update-notice | 업데이트 공지 | - |

**패턴 흐름:**
1. 사용자 선택 or `--auto-pattern`으로 자동 매칭
2. YAML 로드 → `build_pattern_context()`로 프롬프트 추가
3. Claude 생성 후 `validate_fitness()`로 적합도 점수 계산

**패턴 학습:**
- `patterns train` → 기존 글 분석 → 새 패턴 제안
- `patterns approve` → 제안 패턴 → 활성 패턴 승격
- 저장 경로: `patterns/_learned/`

#### 트렌드 시스템 (`trend_collector.py` + `trend_analyzer.py` + `trend_cache.py`)

```
주제 입력 → 웹 검색 → 블로그 크롤링 → 구조/키워드/톤 분석 → 24시간 캐시
```

- Rate limit: 1 req/sec
- robots.txt 준수
- 스팸 도메인 필터 (ad.*, coupang, smartstore.naver)
- User-Agent: "wp-auto-blog-trend/1.0"
- 추출 데이터: URL, 제목, 본문, 소제목, 문단수, 글자수, 플랫폼

**분석 결과:**
- 공통 글 구조 (도입 → 본문 → 결론)
- 평균 길이, 문단 수
- 상위 키워드
- 톤 (스타일, 격식, 이모지 사용)
- 자체 글 개선 권장사항

#### 플랫폼 내보내기 (`exporter.py` + `converter.py`)

| 플랫폼 | 변환 | 발행 방식 |
|--------|------|-----------|
| WordPress | `to_html()` → HTML | WP REST API |
| Naver | `to_naver_text()` → 서식 텍스트 | 텍스트 출력 |
| Tistory | `to_markdown()` → 마크다운 | 마크다운 출력 |

---

## 6. 데이터 흐름도

### 6.1 글 생성 → 발행 전체 흐름

```
┌─────────────────────────────────────────────────────────┐
│                    사용자 입력                            │
│  방법 1: 메모 폴더 (wp-auto-blog/memos/{name}/)         │
│          ├── memo.txt (프로그램 설명)                     │
│          ├── main.py (코드 파일)                          │
│          └── screenshot.png (이미지)                      │
│  방법 2: 웹 UI에서 코드 직접 붙여넣기                     │
└──────────────────────┬──────────────────────────────────┘
                       ▼
┌─────────────────────────────────────────────────────────┐
│                    코드 분석                              │
│  analyzer.py: 언어 감지, 함수/클래스 추출, 기술 스택      │
│  sanitizer.py: API 키, 비밀번호 등 민감정보 마스킹         │
└──────────────────────┬──────────────────────────────────┘
                       ▼
┌─────────────────────────────────────────────────────────┐
│                  프롬프트 구성                            │
│  기본 시스템 프롬프트 (BLOG_STYLE)                        │
│  + 패턴 컨텍스트 (선택 시)                                │
│  + 트렌드 인사이트 (--with-trend 시)                      │
│  + 사용자 프롬프트 (분석 결과 + 메모)                     │
└──────────────────────┬──────────────────────────────────┘
                       ▼
┌─────────────────────────────────────────────────────────┐
│               Claude API 호출 (스트리밍)                  │
│  generator.py: 3회 재시도, 5초 간격                       │
│  출력: title, content, tags, aiFeatures                   │
│  패턴 적합도 검증: validate_fitness()                     │
└──────────────────────┬──────────────────────────────────┘
                       ▼
┌─────────────────────────────────────────────────────────┐
│                   발행 분기                               │
│                                                          │
│  [CLI 경로]                [웹 UI 경로]                   │
│   ├ 미리보기 확인            ├ 미리보기 확인               │
│   ├ [y] → 3개 플랫폼 발행   ├ 즉시 발행 → /api/posts     │
│   ├ [n] → 재생성            ├ 예약(시각) → /api/schedule  │
│   └ [e] → 편집              └ 예약(큐) → /api/schedule    │
│                                                          │
│  WordPress: HTML 변환 → REST API                         │
│  Naver: 서식 텍스트 출력                                  │
│  Tistory: 마크다운 출력                                   │
│  Blog: .md 파일 저장 (content/posts/)                     │
└─────────────────────────────────────────────────────────┘
```

### 6.2 예약 발행 흐름

```
사용자: "큐에 추가" 선택
    ↓
POST /api/schedule
    ├── mode: "datetime" → 지정된 시각
    └── mode: "queue" → 다음 슬롯 자동 계산
         (큐 비었으면 내일 9:00 KST, 있으면 마지막+24h)
    ↓
저장:
    ├── content/scheduled/drafts/{slug}.md (초안)
    └── content/scheduled/queue.json (큐 정보)
    ↓
Vercel Cron (매시간) → GET /api/schedule/process
    ↓
현재시각 >= 예약시각인 항목:
    ├── drafts/{slug}.md → posts/{slug}.md (이동)
    ├── queue.json에서 제거
    └── 발행일 업데이트
```

### 6.3 댓글 흐름

```
방문자 → POST /api/comments/[slug]
    ↓
검증:
    ├── 닉네임: 1-20자
    ├── 비밀번호: 4자리
    ├── 내용: 1-500자
    ├── XSS: HTML 이스케이프
    └── 스팸: IP 해시 10초 쿨다운
    ↓
저장: content/comments/{slug}.json
    ↓
응답: 공개 정보만 반환 (비밀번호 해시 제외)
```

---

## 7. 설정 파일 상세

### `frontend/content/settings.json`

```json
{
  "blogName": "Architect Editorial",
  "blogDescription": "프로그램 소개 블로그",
  "blogSubtitle": "바이브코딩으로 만든 자작 프로그램 소개",
  "defaultCharCount": 2000,
  "claudeApiKey": "sk-ant-...",
  "backendUrl": "http://localhost:8000"
}
```

주의:
- 현재 코드는 `content/settings.json` 값을 읽되, `CLAUDE_API_KEY` 환경변수가 있으면 그 값을 우선 사용한다.
- 로컬 개발 단계에서는 `settings.json`에 값을 둘 수 있지만, 최종적으로는 API 키를 환경변수로 이동하는 것이 목표다.
- `/api/settings`의 `GET` 응답은 `claudeApiKey`를 마스킹해서 반환한다.

### 로컬 실행용 주요 환경변수

| 변수 | 위치 | 용도 |
|------|------|------|
| `CLAUDE_API_KEY` | Frontend / Python 공용 | 글 생성 API 키. 있으면 `settings.json`보다 우선 |
| `ADMIN_ID` | Frontend | 관리자 로그인 아이디 |
| `ADMIN_PW` | Frontend | 관리자 로그인 비밀번호 |
| `ADMIN_SESSION_SECRET` | Frontend | 세션 쿠키용 비밀값 |
| `CRON_SECRET` | Frontend | 예약 처리 API 보호용 토큰 |
| `WP_MASTER_KEY` | Python | keyring 미사용 시 암호화 마스터키 |
| `WP_REST_*` | Python | WordPress 발행 인증 |
| `NAVER_*` | Python | Naver 인증 (선택) |
| `TISTORY_*` | Python | Tistory 인증 (선택) |

### 로컬 실행 순서

1. `frontend/`에서 `npm install`
2. `wp-auto-blog/`에서 `pip install -r requirements.txt`
3. 필요한 환경변수 설정 또는 `frontend/content/settings.json` 확인
4. `frontend/`에서 `npm run dev`
5. 관리자 로그인 후 `/admin/create`에서 Python 브릿지 기반 글 생성 사용

로컬 운영 메모:
- 관리자 세션은 `lib/auth.ts`의 인메모리 스토어를 사용하므로, 서버 재시작 시 로그인 세션이 초기화된다.
- 글 생성 API는 `frontend/`와 같은 상위 경로에 `wp-auto-blog/`가 있어야 정상 동작한다.

### `next.config.ts`

- `output: "standalone"` — Vercel 독립 배포용
- 기타 기본 설정

---

## 8. 현재 상태 및 알려진 이슈

### 구현 완료된 기능

- [x] Python CLI 글 생성 (memo, scan, post)
- [x] Next.js 블로그 뷰어 (홈, 글 상세, 태그)
- [x] 관리자 대시보드 (통계, 글 관리)
- [x] 관리자 로그인/로그아웃 (`/admin/login`, 세션 쿠키 기반)
- [x] 웹 UI 글 생성 (메모/코드 입력)
- [x] 마크다운 에디터 + 실시간 미리보기
- [x] 예약 발행 시스템 (datetime + queue)
- [x] 댓글 시스템 (대댓글, 스팸 방지)
- [x] 글쓰기 패턴 시스템 (5개 패턴)
- [x] 패턴 학습 기능
- [x] 트렌드 수집·분석
- [x] 민감정보 마스킹
- [x] 암호화 키 관리
- [x] 다중 플랫폼 내보내기 (WP, Naver, Tistory)
- [x] RSS, Sitemap, robots.txt
- [x] AdSense 통합
- [x] 다크/라이트 테마
- [x] SEO 기본 설정
- [x] 서버 세션 인증 (httpOnly 쿠키, 커스텀 세션 스토어 — lib/auth.ts)
- [x] admin API 인증 미들웨어 (requireAdmin — 6개 엔드포인트 전체 적용)
- [x] 관리자 설정 페이지 (`/admin/settings`)
- [x] Rate limiting (/api/generate, 5 req/min per IP)
- [x] 파일 업로드 매직넘버 검증 (JPEG/PNG/GIF/WebP)
- [x] Path Traversal 방어 강화 (path.resolve + boundary check)
- [x] 포스트 캐싱 (30s TTL 인메모리 캐시 + invalidatePostsCache)
- [x] 공유 유틸 추출 (lib/content-utils.ts — generateSlug, buildFrontmatter)
- [x] SEO 강화 (og:image, JSON-LD BlogPosting, canonical, twitter:card)
- [x] Toast 알림 시스템 (alert() 전면 제거 → components/admin/Toast.tsx)

### 잠재적 개선 영역

#### 아키텍처

| 영역 | 현재 상태 | 개선 가능성 |
|------|-----------|-------------|
| 데이터 저장 | 파일 기반 (JSON, MD) | DB 도입 시 검색/필터 성능 향상 |
| 인증 | ✅ 서버 세션 인증 완료 (httpOnly 쿠키, Next.js 미들웨어) | — |
| API 보안 | ✅ requireAdmin() 전체 admin API 적용 완료 | — |
| 마크다운 파싱 | 커스텀 파서 (307줄) | 라이브러리 (remark/rehype) 전환 고려 |
| Frontend-Backend 연결 | 로컬 개발 기준 Python `execFile` 직접 실행 | 완성 후 API 서버 분리 or 큐 시스템 |

#### 기능

| 영역 | 현재 상태 | 개선 가능성 |
|------|-----------|-------------|
| 이미지 | 로컬 저장만 | CDN/클라우드 스토리지 |
| 검색 | 클라이언트 사이드 | 서버 사이드 전문 검색 |
| 분석 | 기본 통계만 | 조회수, 유입 경로 등 애널리틱스 |
| 다국어 | 한국어 중심 | i18n 지원 |
| 테스트 | 테스트 없음 | 단위/통합 테스트 추가 |
| 에러 처리 | 기본적 | 체계적 에러 핸들링 + 사용자 피드백 |

#### 운영

| 영역 | 현재 상태 | 개선 가능성 |
|------|-----------|-------------|
| 모니터링 | 없음 | 로깅/알림 시스템 |
| 백업 | 없음 | 자동 백업 |
| CI/CD | 없음 | GitHub Actions |
| 환경 분리 | 단일 환경 | dev/staging/prod |

---

## 9. 파일별 코드 규모

### Frontend 주요 파일

| 파일 | 줄 수 | 복잡도 |
|------|-------|--------|
| `app/admin/create/page.tsx` | 580 | 높음 - 글 생성 전체 로직 |
| `lib/parseContent.tsx` | 307 | 높음 - 커스텀 마크다운 파서 |
| `app/posts/[slug]/page.tsx` | 228 | 중간 - 글 상세 페이지 |
| `lib/comments.ts` | 212 | 중간 - 댓글 시스템 |
| `api/generate/route.ts` | 190 | 중간 - Python 브릿지 |
| `lib/schedule.ts` | 111 | 낮음 |
| `lib/posts.ts` | 73 | 낮음 |

### Backend 주요 파일

| 파일 | 줄 수 | 복잡도 |
|------|-------|--------|
| `main.py` | 693 | 높음 - CLI 전체 진입점 |
| `core/generator.py` | 100+ | 중간 |
| `core/analyzer.py` | 80+ | 중간 |
| `core/sanitizer.py` | 80+ | 중간 |
| `core/pattern_library.py` | 80+ | 중간 |
| `core/trend_collector.py` | 80+ | 중간 |
| `core/pattern_engine.py` | 80+ | 중간 |
| `core/publish_log.py` | 66 | 낮음 |

---

## 10. 의존성 관계도

```
Frontend 의존성:
  page.tsx (홈) → lib/posts.ts → content/posts/*.md
  page.tsx (글) → lib/posts.ts + lib/parseContent.tsx
  admin/create  → api/generate → Python (analyzer + generator)
                → api/posts    → content/posts/
                → api/schedule → content/scheduled/
  CommentSection → api/comments → lib/comments.ts → content/comments/

Backend 의존성:
  main.py
    ├── core/analyzer.py    → 코드 파일 읽기
    ├── core/sanitizer.py   → 코드 마스킹
    ├── core/generator.py   → Claude API
    │     ├── core/pattern_engine.py  → patterns/*.yaml
    │     └── core/trend_cache.py     → data/trends/
    ├── core/converter.py   → HTML/MD/텍스트 변환
    ├── core/exporter.py    → WP REST API
    ├── core/publish_log.py → data/publish_log.json
    ├── core/secrets.py     → .env (암호화)
    └── core/temp_manager.py → temp/
```

---

## 11. 팀별 코드 감사 결과 (2026-03-31 실제 코드 기반)

> 최초 감사: 30개 발견사항 | CRITICAL 4 | HIGH 10 | MEDIUM 12 | LOW 4
> **2026-03-31 기준 잔여**: CRITICAL **0** | HIGH **6** | MEDIUM **9** | LOW **3** — 12개 해결 완료

### 심각도 매트릭스 (잔여 이슈)

| 팀 | CRITICAL | HIGH | MEDIUM | LOW | 잔여 합계 |
|----|----------|------|--------|-----|-----------|
| 보안팀 | ~~4~~ **0** | ~~3~~ **1** | ~~3~~ **2** | 0 | **3** |
| 개발팀 | 0 | ~~5~~ **4** | ~~5~~ **4** | 0 | **8** |
| 기획팀 | 0 | ~~2~~ **1** | 4 | ~~4~~ **3** | **8** |

---

### 11.1 보안팀 (Security Team)

> CRITICAL 4건 전부 해결 완료 (2026-03-31)

#### HIGH — 잔여

| ID | 이슈 | 위치 | 현재 상태 | 권장 조치 |
|----|------|------|-----------|-----------|
| SEC-006 | **댓글 비밀번호 4자리** | `lib/comments.ts` | `/^\d{4}$/` — 10,000가지, 수초 내 브루트포스 가능 | 최소 6자 영숫자 + 삭제 시도 Rate limiting |

#### MEDIUM — 잔여

| ID | 이슈 | 위치 | 권장 조치 |
|----|------|------|-----------|
| SEC-009 | CSRF 토큰 없음 | 전체 폼 | SameSite=Strict 쿠키 + CSRF 토큰 |
| SEC-010 | XSS 방어가 서버측 `escapeHtml()` 단일 의존 | `lib/comments.ts` + `CommentSection.tsx` | Content-Security-Policy 헤더 추가 |

#### ✅ 해결 완료

| ID | 해결 내용 |
|----|-----------|
| SEC-001 | `CLAUDE_API_KEY` 환경변수 우선순위 적용, `getPublicSettings()` 마스킹 적용. 다만 로컬 개발 단계에서는 `settings.json` fallback이 아직 남아 있음 |
| SEC-002 | `lib/auth.ts` 서버 세션 스토어 + `middleware.ts` 미들웨어 + httpOnly 쿠키 + `.env.local` 인증 정보 |
| SEC-003 | `requireAdmin()` — posts/settings/generate/upload/admin-comments에 적용. 2026-03-31 기준 예약 단건 처리(`/api/schedule/[slug]`)와 로그 조회(`/api/logs`)에도 적용 완료 |
| SEC-004 | 공개 댓글 삭제 라우트의 관리자 우회 삭제를 비활성화하고, 관리자 삭제는 `/api/admin/comments/[slug]/[commentId]`로 일원화 |
| SEC-005 | `/api/generate` Rate Limiting — 5 req/min per IP (인메모리 Map) |
| SEC-007 | `detectMimeFromBuffer()` — JPEG(FF D8 FF)/PNG/GIF/WebP 매직넘버 검증 |
| SEC-008 | `path.resolve()` + `startsWith(IMAGES_DIR + path.sep)` 경계 검증, `X-Content-Type-Options: nosniff` |

---

### 11.2 개발팀 (Development Team)

#### HIGH — 잔여

| ID | 이슈 | 위치 | 현재 상태 | 권장 조치 |
|----|------|------|-----------|-----------|
| DEV-001 | **API 요청 바디 타입 검증 미완** | 주요 API routes | try/catch 추가 완료, Zod 스키마 검증 미적용 | Zod로 요청 바디 타입 검증 |
| DEV-003 | **execFile Python 직접 호출** | `api/generate/route.ts` | 120초 타임아웃 vs Vercel 15초 제한, 서버리스 환경에서 python 바이너리 없음 | FastAPI HTTP 브릿지로 전환 |
| DEV-004 | **스케줄 큐 Race Condition** | `lib/schedule.ts` | 비원자적 Read-Modify-Write, 동시 요청 시 데이터 유실 | DB 이관 시 자동 해결 |
| DEV-010 | **Vercel 서버리스 배포 비호환** | `api/generate/route.ts` | DEV-003과 동일 원인 | DEV-003 해결 시 자동 해결 |

#### MEDIUM — 잔여

| ID | 이슈 | 위치 | 권장 조치 |
|----|------|------|-----------|
| DEV-002 | main.py 692줄 모놀리스 | `wp-auto-blog/main.py` | 명령별 모듈 분리 (commands/memo.py, scan.py 등) |
| DEV-006 | 테스트 파일 0개 | 전체 프로젝트 | Vitest 설정 + lib/posts.ts, lib/comments.ts 우선 |
| DEV-008 | 커스텀 마크다운 파서 307줄 | `lib/parseContent.tsx` — 정규식 매 문단 재생성 | remark/rehype 전환 검토 |
| DEV-009 | Python 의존성 느슨한 핀 | `requirements.txt` — `trafilatura>=1.6.0` 등 | 정확한 버전 핀 + requirements-dev.txt |

#### ✅ 해결 완료

| ID | 해결 내용 |
|----|-----------|
| DEV-005 | `lib/posts.ts` — 30s TTL 인메모리 캐시 + 쓰기/삭제 시 `invalidatePostsCache()` 즉시 무효화 |
| DEV-007 | `lib/content-utils.ts` 추출 — `generateSlug()`, `buildFrontmatter()` 3개 파일 중복 제거 |

---

### 11.3 기획팀 (Planning/Product Team)

#### HIGH — 잔여

| ID | 이슈 | 현재 상태 | 권장 조치 |
|----|------|-----------|-----------|
| PLN-001 | **분석/추적 도구 전무** | GA4 없음, 페이지뷰 없음, CookieConsent는 있으나 추적 미구현 | Vercel Analytics (제로 설정) + GA4 연동 |

#### MEDIUM — 잔여

| ID | 이슈 | 현재 상태 | 권장 조치 |
|----|------|-----------|-----------|
| PLN-003 | AdSense 플레이스홀더만 | `AdSlot.tsx` — 실제 광고 코드 없음 | AdSense 계정 승인 후 광고 단위 ID 설정 |
| PLN-004 | 관리자 모바일 UX 미흡 | 인라인 스타일 하드코딩 (`marginLeft: 280`, `gridTemplateColumns: "1fr 320px"`) | CSS 클래스 전환 + 모바일 반응형 |
| PLN-005 | 검색 클라이언트 전용 | 전체 글 메모리 로드, 퍼지 매칭 없음 | 서버 사이드 검색 API + 텍스트 인덱싱 |
| PLN-007 | 대시보드 기본 통계만 | 글수/태그수/평균글자수 3개뿐, 차트 없음 | PLN-001 완료 후 Recharts 차트 추가 |

#### LOW — 잔여

| ID | 이슈 | 권장 조치 |
|----|------|-----------|
| PLN-006 | 관련 글 단순 태그 매칭 (가중치/최신순 없음) | 매칭 태그 수 + 최신순 가중 정렬 |
| PLN-008 | 한국어 전용 (i18n 미지원) | next-intl 도입 검토 |
| PLN-009 | 예약 기능 제한 (일괄, 재예약, 캘린더뷰 없음) | 캘린더 UI + 재예약 API |

#### ✅ 해결 완료

| ID | 해결 내용 |
|----|-----------|
| PLN-002 | `posts/[slug]/page.tsx` — og:image(히어로 이미지 우선), JSON-LD(BlogPosting), canonical URL, twitter:card 추가 |
| PLN-010 | `components/admin/Toast.tsx` — `useToast()` 훅 + `Toasts` 컴포넌트. 전체 admin 페이지 `alert()` 제거 |

---

## 12. 단계별 실행 로드맵

### Phase 1: 즉시 해결 — ✅ 완료 (2026-03-31)

| 상태 | ID | 작업 | 완료 내용 |
|------|----|------|-----------|
| ✅ | SEC-001 | API 키 → 환경변수 우선 사용 | CLAUDE_API_KEY env var 우선, GET 설정 응답 마스킹, 로컬 fallback 유지 |
| ✅ | SEC-002 | 서버 세션 인증 구현 | lib/auth.ts + middleware.ts + httpOnly 쿠키 |
| ✅ | SEC-003 | 인증 미들웨어 확장 | requireAdmin() + 예약 단건 처리/로그 조회 보호 |
| ✅ | SEC-004 | 관리자 삭제 경로 정리 | 공개 댓글 삭제의 관리자 우회 제거, admin 전용 삭제 라우트 사용 |
| ✅ | SEC-005 | /api/generate Rate limiting | 5 req/min per IP (인메모리 Map) |
| ✅ | SEC-007 | 파일 매직넘버 검증 추가 | JPEG/PNG/GIF/WebP 시그니처 검증 |
| ✅ | SEC-008 | Path Traversal 방어 | path.resolve() + boundary check |

### Phase 2: 단기 개선 — 진행 중

| 상태 | ID | 작업 | 비고 |
|------|----|------|------|
| ✅ | DEV-005 | 포스트 캐싱 레이어 | 30s TTL + invalidatePostsCache() |
| ✅ | DEV-007 | 공유 유틸 추출 (frontmatter, slug) | lib/content-utils.ts |
| ✅ | PLN-002 | og:image, JSON-LD, canonical 추가 | posts/[slug]/page.tsx |
| ✅ | PLN-010 | Toast 알림 시스템 | components/admin/Toast.tsx |
| ⬜ | DEV-001 | API Zod 스키마 검증 | try/catch 완료, Zod 미적용 — 2~3일 |
| ⬜ | DEV-006 | Vitest 설정 + 초기 테스트 | 2~3일 |
| ⬜ | SEC-006 | 댓글 비밀번호 강도 개선 | 0.5일 |
| ⬜ | SEC-009,010 | CSRF 토큰 + CSP 헤더 | 1~2일 |
| ⬜ | PLN-001 | Vercel Analytics + GA4 연동 | 1일 |

### Phase 3: 중장기 로드맵 — 3~6개월

| 우선순위 | ID | 작업 | 예상 공수 |
|----------|----|------|-----------|
| P3 | DEV-003+010 | execFile → FastAPI HTTP 브릿지 전환 | 1~2주 |
| P3 | DEV-004 | DB 마이그레이션 (Supabase PostgreSQL) | 2~3주 |
| P3 | DEV-002 | main.py 명령별 모듈 분리 | 1주 |
| P3 | DEV-008 | remark/rehype 마크다운 파서 전환 | 1주 |
| P3 | PLN-004 | 반응형 관리자 UI 재설계 | 1주 |
| P3 | PLN-005 | 서버 사이드 검색 | 1주 |
| P3 | PLN-007 | 대시보드 차트 (Recharts) | 1주 |

### 의존성 관계

```
SEC-002 (서버 세션)──→ SEC-003 (API 미들웨어)    [✅ 둘 다 완료]
DEV-004 (DB 이관)  ──→ DEV-004 Race Condition    [자동 해결 예정]
DEV-003 (FastAPI)  ──→ DEV-010 Vercel 타임아웃    [자동 해결 예정]
PLN-001 (Analytics)──→ PLN-007 (대시보드 차트)    [PLN-001 선행 필요]
```

---

## 13. 데이터베이스(DB) 이관 필수성

현재 모든 데이터를 JSON/Markdown 파일로 로컬에 읽고 쓰는 방식은 심각한 운영 리스크를 안고 있으며, **DB 도입이 필수적**이다.

### 13.1 파일 기반의 핵심 문제

| 문제 | 상세 |
|------|------|
| **서버리스 파일 소실** | Vercel Serverless Functions는 읽기 전용/일회성 파일 시스템. 댓글·예약 등 파일 기록 데이터가 인스턴스 재시작 시 소실 |
| **동시성 Race Condition** | `readQueue()` → 수정 → `writeQueue()` 비원자적 패턴. 동시 요청 시 데이터 덮어쓰기 |
| **성능 병목** | 100개 글 = 101번 I/O. 글 수 증가 시 선형 성능 저하 |

### 13.2 DB 마이그레이션 이점

- **페이지네이션**: Offset/Cursor 기반 효율적 조회
- **동시성 제어**: 트랜잭션 단위 안전한 동기화
- **복합 쿼리**: 태그별 통계, 댓글 많은 순 등 연관 데이터 조합 용이

### 13.3 권장 스택

| 대상 | 기술 | 용도 |
|------|------|------|
| 메타데이터 | Supabase PostgreSQL | Post, Comments, Settings, Schedule |
| 파일 | Supabase Storage | 마크다운 본문, 썸네일, 업로드 이미지 |
| ORM | Prisma 또는 Drizzle | Next.js 연동 편의성 |

---

> 이 문서는 업그레이드 계획 수립을 위한 현황 기준 자료입니다.
> 코드 변경 시 이 문서도 함께 업데이트해야 합니다.
> 최종 업데이트: 2026-03-31 — Phase 1 완료(보안 CRITICAL 전부 해결) + Phase 2 진행 중(12개 항목 해결, 9개 잔여)
