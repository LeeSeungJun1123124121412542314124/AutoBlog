# wp-auto-blog Design Document

> **Summary**: WordPress 자동 블로그 + 크로스포스팅 — Python CLI + Web UI 상세 설계
>
> **Project**: wp-auto-blog
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-27
> **Status**: Draft
> **Planning Doc**: [wp-auto-blog.plan.md](../../01-plan/features/wp-auto-blog.plan.md)
> **UI Reference**: [code.html](../../../code.html) — Architect Content Generator UI 목업

### Pipeline References

| Phase | Document | Status |
|-------|----------|--------|
| Phase 1 | Schema Definition | N/A (Python CLI) |
| Phase 2 | Coding Conventions | N/A (신규 정의) |
| Phase 3 | [UI Mockup — code.html](../../../code.html) | ✅ |
| Phase 4 | API Spec (이 문서 Section 5) | ✅ |

---

## 1. Overview

### 1.1 Design Goals

1. **보안 우선**: 민감정보 2단계 마스킹, API 키 암호화, XSS 방어, 로그 sanitize
2. **모듈 분리**: 11개 core 모듈이 각각 단일 책임을 가지며 독립적으로 테스트 가능
3. **3개 플랫폼 동시 출력**: WordPress(자동) + 네이버/티스토리(반자동) 통합 파이프라인
4. **CLI + Web 이중 인터페이스**: Python CLI 기반 핵심 로직 + code.html 기반 Web UI 확장
5. **확장성**: 새로운 플랫폼 추가 시 exporter 모듈만 확장

### 1.2 Design Principles

- **단일 책임 원칙 (SRP)**: 모듈당 하나의 핵심 기능만 담당
- **보안 계층화**: 암호화 → 마스킹 → sanitize → 검증의 다중 보안 레이어
- **Graceful Degradation**: 선택 패키지 없어도 핵심 기능 동작 (optional import)
- **Fail-Safe**: 모든 실패 상황에서 민감정보 미노출 + 안전한 중단

---

## 2. Architecture

### 2.1 System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        사용자 입력                                │
│   [CLI] main.py (memo/scan/post)    [Web UI] Architect (code.html)│
└────────────────┬────────────────────────────┬───────────────────┘
                 │                            │
                 ▼                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Core Pipeline Engine                          │
│                                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────────┐   │
│  │ secrets  │  │sanitizer │  │ analyzer │  │  generator    │   │
│  │  .py     │  │  .py     │  │  .py     │  │   .py         │   │
│  │          │  │          │  │          │  │  (Claude API)  │   │
│  │ Fernet   │  │ 2단계    │  │ 코드분석  │  │  글 생성      │   │
│  │ + 키체인  │  │ 마스킹   │  │ + 스캔   │  │  (2000자)     │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬────────┘   │
│       │             │             │                │             │
│       ▼             ▼             ▼                ▼             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              Post-Processing Layer                        │   │
│  │  ┌────────────┐  ┌────────────┐  ┌──────────────────┐   │   │
│  │  │ html_      │  │ converter  │  │ image_processor  │   │   │
│  │  │ sanitizer  │  │   .py      │  │     .py          │   │   │
│  │  │   .py      │  │            │  │                  │   │   │
│  │  │ XSS 방어   │  │ HTML/MD/   │  │ 리사이즈 +       │   │   │
│  │  │ (nh3)      │  │ 네이버 변환 │  │ 썸네일 생성      │   │   │
│  │  └────────────┘  └────────────┘  └──────────────────┘   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                              ▼                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              Export & Delivery Layer                       │   │
│  │  ┌────────────┐  ┌────────────┐  ┌──────────────────┐   │   │
│  │  │ exporter   │  │ publish_   │  │ temp_manager     │   │   │
│  │  │   .py      │  │ log.py     │  │     .py          │   │   │
│  │  │            │  │            │  │                  │   │   │
│  │  │ WP API +   │  │ 발행 이력   │  │ 백업 + 만료      │   │   │
│  │  │ 네이버/티스│  │ 관리       │  │ 자동 삭제        │   │   │
│  │  └────────────┘  └────────────┘  └──────────────────┘   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Cross-Cutting: log_sanitizer.py (모든 로그 sanitize)     │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Data Flow (전체 파이프라인)

