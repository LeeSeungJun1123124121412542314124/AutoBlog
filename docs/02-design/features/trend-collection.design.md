# trend-collection Design Document

> **Summary**: 타 블로그 글 크롤링 기반 트렌드 수집/분석 시스템 상세 설계
>
> **Project**: wp-auto-blog (Trend Collection 확장)
> **Version**: 0.1.0
> **Author**: CTO Lead (PDCA Design Phase)
> **Date**: 2026-03-30
> **Status**: Draft
> **Planning Doc**: [trend-collection.plan.md](../../01-plan/features/trend-collection.plan.md)
> **Related Design**: [writing-pattern.design.md](writing-pattern.design.md) (트렌드 데이터 소비자)

### Pipeline References

| Phase | Document | Status |
|-------|----------|--------|
| Phase 1 | Schema Definition | N/A (Python CLI 확장) |
| Phase 2 | Coding Conventions | 기존 wp-auto-blog 규칙 준수 |
| Phase 3 | UI Mockup (Admin 트렌드 패널) | 이 문서 Section 5 |
| Phase 4 | API Spec (이 문서 Section 4) | ✅ |

---

## 1. Overview

### 1.1 Design Goals

1. **비파괴적 크롤링**: robots.txt 준수, Rate Limiting (1req/sec), 원문 미저장 (분석 결과만 캐싱)
2. **기존 모듈과의 자연스러운 통합**: generator.py의 system prompt에 트렌드 컨텍스트를 주입하는 방식으로, 기존 코드 최소 변경
3. **캐시 우선 전략**: 24시간 유효 캐시로 중복 크롤링 방지, 비용 절감
4. **안전한 실패 처리**: 개별 URL 크롤링 실패 시 건너뛰기, 전체 프로세스 중단 없음
5. **확장 가능한 분석**: 기본 통계 분석 + 선택적 Claude AI 분석 보강

### 1.2 Design Principles

- **단일 책임 원칙 (SRP)**: 수집(collector), 분석(analyzer), 캐시(cache) 완전 분리
- **기존 sanitizer 재사용**: 크롤링 결과의 민감정보 제거에 core/sanitizer.py 활용
- **Graceful Degradation**: trafilatura 없으면 requests + 기본 HTML 파싱으로 대체 가능
- **법적 준수**: robots.txt 파서 필수 적용, 원문 저장 금지, 출처 URL만 기록

---

## 2. Architecture

### 2.1 System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                          사용자 입력                                  │
│   [CLI] main.py research <topic>     [Admin UI] 트렌드 분석 패널      │
└────────────────┬─────────────────────────────────┬───────────────────┘
                 │                                 │
                 ▼                                 ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     trend_collector.py                                │
│                                                                      │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────┐    │
│  │ search_web()  │  │ check_robots()│  │ crawl_blog_content()  │    │
│  │ DuckDuckGo    │─▶│ robotparser   │─▶│ trafilatura           │    │
│  │ 검색 API      │  │ 차단 확인     │  │ HTML → 텍스트 추출    │    │
│  └───────────────┘  └───────────────┘  └───────────┬───────────┘    │
│                                                     │                │
│                          Rate Limiter (1req/sec)     │                │
└──────────────────────────────────────────────────────┼───────────────┘
                                                       │
                 ┌─────────────────────────────────────┘
                 ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     trend_analyzer.py                                 │
│                                                                      │
│  ┌──────────────────┐  ┌───────────────┐  ┌──────────────────┐      │
│  │ analyze_structure │  │ extract_kw()  │  │ analyze_tone()   │      │
│  │ H2/H3/단락 패턴  │  │ 빈도 기반     │  │ 문장길이/어조    │      │
│  └──────────────────┘  │ 키워드 Top10  │  │ 이모지 빈도      │      │
│                        └───────────────┘  └──────────────────┘      │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │ generate_report() → TrendReport (JSON)                       │    │
│  └──────────────────────────────────────────┬───────────────────┘    │
└─────────────────────────────────────────────┼───────────────────────┘
                                               │
                 ┌─────────────────────────────┘
                 ▼
