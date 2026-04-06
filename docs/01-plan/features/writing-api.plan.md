# writing-api Planning Document

> **Summary**: 글 생성 설정 (창의성/글 길이/이모지/플랫폼) 백엔드 연결
>
> **Project**: wp-auto-blog (Web UI ↔ Python 연동)
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Related**: [post-editor.plan.md](post-editor.plan.md)

---

## 1. Overview

### 1.1 Purpose

글 생성 페이지의 **글 설정** UI(창의성, 글 길이, 이모지 포함, 발행 플랫폼)가 실제 백엔드에 전달되지 않는 문제 해결.

### 1.2 Background

- 프론트엔드에서 `creativity`, `conciseness`, `includeEmoji`, `platform`을 body에 담아 전송
- `/api/generate/route.ts`에서 4개 값 모두 **무시** (destructure 안 함)
- Python `generate_post()`에도 해당 파라미터 없음
- 결과적으로 어떤 설정을 해도 동일한 글이 생성됨

### 1.3 현재 상태 분석

| 설정 | 프론트엔드 | Next.js API | Python | Claude API |
|------|:---------:|:-----------:|:------:|:----------:|
| 창의성 (creativity) | ✅ 0.1~1.0 | ❌ 무시 | ❌ 없음 | ❌ temperature 고정 |
| 글 길이 (conciseness) | ✅ 0.1~1.0 | ❌ 무시 | ❌ 없음 (패턴으로만) | ❌ 프롬프트 고정 |
| 이모지 포함 | ✅ toggle | ❌ 무시 | ❌ 없음 (패턴으로만) | ❌ 프롬프트 고정 |
| 플랫폼 | ✅ 4종 | ❌ 무시 | ❌ 없음 | ❌ 프롬프트 고정 |
| 글쓰기 패턴 | ✅ select | ✅ 전달 | ✅ pattern_config | ✅ 프롬프트 반영 |

### 1.4 Python 백엔드 현재 구조

```
generate_post(analysis, memo, api_key, style, trend_report, pattern_config)
```

- `style`: BLOG_STYLE 딕셔너리 (하드코딩됨, 파라미터로 덮어쓰기 가능)
- Claude API 호출 시 `temperature` 미지정 (기본값 사용)
- 글 길이: BLOG_STYLE.max_length 또는 pattern_config.length로 제어
- 이모지: pattern_config.tone.emoji_usage로만 제어 (none/minimal/moderate/heavy)
- 플랫폼: 생성 후 converter.py에서 포맷 변환 (생성 시 차이 없음)

---

## 2. Scope

### 2.1 In Scope

- [ ] Next.js API: 프론트엔드 설정값 → Python으로 전달
- [ ] Python: `generate_post()`에 creativity/conciseness/emoji 파라미터 추가
- [ ] Python: Claude API 호출 시 temperature 적용
- [ ] Python: 프롬프트에 길이/이모지 지시 동적 삽입
- [ ] 플랫폼별 프롬프트 힌트 (타겟 독자/포맷 안내)

### 2.2 Out of Scope

- 패턴 시스템 리팩토링 (기존 패턴은 유지)
- 플랫폼별 완전히 다른 글 생성 (포맷만 달라짐, 내용은 동일)
- 새로운 UI 추가 (기존 UI가 이미 존재)
- Python CLI 인터페이스 변경

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | creativity 값(0.1~1.0) → Claude API temperature로 전달 | High |
| FR-02 | conciseness 값 → 글 길이 범위 동적 조절 | High |
| FR-03 | includeEmoji → 이모지 사용 여부 프롬프트 반영 | High |
| FR-04 | platform → 타겟 플랫폼 힌트를 프롬프트에 추가 | Medium |
| FR-05 | 설정값이 pattern_config와 공존 (패턴 우선, 설정은 보조) | Medium |

### 3.2 매핑 설계

#### FR-01: creativity → temperature

```
creativity 0.1 → temperature 0.3 (보수적, 정형화된 글)
creativity 0.5 → temperature 0.7 (기본)
creativity 1.0 → temperature 1.0 (창의적, 다양한 표현)
```

공식: `temperature = 0.3 + (creativity * 0.7)`

#### FR-02: conciseness → 글 길이 범위

```
conciseness 0.1 → 800~1200자 (짧게)
conciseness 0.5 → 1200~1800자 (보통)
conciseness 1.0 → 1800~2500자 (길게)
```

프롬프트에 "최소 X자, 최대 Y자" 지시 삽입. 패턴이 있으면 패턴의 length 우선.

#### FR-03: includeEmoji → 프롬프트

```
true  → "적절한 이모지를 섹션 제목에 포함하세요"
false → "이모지를 사용하지 마세요"
```

패턴에 emoji_usage가 있으면 패턴 우선.

#### FR-04: platform → 프롬프트 힌트

```
blog  → "자체 블로그에 발행됩니다. 마크다운 포맷으로 작성하세요."
naver → "네이버 블로그에 발행됩니다. SEO 키워드를 자연스럽게 포함하세요."
tistory → "티스토리에 발행됩니다. 마크다운 포맷으로 작성하세요."
all   → "여러 플랫폼에 발행됩니다. 범용적인 표현을 사용하세요."
```

---

## 4. Implementation Plan

### Phase 1: Next.js API 수정 (데이터 전달)

```
1. /api/generate/route.ts에서 creativity, conciseness, includeEmoji, platform 추출
2. Python 호출 시 inputData에 4개 값 포함
```

**변경 파일**: `frontend/src/app/api/generate/route.ts`
**변경량**: ~5줄

### Phase 2: Python 수정 (파라미터 수신 + 적용)

```
3. generate_post()에 creativity, conciseness, emoji, platform 파라미터 추가
4. temperature = 0.3 + (creativity * 0.7) 적용
5. 프롬프트에 길이/이모지/플랫폼 동적 삽입
6. 패턴과 설정 간 우선순위 처리
```

**변경 파일**: `wp-auto-blog/core/generator.py`
**변경량**: ~30줄

### Phase 3: API 호출 스크립트 수정

```
7. route.ts 내 Python 인라인 스크립트에서 설정값 전달
```

**변경 파일**: `frontend/src/app/api/generate/route.ts` (Python 스크립트 부분)
**변경량**: ~10줄

---

## 5. Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| temperature 높으면 글 품질 불안정 | Medium | 상한 1.0 제한, 기본값 0.7 |
| 패턴과 설정값 충돌 | Low | 패턴 우선 원칙 명시 |
| 기존 CLI 호환성 | Low | 새 파라미터는 optional, 기본값 유지 |

---

## 6. Architecture Considerations

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| 설정값 전달 방식 | CLI args / stdin JSON | **stdin JSON** | 이미 JSON으로 전달 중, 필드만 추가 |
| temperature 매핑 | 선형 / 구간별 | **선형** | 단순하고 직관적 |
| 패턴-설정 우선순위 | 패턴 우선 / 설정 우선 / 병합 | **패턴 우선** | 패턴은 검증된 설정, 수동 설정은 보조 |

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 - 글 설정 백엔드 연결 계획 | USER-L |