```
사용자 입력 (코드+메모 / 폴더경로 / 직접작성 글)
    │
    ▼
[secrets.py] .env 복호화 → API 키 로드
    │
    ▼
[sanitizer.py] 1단계: 정규식 마스킹 → 2단계: 엔트로피 마스킹
    │
    ▼
[analyzer.py] 코드 구조 분석 → 기능 목록 + 기술 스택 추출
    │
    ▼
[generator.py] Claude API 호출 → 블로그 글 생성 (2,000자)
    │
    ▼
[html_sanitizer.py] XSS 위험 태그/속성 제거
    │
    ▼
[converter.py] HTML / 마크다운 / 네이버 서식 변환
    │
    ▼
[image_processor.py] 플랫폼별 리사이즈 + 썸네일 생성
    │
    ▼
[temp_manager.py] temp/ 백업 저장
    │
    ├──→ [exporter.py] WordPress REST API 자동 발행
    ├──→ [exporter.py] 네이버 원고 → output/naver_ready/ + 클립보드
    └──→ [exporter.py] 티스토리 원고 → output/tistory_ready/ + 클립보드
    │
    ▼
[publish_log.py] 발행 이력 기록
[temp_manager.py] 성공 시 temp 삭제
```

### 2.3 Module Dependencies

| Module | Depends On | Purpose |
|--------|-----------|---------|
| `main.py` | all core modules | CLI 진입점, 명령어 라우팅 |
| `secrets.py` | cryptography, keyring, python-dotenv | API 키 암호화/복호화 |
| `sanitizer.py` | (없음) | 코드 민감정보 마스킹 |
| `log_sanitizer.py` | (없음) | 로그 민감정보 제거 |
| `html_sanitizer.py` | nh3 | HTML XSS 방어 |
| `analyzer.py` | sanitizer | 코드/프로젝트 분석 |
| `generator.py` | anthropic, sanitizer | Claude API 글 생성 |
| `converter.py` | markdown, html2text | 포맷 변환 |
| `image_processor.py` | Pillow (optional) | 이미지 리사이즈 + 썸네일 |
| `exporter.py` | requests, html_sanitizer | 플랫폼별 내보내기 |
| `publish_log.py` | (없음) | 발행 이력 관리 |
| `temp_manager.py` | (없음) | temp 백업/만료 |

---

## 3. Module Detailed Design

### 3.1 `core/secrets.py` — API 키 암호화 + 키체인

```python
# 공개 인터페이스

def setup_master_key() -> None:
    """마스터 키를 사용자로부터 입력받아 OS 키체인에 저장.
    - keyring.set_password("wp-auto-blog", "master-key", key)
    - 키체인 미지원 시 안내 메시지 출력
    """

def encrypt_key(plaintext: str, master_key: bytes) -> str:
    """Fernet으로 암호화 후 'ENC:' 접두사 붙여 반환.
    - cryptography.fernet.Fernet(master_key)
    - return f"ENC:{token.decode()}"
    """

def decrypt_key(encrypted: str) -> str:
    """OS 키체인에서 마스터 키 로드 → ENC: 접두사 제거 → Fernet 복호화.
    실패 시: 키 값 미노출, 안전한 에러 메시지만 출력.
    """

def load_config() -> dict:
    """python-dotenv로 .env 로드 → ENC: 값만 자동 복호화.
    반환: {"WP_URL": "https://...", "WP_USER": "...",
           "WP_APP_PASSWORD": "평문", "CLAUDE_API_KEY": "평문"}
    HTTPS 강제 체크: WP_URL이 https:// 아니면 즉시 중단.
    """
```

**에러 처리 규칙:**
| 시나리오 | 대응 |
|---------|------|
| 키체인 접근 불가 | "키체인 접근 실패 — python main.py setup 재실행" 메시지 |
| .env 파일 없음 | "python main.py setup 으로 초기 설정하세요" 메시지 |
| 복호화 실패 (키 불일치) | "복호화 실패 — setup 재실행" 메시지, 키 값 절대 미노출 |
| headless 서버 환경 | 환경변수 직접 주입 대체 방식 안내 |

### 3.2 `core/sanitizer.py` — 2단계 민감정보 마스킹