┌──────────────────────────┐     ┌──────────────────────────────────┐
│   trend_cache.py         │     │   generator.py (수정)             │
│                          │     │                                   │
│  save_report()           │────▶│  _build_trend_context()           │
│  load_report()           │     │  → system prompt에 트렌드 주입    │
│  is_valid() (24h TTL)    │     │                                   │
│  cleanup_expired()       │     │  generate_post(..., trend=...)    │
└──────────────────────────┘     └──────────────────┬───────────────┘
                                                     │
                                                     ▼
                                          ┌──────────────────────┐
                                          │  writing-pattern     │
                                          │  (패턴 시스템 연동)   │
                                          │  → 트렌드 → 패턴 제안 │
                                          └──────────────────────┘
```

### 2.2 Data Flow

```
1. 사용자 입력 (topic)
   │
2. trend_cache.load_report(topic)
   │── 캐시 유효 → 캐시된 리포트 반환 (5단계로 이동)
   │── 캐시 없음/만료 → 계속
   │
3. trend_collector
   │── search_web(topic) → URL 목록 (10~15개)
   │── check_robots(url) → 허용된 URL만 필터
   │── crawl_blog_content(url) → 텍스트 추출 (Rate Limited)
   │
4. trend_analyzer
   │── analyze_structure(texts) → 섹션 패턴
   │── extract_keywords(texts) → 키워드 Top 10
   │── analyze_tone(texts) → 문체/어조 분석
   │── generate_report() → TrendReport JSON
   │── trend_cache.save_report(topic, report)
   │
5. 리포트 활용
   │── generator.py: system prompt에 트렌드 컨텍스트 주입
   │── writing-pattern: 트렌드로부터 패턴 제안 (별도 기능)
   │── Admin UI: 트렌드 결과 조회/비교
```

### 2.3 Dependencies

| Component | Depends On | Purpose |
|-----------|-----------|---------|
| trend_collector | trafilatura, duckduckgo-search, urllib.robotparser | 웹 검색 + 크롤링 |
| trend_collector | core/sanitizer.py | 크롤링 결과 민감정보 제거 |
| trend_analyzer | trend_collector (출력) | 수집된 텍스트를 분석 |
| trend_cache | 없음 (표준 라이브러리) | JSON 파일 기반 캐시 |
| generator.py (수정) | trend_cache, trend_analyzer | 트렌드 컨텍스트 주입 |
| writing-pattern | trend_analyzer (출력 인터페이스) | 트렌드 → 패턴 제안 연동 |

---

## 3. Data Model

### 3.1 TrendReport (핵심 데이터 구조)

```python
# core/trend_collector.py 에서 생성, trend_cache.py 에서 저장/로드

TrendReport = {
    "topic": str,                    # 검색 주제
    "collected_at": str,             # ISO 8601 타임스탬프
    "expires_at": str,               # 캐시 만료 시각 (기본 +24h)
    "search_query": str,             # 실제 사용된 검색 쿼리
    "sources": [                     # 수집된 블로그 소스 목록
        {
            "url": str,              # 블로그 URL
            "title": str,            # 글 제목
            "platform": str,         # "naver" | "tistory" | "wordpress" | "other"
            "crawled": bool,         # 크롤링 성공 여부
            "robots_allowed": bool,  # robots.txt 허용 여부
            "char_count": int,       # 본문 글자 수
        }
    ],
    "analysis": {
        "common_structure": [str],   # 공통 글 구조 패턴 (예: ["도입", "본론", "결론"])
        "avg_length": {
            "chars": int,            # 평균 글자 수
            "paragraphs": int,       # 평균 단락 수
            "sections": int,         # 평균 섹션 수
        },
        "top_keywords": [            # 빈도 기반 키워드 Top 10
            {"keyword": str, "frequency": int}
        ],
        "tone": {
            "style": str,            # "friendly" | "professional" | "casual"
            "formality": float,      # 0.0 ~ 1.0
            "emoji_usage": str,      # "none" | "minimal" | "moderate" | "heavy"
            "avg_sentence_length": float,  # 평균 문장 길이 (글자)
        },
        "common_elements": [str],    # 공통 요소 (예: ["스크린샷", "FAQ", "다운로드 링크"])
    },
    "recommendations": [str],        # 글쓰기 추천 사항
}
```

### 3.2 CrawledContent (내부 중간 데이터 - 캐시 미저장)

```python
# trend_collector 내부에서만 사용, 저장하지 않음 (원문 미보관)

