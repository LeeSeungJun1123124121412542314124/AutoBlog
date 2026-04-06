# wp-auto-blog Planning Document

> **Summary**: WordPress 자동 블로그 + 크로스포스팅 Python CLI 도구
>
> **Project**: wp-auto-blog
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-27
> **Status**: Draft
> **Source**: 최종_계획서_v4_취약점검증.md

---

## 1. Overview

### 1.1 Purpose

직접 만든 프로그램들을 소개하는 블로그를 자동화한다.
프로그램 코드와 간단한 메모만 넣으면 Claude API가 일반인 대상의 소개글을 자동 생성하고,
워드프레스에 자동 발행 + 네이버/티스토리 복붙용 원고까지 동시에 준비해준다.

### 1.2 Background

- 개인 프로그램을 블로그에 소개하고 싶지만 글쓰기 시간이 부족
- 3개 플랫폼(WordPress, 네이버, 티스토리)에 동시 게시 필요
- 코드 내 민감정보가 외부로 유출되면 안 됨
- 일반인 대상 쉬운 문체의 글이 필요

### 1.3 Related Documents

- 원본 계획서: `최종_계획서_v4_취약점검증.md`
- 4회 검수 반영 완료 (v1 17건, v2 8건, v3 6건 = 총 31건)

---

## 2. Scope

### 2.1 In Scope

- [ ] CLI 기반 Python 스크립트 (main.py)
- [ ] 3가지 입력 방식 (코드+메모, 프로젝트 스캔, 직접 작성)
- [ ] Claude API 기반 블로그 글 자동 생성 (2,000자 제한)
- [ ] 2단계 민감정보 마스킹 (정규식 + 엔트로피)
- [ ] WordPress REST API 자동 발행
- [ ] 네이버/티스토리 복붙용 원고 자동 생성
- [ ] API 키 Fernet 암호화 + OS 키체인 연동
- [ ] HTML Sanitize (XSS 방어) + 입력값 이스케이핑
- [ ] 이미지 리사이즈 + 썸네일 자동 생성
- [ ] 발행 이력 관리 + temp 자동 정리

### 2.2 Out of Scope

- 네이버/티스토리 API 자동 발행 (반자동 복붙 방식만)
- 웹 UI / GUI (CLI만 지원)
- CI/CD 파이프라인 (개인 도구)
- 다국어 글 생성
- 자동 스케줄링 (수동 실행, 향후 cron 확장 가능)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | `setup` 명령: 마스터 키 키체인 등록 + API 키 암호화 + .env 저장 | High | Pending |
| FR-02 | `memo` 명령: 코드+메모 폴더 → 글 생성 → 발행 | High | Pending |
| FR-03 | `scan` 명령: 프로젝트 폴더 자동 스캔 → 글 생성 → 발행 | High | Pending |
| FR-04 | `post` 명령: 직접 작성 글 → 포맷 변환 → 발행 | Medium | Pending |
| FR-05 | 2단계 민감정보 마스킹 (정규식 + 엔트로피 검사) | High | Pending |
| FR-06 | Claude API 프롬프트 기반 블로그 글 생성 (2,000자 제한) | High | Pending |
| FR-07 | HTML Sanitize (nh3 기반, 화이트리스트 태그만 허용) | High | Pending |
| FR-08 | WordPress REST API 자동 발행 (이미지 업로드 포함) | High | Pending |
| FR-09 | 네이버 서식 텍스트 원고 생성 + 클립보드 복사 | Medium | Pending |
| FR-10 | 티스토리 마크다운 원고 생성 + 클립보드 복사 | Medium | Pending |
| FR-11 | 품질 검증 미리보기 (y/n/e) + AI 기능 목록 표시 | Medium | Pending |
| FR-12 | 썸네일 자동 생성 (1200x630px, Pillow) | Low | Pending |
| FR-13 | 발행 이력 관리 (publish_log.json) | Medium | Pending |
| FR-14 | temp/ 자동 정리 (성공 삭제, 7일 만료) | Medium | Pending |
| FR-15 | `log` 명령: 발행 이력 조회 | Low | Pending |
| FR-16 | `cleanup` 명령: temp + 로그 정리 | Low | Pending |
| FR-17 | --dry-run / --draft 테스트 모드 | Medium | Pending |
| FR-18 | --open-browser URL 화이트리스트 검증 | Medium | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Security | API 키 Fernet 암호화 + OS 키체인 | 복호화 테스트 + 키체인 미접근 시 안전 실패 확인 |
| Security | XSS 방어 (script, iframe 등 차단) | XSS 페이로드 5종 차단 테스트 |
| Security | SQL 특수문자 이스케이핑 (title, slug) | 특수문자 포함 입력 테스트 |
| Security | 에러 로그 민감정보 미포함 | 의도적 에러 후 로그 검사 |
| Security | HTTPS 강제 체크 | http:// URL 시 실행 중단 확인 |
| Security | Bandit/Semgrep 정적 분석 0건 | `bandit -r core/ -ll` + `semgrep --config=p/python core/` |
| Reliability | API 호출 실패 시 3회 재시도 (5초 간격) | 네트워크 차단 후 재시도 동작 확인 |
| Usability | 글 생성 2,000자 이내 엄수 | 생성된 글 문자 수 검증 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] 모든 18개 기능 요구사항 구현 완료
- [ ] `setup` → `memo` → WordPress 발행까지 e2e 동작
- [ ] `scan` → 프로젝트 분석 → 글 생성 → 발행 동작
- [ ] 네이버/티스토리 원고 정상 생성 + 클립보드 복사 동작
- [ ] --dry-run 모드 전체 파이프라인 테스트 통과
- [ ] 보안 검증 체크포인트 7항목 전부 통과
- [ ] Bandit + Semgrep 스캔 0건

