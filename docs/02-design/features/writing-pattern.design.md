# writing-pattern Design Document

> **Summary**: 블로그 글쓰기 패턴/템플릿 시스템 상세 설계 - YAML 기반 패턴 관리 + 자동 매칭 + 트렌드 연동
>
> **Project**: wp-auto-blog (Writing Pattern 확장)
> **Version**: 0.1.0
> **Author**: CTO Lead (PDCA Design Phase)
> **Date**: 2026-03-30
> **Status**: Draft
> **Planning Doc**: [writing-pattern.plan.md](../../01-plan/features/writing-pattern.plan.md)
> **Related Design**: [trend-collection.design.md](trend-collection.design.md) (트렌드 데이터 공급자)

### Pipeline References

| Phase | Document | Status |
|-------|----------|--------|
| Phase 1 | Schema Definition | N/A (Python CLI 확장) |
| Phase 2 | Coding Conventions | 기존 wp-auto-blog 규칙 준수 |
| Phase 3 | UI Mockup (Admin 패턴 패널) | 이 문서 Section 5 |
| Phase 4 | API Spec (이 문서 Section 4) | ✅ |

---

## 1. Overview

### 1.1 Design Goals

1. **YAML 기반 패턴 정의**: 코드 수정 없이 YAML 파일 추가/변경만으로 패턴 관리
2. **자동 매칭**: 주제/태그 기반으로 최적 패턴을 자동 추천 (수동 선택도 가능)
3. **generator.py 자연스러운 통합**: 패턴 구조를 system prompt에 주입하는 방식으로 기존 코드 최소 변경
4. **트렌드 연동**: trend-collection의 분석 결과로부터 새 패턴을 자동 제안
5. **적합도 검증**: 생성된 글이 패턴에 얼마나 맞는지 점수로 반환

### 1.2 Design Principles

- **단일 책임 원칙 (SRP)**: 라이브러리(로드/매칭), 엔진(프롬프트 변환/검증), 학습기(패턴 추출) 완전 분리
- **데이터 주도 설계**: 패턴 로직이 코드가 아닌 YAML 데이터에 존재하여 비개발자도 수정 가능
- **Graceful Degradation**: 패턴 미지정 시 기존 BLOG_STYLE 그대로 동작 (하위 호환)
- **트렌드 제안 = 사용자 승인 필요**: 자동 제안된 패턴은 "suggested" 상태로만 생성, 사용자가 승인해야 활성화

### 1.3 트렌드 연동 아키텍처

```
trend-collection (공급)                writing-pattern (소비)
━━━━━━━━━━━━━━━━━━━━━              ━━━━━━━━━━━━━━━━━━━━━

trend_analyzer.py                   pattern_learner.py
  get_pattern_suggestions()  ─────▶   suggest_from_trend()
                                      │
  Returns:                            ▼
  {                                 patterns/_learned/
    suggested_structure,              {topic}_suggested.yaml
    suggested_tone,                   (status: "suggested")
    suggested_keywords,                 │
    suggested_length,                   │ 사용자 승인
    confidence                          ▼
  }                                 patterns/
                                      {name}.yaml
                                      (status: "active")
```

---

## 2. Architecture

### 2.1 System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                          사용자 입력                                  │
│  [CLI] --pattern=tutorial          [Admin UI] 패턴 선택 드롭다운      │
│  [CLI] patterns list|create|train  [Admin UI] 패턴 관리 패널         │
└────────────────┬─────────────────────────────────┬───────────────────┘
                 │                                 │
                 ▼                                 ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    pattern_library.py                                 │
│                                                                      │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────────────┐   │
│  │ load_patterns() │  │ match_pattern()│  │ list_patterns()      │   │
│  │ YAML 로드/파싱  │  │ 주제→패턴 매칭 │  │ 사용 가능 목록       │   │
│  └────────────────┘  └────────────────┘  └──────────────────────┘   │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ get_pattern(name) → PatternConfig                              │  │
│  │ validate_yaml(path) → 유효성 검증                               │  │
│  │ save_pattern(name, config) → YAML 저장                          │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────┬───────────────────────────┘
                                           │
                                           ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    pattern_engine.py                                  │
│                                                                      │
│  ┌──────────────────────┐  ┌──────────────────────────────────┐     │
│  │ to_system_prompt()   │  │ validate_fitness()                │     │
│  │ 패턴 → Claude 프롬프트│  │ 생성된 글 ← 패턴 구조 비교       │     │
│  │ 변환                  │  │ → 적합도 점수 (0.0 ~ 1.0)       │     │
│  └──────────┬───────────┘  └──────────────────────────────────┘     │
│             │                                                        │
│             ▼                                                        │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │ build_pattern_context(pattern_config) → str                  │    │
│  │ → generator.py의 system prompt에 추가할 패턴 지시사항        │    │
│  └──────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────┬───────────────────────────┘
                                           │
                 ┌─────────────────────────┘
                 ▼