CrawledContent = {
    "url": str,
    "title": str,
    "text": str,              # 추출된 텍스트 (분석 후 폐기)
    "headings": [str],        # H1~H3 헤딩 목록
    "paragraph_count": int,
    "char_count": int,
    "platform": str,
}
```

### 3.3 캐시 파일 구조

```
data/trends/
├── 파일_이름_변경_프로그램_2026-03-30.json    # TrendReport
├── 이미지_편집기_추천_2026-03-29.json
└── .cache_index.json                          # 캐시 인덱스 (빠른 조회용)
```

```python
# .cache_index.json 구조
{
    "entries": {
        "파일 이름 변경 프로그램": {
            "file": "파일_이름_변경_프로그램_2026-03-30.json",
            "collected_at": "2026-03-30T09:00:00Z",
            "expires_at": "2026-03-31T09:00:00Z",
        }
    }
}
```

---

## 4. API/Interface Design

### 4.1 Python 모듈 인터페이스

#### 4.1.1 core/trend_collector.py

```python
"""타 블로그 트렌드 수집 모듈.

웹 검색으로 관련 블로그 URL을 수집하고, robots.txt를 확인한 후
허용된 URL의 본문을 크롤링하여 텍스트를 추출한다.
"""

from dataclasses import dataclass
from typing import Optional

@dataclass
class CrawlResult:
    """크롤링 결과 (분석 후 text는 폐기)."""
    url: str
    title: str
    text: str
    headings: list[str]
    paragraph_count: int
    char_count: int
    platform: str
    success: bool
    error: Optional[str] = None

class TrendCollector:
    """트렌드 수집기.

    사용법:
        collector = TrendCollector(rate_limit=1.0)
        results = collector.collect(topic="파일 이름 변경", max_results=10)
    """

    def __init__(
        self,
        rate_limit: float = 1.0,          # 요청 간격 (초)
        max_results: int = 10,             # 검색 결과 최대 수
        timeout: int = 10,                 # HTTP 타임아웃 (초)
        platforms: list[str] | None = None,  # 플랫폼 필터 (None=전체)
    ):
        """수집기 초기화."""
        ...

    def collect(
        self,
        topic: str,
        max_results: int | None = None,
    ) -> list[CrawlResult]:
        """주제로 블로그 검색 + 크롤링 수행.

        Args:
            topic: 검색 주제/키워드
            max_results: 검색 결과 수 (None이면 초기화 시 설정값)

        Returns:
            크롤링 결과 목록 (실패한 URL도 success=False로 포함)
        """
        ...

    def search_web(self, topic: str, max_results: int = 10) -> list[dict]:
        """DuckDuckGo 검색으로 관련 블로그 URL 수집.

        Returns:
            [{"url": str, "title": str, "snippet": str}, ...]
        """
        ...

    def check_robots(self, url: str) -> bool:
        """robots.txt 크롤링 허용 여부 확인.

        Returns:
            True면 크롤링 허용, False면 차단
        """
        ...

    def crawl_blog_content(self, url: str) -> CrawlResult:
        """단일 블로그 URL에서 본문 텍스트 추출.

        trafilatura로 본문 추출 + 헤딩/단락 구조 파악.
        실패 시 CrawlResult(success=False) 반환 (예외 아님).
        """
        ...

    def detect_platform(self, url: str) -> str:
        """URL에서 블로그 플랫폼 감지.

        Returns:
            "naver" | "tistory" | "wordpress" | "velog" | "other"
        """
        ...

    def _filter_spam(self, results: list[dict]) -> list[dict]:
        """검색 결과에서 광고/스팸 필터링."""
        ...

    def _rate_limit_wait(self):
        """Rate Limiting: 마지막 요청 이후 최소 간격 대기."""
        ...
