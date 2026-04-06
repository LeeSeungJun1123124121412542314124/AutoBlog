# writing-pattern Planning Document

> **Summary**: 블로그 글 작성 패턴/템플릿 시스템 - 일관되고 효과적인 글쓰기 구조 제공
>
> **Project**: wp-auto-blog (Writing Pattern 확장)
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Related**: [wp-auto-blog.plan.md](wp-auto-blog.plan.md), [trend-collection.plan.md](trend-collection.plan.md)

---

## 1. Overview

### 1.1 Purpose

블로그 글을 작성할 때 검증된 글쓰기 패턴(구조/문체/형식)을 자동 적용하여,
일관된 품질의 콘텐츠를 생성한다. 트렌드 수집 결과와 연동하여 패턴을 자동 학습/개선한다.

### 1.2 Background

- 현재 generator.py는 "2,000자, 일반인 대상" 정도의 간단한 지시만 제공
- 매번 비슷한 품질의 글을 생성하기 어려움 (일관성 부족)
- 글 유형(튜토리얼, 소개글, 리뷰)에 따라 다른 구조가 필요
- 트렌드 수집 기능으로 얻은 인사이트를 패턴으로 정형화 필요

### 1.3 핵심 가치

```
기존:  "2000자 일반인 대상으로 써줘" → 매번 다른 구조의 글
변경:  "튜토리얼 패턴으로 써줘" → 검증된 구조에 맞춘 일관된 글

┌────────────────┐     ┌────────────────────┐     ┌──────────────────┐
│  패턴 라이브러리 │     │  Pattern Engine     │     │  Claude API      │
│                │     │                    │     │                  │
│ - 튜토리얼     │────▶│ 1. 패턴 선택/매칭   │────▶│ System Prompt    │
│ - 프로그램 소개 │     │ 2. 구조 템플릿 생성  │     │ + 패턴 구조      │
│ - 비교 리뷰    │     │ 3. 톤/스타일 지시   │     │ + 톤/스타일 지시  │
│ - 사용 가이드  │     │ 4. 품질 검증        │     │ + 키워드 지시    │
│ - 업데이트 공지 │     │                    │     │                  │
└────────────────┘     └────────────────────┘     └──────────────────┘
         ▲                                                  │
         │                                                  ▼
         │              ┌────────────────────┐     ┌──────────────────┐
         │              │  Pattern Learner   │     │  생성된 글        │
         └──────────────│                    │◀────│                  │
  (자동 학습/개선)       │ 성과 좋은 글에서   │     │  패턴 적합도 점수 │
                        │ 패턴 자동 추출      │     │  함께 반환        │
                        └────────────────────┘     └──────────────────┘
```

### 1.4 트렌드 수집과의 연동

```
trend-collection (수집)          writing-pattern (적용)
─────────────────────           ─────────────────────
1. 타 블로그 글 구조 분석  ──▶  1. 인기 있는 구조를 패턴으로 등록
2. 키워드/표현 추출        ──▶  2. 패턴별 추천 키워드로 활용
3. 문체/어조 분석          ──▶  3. 패턴별 톤 가이드로 반영
```

### 1.5 Related Documents

- 기존 계획서: [wp-auto-blog.plan.md](wp-auto-blog.plan.md)
- 연관 기능: [trend-collection.plan.md](trend-collection.plan.md) (트렌드 데이터 소스)

---

## 2. Scope

### 2.1 In Scope

- [ ] 글쓰기 패턴 정의 및 YAML 파일 관리
- [ ] 기본 패턴 5종 제공 (튜토리얼, 프로그램 소개, 비교 리뷰, 사용 가이드, 업데이트 공지)
- [ ] 패턴 자동 매칭: 주제/태그 기반으로 최적 패턴 추천
- [ ] generator.py 연동: 패턴 구조를 Claude 프롬프트에 주입
- [ ] 패턴 학습: 발행된 글에서 새 패턴 자동 추출
- [ ] 트렌드 수집 결과로부터 패턴 자동 생성
- [ ] 패턴 적합도 점수: 생성된 글이 패턴에 얼마나 맞는지 검증
- [ ] CLI: `--pattern=<name>` 옵션 추가
- [ ] CLI: `python main.py patterns list|create|train` 명령
- [ ] Admin UI: 패턴 선택/미리보기/관리 패널