┌─────────────────────────┐     ┌──────────────────────────────────────┐
│   generator.py (수정)   │     │  pattern_learner.py                   │
│                         │     │                                       │
│  generate_post(         │     │  ┌──────────────────────────────────┐ │
│    ...,                 │     │  │ learn_from_posts()                │ │
│    pattern_config=...   │     │  │ 기존 발행 글에서 패턴 추출        │ │
│  )                      │     │  │ → Claude API로 구조 분석          │ │
│                         │     │  └──────────────────────────────────┘ │
│  system prompt에        │     │                                       │
│  패턴 구조/톤 주입      │     │  ┌──────────────────────────────────┐ │
│                         │     │  │ suggest_from_trend()              │ │
│  적합도 점수 반환       │     │  │ trend 분석 결과 → 패턴 제안       │ │
│                         │     │  │ → _learned/ 에 suggested YAML    │ │
└─────────────────────────┘     │  └──────────────────────────────────┘ │
                                │                                       │
                                │  ┌──────────────────────────────────┐ │
                                │  │ approve_suggestion()              │ │
                                │  │ 제안 패턴 → 활성 패턴으로 승격    │ │
                                │  └──────────────────────────────────┘ │
                                └──────────────────────────────────────┘
```

### 2.2 Data Flow

```
A. 패턴 적용 글 생성 Flow:
   1. 사용자: --pattern=tutorial 또는 자동 매칭
   2. pattern_library.get_pattern("tutorial") → PatternConfig
   3. pattern_engine.build_pattern_context(config) → 프롬프트 텍스트
   4. generator.generate_post(..., pattern_config=config)
      → system prompt에 패턴 컨텍스트 추가
      → Claude API 호출
   5. pattern_engine.validate_fitness(content, config) → 적합도 점수
   6. 결과 반환: {content, fitness_score, pattern_used}

B. 트렌드 → 패턴 제안 Flow:
   1. trend_analyzer.get_pattern_suggestions(report) → 제안 데이터
   2. pattern_learner.suggest_from_trend(suggestions) → suggested YAML
   3. patterns/_learned/{name}_suggested.yaml 저장 (status: suggested)
   4. 사용자: 승인 또는 거부 (Admin UI / CLI)
   5. 승인 시: pattern_learner.approve_suggestion(name) → 활성 패턴으로 이동

C. 기존 글 → 패턴 학습 Flow:
   1. CLI: python main.py patterns train
   2. data/publish_log.json에서 발행 이력 로드
   3. pattern_learner.learn_from_posts(posts) → Claude API로 구조 분석
   4. 추출된 패턴 → _learned/ 에 suggested YAML 저장
```

### 2.3 Dependencies

| Component | Depends On | Purpose |
|-----------|-----------|---------|
| pattern_library | PyYAML | YAML 패턴 파일 로드/저장 |
| pattern_engine | pattern_library | 패턴 데이터 접근 |
| pattern_engine | generator.py (기존 BLOG_STYLE) | 기본 스타일 fallback |
| pattern_learner | anthropic (Claude API) | 기존 글에서 패턴 추출 |
| pattern_learner | trend_analyzer.get_pattern_suggestions() | 트렌드 → 패턴 연동 |
| generator.py (수정) | pattern_engine | 패턴 컨텍스트 주입 |

---

## 3. Data Model

### 3.1 PatternConfig (YAML 기반 패턴 정의)

```yaml
# patterns/tutorial.yaml - 완전한 패턴 정의 예시

# 메타데이터
name: "tutorial"
display_name: "튜토리얼 (단계별 가이드)"
description: "소프트웨어 사용법을 단계별로 안내하는 글"
version: "1.0"
status: "active"                    # "active" | "suggested" | "disabled"
created_at: "2026-03-30"
source: "manual"                    # "manual" | "trend" | "learned"

# 매칭 조건 — pattern_library.match_pattern()에서 사용
matching:
  tags: ["how-to", "tutorial", "가이드", "사용법", "방법"]
  keywords: ["방법", "단계", "설치", "설정", "사용", "따라하기"]
  priority: 1                       # 매칭 우선순위 (낮을수록 우선)

# 글 구조 — pattern_engine.build_pattern_context()에서 프롬프트로 변환
structure:
  sections:
    - name: "도입"
      description: "이 프로그램이 해결하는 문제를 공감 가능하게 설명"
      target_length: "200-300자"
      required: true
      markers: ["##"]               # 마크다운 헤딩 레벨
    - name: "주요 기능 소개"
      description: "핵심 기능 3-5개를 간결하게 나열"
      target_length: "300-500자"
      required: true
      markers: ["##"]
    - name: "사용 방법"
      description: "단계별 가이드 (1, 2, 3... 번호 매기기)"
      target_length: "500-800자"
      required: true
      markers: ["##"]
    - name: "실제 사용 예시"
      description: "구체적인 사용 시나리오 1개"
      target_length: "200-300자"
      required: false
      markers: ["##"]
    - name: "마무리"
      description: "요약 + 다운로드/시작 방법 안내"
      target_length: "100-200자"
      required: true
      markers: ["##"]

# 톤 & 스타일
tone:
  style: "friendly"                 # "friendly" | "professional" | "casual" | "enthusiastic"
  formality: 0.3                    # 0.0 (매우 캐주얼) ~ 1.0 (매우 격식)
  emoji_usage: "moderate"           # "none" | "minimal" | "moderate" | "heavy"
  person: "2nd"                     # "1st" | "2nd" | "3rd"

# 길이 제한
length:
  min_chars: 1500
  max_chars: 2200
  target_chars: 1800

# Claude 프롬프트 추가 지시 — build_pattern_context()에서 사용
prompt_additions:
  - "번호를 매긴 단계별 가이드를 반드시 포함하세요"
  - "전문 용어 사용 시 괄호 안에 쉬운 설명을 추가하세요"
  - "마지막에 '시작하기' 또는 '다운로드' CTA를 포함하세요"

# 키워드 가이드 (선택) — 트렌드에서 채워질 수 있음
keyword_guide:
  must_include: []                  # 반드시 포함할 키워드
  recommended: []                   # 권장 키워드
  avoid: []                         # 피할 키워드