```

#### 4.1.2 core/trend_analyzer.py

```python
"""트렌드 분석 모듈.

수집된 블로그 텍스트를 분석하여 구조, 키워드, 문체 인사이트를 생성한다.
원문은 분석 후 폐기하며, 분석 결과(통계/요약)만 반환한다.
"""

from typing import Optional

class TrendAnalyzer:
    """트렌드 분석기.

    사용법:
        analyzer = TrendAnalyzer()
        report = analyzer.analyze(topic, crawl_results)
    """

    def __init__(
        self,
        ai_analysis: bool = False,     # Claude AI 분석 보강 사용 여부
        api_key: str | None = None,    # ai_analysis=True 시 필요
    ):
        ...

    def analyze(
        self,
        topic: str,
        crawl_results: list,            # TrendCollector.collect() 결과
        cache_hours: int = 24,
    ) -> dict:
        """수집 결과를 종합 분석하여 TrendReport 생성.

        Args:
            topic: 검색 주제
            crawl_results: 크롤링 결과 목록
            cache_hours: 캐시 유효 시간

        Returns:
            TrendReport (dict) - 3.1절 데이터 구조 참고
        """
        ...

    def analyze_structure(self, texts: list[dict]) -> list[str]:
        """글 구조 패턴 분석.

        H2/H3 헤딩 패턴을 분석하여 공통 구조를 추출한다.

        Returns:
            공통 구조 패턴 목록 (예: ["도입", "해결책", "사용법", "마무리"])
        """
        ...

    def extract_keywords(
        self,
        texts: list[str],
        top_n: int = 10,
    ) -> list[dict]:
        """빈도 기반 핵심 키워드 추출.

        불용어(stopwords) 제거 후 명사/복합어 빈도 계산.

        Returns:
            [{"keyword": str, "frequency": int}, ...]
        """
        ...

    def analyze_tone(self, texts: list[str]) -> dict:
        """문체/어조 분석.

        평균 문장 길이, 격식 수준, 이모지 사용 빈도 등을 계산.

        Returns:
            {"style": str, "formality": float, "emoji_usage": str,
             "avg_sentence_length": float}
        """
        ...

    def _detect_common_elements(self, texts: list[dict]) -> list[str]:
        """공통 요소 감지 (스크린샷, FAQ, 다운로드 링크 등)."""
        ...

    def _generate_recommendations(self, analysis: dict) -> list[str]:
        """분석 결과로부터 글쓰기 추천 사항 생성."""
        ...
```

#### 4.1.3 core/trend_cache.py

```python
"""트렌드 캐시 관리 모듈.

JSON 파일 기반 캐시. 기본 24시간 유효.
data/trends/ 디렉토리에 {topic}_{date}.json 형태로 저장.
"""

from pathlib import Path
from typing import Optional

# 기본 캐시 디렉토리
CACHE_DIR = Path("data/trends")
# 기본 캐시 유효 시간 (시간)
DEFAULT_TTL_HOURS = 24

class TrendCache:
    """트렌드 캐시 매니저.

    사용법:
        cache = TrendCache()
        report = cache.load(topic)
        if report is None:
            # 새로 수집 후...
            cache.save(topic, new_report)
    """

    def __init__(
        self,
        cache_dir: Path | str = CACHE_DIR,
        ttl_hours: int = DEFAULT_TTL_HOURS,
    ):
        ...

    def save(self, topic: str, report: dict) -> Path:
        """트렌드 리포트를 캐시에 저장.

        Returns:
            저장된 파일 경로
        """
        ...

    def load(self, topic: str) -> Optional[dict]:
        """캐시에서 유효한 트렌드 리포트 로드.

        캐시 파일이 없거나 만료되었으면 None 반환.
        """
        ...

    def is_valid(self, topic: str) -> bool:
        """해당 주제의 캐시가 유효한지 확인."""
        ...

    def invalidate(self, topic: str) -> bool:
        """특정 주제의 캐시를 무효화 (삭제)."""
        ...

    def cleanup_expired(self) -> int:
        """만료된 캐시 파일 전체 삭제.

        Returns:
            삭제된 파일 수
        """
        ...

    def list_cached(self) -> list[dict]:
        """캐시된 주제 목록 반환.

        Returns:
            [{"topic": str, "collected_at": str, "expires_at": str, "valid": bool}, ...]
        """
        ...

    def _topic_to_filename(self, topic: str) -> str:
        """주제를 안전한 파일명으로 변환."""
        ...

    def _update_index(self):
        """캐시 인덱스 파일 업데이트."""
        ...