### 2.2 Out of Scope

- 다국어 패턴 (한국어만 대상)
- 이미지/미디어 배치 패턴 (텍스트 구조만)
- AI 기반 패턴 자동 생성 (수동 정의 + 트렌드 기반 제안)
- 실시간 A/B 테스트
- 외부 콘텐츠 전략 도구 연동

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | 기본 패턴 5종 YAML 정의 (구조/톤/길이/키워드 가이드) | High | Pending |
| FR-02 | `patterns list` 명령: 사용 가능한 패턴 목록 조회 | High | Pending |
| FR-03 | `patterns create <name>` 명령: 새 패턴 대화형 생성 | Medium | Pending |
| FR-04 | `--pattern=<name>` 옵션: memo/scan/post 명령에 패턴 적용 | High | Pending |
| FR-05 | 패턴 자동 매칭: 주제/태그 기반 최적 패턴 추천 | High | Pending |
| FR-06 | generator.py 수정: 패턴 구조를 system prompt에 주입 | High | Pending |
| FR-07 | 패턴 적합도 검증: 생성된 글의 섹션 구조가 패턴과 일치하는지 확인 | Medium | Pending |
| FR-08 | `patterns train` 명령: 기존 발행 글에서 패턴 자동 추출 | Medium | Pending |
| FR-09 | 트렌드 수집 → 패턴 제안: 트렌드 분석 결과로 새 패턴 제안 | Medium | Pending |
| FR-10 | Admin UI: 패턴 선택 드롭다운 + 구조 미리보기 | Medium | Pending |
| FR-11 | Admin UI: 패턴 관리 (조회/수정/삭제) | Low | Pending |
| FR-12 | 패턴별 생성 통계: 어떤 패턴이 많이 사용되는지 기록 | Low | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Usability | 패턴 적용 시 추가 조작 없이 자동 반영 | --pattern 옵션만으로 동작 확인 |
| Quality | 패턴 적합도 점수 70% 이상 | 생성 후 자동 검증 |
| Maintainability | YAML 기반 패턴 정의 — 코드 수정 없이 패턴 추가/변경 가능 | 새 YAML 추가 후 동작 확인 |
| Extensibility | 트렌드 수집 결과로부터 패턴 자동 제안 | 트렌드 → 패턴 제안 흐름 확인 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] 기본 패턴 5종 YAML 정의 완료
- [ ] `--pattern=tutorial` 옵션으로 튜토리얼 구조의 글 생성 확인
- [ ] 패턴 미지정 시 자동 매칭으로 적절한 패턴 추천 동작
- [ ] 패턴 적합도 점수 반환 확인
- [ ] 트렌드 수집 결과로부터 패턴 제안 동작
- [ ] Admin UI에서 패턴 선택/미리보기 동작

### 4.2 Quality Criteria

- [ ] 패턴 적용 글 vs 미적용 글 비교 시 구조 일관성 차이 확인
- [ ] 5종 패턴 각각으로 글 생성 시 서로 다른 구조/톤 확인
- [ ] YAML 패턴 추가 후 코드 수정 없이 즉시 사용 가능 확인

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Claude가 패턴 구조를 정확히 따르지 않음 | Medium | High | few-shot 예시 포함 + 구조별 마커 지시 + 적합도 검증 후 재생성 |
| 패턴이 너무 경직되면 다양성 감소 | Medium | Medium | 톤/길이 범위 지정 (고정값이 아닌 범위) + 창의성 슬라이더 연동 |
| 패턴 수가 증가하면 선택 어려움 | Low | Low | 자동 매칭 기본 + 카테고리별 분류 |
| 트렌드 데이터 품질이 낮으면 패턴도 부정확 | Medium | Medium | 트렌드 기반 패턴은 "제안" 상태로만 생성, 사용자 승인 후 활성화 |
| 패턴 학습(train)의 데이터 부족 | Low | High | 최소 발행 글 5개 이상일 때만 train 활성화 |