```

### 3.2 PatternStats (사용 통계)

```python
# data/pattern_stats.json

{
    "tutorial": {
        "usage_count": 12,
        "avg_fitness_score": 0.85,
        "last_used": "2026-03-30T10:00:00Z",
        "fitness_history": [0.82, 0.87, 0.85]  # 최근 3회
    },
    "program-intro": {
        "usage_count": 8,
        "avg_fitness_score": 0.78,
        "last_used": "2026-03-29T15:00:00Z",
        "fitness_history": [0.75, 0.80, 0.78]
    }
}
```

### 3.3 파일 구조

```
wp-auto-blog/
├── patterns/                        # [NEW] YAML 패턴 디렉토리
│   ├── tutorial.yaml                # 튜토리얼 패턴
│   ├── program-intro.yaml           # 프로그램 소개 패턴
│   ├── comparison.yaml              # 비교 리뷰 패턴
│   ├── usage-guide.yaml             # 사용 가이드 패턴
│   ├── update-notice.yaml           # 업데이트 공지 패턴
│   └── _learned/                    # 자동 학습/제안된 패턴
│       ├── {name}_suggested.yaml    # 제안 상태 (승인 대기)
│       └── {name}.yaml              # 승인된 학습 패턴
│
├── data/
│   ├── pattern_stats.json           # [NEW] 패턴별 사용 통계
│   └── trends/                      # (trend-collection 캐시)
```

---

## 4. API/Interface Design

### 4.1 Python 모듈 인터페이스

#### 4.1.1 core/pattern_library.py

```python
"""패턴 라이브러리 모듈.

YAML 기반 패턴 파일을 로드하고, 주제/태그 기반으로 최적 패턴을 매칭한다.
"""

from pathlib import Path
from typing import Optional

# 기본 패턴 디렉토리
PATTERNS_DIR = Path("patterns")
LEARNED_DIR = PATTERNS_DIR / "_learned"

class PatternConfig:
    """YAML에서 로드된 패턴 설정.

    Attributes:
        name: 패턴 식별자 (파일명 기반)
        display_name: 표시용 이름
        description: 패턴 설명
        status: "active" | "suggested" | "disabled"
        source: "manual" | "trend" | "learned"
        matching: 매칭 조건 (tags, keywords, priority)
        structure: 글 구조 정의 (sections 목록)
        tone: 톤/스타일 설정
        length: 길이 제한
        prompt_additions: 추가 프롬프트 지시
        keyword_guide: 키워드 가이드 (선택)
    """

    def __init__(self, data: dict):
        ...

    @classmethod
    def from_yaml(cls, path: Path) -> "PatternConfig":
        """YAML 파일에서 PatternConfig 로드."""
        ...

    def to_dict(self) -> dict:
        """dict로 변환 (API 응답/직렬화용)."""
        ...

class PatternLibrary:
    """패턴 라이브러리 매니저.

    사용법:
        library = PatternLibrary()
        pattern = library.get_pattern("tutorial")
        best = library.match_pattern(topic="파일 변경 방법", tags=["how-to"])
    """

    def __init__(self, patterns_dir: Path = PATTERNS_DIR):
        """패턴 디렉토리에서 모든 YAML 패턴 로드."""
        ...

    def get_pattern(self, name: str) -> Optional[PatternConfig]:
        """이름으로 패턴 조회.

        active 상태 패턴만 반환.
        """
        ...

    def list_patterns(
        self,
        include_suggested: bool = False,
        include_disabled: bool = False,
    ) -> list[PatternConfig]:
        """사용 가능한 패턴 목록 반환.

        Args:
            include_suggested: 제안 상태 포함 여부
            include_disabled: 비활성 패턴 포함 여부

        Returns:
            PatternConfig 목록 (priority 순 정렬)
        """
        ...

    def match_pattern(
        self,
        topic: str = "",
        tags: list[str] | None = None,
        memo: str = "",
    ) -> Optional[PatternConfig]:
        """주제/태그 기반 최적 패턴 자동 매칭.

        매칭 알고리즘:
        1. tags 매칭: 패턴의 matching.tags와 사용자 tags 교집합
        2. keyword 매칭: 패턴의 matching.keywords가 topic/memo에 포함되는지
        3. priority 기반 순위 (동점 시 사용)
        4. 매칭 실패 시 None 반환 (기존 BLOG_STYLE 사용)

        Returns:
            가장 적합한 PatternConfig, 또는 None
        """
        ...

    def save_pattern(self, config: PatternConfig) -> Path:
        """패턴을 YAML 파일로 저장.

        Returns:
            저장된 파일 경로
        """
        ...

    def validate_yaml(self, path: Path) -> tuple[bool, list[str]]:
        """YAML 패턴 파일의 유효성 검증.

        Returns:
            (유효 여부, 에러 메시지 목록)
        """
        ...

    def reload(self):
        """패턴 디렉토리에서 모든 패턴 재로드."""
        ...
```

#### 4.1.2 core/pattern_engine.py

```python
"""패턴 엔진 모듈.

패턴을 Claude system prompt로 변환하고,
생성된 글의 패턴 적합도를 검증한다.
"""

import re
from typing import Optional