```

#### 4.1.4 generator.py 변경사항

```python
# 기존 generator.py에 추가되는 부분

def _build_trend_context(trend_report: dict) -> str:
    """트렌드 리포트를 system prompt 삽입용 컨텍스트로 변환.

    트렌드 분석 결과를 Claude가 참고할 수 있도록 요약 텍스트를 생성한다.
    SYSTEM_PROMPT에 append 방식으로 추가된다.

    Args:
        trend_report: TrendReport dict

    Returns:
        system prompt에 추가할 트렌드 컨텍스트 문자열

    Example output:
        '''
        [트렌드 분석 결과 참고]
        - 비슷한 주제 글 5개 분석 결과:
        - 인기 글 구조: 도입 → 기능소개 → 사용법 → 마무리
        - 핵심 키워드: 일괄 변경, 파일명, 무료
        - 평균 글 길이: 2,500자
        - 톤: 친근한 말투, 2인칭
        - 추천: 스크린샷 포함, 단계별 가이드 형식
        '''
    """
    ...

def generate_post(
    analysis: dict,
    memo: str = "",
    api_key: str = None,
    style: dict = None,
    trend_report: dict = None,    # [NEW] 트렌드 리포트 (선택)
    pattern_config: dict = None,  # [NEW] 패턴 설정 (writing-pattern 연동용)
) -> dict:
    """기존 함수에 trend_report, pattern_config 파라미터 추가.

    trend_report가 주어지면 _build_trend_context()로 변환하여
    system prompt에 추가한다.
    """
    ...
```

### 4.2 CLI 명령어

```bash
# 트렌드 수집 + 분석
python main.py research "파일 이름 변경 프로그램"

# 플랫폼 필터
python main.py research "이미지 편집" --platforms naver,tistory

# 캐시 재사용 강제
python main.py research "파일 이름 변경 프로그램" --cache

# AI 분석 보강
python main.py research "파일 이름 변경 프로그램" --ai-analysis

# 트렌드 캐시 조회
python main.py research --list

# 트렌드 캐시 정리
python main.py research --cleanup

# 트렌드 반영 글 생성 (scan + research 통합)
python main.py scan <project-path> --with-trend "파일 이름 변경"

# 트렌드 반영 글 생성 (memo + research 통합)
python main.py memo <program-name> --with-trend "파일 이름 변경"
```

### 4.3 Admin UI API 엔드포인트

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/trends | 캐시된 트렌드 목록 조회 | - |
| GET | /api/trends/[topic] | 특정 주제 트렌드 리포트 조회 | - |
| POST | /api/trends/analyze | 새 트렌드 분석 요청 (비동기) | - |
| DELETE | /api/trends/[topic] | 특정 트렌드 캐시 삭제 | - |

#### GET /api/trends

```json
// Response 200
{
  "trends": [
    {
      "topic": "파일 이름 변경 프로그램",
      "collected_at": "2026-03-30T09:00:00Z",
      "expires_at": "2026-03-31T09:00:00Z",
      "source_count": 5,
      "valid": true
    }
  ]
}
```

#### POST /api/trends/analyze

```json
// Request
{
  "topic": "이미지 편집기 추천",
  "platforms": ["naver", "tistory"],
  "ai_analysis": false
}

// Response 202 (Accepted - 비동기 처리)
{
  "status": "analyzing",
  "topic": "이미지 편집기 추천",
  "estimated_seconds": 30
}
```

### 4.4 writing-pattern 연동 인터페이스

trend-collection이 writing-pattern에 제공하는 인터페이스:

```python
# trend_analyzer.py에 추가