### 4.2 Quality Criteria

- [ ] 민감정보 마스킹 테스트: 알려진 키 패턴 10개 전부 마스킹 확인
- [ ] HTML Sanitize: XSS 페이로드 5종 차단 확인
- [ ] 에러 로그에 API 키/비밀번호 미포함 확인
- [ ] 글 생성 품질: 일반인이 읽을 수 있는 쉬운 문체 확인

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Claude API 응답 품질 불안정 | Medium | Medium | few-shot 예시 2편 + BLOG_STYLE 설정 + 재생성(n) 옵션 |
| API 키 유출 (코드 내 하드코딩) | High | Low | 2단계 마스킹 + Fernet 암호화 + OS 키체인 |
| XSS 공격 (Claude 생성 HTML) | High | Low | nh3 기반 HTML sanitize + 화이트리스트 태그만 허용 |
| WordPress API 인증 실패 | Medium | Medium | 3회 재시도 + temp/ 백업 + 수동 발행 가이드 |
| OS 키체인 미지원 환경 | Medium | Low | 환경변수 직접 주입 대체 방식 문서화 |
| pip 공급망 공격 | High | Low | requirements.txt 버전 고정 + pip audit 월 1회 |
| 대용량 코드 컨텍스트 초과 | Medium | Medium | 500줄 초과 시 시그니처 요약 + 우선순위 파일만 전송 |

---

## 6. Architecture Considerations

### 6.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure | Static sites, portfolios | ☐ |
| **Dynamic** | Feature-based modules, BaaS | Web apps with backend | ☑ |
| **Enterprise** | Strict layer separation, DI | High-traffic systems | ☐ |

> **선택 이유**: Python CLI 도구이지만, 외부 API 연동(Claude API, WordPress REST API),
> 암호화/보안 모듈, 다중 플랫폼 출력 등 기능 모듈이 다양하여 Dynamic 레벨 적용.

### 6.2 Key Architectural Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| Language | Python / Node.js | Python | 개인 도구, 빠른 개발, Claude SDK 지원 |
| CLI Framework | argparse / click / typer | argparse | 표준 라이브러리, 외부 의존성 없음 |
| AI API | Claude / GPT / Gemini | Claude (anthropic) | 글 품질 + 한국어 지원 우수 |
| 암호화 | Fernet / AES / GPG | Fernet (cryptography) | 간단한 대칭 암호화, Python 네이티브 |
| 키 저장소 | .env / OS 키체인 / Vault | OS 키체인 (keyring) | 마스터 키 안전 보관, .env 유출 방어 |
| HTML Sanitize | bleach / nh3 / manual | nh3 | Rust 기반, bleach보다 빠르고 안전 |
| 이미지 처리 | Pillow / OpenCV | Pillow | 경량, 리사이즈+텍스트 오버레이 충분 |
| WP 통신 | requests / httpx | requests | 단순 REST API, 비동기 불필요 |

### 6.3 Project Structure

```
wp-auto-blog/
├── .env                       # 암호화된 API 키만 (Git 제외)
├── .env.example               # 키 이름만 있는 템플릿
├── .gitignore
├── requirements.txt           # 핵심 패키지 (버전 고정)
├── requirements-optional.txt  # 선택 패키지 (버전 고정)
├── requirements-dev.txt       # 보안 스캔 도구 (버전 고정)
│
├── main.py                    # CLI 진입점 (setup/memo/scan/post/log/cleanup)
│
├── core/
│   ├── secrets.py             # Fernet 암호화 + OS 키체인 연동
│   ├── sanitizer.py           # 2단계 민감정보 마스킹
│   ├── log_sanitizer.py       # 에러 로그 민감정보 제거
│   ├── html_sanitizer.py      # XSS 방어 (nh3 기반)
│   ├── analyzer.py            # 코드/프로젝트 분석기
│   ├── generator.py           # Claude API 글 생성
│   ├── converter.py           # 포맷 변환 (HTML/마크다운/네이버 서식)
│   ├── exporter.py            # 플랫폼별 내보내기 + URL 검증
│   ├── image_processor.py     # 리사이즈 + 썸네일 생성
│   ├── publish_log.py         # 발행 이력 관리
│   └── temp_manager.py        # temp 백업 + 자동 만료
│
├── examples/                  # few-shot 예시 글
├── memos/                     # 입력 방식 1 (코드+메모)
├── posts/                     # 입력 방식 3 (직접 작성)
├── templates/                 # 썸네일 배경 템플릿
├── temp/                      # 임시 백업 (자동 만료, Git 제외)
├── logs/                      # 디버그 로그 (Git 제외)
├── data/
│   └── publish_log.json       # 발행 이력
└── output/
    ├── wordpress/
    ├── naver_ready/
    └── tistory_ready/
```