```python
# 상수
EXCLUDE_PATTERNS: list[str]  # .env, config, credentials 등 스캔 제외 파일 패턴
REGEX_PATTERNS: dict[str, str]  # 마스킹 패턴명 → 정규식 매핑

def mask_regex(code: str) -> tuple[str, list[dict]]:
    """1단계: 정규식 패턴 매칭으로 마스킹.
    대상: API_KEY, SECRET, PASSWORD, TOKEN, sk-xxx, ghp_xxx, AIza, AKIA,
          DB 접속 문자열, IP 주소, 이메일, URL 쿼리 토큰, 주석 내 비밀번호
    반환: (마스킹된 코드, [{"type": "API_KEY", "count": 2}, ...])
    """

def mask_entropy(code: str, threshold: float = 4.5) -> tuple[str, list[dict]]:
    """2단계: Shannon 엔트로피 기반 고랜덤 문자열 탐지.
    조건: 문자열 리터럴 중 길이 20자 이상 + 영숫자 혼합 + entropy > threshold
    치환: [MASKED_HIGH_ENTROPY]
    반환: (마스킹된 코드, [{"type": "HIGH_ENTROPY", "count": N}])
    """

def mask_all(code: str) -> tuple[str, list[dict]]:
    """1+2단계 순차 적용. 반환: (마스킹 코드, 통합 결과 리스트)"""

def summarize_masked(results: list[dict]) -> str:
    """마스킹 요약 문자열 생성.
    예: "마스킹된 항목: 6건 (API키 2, DB접속 1, 고엔트로피 3)"
    """

def is_sensitive(filepath: str) -> bool:
    """파일이 EXCLUDE_PATTERNS에 해당하는지 판별. True면 스캔 제외."""
```

**정규식 패턴 목록:**
| 패턴명 | 정규식 (요약) | 치환 |
|--------|-------------|------|
| API_KEY | `(API_KEY\|SECRET\|PASSWORD\|TOKEN)\\s*=\\s*["'].*?["']` | `[MASKED_API_KEY]` |
| KNOWN_PREFIX | `(sk-\|ghp_\|AIza\|AKIA)[A-Za-z0-9_-]{20,}` | `[MASKED_KNOWN_KEY]` |
| DB_URL | `(mongodb\|mysql\|postgresql)://[^\\s"']+` | `[MASKED_DB_URL]` |
| IP_ADDR | `\\b\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b` | `[MASKED_IP]` |
| EMAIL | `[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z]{2,}` | `[MASKED_EMAIL]` |
| URL_TOKEN | `[?&](token\|key\|api_key)=[^&\\s]+` | `[MASKED_URL_TOKEN]` |
| COMMENT_SECRET | `#.*?(password\|secret):\\s*\\S+` | `[MASKED_COMMENT_SECRET]` |

### 3.3 `core/log_sanitizer.py` — 에러 로그 보안

```python
def sanitize_log(message: str) -> str:
    """로그 메시지에서 민감정보 자동 제거.
    제거 대상:
    - Authorization 헤더 값 → [REDACTED_AUTH]
    - ENC:xxx 패턴 → [REDACTED_ENC]
    - API 키 패턴 (sk-, ghp_ 등) → [REDACTED_KEY]
    - .env 경로의 값 → [REDACTED_ENV_VALUE]
    """
```

### 3.4 `core/html_sanitizer.py` — XSS 방어

```python
import nh3

# 허용 태그 화이트리스트
ALLOWED_TAGS: set[str] = {
    "p", "h2", "h3", "h4", "ul", "ol", "li",
    "strong", "em", "a", "img", "br", "blockquote", "hr"
}

# 허용 속성
ALLOWED_ATTRIBUTES: dict[str, set[str]] = {
    "a": {"href"},
    "img": {"src", "alt"},
}

# URL 스킴 허용
ALLOWED_URL_SCHEMES: set[str] = {"http", "https"}

def sanitize(html: str) -> str:
    """nh3 라이브러리로 HTML sanitize.
    차단: script, iframe, object, embed, form, input, style, link
    차단: 모든 on* 이벤트 속성 (onclick, onerror, onload 등)
    차단: javascript: URL 스킴
    a href: http/https만 허용
    img src: http/https만 허용
    """
```

### 3.5 `core/analyzer.py` — 코드/프로젝트 분석기

```python
def analyze_code(code: str, memo: str = "") -> dict:
    """코드 문자열을 분석하여 기능 요약 생성.
    반환: {"functions": [...], "tech_stack": [...], "summary": "..."}
    """

def scan_project(project_path: str) -> dict:
    """프로젝트 폴더를 자동 스캔.
    스캔 우선순위:
    1. README.md → 2. 메인 진입점 → 3. 핵심 모듈 → 4. requirements/package.json → 5. 폴더 구조

    스캔 제외: .git, node_modules, __pycache__, dist, build, .venv,
              *.pyc, 바이너리, .gitignore 패턴, .env/config/credentials

    반환: {"files": [...], "tech_stack": [...], "structure": "...", "readme": "..."}
    """

def extract_tech(files: list[dict]) -> list[str]:
    """requirements.txt / package.json 등에서 사용 기술 추출."""

def summarize_large(code: str, max_lines: int = 500) -> str:
    """500줄 초과 파일 → 함수/클래스 시그니처만 추출 (요약 모드)."""

def detect_language(filepath: str) -> str:
    """파일 확장자 기반 프로그래밍 언어 감지.
    지원: Python, JavaScript, TypeScript, Java, Go, Rust, C/C++
    """
```