def get_pattern_suggestions(self, report: dict) -> dict:
    """트렌드 리포트로부터 패턴 제안 데이터를 추출.

    writing-pattern 모듈이 소비하는 표준화된 인터페이스.

    Args:
        report: TrendReport dict

    Returns:
        {
            "suggested_structure": ["도입", "기능소개", "사용법", "마무리"],
            "suggested_tone": {
                "style": "friendly",
                "formality": 0.3,
                "person": "2nd",
            },
            "suggested_keywords": ["무료", "일괄 변경", "파일명"],
            "suggested_length": {"min": 1500, "max": 2500, "target": 2000},
            "source_topic": "파일 이름 변경 프로그램",
            "confidence": 0.85,  # 제안 신뢰도 (분석된 글 수 기반)
        }
    """
    ...
```

---

## 5. UI/UX Design

### 5.1 Admin 트렌드 패널 레이아웃

```
┌────────────────────────────────────────────────────────┐
│  Admin > 트렌드 분석                                    │
├────────────────────────────────────────────────────────┤
│                                                        │
│  [ 주제 입력 _______________________ ] [분석 시작]       │
│  [ ] 네이버  [ ] 티스토리  [ ] AI 분석 보강              │
│                                                        │
├────────────────────────────────────────────────────────┤
│                                                        │
│  최근 트렌드 분석 결과                                   │
│  ┌──────────────────────────────────────────────────┐  │
│  │ "파일 이름 변경 프로그램"     2026-03-30 09:00    │  │
│  │  소스: 5개  |  유효: 23시간 남음                  │  │
│  │  [상세보기] [삭제] [글 생성에 적용]               │  │
│  ├──────────────────────────────────────────────────┤  │
│  │ "이미지 편집기 추천"          2026-03-29 15:00    │  │
│  │  소스: 4개  |  만료됨                            │  │
│  │  [재분석] [삭제]                                 │  │
│  └──────────────────────────────────────────────────┘  │
│                                                        │
├────────────────────────────────────────────────────────┤
│  상세보기 (확장 시)                                     │
│  ┌────────────────────────────────────────────────────┐│
│  │ 글 구조 패턴:  도입 → 기능소개 → 사용법 → 마무리  ││
│  │ 평균 길이: 2,500자 / 8단락 / 4섹션               ││
│  │                                                    ││
│  │ Top 키워드:  일괄 변경(8) 파일명(6) 무료(4)       ││
│  │ 톤:  친근 / 격식 0.3 / 이모지 보통               ││
│  │                                                    ││
│  │ 추천:                                              ││
│  │  - 문제-해결-사용법 구조 사용                      ││
│  │  - 스크린샷 포함 추천                             ││
│  │  - '무료' 키워드 강조                              ││
│  └────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────┘
```

### 5.2 User Flow

```
Admin 트렌드 패널 → 주제 입력 → [분석 시작]
    → 로딩 (최대 30초) → 결과 표시
    → [글 생성에 적용] → 글 작성 페이지로 트렌드 전달
```

### 5.3 Component List

| Component | Location | Responsibility |
|-----------|----------|----------------|
| TrendPanel | frontend/src/app/admin/trends/page.tsx | 트렌드 분석 메인 페이지 |
| TrendForm | frontend/src/components/TrendForm.tsx | 주제 입력 + 옵션 폼 |
| TrendCard | frontend/src/components/TrendCard.tsx | 트렌드 결과 카드 |
| TrendDetail | frontend/src/components/TrendDetail.tsx | 상세 결과 (확장 패널) |

---

## 6. Error Handling

### 6.1 에러 코드 정의

| Code | Scenario | Handling |
|------|----------|----------|
| SEARCH_FAILED | DuckDuckGo 검색 실패/타임아웃 | 재시도 1회 → 실패 시 빈 결과로 진행 |
| ROBOTS_BLOCKED | robots.txt에 의해 차단 | 해당 URL 건너뛰기, 로그 기록 |
| CRAWL_TIMEOUT | 크롤링 타임아웃 (10초) | 해당 URL 건너뛰기, CrawlResult(success=False) |
| CRAWL_ERROR | HTTP 4xx/5xx, 파싱 실패 | 해당 URL 건너뛰기, 에러 메시지 기록 |
| CACHE_CORRUPTED | 캐시 JSON 파싱 실패 | 손상된 캐시 삭제 후 새로 수집 |
| INSUFFICIENT_DATA | 크롤링 성공 글이 2개 미만 | 경고 출력 + 가용 데이터로 분석 진행 |
| RATE_LIMIT_EXCEEDED | 외부 API 속도 제한 초과 | 대기 후 재시도 |

### 6.2 에러 처리 전략

```python
# 핵심 원칙: 개별 실패는 전체 프로세스를 중단시키지 않음