class PatternEngine:
    """패턴 → 프롬프트 변환 + 적합도 검증 엔진.

    사용법:
        engine = PatternEngine()
        context = engine.build_pattern_context(pattern_config)
        # → generator.py에서 system prompt에 추가

        fitness = engine.validate_fitness(generated_content, pattern_config)
        # → 0.0 ~ 1.0 적합도 점수
    """

    def build_pattern_context(self, config) -> str:
        """패턴 설정을 system prompt 삽입용 텍스트로 변환.

        트렌드 컨텍스트와 별도로, 패턴 구조/톤/길이 지시사항을 생성한다.
        generator.py의 SYSTEM_PROMPT에 append 방식으로 추가된다.

        Args:
            config: PatternConfig

        Returns:
            system prompt에 추가할 패턴 지시 문자열

        Example output:
            '''
            [글쓰기 패턴: 튜토리얼]
            이 글은 다음 구조를 따라 작성해주세요:

            1. ## 도입 (200-300자)
               - 이 프로그램이 해결하는 문제를 공감 가능하게 설명

            2. ## 주요 기능 소개 (300-500자)
               - 핵심 기능 3-5개를 간결하게 나열

            3. ## 사용 방법 (500-800자) [필수]
               - 단계별 가이드 (1, 2, 3... 번호 매기기)

            4. ## 실제 사용 예시 (200-300자) [선택]
               - 구체적인 사용 시나리오 1개

            5. ## 마무리 (100-200자)
               - 요약 + 다운로드/시작 방법 안내

            톤: 친근한 말투, ~하세요 체, 이모지 적당히 사용
            길이: 1,500 ~ 2,200자 (목표 1,800자)

            추가 지시:
            - 번호를 매긴 단계별 가이드를 반드시 포함하세요
            - 전문 용어 사용 시 괄호 안에 쉬운 설명을 추가하세요
            '''
        """
        ...

    def validate_fitness(
        self,
        content: str,
        config,
    ) -> dict:
        """생성된 글의 패턴 적합도 검증.

        검증 항목:
        1. 섹션 구조: H2 헤딩이 패턴의 required 섹션을 포함하는지
        2. 길이: 글자 수가 length 범위 내인지
        3. 톤: 어조 키워드 존재 여부 (간접 체크)
        4. 필수 키워드: keyword_guide.must_include 포함 여부

        Returns:
            {
                "score": float,          # 종합 적합도 (0.0 ~ 1.0)
                "section_match": float,  # 섹션 구조 일치율
                "length_match": bool,    # 길이 범위 충족 여부
                "keyword_match": float,  # 필수 키워드 포함율
                "details": [str],        # 상세 피드백 메시지
            }
        """
        ...

    def _extract_sections(self, content: str) -> list[str]:
        """마크다운 콘텐츠에서 H2 섹션 제목 추출."""
        ...

    def _check_section_match(
        self,
        actual_sections: list[str],
        expected_sections: list[dict],
    ) -> float:
        """실제 섹션 vs 패턴 섹션 매칭률.

        유사도 기반 매칭 (완전 일치 필요 없음).
        required=True인 섹션만 검사.
        """
        ...

    def _check_length(self, content: str, length_config: dict) -> bool:
        """글자 수 범위 확인."""
        ...
```

#### 4.1.3 core/pattern_learner.py

```python
"""패턴 학습 모듈.

기존 발행 글이나 트렌드 분석 결과에서 새 패턴을 자동 추출/제안한다.
"""

from pathlib import Path
from typing import Optional

class PatternLearner:
    """패턴 학습기.

    사용법:
        learner = PatternLearner(api_key="...")

        # 트렌드에서 패턴 제안
        suggested = learner.suggest_from_trend(trend_suggestions)

        # 기존 글에서 패턴 학습
        learned = learner.learn_from_posts(posts)
    """

    def __init__(
        self,
        api_key: str | None = None,
        patterns_dir: Path = Path("patterns"),
    ):
        ...

    def suggest_from_trend(
        self,
        trend_suggestions: dict,
    ) -> Optional[dict]:
        """트렌드 분석 결과로부터 패턴 제안 YAML 생성.

        trend_analyzer.get_pattern_suggestions() 출력을 입력으로 받아
        YAML 패턴 파일을 _learned/ 디렉토리에 "suggested" 상태로 저장.

        Args:
            trend_suggestions: trend_analyzer.get_pattern_suggestions() 결과
                {
                    "suggested_structure": [str],
                    "suggested_tone": dict,
                    "suggested_keywords": [str],
                    "suggested_length": dict,
                    "source_topic": str,
                    "confidence": float,
                }

        Returns:
            생성된 PatternConfig (dict), 또는 confidence < 0.5이면 None
        """
        ...

    def learn_from_posts(
        self,
        posts: list[dict],
        min_posts: int = 5,
    ) -> Optional[dict]:
        """발행된 글에서 공통 패턴 추출.

        Claude API를 사용하여 기존 글의 구조/톤/길이를 분석하고
        공통 패턴을 YAML로 추출한다.

        Args:
            posts: 발행된 글 목록 [{title, content, tags}, ...]
            min_posts: 최소 필요 글 수 (기본 5)

        Returns:
            추출된 PatternConfig (dict), 또는 posts가 min_posts 미만이면 None
        """
        ...

    def approve_suggestion(self, name: str) -> bool:
        """제안 패턴을 활성 패턴으로 승격.

        _learned/{name}_suggested.yaml의 status를 "active"로 변경하고
        patterns/ 디렉토리로 이동.

        Returns:
            성공 여부
        """
        ...

    def reject_suggestion(self, name: str) -> bool:
        """제안 패턴 거부 (삭제).

        Returns:
            성공 여부
        """
        ...

    def list_suggestions(self) -> list[dict]:
        """대기 중인 제안 패턴 목록 반환."""
        ...

    def _build_pattern_yaml(
        self,
        name: str,
        structure: list[str],
        tone: dict,
        length: dict,
        source: str,
        status: str = "suggested",
    ) -> dict:
        """패턴 데이터를 YAML 형태의 dict로 구성."""
        ...