### 3.6 `core/generator.py` — Claude API 글 생성

```python
from anthropic import Anthropic

# 글 스타일 설정
BLOG_STYLE: dict = {
    "tone": "친근한 말투",
    "max_length": 2000,
    "audience": "코딩을 모르는 일반인",
    "structure": ["도입", "해결", "히스토리", "사용법", "마무리"],
    "no_code_blocks": True,
    "few_shot_examples": ["examples/sample_post_1.md", "examples/sample_post_2.md"],
}

SYSTEM_PROMPT: str = """역할: 일반인 대상 프로그램 소개 블로그 작성자
... (계획서의 프롬프트 설계 내용 전문)
"""

def generate_post(
    analysis: dict,
    memo: str = "",
    style: dict = BLOG_STYLE,
) -> dict:
    """코드 분석 결과 + 메모를 기반으로 블로그 글 생성.

    흐름:
    1. few-shot 예시 로드 (있으면)
    2. system prompt + analysis + memo → Claude API 호출
    3. 응답에서 본문 + AI 기능 목록 분리
    4. 2,000자 초과 시 재생성 요청

    반환: {
        "title": "글 제목",
        "content": "마크다운 본문",
        "ai_features": ["기능1", "기능2"],
        "tags": ["태그1", "태그2"],
        "slug": "url-slug"
    }

    에러: 3회 재시도 (5초 간격) → 실패 시 sanitize된 에러 메시지
    """

def regenerate(previous: dict, feedback: str) -> dict:
    """사용자 피드백 반영하여 재생성."""
```

### 3.7 `core/converter.py` — 포맷 변환 엔진

```python
def to_html(markdown_content: str) -> str:
    """마크다운 → WordPress용 HTML.
    - markdown 라이브러리 사용
    - 제목 태그: <h2>, <h3>
    - 변환 후 html_sanitizer.sanitize() 적용
    """

def to_markdown(content: str) -> str:
    """티스토리용 마크다운 정리.
    - 제목: ##, ###
    - 태그 목록 자동 생성 (하단)
    """

def to_naver_text(content: str) -> str:
    """네이버 블로그용 서식 텍스트 변환.
    - 소제목: ■
    - 리스트: ▶
    - 구분선: ---
    - 하단 해시태그 자동 생성
    예:
    ■ 이런 불편함, 있지 않으셨나요?
    (본문)
    ▶ 이미지를 넣으면 텍스트가 자동으로 추출됩니다
    ---
    #이미지텍스트추출 #OCR #문서자동화
    """
```

### 3.8 `core/image_processor.py` — 이미지 처리

```python
# 플랫폼별 이미지 사이즈 프리셋
PLATFORM_SIZES: dict = {
    "wordpress": None,          # 원본 유지
    "naver": (860, None),       # 가로 860px (비율 유지)
    "tistory": (800, None),     # 가로 800px (비율 유지)
}

THUMBNAIL_SIZE: tuple = (1200, 630)  # OG 이미지 표준

def resize_for(image_path: str, platform: str) -> str:
    """플랫폼별 이미지 리사이즈. Pillow 미설치 시 원본 복사.
    반환: 리사이즈된 이미지 파일 경로
    """

def generate_thumb(
    program_name: str,
    description: str,
    template_path: str = "templates/default.png",
) -> str:
    """Pillow 텍스트 오버레이 방식 썸네일 생성.
    - 배경: 단색 또는 그라데이션 템플릿
    - 텍스트: 프로그램명 (큰 글씨) + 한줄 설명 (작은 글씨)
    - 크기: 1200x630px
    반환: 썸네일 파일 경로
    """
```

### 3.9 `core/exporter.py` — 플랫폼별 내보내기