class TrendCollector:
    def collect(self, topic, max_results=10):
        results = []
        urls = self.search_web(topic, max_results)

        for url_info in urls:
            try:
                if not self.check_robots(url_info["url"]):
                    results.append(CrawlResult(
                        url=url_info["url"], success=False,
                        error="robots.txt blocked"
                    ))
                    continue

                self._rate_limit_wait()
                result = self.crawl_blog_content(url_info["url"])
                results.append(result)

            except Exception as e:
                # 개별 URL 실패 → 건너뛰기
                results.append(CrawlResult(
                    url=url_info["url"], success=False,
                    error=sanitize_log(str(e))
                ))

        success_count = sum(1 for r in results if r.success)
        if success_count < 2:
            print(f"  ! 크롤링 성공 {success_count}건 (최소 2건 권장)")

        return results
```

---

## 7. Security Considerations

- [x] robots.txt 준수: urllib.robotparser 필수 적용
- [x] Rate Limiting: 요청 간격 1초 이상 (configurable)
- [x] 원문 미저장: 분석 결과(통계/요약)만 캐시, 본문 텍스트는 분석 후 폐기
- [x] 민감정보 제거: 크롤링 텍스트에 core/sanitizer.py 적용
- [x] 에러 로그 sanitize: core/log_sanitizer.py로 로그 정리
- [x] User-Agent 명시: 크롤러 식별 가능한 User-Agent 설정
- [x] 출처 URL만 기록: 저작권 보호를 위해 원문 내용 미보관

---

## 8. Test Plan

### 8.1 Test Scope

| Type | Target | Tool |
|------|--------|------|
| Unit Test | 각 모듈 함수 단위 | pytest |
| Integration Test | 수집 → 분석 → 캐시 → generator 연동 | pytest |
| Manual Test | 실제 웹 검색 + 크롤링 동작 확인 | CLI 실행 |

### 8.2 Test Cases (Key)

- [ ] Happy path: `research "파일 이름 변경"` → 5개 이상 수집 + 리포트 JSON 생성
- [ ] robots.txt 차단: 차단된 URL 포함 시 정상 건너뛰기
- [ ] 캐시 히트: 동일 주제 재실행 시 캐시 반환 (크롤링 미수행)
- [ ] 캐시 만료: 24시간 경과 후 재수집
- [ ] 크롤링 실패: 404/500 URL 포함 시 건너뛰고 나머지 진행
- [ ] 빈 결과: 검색 결과 0건 시 적절한 에러 메시지
- [ ] Rate Limiting: 10개 URL 크롤링 시 최소 10초 소요 확인
- [ ] generator 연동: trend_report 전달 시 system prompt에 컨텍스트 포함 확인
- [ ] 플랫폼 필터: `--platforms naver` 시 네이버 블로그만 크롤링
- [ ] 스팸 필터: 광고성 검색 결과 제외 확인

---

## 9. Implementation Guide

### 9.1 File Structure (최종)

```
wp-auto-blog/
├── core/
│   ├── ... (기존 11개 모듈 유지)
│   ├── trend_collector.py       # [NEW] 웹 검색 + robots.txt + 크롤링
│   ├── trend_analyzer.py        # [NEW] 구조/키워드/문체 분석 + 패턴 제안
│   ├── trend_cache.py           # [NEW] JSON 캐시 관리
│   └── generator.py             # [MOD] trend_report 파라미터 추가
│
├── data/
│   ├── publish_log.json
│   └── trends/                  # [NEW] 트렌드 캐시 디렉토리
│       ├── {topic}_{date}.json
│       └── .cache_index.json
│
├── main.py                      # [MOD] research 명령 추가
│
└── frontend/
    └── src/app/
        ├── api/
        │   └── trends/          # [NEW] 트렌드 API 라우트
        │       ├── route.ts     # GET (목록), POST (분석 요청)
        │       └── [topic]/
        │           └── route.ts # GET (상세), DELETE (삭제)
        │
        └── admin/
            └── trends/          # [NEW] 트렌드 분석 패널
                └── page.tsx