---

## 6. Architecture Considerations

### 6.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure | Static sites | - |
| **Dynamic** | Feature-based modules | Web apps with backend | V |
| **Enterprise** | Strict layer separation | High-traffic systems | - |

### 6.2 Key Architectural Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| 패턴 저장 형식 | YAML / JSON / DB | YAML | 사람이 읽기/수정하기 쉬움, 버전 관리 용이 |
| 패턴 매칭 | Rule-based / ML / Claude | Rule-based + Claude fallback | 규칙 기반 빠른 매칭 + 모호한 경우 AI 판단 |
| 적합도 검증 | 정규식 / AST / Claude | 정규식 (H2/H3 구조 확인) | 가볍고 빠른 검증, 복잡한 경우 Claude |
| 패턴 학습 | Statistical / Claude | Claude (요약) | 기존 글에서 구조 추출은 AI가 적합 |

### 6.3 확장된 프로젝트 구조

```
wp-auto-blog/
├── core/
│   ├── ... (기존 모듈)
│   ├── pattern_library.py    # [NEW] 패턴 로드/매칭/관리
│   ├── pattern_engine.py     # [NEW] 패턴 → 프롬프트 변환 + 적합도 검증
│   └── pattern_learner.py    # [NEW] 기존 글/트렌드에서 패턴 추출
│
├── patterns/                 # [NEW] YAML 패턴 디렉토리
│   ├── tutorial.yaml         # 튜토리얼 패턴
│   ├── program-intro.yaml    # 프로그램 소개 패턴
│   ├── comparison.yaml       # 비교 리뷰 패턴
│   ├── usage-guide.yaml      # 사용 가이드 패턴
│   ├── update-notice.yaml    # 업데이트 공지 패턴
│   └── _learned/             # 자동 학습된 패턴 (train 결과)
│       └── {name}.yaml
│
├── data/
│   ├── publish_log.json
│   ├── pattern_stats.json    # [NEW] 패턴별 사용 통계
│   └── trends/
│
└── main.py                   # patterns 명령 + --pattern 옵션 추가
```

---

## 7. Data Model

### 7.1 패턴 YAML 구조

```yaml
# patterns/tutorial.yaml
name: "tutorial"
display_name: "튜토리얼 (단계별 가이드)"
description: "소프트웨어 사용법을 단계별로 안내하는 글"

# 매칭 조건
matching:
  tags: ["how-to", "tutorial", "가이드", "사용법"]
  keywords: ["방법", "단계", "설치", "설정", "사용"]
  priority: 1  # 매칭 우선순위 (낮을수록 높음)

# 글 구조
structure:
  sections:
    - name: "도입"
      description: "이 프로그램이 해결하는 문제를 공감 가능하게 설명"
      target_length: "200-300자"
      required: true
    - name: "주요 기능 소개"
      description: "핵심 기능 3-5개를 간결하게 나열"
      target_length: "300-500자"
      required: true
    - name: "사용 방법"
      description: "단계별 가이드 (1, 2, 3... 번호 매기기)"
      target_length: "500-800자"
      required: true
    - name: "실제 사용 예시"
      description: "구체적인 사용 시나리오 1개"
      target_length: "200-300자"
      required: false
    - name: "마무리"
      description: "요약 + 다운로드/시작 방법 안내"
      target_length: "100-200자"
      required: true

# 톤 & 스타일
tone:
  style: "friendly"           # friendly, professional, casual, enthusiastic
  formality: 0.3              # 0.0 (매우 캐주얼) ~ 1.0 (매우 격식)
  emoji_usage: "moderate"     # none, minimal, moderate, heavy
  person: "2nd"               # 1st, 2nd, 3rd (2인칭: "~하세요")

# 길이 제한
length:
  min_chars: 1500
  max_chars: 2200
  target_chars: 1800

# Claude 프롬프트 추가 지시
prompt_additions:
  - "번호를 매긴 단계별 가이드를 반드시 포함하세요"
  - "전문 용어 사용 시 괄호 안에 쉬운 설명을 추가하세요"
  - "마지막에 '시작하기' 또는 '다운로드' CTA를 포함하세요"
```