```python
# URL 화이트리스트
ALLOWED_DOMAINS: list[str] = [
    "blog.naver.com", "naver.com",
    "tistory.com", "*.tistory.com",
]

def export_wordpress(
    html_content: str,
    title: str,
    slug: str,
    tags: list[str],
    featured_image_path: str = None,
    config: dict = None,
    draft: bool = False,
) -> dict:
    """WordPress REST API로 글 발행.
    흐름:
    1. html_sanitizer.sanitize(html_content) — XSS 방어
    2. escape_fields(title, slug) — SQL 특수문자 이스케이핑
    3. featured_image가 있으면 WP Media API로 업로드
    4. POST /wp-json/wp/v2/posts (Basic Auth: WP_USER + WP_APP_PASSWORD)
    5. draft=True면 status="draft", 아니면 status="publish"

    반환: {"post_id": 123, "url": "https://...", "status": "publish"}
    에러: 3회 재시도 → 실패 시 temp/ 백업 경로 안내
    """

def export_naver(text_content: str, images: list[str], output_dir: str) -> str:
    """네이버 원고 + 리사이즈 이미지를 output/naver_ready/에 저장.
    클립보드 복사 (pyperclip, optional).
    반환: 저장 경로
    """

def export_tistory(md_content: str, images: list[str], output_dir: str) -> str:
    """티스토리 원고 + 리사이즈 이미지를 output/tistory_ready/에 저장.
    클립보드 복사 (pyperclip, optional).
    반환: 저장 경로
    """

def validate_url(url: str) -> bool:
    """브라우저 열기 전 URL 화이트리스트 검증.
    ALLOWED_DOMAINS에 없으면 사용자 확인(y/n) 후에만 열기.
    """

def escape_fields(title: str, slug: str) -> tuple[str, str]:
    """title, slug에서 SQL 특수문자 이스케이핑.
    대상: ', ", ;, --, /*, UNION, SELECT 등
    """
```

### 3.10 `core/publish_log.py` — 발행 이력 관리

```python
# 데이터 파일: data/publish_log.json

def log_publish(entry: dict) -> None:
    """발행 기록 저장.
    entry: {
        "program": "image-extractor",
        "title": "이미지 텍스트 추출기",
        "platforms": {"wordpress": {"id": 123, "url": "..."}, "naver": "saved", "tistory": "saved"},
        "published_at": "2026-03-27T12:00:00Z",
        "mode": "memo"
    }
    """

def get_status(program: str = None) -> list[dict]:
    """프로그램별 발행 상태 조회. program=None이면 전체."""

def list_unpublished() -> list[str]:
    """미발행 프로그램 목록 조회."""
```

### 3.11 `core/temp_manager.py` — temp 폴더 관리

```python
TEMP_DIR: str = "temp/"
EXPIRY_DAYS: int = 7

def save_backup(program: str, content: dict) -> str:
    """마스킹된 상태의 데이터만 temp/에 백업. 원본 코드 저장 안 함.
    반환: 백업 파일 경로
    """

def delete_on_success(program: str) -> None:
    """발행 성공 시 해당 프로그램의 temp/ 파일 삭제."""

def expire_old() -> int:
    """EXPIRY_DAYS(7일) 경과 파일 자동 삭제. 반환: 삭제 건수."""
```

---

## 4. CLI Interface Design (`main.py`)

### 4.1 Command Structure

```
python main.py <command> [arguments] [options]

Commands:
  setup                          최초 세팅 (키체인 + .env)
  memo <program-name>            코드+메모 → 글 생성 → 발행
  scan <project-path>            프로젝트 스캔 → 글 생성 → 발행
  post <program-name>            직접 작성 글 → 발행
  log                            발행 이력 조회
  cleanup                        temp + 로그 정리

Global Options:
  --draft          워드프레스에 임시저장만
  --dry-run        API 호출 없이 생성 + 변환만
  --wp-only        워드프레스만 발행
  --no-wp          원고만 생성 (WP 발행 안 함)
  --category <cat> 카테고리 지정
  --clipboard      네이버/티스토리 원고 클립보드 복사
  --open-browser   글쓰기 페이지 열기 (화이트리스트 URL만)
  --verbose        상세 디버그 로그 출력
```

### 4.2 Setup Flow (Interactive)

```
python main.py setup

[1/4] 마스터 키를 입력하세요 (최초 1회):
  → ********
  → OS 키체인에 저장 완료

[2/4] WordPress 응용 프로그램 비밀번호:
  → ********
  → .env에 암호화 저장 완료

[3/4] Claude API 키:
  → ********
  → .env에 암호화 저장 완료

[4/4] WordPress URL:
  → https://myblog.com
  → HTTPS 확인 ✅
  → .env에 저장 완료

세팅 완료! 테스트: python main.py memo test --dry-run
```

### 4.3 Preview Flow (품질 검증)

```
─────────────────────────────────
📝 생성된 블로그 글 미리보기
─────────────────────────────────
제목: 이미지에서 텍스트를 뽑아주는 프로그램을 만들었습니다

(본문 2000자 이내)
─────────────────────────────────
🔍 AI가 파악한 기능 목록:
  1. OCR 기반 이미지 텍스트 추출
  2. Gemini API 보정
  3. 다국어 지원

🔒 마스킹된 항목: 6건 (API키 2, DB접속 1, 고엔트로피 3)
─────────────────────────────────
[y] 발행  [n] 재생성  [e] 수동 수정 후 발행
→
```

