# trend-collection Planning Document

> **Summary**: 비슷한 주제의 타 블로그 글을 분석하여 트렌드와 글쓰기 방식을 수집하는 시스템
>
> **Project**: wp-auto-blog (Trend Collection 확장)
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Related**: [wp-auto-blog.plan.md](wp-auto-blog.plan.md), [writing-pattern.plan.md](writing-pattern.plan.md)

---

## 1. Overview

### 1.1 Purpose

블로그 글을 작성하기 전에, 동일/유사 주제로 다른 사람들이 어떻게 글을 쓰는지 자동 수집하고 분석한다.
수집된 트렌드 데이터를 글 생성 시 참고 자료로 활용하여, 더 경쟁력 있는 콘텐츠를 생성할 수 있게 한다.

### 1.2 Background

- 블로그 글을 작성할 때 다른 블로그의 유사 글을 참고하면 품질 향상
- 현재 generator.py는 Claude API에만 의존하여 트렌드 반영이 안 됨
- 수동으로 다른 블로그를 검색/분석하는 시간이 많이 소요
- 자동화된 트렌드 수집으로 글 작성 효율과 품질 동시 향상 가능

### 1.3 핵심 가치

```
기존:  주제 입력 → Claude가 일반적인 글 생성
변경:  주제 입력 → 트렌드 수집 → 트렌드 반영된 고품질 글 생성

┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  주제/키워드  │───▶│   Trend Collector     │───▶│  트렌드 리포트    │
│  입력        │    │                      │    │                  │
└──────────────┘    │  1. 웹 검색           │    │  - 인기 구조      │
                    │  2. 블로그 크롤링      │    │  - 핵심 키워드    │
                    │  3. 구조/문체 분석     │    │  - 평균 길이      │
                    │  4. 키워드 추출        │    │  - 문체 분석      │
                    └──────────────────────┘    │  - 참고 URL       │
                                                └────────┬─────────┘
                                                         │
                                                         ▼
                                                ┌──────────────────┐
                                                │  generator.py    │
                                                │  (Claude API)    │
                                                │  트렌드 컨텍스트  │
                                                │  주입하여 생성    │
                                                └──────────────────┘
```

### 1.4 Related Documents

- 기존 계획서: [wp-auto-blog.plan.md](wp-auto-blog.plan.md)
- 연관 기능: [writing-pattern.plan.md](writing-pattern.plan.md) (트렌드 → 패턴 도출)

---

## 2. Scope

### 2.1 In Scope

- [ ] 키워드 기반 웹 검색으로 관련 블로그 글 URL 수집
- [ ] 블로그 글 본문 크롤링 (HTML → 텍스트 추출)
- [ ] 글 구조 분석 (제목/소제목/단락 패턴)
- [ ] 문체 분석 (어조, 문장 길이, 전문성 수준)
- [ ] 핵심 키워드/표현 추출
- [ ] 트렌드 리포트 JSON 생성 및 캐싱
- [ ] generator.py 연동: 트렌드 컨텍스트를 Claude 프롬프트에 주입
- [ ] CLI 명령어: `python main.py research <topic>`
- [ ] Admin UI: 트렌드 분석 패널 (결과 조회/참고)
- [ ] robots.txt 준수 + 요청 속도 제한 (Rate Limiting)

### 2.2 Out of Scope