```

#### 4.1.4 generator.py 변경사항 (trend-collection 변경과 통합)

```python
# generator.py 최종 수정 사항

def generate_post(
    analysis: dict,
    memo: str = "",
    api_key: str = None,
    style: dict = None,
    trend_report: dict = None,    # trend-collection 연동
    pattern_config: dict = None,  # writing-pattern 연동
) -> dict:
    """패턴 + 트렌드 통합 글 생성.

    적용 순서:
    1. base system prompt (기존 SYSTEM_PROMPT)
    2. + 패턴 컨텍스트 (pattern_config 있을 때)
    3. + 트렌드 컨텍스트 (trend_report 있을 때)
    4. + few-shot 예시

    반환값에 추가:
    - "pattern_used": str (사용된 패턴 이름)
    - "fitness_score": float (적합도 점수, 패턴 사용 시)
    """
    ...

# system prompt 조합 순서 상세:
#
# SYSTEM_PROMPT (기존 고정)
# + "\n\n" + pattern_context  (PatternEngine.build_pattern_context)
# + "\n\n" + trend_context    (_build_trend_context)
# + "\n\n" + few_shot_examples
```

### 4.2 CLI 명령어

```bash
# 패턴 목록 조회
python main.py patterns list

# 제안 패턴 포함 목록
python main.py patterns list --all

# 패턴 상세 보기
python main.py patterns show tutorial

# 새 패턴 대화형 생성
python main.py patterns create my-pattern

# 기존 글에서 패턴 학습
python main.py patterns train

# 제안 패턴 승인/거부
python main.py patterns approve <name>
python main.py patterns reject <name>

# 패턴 적용 글 생성
python main.py scan <path> --pattern=tutorial
python main.py memo <name> --pattern=program-intro

# 자동 매칭 (기본 동작 — 패턴 미지정 시)
python main.py scan <path>
# → 주제/태그에 따라 자동으로 가장 적합한 패턴 매칭

# 패턴 + 트렌드 통합 글 생성
python main.py scan <path> --pattern=tutorial --with-trend "파일 변경"
```

### 4.3 Admin UI API 엔드포인트

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/patterns | 패턴 목록 조회 | - |
| GET | /api/patterns/[name] | 패턴 상세 조회 | - |
| PUT | /api/patterns/[name] | 패턴 수정 | - |
| DELETE | /api/patterns/[name] | 패턴 삭제 | - |
| GET | /api/patterns/suggestions | 제안 패턴 목록 | - |
| POST | /api/patterns/suggestions/[name]/approve | 제안 승인 | - |
| POST | /api/patterns/suggestions/[name]/reject | 제안 거부 | - |
| GET | /api/patterns/stats | 패턴 사용 통계 | - |
| POST | /api/patterns/match | 주제로 패턴 매칭 테스트 | - |

#### GET /api/patterns

```json
// Response 200
{
  "patterns": [
    {
      "name": "tutorial",
      "display_name": "튜토리얼 (단계별 가이드)",
      "description": "소프트웨어 사용법을 단계별로 안내하는 글",
      "status": "active",
      "source": "manual",
      "usage_count": 12,
      "avg_fitness_score": 0.85
    }
  ]
}
```

#### POST /api/patterns/match

```json
// Request
{
  "topic": "파일 이름 변경하는 방법",
  "tags": ["how-to"]
}