---

## 5. Web UI Design (code.html 참조)

### 5.1 UI Architecture (Architect Content Generator)

code.html의 UI 구조를 기반으로 향후 Web UI 확장 시 다음 구조를 따름.

```
┌──────────────────────────────────────────────────────┐
│ Sidebar (w-72)          │  Main Content Area          │
│                         │                             │
│  ■ Architect 로고        │  ■ Top App Bar              │
│  ■ Dashboard            │    - "Content Generator"     │
│  ■ Content  ← active    │    - AI Engine 상태 표시     │
│  ■ Automation           │    - 검색, 알림, 프로필      │
│  ■ Analytics            │                             │
│  ■ Settings             │  ■ Generator Engine          │
│                         │    - 코드 에디터 영역        │
│  ■ [Create New Post]    │    - 프롬프트 입력 영역      │
│  ■ Help Center          │    - [Generate with Claude]  │
│                         │                             │
│                         │  ■ Info Cards (3열)          │
│                         │    - Optimization            │
│                         │    - Tone Match              │
│                         │    - Credits (64/100)        │
│                         │                             │
│                         │  ■ Controls Sidebar (우측)   │
│                         │    - Target Platform 선택    │
│                         │      (WP/네이버/티스토리)     │
│                         │    - Personal Notes          │
│                         │    - Tuning (Creativity 등)  │
│                         │    - 옵션 토글               │
└──────────────────────────────────────────────────────┘
```

### 5.2 Platform Selector 커스터마이징

code.html의 Target Platform을 프로젝트에 맞게 변경:

| 원본 (code.html) | 변경 후 | 아이콘 |
|-----------------|---------|--------|
| LinkedIn | **WordPress** (자동 발행) | language |
| Medium | **네이버 블로그** (원고 생성) | edit_note |
| Twitter / X | **티스토리** (원고 생성) | article |
| Newsletter | **전체 발행** (3개 플랫폼 동시) | select_all |

### 5.3 Generator Engine 매핑

| code.html UI 요소 | 매핑되는 백엔드 기능 |
|------------------|-------------------|
| 코드 에디터 영역 | 코드 입력 또는 프로젝트 경로 지정 |
| 프롬프트 입력 Textarea | 메모/컨텍스트 입력 (memo.txt 대응) |
| "Generate with Claude" 버튼 | `generator.generate_post()` 호출 |
| Personal Notes 영역 | 추가 컨텍스트/참고 링크 입력 |
| Creativity 슬라이더 (0.8) | Claude API temperature 파라미터 |
| Conciseness 슬라이더 (0.5) | BLOG_STYLE.max_length 조정 |
| Include Emoji 토글 | BLOG_STYLE에 emoji 옵션 추가 |
| Auto-Schedule 토글 | --draft / 자동 발행 전환 |
| Revisions 버튼 | `generator.regenerate()` 이력 |
| Credits (64/100) | Claude API 사용량 추적 |

### 5.4 Design Tokens (code.html에서 추출)

```
colors:
  primary: #4647d3 (인디고)
  secondary: #8126cf (보라)
  tertiary: #006a34 (그린)
  error: #b41340 (레드)
  background: #f5f7f9
  surface: #f5f7f9
  on-surface: #2c2f31

font:
  family: "Manrope"
  weight: 200~800

border-radius:
  DEFAULT: 1rem
  lg: 2rem
  xl: 3rem
  full: 9999px
```

---

## 6. Data Model

### 6.1 publish_log.json 스키마

```json
{
  "entries": [
    {
      "id": "uuid-v4",
      "program": "image-extractor",
      "title": "이미지 텍스트 추출기",
      "mode": "memo | scan | post",
      "platforms": {
        "wordpress": {
          "post_id": 123,
          "url": "https://myblog.com/image-extractor/",
          "status": "publish | draft"
        },
        "naver": {
          "file": "output/naver_ready/image-extractor.txt",
          "status": "saved"
        },
        "tistory": {
          "file": "output/tistory_ready/image-extractor.md",
          "status": "saved"
        }
      },
      "masking_summary": "마스킹 6건 (API키 2, DB접속 1, 고엔트로피 3)",
      "char_count": 1847,
      "published_at": "2026-03-27T12:00:00Z",
      "tags": ["OCR", "이미지처리", "업무자동화"]
    }
  ]
}
```

### 6.2 .env 파일 스키마

