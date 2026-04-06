# auto-publish Planning Document

> **Summary**: 자동 발행 예약 (날짜 지정 + 대기열 간격 발행)
>
> **Project**: wp-auto-blog (Web UI 확장)
> **Version**: 0.1.0
> **Author**: USER-L
> **Date**: 2026-03-30
> **Status**: Draft
> **Related**: [web-ui.plan.md](web-ui.plan.md), [post-editor.plan.md](post-editor.plan.md)

---

## 1. Overview

### 1.1 Purpose

글 생성 후 즉시 발행하는 대신 **예약 발행**을 지원하여:
1. **날짜/시간 예약** - 특정 날짜와 시간에 자동 발행 (예: 3월 31일 오후 9시)
2. **대기열 간격 발행** - 여러 글을 대기열에 넣으면 하루 1개씩 자동 발행 (꼬박꼬박 방지)

### 1.2 Background

- 현재 상태: 글 생성 페이지에 "자동 발행 예약" 토글만 존재 (UI만, 백엔드 없음)
- `autoSchedule` 상태가 어디에도 전송되지 않음
- 블로그 운영 시 일정한 간격으로 발행하는 것이 SEO/방문자 유지에 유리
- 여러 글을 한꺼번에 작성하고 매일 1개씩 발행하는 패턴 필요

### 1.3 System Concept

```
┌─────────────────────────────────────────────────┐
│               글 생성 페이지                     │
│                                                   │
│  [즉시 발행]  [날짜 예약]  [대기열 추가]          │
│                                                   │
│  날짜 예약: 2026-03-31 21:00                     │
│  대기열: 다음 빈 슬롯에 자동 배치                │
└──────────────────────┬──────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────┐
│        content/scheduled/                         │
│                                                    │
│  ├── queue.json       ← 예약/대기열 메타데이터    │
│  └── drafts/                                      │
│      ├── slug-1.md    ← 예약 대기 중인 글         │
│      └── slug-2.md                                │
└──────────────────────┬───────────────────────────┘
                       │
            Cron (매 시간 체크)
                       │
                       ▼
┌──────────────────────────────────────────────────┐
│  GET /api/schedule/process                        │
│                                                    │
│  1. queue.json 읽기                               │
│  2. 현재 시간 >= publishAt 인 항목 찾기           │
│  3. drafts/{slug}.md → content/posts/{slug}.md    │
│  4. queue.json에서 제거                           │
│  5. 대기열 항목은 다음 발행 시간 자동 계산        │
└──────────────────────────────────────────────────┘
```

---

## 2. Scope

### 2.1 In Scope

- [ ] 예약 발행 모드 선택 UI (즉시/날짜 예약/대기열)
- [ ] 날짜/시간 선택 UI (datetime picker)
- [ ] 대기열 간격 설정 (기본: 24시간, 설정 가능)
- [ ] 예약 데이터 저장 (queue.json + drafts/ 폴더)
- [ ] 예약 처리 API (`/api/schedule/process`)
- [ ] 예약 목록 조회 API (`/api/schedule`)
- [ ] 관리자 예약 현황 페이지
- [ ] 예약 취소/수정 기능
- [ ] Vercel Cron 또는 외부 cron 연동

### 2.2 Out of Scope

- 분 단위 정밀 스케줄링 (시간 단위로 충분)
- 다중 사용자 동시 예약 (1인 블로그)
- 이메일/슬랙 알림 (향후 확장)
- 크로스포스팅 예약 (블로그 발행만)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | 발행 모드 3가지: 즉시/날짜 예약/대기열 | High | Pending |
| FR-02 | 날짜 예약: datetime 입력 → publishAt 저장 | High | Pending |
| FR-03 | 대기열: 마지막 예약 시간 + 간격(기본 24h) 자동 계산 | High | Pending |
| FR-04 | 예약 글을 content/scheduled/drafts/에 저장 | High | Pending |
| FR-05 | queue.json에 예약 메타데이터 저장 | High | Pending |
| FR-06 | 처리 API: 시간 도래 시 drafts/ → posts/로 이동 | High | Pending |
| FR-07 | 예약 목록 조회 API | Medium | Pending |
| FR-08 | 관리자 예약 현황 페이지 (예약 목록 + 취소) | Medium | Pending |
| FR-09 | 예약 취소 → drafts에서 삭제 + queue.json 업데이트 | Medium | Pending |
| FR-10 | 대기열 간격 설정 (관리자 설정) | Low | Pending |
| FR-11 | Vercel Cron 설정 (vercel.json) | High | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Method |
|----------|----------|--------|
| Reliability | 예약 발행 누락 없음 | 매 시간 체크로 최대 1시간 지연 허용 |
| Data Safety | 예약 글 유실 방지 | queue.json + drafts/ 파일 이중 보관 |
| Compatibility | 기존 즉시 발행과 공존 | 기존 POST /api/posts 유지 |