// Response 200
{
  "matched_pattern": "tutorial",
  "display_name": "튜토리얼 (단계별 가이드)",
  "confidence": 0.9,
  "match_reason": "tags=['how-to'] matched, keywords=['방법'] found in topic"
}
```

---

## 5. UI/UX Design

### 5.1 Admin 패턴 관리 패널 레이아웃

```
┌────────────────────────────────────────────────────────┐
│  Admin > 패턴 관리                                      │
├────────────────────────────────────────────────────────┤
│                                                        │
│  활성 패턴 (5)                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │ [tutorial]         튜토리얼 (단계별 가이드)       │  │
│  │  사용: 12회  |  평균 적합도: 85%                  │  │
│  │  [미리보기] [수정] [비활성화]                     │  │
│  ├──────────────────────────────────────────────────┤  │
│  │ [program-intro]    프로그램 첫 소개               │  │
│  │  사용: 8회  |  평균 적합도: 78%                   │  │
│  │  [미리보기] [수정] [비활성화]                     │  │
│  ├──────────────────────────────────────────────────┤  │
│  │ ... (comparison, usage-guide, update-notice)     │  │
│  └──────────────────────────────────────────────────┘  │
│                                                        │
│  제안된 패턴 (트렌드 기반)                               │
│  ┌──────────────────────────────────────────────────┐  │
│  │ [파일변경-trend]  신뢰도: 85%  출처: 트렌드 분석   │  │
│  │  구조: 문제→해결→사용법→마무리  톤: 친근          │  │
│  │  [승인] [거부] [미리보기]                         │  │
│  └──────────────────────────────────────────────────┘  │
│                                                        │
├────────────────────────────────────────────────────────┤
│  패턴 미리보기 (확장 시)                                │
│  ┌────────────────────────────────────────────────────┐│
│  │ [tutorial] 튜토리얼 패턴                           ││
│  │                                                    ││
│  │ 구조:                                              ││
│  │  1. ## 도입 (200-300자) [필수]                     ││
│  │  2. ## 주요 기능 소개 (300-500자) [필수]           ││
│  │  3. ## 사용 방법 (500-800자) [필수]               ││
│  │  4. ## 실제 사용 예시 (200-300자) [선택]          ││
│  │  5. ## 마무리 (100-200자) [필수]                  ││
│  │                                                    ││
│  │ 톤: 친근한 말투 / 격식 0.3 / 이모지 적당히        ││
│  │ 길이: 1,500 ~ 2,200자 (목표 1,800자)             ││
│  │                                                    ││
│  │ 추가 지시:                                         ││
│  │  - 단계별 가이드 필수 포함                         ││
│  │  - 전문 용어에 쉬운 설명 병기                      ││
│  └────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────┘
```

### 5.2 글 작성 시 패턴 선택 UI

```
┌────────────────────────────────────────────────────────┐
│  Admin > 글 작성                                        │
├────────────────────────────────────────────────────────┤
│                                                        │
│  패턴 선택: [ 자동 매칭 (추천: tutorial)      ▼ ]       │
│             ┌─────────────────────────────────┐        │
│             │ ○ 자동 매칭 (추천: tutorial)     │        │
│             │ ─────────────────────────────── │        │
│             │ ○ tutorial - 튜토리얼           │        │
│             │ ○ program-intro - 프로그램 소개  │        │
│             │ ○ comparison - 비교 리뷰        │        │
│             │ ○ usage-guide - 사용 가이드     │        │
│             │ ○ update-notice - 업데이트 공지 │        │
│             │ ─────────────────────────────── │        │
│             │ ○ 패턴 없음 (기본 스타일)       │        │
│             └─────────────────────────────────┘        │
│                                                        │
│  트렌드 적용: [ ] 트렌드 분석 결과 반영                  │
│  주제: [_______________________________________]       │
│                                                        │
└────────────────────────────────────────────────────────┘
```

### 5.3 User Flow

```
A. 패턴 관리 Flow:
   Admin 패턴 관리 → 패턴 목록 → [미리보기] → 구조/톤/길이 확인
                                → [수정] → YAML 편집 → 저장

B. 패턴 적용 글 생성 Flow:
   Admin 글 작성 → 패턴 선택 (드롭다운 / 자동) → 주제 입력 → 글 생성
   → 적합도 점수 표시 → 확인/재생성

C. 트렌드 제안 승인 Flow:
   트렌드 분석 완료 → "새 패턴 제안" 알림 → 패턴 관리
   → 제안 패턴 확인 → [승인] → 활성 패턴으로 등록
```

### 5.4 Component List

| Component | Location | Responsibility |
|-----------|----------|----------------|
| PatternManager | frontend/src/app/admin/patterns/page.tsx | 패턴 관리 메인 페이지 |
| PatternList | frontend/src/components/PatternList.tsx | 패턴 목록 (카드형) |
| PatternPreview | frontend/src/components/PatternPreview.tsx | 패턴 구조 미리보기 |
| PatternSelector | frontend/src/components/PatternSelector.tsx | 글 작성 시 패턴 선택 드롭다운 |
| SuggestionCard | frontend/src/components/SuggestionCard.tsx | 트렌드 제안 패턴 카드 |

---

## 6. Error Handling

### 6.1 에러 코드 정의

| Code | Scenario | Handling |
|------|----------|----------|
| PATTERN_NOT_FOUND | 요청된 패턴 이름이 없음 | 에러 메시지 + 사용 가능한 패턴 목록 표시 |
| YAML_PARSE_ERROR | YAML 파일 구문 오류 | 해당 패턴 건너뛰기 + 경고 로그 |
| YAML_VALIDATION_ERROR | YAML 필수 필드 누락 | 상세 에러 메시지 (어떤 필드가 누락인지) |
| MATCH_FAILED | 자동 매칭 실패 (적합 패턴 없음) | 기존 BLOG_STYLE로 fallback |
| FITNESS_LOW | 적합도 점수 50% 미만 | 경고 + 재생성 제안 |
| TRAIN_INSUFFICIENT | 학습용 글이 min_posts 미만 | 안내 메시지 (최소 5개 필요) |
| TREND_SUGGEST_LOW_CONF | 트렌드 제안 신뢰도 < 0.5 | 제안 생략 + 로그 기록 |
| PATTERN_DIR_MISSING | patterns/ 디렉토리 없음 | 자동 생성 + 경고 메시지 |

### 6.2 Fallback 전략

```python
# 핵심 원칙: 패턴이 없거나 실패해도 기존 기능은 정상 동작

def generate_post(analysis, memo="", ..., pattern_config=None):
    system = SYSTEM_PROMPT  # 기존 기본 프롬프트

    if pattern_config:
        try:
            engine = PatternEngine()
            pattern_context = engine.build_pattern_context(pattern_config)
            system += f"\n\n{pattern_context}"
        except Exception as e:
            # 패턴 처리 실패 → 기존 방식으로 진행
            print(f"  ! 패턴 적용 실패, 기본 스타일로 진행: {sanitize_log(str(e))}")

    # ... (이하 기존 로직)