---

## 7. Convention Prerequisites

### 7.1 Existing Project Conventions

- [ ] CLAUDE.md 코딩 컨벤션 섹션 → 미존재 (작성 필요)
- [ ] ESLint/Prettier → 해당 없음 (Python 프로젝트)
- [ ] Python linter (ruff/flake8) → 정의 필요

### 7.2 Conventions to Define/Verify

| Category | Current State | To Define | Priority |
|----------|---------------|-----------|:--------:|
| **Naming** | Missing | snake_case (변수/함수), PascalCase (클래스) | High |
| **Folder structure** | Defined (계획서) | core/ 모듈 분리 구조 확정 | High |
| **Import order** | Missing | stdlib → third-party → local 순서 | Medium |
| **Environment variables** | Defined (계획서) | .env 구조 확정 | High |
| **Error handling** | Defined (계획서) | try-except + sanitize_log + 3회 재시도 | High |
| **Logging** | Defined (계획서) | 기본: 진행 상태만 / --verbose: sanitize된 상세 로그 | Medium |

### 7.3 Environment Variables Needed

| Variable | Purpose | Scope | To Be Created |
|----------|---------|-------|:-------------:|
| `WP_URL` | WordPress 사이트 URL | Client | ☑ |
| `WP_USER` | 자동 포스팅 계정명 (Author) | Client | ☑ |
| `WP_APP_PASSWORD` | 응용 프로그램 비밀번호 (ENC:암호화) | Client | ☑ |
| `CLAUDE_API_KEY` | Claude API 키 (ENC:암호화) | Client | ☑ |

> 마스터 키는 .env에 저장하지 않음 — OS 키체인(keyring)에만 저장

---

## 8. Implementation Plan

### Phase 1: 기반 모듈 (보안 + 설정)

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 1 | `core/secrets.py` | Fernet 암호화/복호화, OS 키체인, load_config() | cryptography, keyring |
| 2 | `core/log_sanitizer.py` | sanitize_log() — 로그 민감정보 제거 | 없음 |
| 3 | `core/sanitizer.py` | 2단계 마스킹 (정규식 + 엔트로피) | 없음 |
| 4 | `core/html_sanitizer.py` | XSS 방어 sanitize() | nh3 |

### Phase 2: 핵심 파이프라인

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 5 | `core/analyzer.py` | 코드 분석, 프로젝트 스캔, 언어 감지 | sanitizer |
| 6 | `core/generator.py` | Claude API 글 생성 (2,000자) | anthropic, sanitizer |
| 7 | `core/converter.py` | HTML/마크다운/네이버 서식 변환 | markdown, html2text |

### Phase 3: 출력 + 부가 기능

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 8 | `core/image_processor.py` | 플랫폼별 리사이즈 + 썸네일 | Pillow (optional) |
| 9 | `core/exporter.py` | WP API 발행 + 원고 저장 + URL 검증 | requests, html_sanitizer |
| 10 | `core/publish_log.py` | 발행 이력 기록/조회 | 없음 |
| 11 | `core/temp_manager.py` | temp 백업 + 자동 만료 삭제 | 없음 |

### Phase 4: CLI 통합 + 테스트

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 12 | `main.py` | CLI 통합 (setup/memo/scan/post/log/cleanup) | all core modules |
| 13 | `.env.example` | 환경 변수 템플릿 | 없음 |
| 14 | `requirements*.txt` | 의존성 정의 (핵심/선택/개발) | 없음 |
| 15 | `examples/*.md` | few-shot 예시 글 1~2편 | 없음 |

### Phase 5: 보안 검증

- [ ] secrets.py: 암호화/복호화 + 키체인 미접근 시 안전 실패
- [ ] sanitizer.py: 알려진 키 패턴 10개 마스킹 테스트
- [ ] html_sanitizer.py: XSS 페이로드 5종 차단
- [ ] exporter.py: SQL 특수문자 이스케이핑
- [ ] log_sanitizer.py: 에러 로그 API 키 미포함
- [ ] Bandit 스캔: `bandit -r core/ -ll` → 0건
- [ ] Semgrep 스캔: `semgrep --config=p/python core/` → 0건

---

## 9. Next Steps

1. [ ] Design 문서 작성 (`wp-auto-blog.design.md`) — 모듈별 상세 설계
2. [ ] CLAUDE.md 코딩 컨벤션 정의
3. [ ] Phase 1부터 순서대로 구현 시작

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-27 | 최종_계획서_v4 기반 초안 작성 | USER-L |