```bash
# wp-auto-blog .env (Git 제외)
# ENC: 접두사 = Fernet 암호화된 값 (마스터 키는 OS 키체인에만)

WP_URL=https://myblog.com
WP_USER=auto-poster
WP_APP_PASSWORD=ENC:gAAAAA_암호화된_비밀번호
CLAUDE_API_KEY=ENC:gAAAAA_암호화된_API_키
```

### 6.3 temp/ 백업 파일 구조

```json
{
  "program": "image-extractor",
  "created_at": "2026-03-27T12:00:00Z",
  "expires_at": "2026-04-03T12:00:00Z",
  "content": {
    "title": "...",
    "body_markdown": "...(마스킹된 상태만)",
    "ai_features": ["..."],
    "tags": ["..."]
  }
}
```

---

## 7. Error Handling

### 7.1 Error Code Definition

| 단계 | 에러 유형 | 재시도 | 대응 |
|------|---------|:------:|------|
| setup | 키체인 접근 불가 | - | 안내 메시지 + headless 대체 방식 |
| setup | HTTPS 미검증 | - | 즉시 실행 중단 + 경고 |
| 마스킹 | 정규식 처리 실패 | - | 해당 파일 건너뛰기 + 경고 |
| 글 생성 | Claude API 호출 실패 | 3회/5초 | sanitize된 에러 + 중단 |
| 글 생성 | 2,000자 초과 | 1회 | 재생성 요청 (max_length 강조) |
| 이미지 | WP Media API 실패 | 3회 | "이미지 없이 글만 발행?" (y/n) |
| 발행 | WP Posts API 실패 | 3회 | temp/ 백업 경로 + 수동 발행 가이드 |
| 원고 | 파일 저장 실패 | - | 에러 + temp/ 백업 경로 안내 |

### 7.2 로그 보안 규칙

- **모든** 에러 출력 전 `sanitize_log()` 거침
- 기본 모드: 단계별 진행 상태 + 결과만 (민감정보 없음)
- `--verbose` 모드: sanitize 처리된 상세 로그 → `logs/` 폴더에 저장
- `logs/` 폴더는 `.gitignore`에 포함

---

## 8. Security Design

### 8.1 보안 체크리스트

- [x] API 키 Fernet 암호화 + OS 키체인 (secrets.py)
- [x] 2단계 민감정보 마스킹 — 정규식 + 엔트로피 (sanitizer.py)
- [x] XSS 방어 — nh3 HTML sanitize, 화이트리스트 방식 (html_sanitizer.py)
- [x] SQL 특수문자 이스케이핑 (exporter.py → escape_fields)
- [x] 에러 로그 민감정보 제거 (log_sanitizer.py)
- [x] HTTPS 강제 체크 (secrets.py → load_config)
- [x] URL 화이트리스트 검증 (exporter.py → validate_url)
- [x] WP 최소 권한 (Author 역할)
- [x] temp/ 자동 만료 삭제 (temp_manager.py)
- [x] pip 버전 고정 (requirements.txt)
- [x] Bandit + Semgrep 정적 분석 (개발 완료 시)

### 8.2 보안 레이어 다이어그램

```
[입력] ──→ [암호화 레이어] ──→ [마스킹 레이어] ──→ [분석/생성]
                                                        │
                                                        ▼
[발행] ←── [검증 레이어] ←── [sanitize 레이어] ←── [변환]

암호화 레이어: secrets.py (Fernet + 키체인)
마스킹 레이어: sanitizer.py (정규식 + 엔트로피)
Sanitize 레이어: html_sanitizer.py (XSS) + log_sanitizer.py (로그)
검증 레이어: exporter.py (SQL 이스케이핑 + URL 화이트리스트 + HTTPS)
```

---

## 9. Coding Convention

### 9.1 Naming Conventions (Python)

| Target | Rule | Example |
|--------|------|---------|
| 변수, 함수 | snake_case | `mask_regex()`, `publish_log` |
| 클래스 | PascalCase | `BlogGenerator`, `SecretManager` |
| 상수 | UPPER_SNAKE_CASE | `ALLOWED_TAGS`, `EXPIRY_DAYS` |
| 모듈 파일 | snake_case.py | `html_sanitizer.py` |
| 비공개 함수 | _snake_case | `_calculate_entropy()` |

### 9.2 Import Order

```python
# 1. 표준 라이브러리
import os
import json
import re
from pathlib import Path

# 2. 서드파티
import requests
from anthropic import Anthropic
from dotenv import load_dotenv

# 3. 로컬 모듈
from core.sanitizer import mask_all
from core.log_sanitizer import sanitize_log
```

### 9.3 Error Handling Convention

```python
# 모든 외부 호출에 try-except + sanitize_log
try:
    response = requests.post(wp_url, ...)
except requests.RequestException as e:
    logger.error(sanitize_log(str(e)))
    # 3회 재시도 로직
```