- 타 블로그 글 전체 복사/저장 (저작권 문제)
- 실시간 모니터링/스트리밍
- SNS(트위터, 인스타그램) 트렌드 수집
- 유료 SEO 도구(Ahrefs, SEMrush) 연동
- 다국어 트렌드 분석 (한국어만 대상)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | `research` 명령: 주제 키워드로 관련 글 검색 (최소 5개) | High | Pending |
| FR-02 | 블로그 본문 크롤링: HTML → 텍스트 추출 (제목, 소제목, 본문) | High | Pending |
| FR-03 | 구조 분석: 글의 섹션 패턴 추출 (서론-본론-결론, H2/H3 구조) | High | Pending |
| FR-04 | 키워드 추출: TF-IDF 또는 빈도 기반 핵심 키워드 Top 10 | Medium | Pending |
| FR-05 | 문체 분석: 평균 문장 길이, 어조(친근/전문), 이모지 사용 빈도 | Medium | Pending |
| FR-06 | 트렌드 리포트 JSON 생성 + 캐싱 (24시간 유효) | High | Pending |
| FR-07 | generator.py 연동: 트렌드 리포트를 system prompt에 주입 | High | Pending |
| FR-08 | `--platforms` 옵션: 네이버/티스토리/일반 블로그 플랫폼 선택 | Medium | Pending |
| FR-09 | robots.txt 확인 + 요청 간격 1초 이상 Rate Limiting | High | Pending |
| FR-10 | Admin UI: 트렌드 분석 결과 조회 패널 | Medium | Pending |
| FR-11 | `--cache` 옵션: 기존 캐시 데이터 재사용 | Low | Pending |
| FR-12 | 검색 결과 필터링: 광고/스팸 글 제외 로직 | Medium | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Performance | 트렌드 수집 전체 소요 시간 30초 이내 (5개 글 기준) | 타이머 측정 |
| Security | 크롤링 시 민감정보 수집 금지 (이메일, 전화번호 제거) | sanitizer 적용 확인 |
| Legal | robots.txt 준수 + Rate Limiting (1req/sec) | robots.txt 파서 테스트 |
| Legal | 원문 저장 금지 — 분석 결과(요약/통계)만 저장 | 캐시 파일 내용 검증 |
| Reliability | 크롤링 실패 시 해당 URL 건너뛰기 (전체 중단 없음) | 404/500 URL 포함 테스트 |
| Usability | 캐시 유효기간 설정 가능 (기본 24시간) | 설정값 변경 테스트 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] `research <topic>` 명령으로 관련 블로그 5개 이상 수집/분석
- [ ] 트렌드 리포트 JSON 정상 생성 (구조, 키워드, 문체 포함)
- [ ] generator.py에서 트렌드 컨텍스트 반영된 글 생성 확인
- [ ] 트렌드 반영 글과 미반영 글 비교 시 품질 차이 확인 가능
- [ ] robots.txt 준수 + Rate Limiting 동작 확인
- [ ] 캐시 기능 정상 작동 (24시간 유효)

### 4.2 Quality Criteria

- [ ] 크롤링 성공률 80% 이상 (5개 중 4개 이상)
- [ ] 원문 저장 없이 분석 결과만 캐싱되는 것 확인
- [ ] 트렌드 반영 글 생성 시 관련 키워드 3개 이상 포함
- [ ] 에러 발생 시 sanitized 로그만 출력

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| 크롤링 차단 (CloudFlare, CAPTCHA) | Medium | High | User-Agent 설정 + 실패 시 스킵, 검색 API 대안 |
| 저작권 문제 (원문 복사) | High | Medium | 원문 저장 금지, 통계/요약만 캐시, 출처 URL만 기록 |
| robots.txt 미준수 | High | Low | robotparser 라이브러리 필수 적용 |
| 웹 검색 API 비용 | Medium | Medium | 무료 API 우선 (DuckDuckGo), 캐시로 중복 검색 방지 |
| 네이버 블로그 크롤링 제한 | Medium | High | Naver Search API 활용 또는 RSS 피드 방식 |
| 분석 품질 부정확 | Medium | Medium | Claude API로 분석 보강 (수집 후 AI 분석) |
| Rate Limiting으로 속도 저하 | Low | High | 병렬 처리 대신 순차 처리 + 캐시 활용 |

---

## 6. Architecture Considerations

### 6.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure | Static sites | - |
| **Dynamic** | Feature-based modules, BaaS | Web apps with backend | V |
| **Enterprise** | Strict layer separation, DI | High-traffic systems | - |

> **선택 이유**: 기존 wp-auto-blog의 Dynamic 레벨 유지. 웹 크롤링 + AI 분석 + 캐싱이라는
> 복합 기능이지만, 기존 모듈 구조에 자연스럽게 확장 가능.

### 6.2 Key Architectural Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| 웹 검색 | Google API / DuckDuckGo / Bing | DuckDuckGo (ddg) | 무료, API 키 불필요, 한국어 지원 |
| HTML 파서 | BeautifulSoup / lxml / trafilatura | trafilatura | 블로그 본문 추출 특화, boilerplate 자동 제거 |
| robots.txt | urllib.robotparser / custom | urllib.robotparser | 표준 라이브러리, 추가 의존성 없음 |
| 캐시 저장소 | JSON 파일 / SQLite / Redis | JSON 파일 | 기존 data/ 구조와 일관, 개인 도구에 적합 |
| 키워드 추출 | TF-IDF / Counter / KeyBERT | Counter (빈도 기반) | 외부 의존성 최소, 충분한 정확도 |
| AI 분석 보강 | Claude / 자체 분석 | Claude API (선택) | 기존 연동 활용, --ai-analysis 옵션으로 제어 |