---

## 4. Data Design

### 4.1 queue.json 구조

```json
{
  "settings": {
    "queueInterval": 24,
    "defaultPublishHour": 9
  },
  "scheduled": [
    {
      "slug": "my-post-title",
      "title": "글 제목",
      "publishAt": "2026-03-31T21:00:00+09:00",
      "mode": "datetime",
      "createdAt": "2026-03-30T14:00:00+09:00"
    },
    {
      "slug": "another-post",
      "title": "다른 글",
      "publishAt": "2026-04-01T09:00:00+09:00",
      "mode": "queue",
      "createdAt": "2026-03-30T15:00:00+09:00"
    }
  ]
}
```

### 4.2 디렉토리 구조

```
frontend/content/
├── posts/           ← 발행된 글 (기존)
│   ├── file-renamer.md
│   └── images/
└── scheduled/       ← [NEW] 예약 시스템
    ├── queue.json   ← 예약 메타데이터
    └── drafts/      ← 예약 대기 글
        ├── my-post.md
        └── another-post.md
```

---

## 5. API Design

| Method | Path | 역할 |
|--------|------|------|
| POST | `/api/schedule` | 예약 등록 (글 저장 + queue에 추가) |
| GET | `/api/schedule` | 예약 목록 조회 |
| DELETE | `/api/schedule/[slug]` | 예약 취소 |
| GET | `/api/schedule/process` | 예약 처리 (cron이 호출) |

---

## 6. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Vercel Cron 무료 티어 제한 | Medium | Medium | 무료: 1일 1회, Hobby: 1시간 1회. 무료면 1일 1회 체크 |
| 서버 시간대 차이 | Medium | Medium | KST(+09:00) 명시적 처리 |
| 예약 글과 발행 글 slug 충돌 | Low | Medium | 발행 시 slug 존재 체크 |
| queue.json 동시 접근 | Low | Low | 1인 블로그, 단일 프로세스 |

---

## 7. Architecture Considerations

### 7.1 Project Level

| Level | Selected |
|-------|:--------:|
| **Dynamic** | ✅ |

### 7.2 Key Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| 데이터 저장 | DB / JSON 파일 | **JSON 파일** | 1인 블로그, DB 불필요 |
| 스케줄러 | node-cron / Vercel Cron / 외부 | **Vercel Cron + API Route** | Serverless 호환, 무료 |
| 예약 글 저장 | posts에 status 필드 / 별도 폴더 | **별도 drafts/ 폴더** | 발행 전 글이 블로그에 노출 방지 |

---

## 8. Implementation Plan

### Phase 1: 백엔드 (데이터 + API)

```
1. content/scheduled/ 디렉토리 + queue.json 초기화
2. POST /api/schedule — 예약 등록
3. GET /api/schedule — 예약 목록 조회
4. DELETE /api/schedule/[slug] — 예약 취소
5. GET /api/schedule/process — 예약 처리 (발행)
```

### Phase 2: 프론트엔드 (UI)

```
6. 글 생성 페이지 발행 모드 선택 UI (즉시/예약/대기열)
7. 날짜/시간 선택 datetime picker
8. 대기열 모드: 다음 발행 시간 미리보기
9. 관리자 예약 현황 페이지 (/admin/schedule)
```

### Phase 3: Cron 연동

```
10. vercel.json cron 설정
11. 수동 트리거 버튼 (관리자 페이지)
```

---

## 9. Next Steps

1. [ ] Design 문서 작성 (`auto-publish.design.md`)
2. [ ] Phase 1 구현 (백엔드 API)
3. [ ] Phase 2 구현 (프론트엔드 UI)

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 - 자동 발행 예약 계획 | USER-L |