```

---

## 7. Security Considerations

- [x] YAML Injection 방지: yaml.safe_load() 사용 (yaml.load 사용 금지)
- [x] 파일명 sanitize: 사용자 입력 패턴 이름에서 위험 문자 제거
- [x] 디렉토리 트래버설 방지: patterns/ 외부 경로 접근 차단
- [x] API 키 보호: pattern_learner의 Claude API 키는 core/secrets.py 경유
- [x] 에러 로그 sanitize: core/log_sanitizer.py 적용

---

## 8. Test Plan

### 8.1 Test Scope

| Type | Target | Tool |
|------|--------|------|
| Unit Test | 패턴 로드, 매칭, 프롬프트 변환, 적합도 검증 | pytest |
| Integration Test | 패턴 → generator → 적합도 → 통계 | pytest |
| Manual Test | 5종 패턴 각각으로 실제 글 생성 + 비교 | CLI 실행 |

### 8.2 Test Cases (Key)

- [ ] Happy path: `--pattern=tutorial` → 튜토리얼 구조의 글 생성, 적합도 70%+
- [ ] 자동 매칭: "파일 변경하는 방법" 주제 → tutorial 패턴 자동 선택
- [ ] 매칭 실패 fallback: 매칭 패턴 없을 때 기존 BLOG_STYLE로 동작
- [ ] YAML 유효성: 필수 필드 누락 YAML → 적절한 에러 메시지
- [ ] 적합도 검증: 패턴과 다른 구조 글 → 낮은 적합도 점수
- [ ] 5종 패턴 비교: 동일 주제로 5개 패턴 적용 시 서로 다른 구조/톤 확인
- [ ] 트렌드 제안: get_pattern_suggestions() → suggest_from_trend() → suggested YAML 생성
- [ ] 제안 승인: approve_suggestion() → 활성 패턴으로 이동 + 목록에 표시
- [ ] 학습 (min): posts < 5 → learn_from_posts() returns None
- [ ] 새 YAML 추가: 코드 수정 없이 새 YAML 파일 추가 후 즉시 사용 가능

---

## 9. Implementation Guide

### 9.1 File Structure (최종)

```
wp-auto-blog/
├── core/
│   ├── ... (기존 11개 모듈 유지)
│   ├── trend_collector.py       # (trend-collection)
│   ├── trend_analyzer.py        # (trend-collection)
│   ├── trend_cache.py           # (trend-collection)
│   ├── pattern_library.py       # [NEW] YAML 로드 + 패턴 매칭
│   ├── pattern_engine.py        # [NEW] 프롬프트 변환 + 적합도 검증
│   ├── pattern_learner.py       # [NEW] 패턴 학습 + 트렌드 제안
│   └── generator.py             # [MOD] pattern_config 파라미터 추가
│
├── patterns/                    # [NEW] YAML 패턴 디렉토리
│   ├── tutorial.yaml            # 기본 패턴 5종
│   ├── program-intro.yaml
│   ├── comparison.yaml
│   ├── usage-guide.yaml
│   ├── update-notice.yaml
│   └── _learned/               # 자동 학습/제안 패턴
│       └── .gitkeep
│
├── data/
│   ├── publish_log.json
│   ├── pattern_stats.json       # [NEW] 패턴 사용 통계
│   └── trends/                  # (trend-collection 캐시)
│
├── main.py                      # [MOD] patterns 명령 + --pattern 옵션
│
└── frontend/
    └── src/app/
        ├── api/
        │   └── patterns/        # [NEW] 패턴 API 라우트
        │       ├── route.ts     # GET (목록)
        │       ├── [name]/
        │       │   └── route.ts # GET, PUT, DELETE
        │       ├── suggestions/
        │       │   └── route.ts # GET (제안 목록)
        │       ├── stats/
        │       │   └── route.ts # GET (통계)
        │       └── match/
        │           └── route.ts # POST (매칭 테스트)
        │
        ├── admin/
        │   └── patterns/        # [NEW] 패턴 관리 패널
        │       └── page.tsx
        │
        └── components/          # [NEW] 패턴 관련 컴포넌트
            ├── PatternSelector.tsx
            └── PatternPreview.tsx