### 7.2 패턴 통계 구조

```json
{
  "tutorial": {
    "usage_count": 12,
    "avg_fitness_score": 0.85,
    "last_used": "2026-03-30T10:00:00Z"
  },
  "program-intro": {
    "usage_count": 8,
    "avg_fitness_score": 0.78,
    "last_used": "2026-03-29T15:00:00Z"
  }
}
```

---

## 8. Implementation Plan

### Phase 1: 패턴 라이브러리

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 1 | `patterns/*.yaml` | 기본 패턴 5종 정의 | 없음 |
| 2 | `core/pattern_library.py` | YAML 로드 + 패턴 매칭 + 목록 관리 | PyYAML |

### Phase 2: 패턴 엔진

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 3 | `core/pattern_engine.py` | 패턴 → system prompt 변환 + 적합도 검증 | pattern_library |
| 4 | `core/generator.py` (수정) | 패턴 엔진 연동 (트렌드 연동과 함께) | pattern_engine |

### Phase 3: 패턴 학습 + CLI

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 5 | `core/pattern_learner.py` | 기존 글/트렌드에서 패턴 추출 | generator (Claude API) |
| 6 | `main.py` (수정) | `patterns` 명령 + `--pattern` 옵션 추가 | pattern_library, pattern_engine |

### Phase 4: Admin UI + 검증

| 순서 | 모듈 | 핵심 기능 | 의존성 |
|:----:|------|----------|--------|
| 7 | `frontend/src/app/api/patterns/` | 패턴 API 엔드포인트 | Next.js API route |
| 8 | Admin UI 패턴 패널 | 패턴 선택/미리보기/관리 | React component |
| 9 | 통합 테스트 | 패턴 5종 각각으로 글 생성 + 적합도 검증 | all modules |

---

## 9. Dependencies

### 9.1 새로 필요한 Python 패키지

| Package | Purpose | Version |
|---------|---------|---------|
| PyYAML | YAML 패턴 파일 파싱 | >=6.0 |

### 9.2 기존 패키지/모듈 활용

| Package/Module | Purpose |
|---------------|---------|
| generator.py | Claude API 연동 (패턴 프롬프트 주입) |
| trend_analyzer.py | 트렌드 → 패턴 제안 연동 |
| anthropic | Claude API (패턴 학습 시 분석용) |

---

## 10. 기본 패턴 5종 개요

| 패턴 이름 | 용도 | 구조 요약 | 톤 |
|-----------|------|----------|-----|
| **tutorial** | 소프트웨어 사용법 가이드 | 도입→기능→단계별→예시→마무리 | 친근, 2인칭 |
| **program-intro** | 프로그램 첫 소개 | 문제→해결책→핵심기능→장점→시작법 | 흥미유발, 2인칭 |
| **comparison** | 유사 프로그램 비교 | 배경→비교대상→항목별비교→추천→결론 | 객관적, 3인칭 |
| **usage-guide** | 상세 사용 가이드 | 준비→설치→설정→사용→FAQ→팁 | 상세, 2인칭 |
| **update-notice** | 업데이트 공지 | 변경사항→새기능→개선점→업데이트방법 | 간결, 1인칭 |

---

## 11. Next Steps

1. [ ] trend-collection과의 연동 포인트 상세 설계
2. [ ] Design 문서 작성 (`writing-pattern.design.md`)
3. [ ] 기본 패턴 5종 YAML 작성
4. [ ] Phase 1부터 순서대로 구현 시작

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 작성 | USER-L |