### 6.3 확장된 프로젝트 구조

```
wp-auto-blog/
├── core/
│   ├── ... (기존 11개 모듈)
│   ├── trend_collector.py    # [NEW] 웹 검색 + 크롤링
│   ├── trend_analyzer.py     # [NEW] 구조/문체/키워드 분석
│   └── trend_cache.py        # [NEW] 캐시 관리 (24시간 유효)
│
├── data/
│   ├── publish_log.json
│   └── trends/               # [NEW] 트렌드 캐시 디렉토리
│       └── {topic}_{date}.json
│
└── main.py                   # research 명령 추가
```

---

## 7. Data Model

### 7.1 트렌드 리포트 구조

```json
{
  "topic": "파일 이름 변경 프로그램",
  "collected_at": "2026-03-30T09:00:00Z",
  "expires_at": "2026-03-31T09:00:00Z",
  "sources": [
    {
      "url": "https://example.com/blog/file-renamer",
      "title": "파일 이름 일괄 변경하는 법",
      "platform": "naver",
      "crawled": true
    }
  ],
  "analysis": {
    "common_structure": [
      "문제 제기 (왜 필요한가)",
      "해결책 소개",
      "사용 방법 (스크린샷 포함)",
      "주의사항/팁",
      "마무리"
    ],
    "avg_length": {
      "chars": 2500,
      "paragraphs": 8,
      "sections": 4
    },
    "top_keywords": [
      {"keyword": "일괄 변경", "frequency": 8},
      {"keyword": "파일명", "frequency": 6},
      {"keyword": "무료", "frequency": 4}
    ],
    "tone": {
      "style": "friendly",
      "formality": 0.3,
      "emoji_usage": "moderate",
      "avg_sentence_length": 25
    },
    "common_elements": [
      "스크린샷 포함",
      "단계별 가이드",
      "다운로드 링크",
      "FAQ 섹션"
    ]
  },
  "recommendations": [
    "대부분 '문제-해결-사용법' 구조 사용",
    "스크린샷이 포함된 글이 대다수",
    "'무료' 키워드 강조 추천",
    "평균 2,500자 내외"
  ]
}
```

---

## 8. Implementation Plan

### Phase 1: 핵심 수집 모듈

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 1 | `core/trend_collector.py` | 웹 검색 + URL 수집 + robots.txt 확인 + 크롤링 | trafilatura, urllib.robotparser |
| 2 | `core/trend_cache.py` | JSON 캐시 저장/조회/만료 관리 | 없음 |

### Phase 2: 분석 엔진

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 3 | `core/trend_analyzer.py` | 구조 분석 + 키워드 추출 + 문체 분석 | trend_collector |
| 4 | `core/generator.py` (수정) | 트렌드 리포트 주입 기능 추가 | trend_analyzer, trend_cache |

### Phase 3: CLI + UI 연동

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 5 | `main.py` (수정) | `research` 명령 추가 | trend_collector, trend_analyzer, trend_cache |
| 6 | `frontend/src/app/api/trends/` | 트렌드 API 엔드포인트 | Next.js API route |
| 7 | Admin UI 트렌드 패널 | 트렌드 결과 조회/비교 UI | React component |

### Phase 4: 테스트 + 검증

- [ ] 웹 검색 → 5개 URL 수집 동작 확인
- [ ] robots.txt 차단 URL 정상 스킵 확인
- [ ] 트렌드 리포트 JSON 구조 검증
- [ ] 캐시 만료(24시간) 동작 확인
- [ ] generator.py 트렌드 반영 글 생성 품질 비교
- [ ] Rate Limiting (1req/sec) 준수 확인

---

## 9. Dependencies

### 9.1 새로 필요한 Python 패키지

| Package | Purpose | Version |
|---------|---------|---------|
| trafilatura | 블로그 본문 추출 (boilerplate 제거) | >=1.6.0 |
| duckduckgo-search | 무료 웹 검색 API | >=5.0.0 |

### 9.2 기존 패키지 활용

| Package | Purpose |
|---------|---------|
| requests | HTTP 요청 (이미 설치됨) |
| sanitizer.py | 크롤링 결과 민감정보 제거 |
| log_sanitizer.py | 에러 로그 정리 |

---

## 10. Next Steps

1. [ ] writing-pattern 기능과의 연동 설계 (트렌드 → 패턴 도출)
2. [ ] Design 문서 작성 (`trend-collection.design.md`)
3. [ ] Phase 1부터 순서대로 구현 시작

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 작성 | USER-L |