### 9.4 Optional Import Pattern

```python
# 선택 패키지는 optional import
try:
    from PIL import Image
    HAS_PILLOW = True
except ImportError:
    HAS_PILLOW = False

def generate_thumb(...):
    if not HAS_PILLOW:
        print("⚠️ Pillow 미설치 — 썸네일 생성 건너뜀")
        return None
    # Pillow 사용 코드
```

---

## 10. Test Plan

### 10.1 테스트 범위

| Type | Target | Method |
|------|--------|--------|
| 수동 검증 | secrets.py | 암호화/복호화 + 키체인 미접근 시 안전 실패 |
| 수동 검증 | sanitizer.py | 알려진 키 패턴 10개 마스킹 확인 |
| 수동 검증 | html_sanitizer.py | XSS 페이로드 5종 차단 확인 |
| 수동 검증 | exporter.py | SQL 특수문자 이스케이핑 확인 |
| 수동 검증 | log_sanitizer.py | 의도적 에러 후 로그 검사 |
| 정적 분석 | core/ 전체 | Bandit + Semgrep 스캔 |
| E2E | 전체 파이프라인 | `--dry-run` 모드로 전체 흐름 테스트 |
| E2E | WP 발행 | `--draft` 모드로 임시저장 테스트 |

### 10.2 XSS 테스트 페이로드 (5종)

```html
1. <script>alert('xss')</script>
2. <img src=x onerror=alert('xss')>
3. <a href="javascript:alert('xss')">click</a>
4. <iframe src="https://evil.com"></iframe>
5. <div onmouseover="alert('xss')">hover</div>
```

### 10.3 마스킹 테스트 패턴 (10종)

```
1. API_KEY = "sk-abc123def456"
2. ghp_1234567890abcdefghij
3. AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz
4. AKIA1234567890ABCDEF
5. mongodb://user:pass@host:27017/db
6. postgresql://admin:secret@192.168.1.100:5432/mydb
7. # password: mypass123
8. ?token=abc123def456&key=secret789
9. weird_var = "a8Kp2xNq7bR4mW9zYcE3fL6hJ1gT5vU0" (고엔트로피)
10. base64_encoded = "dXNlcjpwYXNzd29yZA==" (base64)
```

---

## 11. Implementation Order

### Phase 1: 기반 모듈 (보안 + 설정) — 우선순위 최고

```
1. core/secrets.py
   └─ Fernet 암호화, OS 키체인, load_config(), HTTPS 체크
2. core/log_sanitizer.py
   └─ sanitize_log() — 이후 모든 모듈에서 사용
3. core/sanitizer.py
   └─ mask_regex(), mask_entropy(), mask_all(), summarize_masked()
4. core/html_sanitizer.py
   └─ sanitize() — nh3 기반 HTML 정화
```

### Phase 2: 핵심 파이프라인

```
5. core/analyzer.py
   └─ analyze_code(), scan_project(), extract_tech(), summarize_large()
6. core/generator.py
   └─ generate_post(), regenerate() — Claude API 연동
7. core/converter.py
   └─ to_html(), to_markdown(), to_naver_text()
```

### Phase 3: 출력 + 부가 기능

```
8. core/image_processor.py
   └─ resize_for(), generate_thumb()
9. core/exporter.py
   └─ export_wordpress(), export_naver(), export_tistory(),
      validate_url(), escape_fields()
10. core/publish_log.py
    └─ log_publish(), get_status(), list_unpublished()
11. core/temp_manager.py
    └─ save_backup(), delete_on_success(), expire_old()
```

### Phase 4: CLI 통합 + 환경 파일

```
12. main.py — CLI 진입점 (argparse)
13. .env.example — 환경 변수 템플릿
14. .gitignore — .env, temp/, output/, logs/ 제외
15. requirements.txt + requirements-optional.txt + requirements-dev.txt
16. examples/sample_post_1.md + sample_post_2.md
```

### Phase 5: 보안 검증 + 테스트

```
17. 모듈별 수동 검증 (보안 체크포인트 7항목)
18. --dry-run 전체 파이프라인 테스트
19. --draft WP 임시저장 테스트
20. Bandit + Semgrep 정적 분석
21. 실전 발행 테스트 1건
```

### Phase 6: Web UI (향후 확장)

```
22. code.html 기반 Web UI 프론트엔드
23. Flask/FastAPI 백엔드 API 래퍼
24. Core 모듈 → REST API 엔드포인트 연동
```

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-27 | Plan 기반 초안 + code.html UI 반영 | USER-L |