```

### 9.2 Implementation Order

#### Phase 1: 핵심 수집 인프라 (trend_cache + trend_collector)

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 1-1 | `core/trend_cache.py` | TrendCache 클래스 전체 구현 | 없음 |
| 1-2 | `data/trends/` | 디렉토리 생성, .gitkeep | 없음 |
| 1-3 | `core/trend_collector.py` | TrendCollector 클래스 구현 (search, robots, crawl) | trafilatura, duckduckgo-search 설치 |
| 1-4 | `requirements.txt` | trafilatura, duckduckgo-search 추가 | 없음 |

#### Phase 2: 분석 엔진 (trend_analyzer)

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 2-1 | `core/trend_analyzer.py` | TrendAnalyzer 클래스 (구조/키워드/문체 분석) | Phase 1 완료 |
| 2-2 | `core/trend_analyzer.py` | generate_report() + get_pattern_suggestions() | 2-1 |

#### Phase 3: generator 연동 + CLI

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 3-1 | `core/generator.py` | _build_trend_context() 추가 | Phase 2 완료 |
| 3-2 | `core/generator.py` | generate_post()에 trend_report 파라미터 추가 | 3-1 |
| 3-3 | `main.py` | `research` 서브커맨드 + `--with-trend` 옵션 추가 | 3-2 |

#### Phase 4: Admin UI 연동

| Step | File | Task | Depends On |
|:----:|------|------|-----------|
| 4-1 | `frontend/src/app/api/trends/route.ts` | GET/POST API 라우트 | Phase 3 완료 |
| 4-2 | `frontend/src/app/api/trends/[topic]/route.ts` | GET/DELETE API 라우트 | 4-1 |
| 4-3 | `frontend/src/app/admin/trends/page.tsx` | 트렌드 분석 패널 UI | 4-1, 4-2 |

#### Phase 5: 테스트 + 검증

| Step | Task | Depends On |
|:----:|------|-----------|
| 5-1 | Unit Test: trend_cache, trend_collector (mocked) | Phase 1 |
| 5-2 | Unit Test: trend_analyzer (mocked inputs) | Phase 2 |
| 5-3 | Integration Test: 수집 → 분석 → 캐시 → generator | Phase 3 |
| 5-4 | Manual Test: 실제 웹 크롤링 동작 확인 | Phase 3 |

---

## 10. Coding Convention Reference

### 10.1 Naming Conventions (Python)

| Target | Rule | Example |
|--------|------|---------|
| 모듈 | snake_case | `trend_collector.py` |
| 클래스 | PascalCase | `TrendCollector`, `TrendCache` |
| 함수/메서드 | snake_case | `search_web()`, `analyze_structure()` |
| 상수 | UPPER_SNAKE_CASE | `DEFAULT_TTL_HOURS`, `CACHE_DIR` |
| dataclass | PascalCase | `CrawlResult` |

### 10.2 Import 규칙

```python
# 1. 표준 라이브러리
import json
import time
from pathlib import Path
from urllib.robotparser import RobotFileParser

# 2. 외부 패키지
import trafilatura
from duckduckgo_search import DDGS

# 3. 내부 모듈
from core.sanitizer import mask_all
from core.log_sanitizer import sanitize_log
from core.trend_cache import TrendCache
```

### 10.3 이 기능의 규칙

| Item | Convention Applied |
|------|-------------------|
| 에러 로깅 | core/log_sanitizer.py의 sanitize_log() 사용 |
| 민감정보 | core/sanitizer.py의 mask_all() 적용 |
| 파일 경로 | pathlib.Path 사용 (os.path 지양) |
| HTTP 요청 | requests 라이브러리 (이미 설치됨) |
| JSON 직렬화 | json 표준 라이브러리, ensure_ascii=False |

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-30 | 초안 작성 (PDCA Design Phase) | CTO Lead |