```

### 9.2 Implementation Order

> 반드시 trend-collection Phase 1~2 완료 후 시작

#### Phase 1: 기본 패턴 YAML 정의

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 1-1 | `patterns/` | 디렉토리 생성 + _learned/ + .gitkeep | 없음 |
| 1-2 | `patterns/tutorial.yaml` | 튜토리얼 패턴 정의 | 없음 |
| 1-3 | `patterns/program-intro.yaml` | 프로그램 소개 패턴 정의 | 없음 |
| 1-4 | `patterns/comparison.yaml` | 비교 리뷰 패턴 정의 | 없음 |
| 1-5 | `patterns/usage-guide.yaml` | 사용 가이드 패턴 정의 | 없음 |
| 1-6 | `patterns/update-notice.yaml` | 업데이트 공지 패턴 정의 | 없음 |
| 1-7 | `requirements.txt` | PyYAML 추가 | 없음 |

#### Phase 2: 패턴 라이브러리

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 2-1 | `core/pattern_library.py` | PatternConfig + PatternLibrary 클래스 전체 | Phase 1, PyYAML |
| 2-2 | `core/pattern_library.py` | match_pattern() 매칭 알고리즘 | 2-1 |

#### Phase 3: 패턴 엔진 + generator 연동

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 3-1 | `core/pattern_engine.py` | build_pattern_context() | Phase 2 |
| 3-2 | `core/pattern_engine.py` | validate_fitness() | 3-1 |
| 3-3 | `core/generator.py` | pattern_config 파라미터 추가 (trend_report와 함께) | 3-1, trend-collection Phase 3 |
| 3-4 | `data/pattern_stats.json` | 통계 파일 초기화 | 없음 |

#### Phase 4: 패턴 학습 + CLI

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 4-1 | `core/pattern_learner.py` | suggest_from_trend() | trend-collection Phase 2 완료 |
| 4-2 | `core/pattern_learner.py` | learn_from_posts() | 4-1 |
| 4-3 | `core/pattern_learner.py` | approve/reject_suggestion() | 4-1 |
| 4-4 | `main.py` | `patterns` 서브커맨드 + `--pattern` 옵션 | Phase 3 |

#### Phase 5: Admin UI

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 5-1 | `frontend/src/app/api/patterns/route.ts` | 패턴 API 라우트 | Phase 3 |
| 5-2 | `frontend/src/app/admin/patterns/page.tsx` | 패턴 관리 패널 | 5-1 |
| 5-3 | `frontend/src/components/PatternSelector.tsx` | 글 작성 시 패턴 선택 | 5-1 |
| 5-4 | `frontend/src/components/PatternPreview.tsx` | 패턴 구조 미리보기 | 5-1 |

#### Phase 6: 테스트 + 검증

| Step | Task | Depends On |
|:----:|------|-----------|
| 6-1 | Unit Test: pattern_library (YAML 로드, 매칭) | Phase 2 |
| 6-2 | Unit Test: pattern_engine (프롬프트 변환, 적합도) | Phase 3 |
| 6-3 | Integration Test: 패턴 → generator → 적합도 | Phase 3 |
| 6-4 | Manual Test: 5종 패턴 각각 글 생성 + 비교 | Phase 4 |
| 6-5 | Integration Test: 트렌드 → 제안 → 승인 → 패턴 적용 | Phase 4 |

### 9.3 두 기능의 통합 Implementation 순서

```
trend-collection                  writing-pattern
━━━━━━━━━━━━━━━                  ━━━━━━━━━━━━━━━

Phase 1: 캐시 + 수집기
  ↓                              Phase 1: YAML 패턴 5종 (병렬 가능)
Phase 2: 분석 엔진                Phase 2: 패턴 라이브러리 (병렬 가능)
  ↓                                ↓
Phase 3: generator 연동 ←──────── Phase 3: 패턴 엔진 + generator 통합
  │                                  │
  │  ┌───────────────────────────────┘
  ▼  ▼
  generator.py 통합 수정
  (trend_report + pattern_config 동시 추가)
  ↓                                ↓
Phase 4: CLI + UI ←───────────── Phase 4: 학습기 + CLI
  ↓                                ↓
Phase 5: 테스트                   Phase 5: UI
                                    ↓
                                  Phase 6: 테스트
```

> **핵심**: generator.py 수정은 한 번에 수행한다. trend_report와 pattern_config 파라미터를 동시에 추가하여
> 충돌을 방지한다 (Phase 3에서 통합).

---

## 10. Coding Convention Reference

### 10.1 Naming Conventions (Python)

| Target | Rule | Example |
|--------|------|---------|
| 모듈 | snake_case | `pattern_library.py` |
| 클래스 | PascalCase | `PatternLibrary`, `PatternEngine` |
| 함수/메서드 | snake_case | `match_pattern()`, `validate_fitness()` |
| 상수 | UPPER_SNAKE_CASE | `PATTERNS_DIR`, `LEARNED_DIR` |
| YAML 키 | snake_case | `display_name`, `target_length` |

### 10.2 YAML Convention

```yaml
# 패턴 YAML 규칙:
# - 모든 키는 snake_case
# - 문자열 값은 큰따옴표로 감싸기 (특수문자 포함 시)
# - 숫자/bool은 따옴표 없이
# - 주석(#)으로 각 섹션 설명 추가
# - required 필드: name, display_name, matching, structure, tone, length
```

### 10.3 이 기능의 규칙

| Item | Convention Applied |
|------|-------------------|
| YAML 파싱 | yaml.safe_load() 필수 (보안) |
| 에러 로깅 | core/log_sanitizer.py의 sanitize_log() 사용 |
| 파일 경로 | pathlib.Path 사용 |
| 패턴 이름 | kebab-case (tutorial, program-intro, usage-guide) |
| 통계 저장 | JSON, ensure_ascii=False, indent=2 |

---

## 11. 기본 패턴 5종 상세 정의

| Pattern | Sections | Tone | Length | Priority Keywords |
|---------|----------|------|--------|-------------------|
| **tutorial** | 도입→기능→단계별 사용법→예시→마무리 | 친근, 2인칭, 이모지 보통 | 1,500~2,200자 | 방법, 단계, 설치, 가이드 |
| **program-intro** | 문제→해결책→핵심기능→장점→시작법 | 흥미유발, 2인칭, 이모지 적음 | 1,500~2,000자 | 프로그램, 소개, 추천, 무료 |
| **comparison** | 배경→비교대상→항목별비교→추천→결론 | 객관적, 3인칭, 이모지 없음 | 1,800~2,500자 | 비교, vs, 차이, 장단점 |
| **usage-guide** | 준비→설치→설정→사용→FAQ→팁 | 상세, 2인칭, 이모지 보통 | 2,000~3,000자 | 사용법, 설정, FAQ, 가이드 |
| **update-notice** | 변경사항→새기능→개선점→업데이트방법 | 간결, 1인칭, 이모지 적음 | 800~1,500자 | 업데이트, 변경, 새기능 |

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 작성 (PDCA Design Phase) | CTO Lead |
