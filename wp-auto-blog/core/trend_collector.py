"""타 블로그 트렌드 수집 모듈.

웹 검색으로 관련 블로그 URL을 수집하고, robots.txt를 확인한 후
허용된 URL의 본문을 크롤링하여 텍스트를 추출한다.

robots.txt 준수 + Rate Limiting (1req/sec) 필수.
원문 텍스트는 분석 후 폐기하며, 저장하지 않는다.
"""

import time
import re
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

from core.log_sanitizer import sanitize_log

# 스팸/광고 도메인 필터
_SPAM_DOMAINS = [
    "ad.", "ads.", "coupang.com", "link.coupang",
    "smartstore.naver.com", "shopping.naver.com",
]

_USER_AGENT = "wp-auto-blog-trend/1.0 (research-only)"


@dataclass
class CrawlResult:
    """크롤링 결과."""
    url: str
    title: str
    text: str
    headings: list[str] = field(default_factory=list)
    paragraph_count: int = 0
    char_count: int = 0
    platform: str = "other"
    success: bool = True
    error: Optional[str] = None


class TrendCollector:
    """트렌드 수집기.

    사용법:
        collector = TrendCollector(rate_limit=1.0)
        results = collector.collect(topic="파일 이름 변경", max_results=10)
    """

    def __init__(
        self,
        rate_limit: float = 1.0,
        max_results: int = 10,
        timeout: int = 10,
        platforms: list[str] | None = None,
    ):
        self.rate_limit = rate_limit
        self.max_results = max_results
        self.timeout = timeout
        self.platforms = platforms
        self._last_request_time = 0.0

    def collect(
        self,
        topic: str,
        max_results: int | None = None,
    ) -> list[CrawlResult]:
        """주제로 블로그 검색 + 크롤링 수행."""
        limit = max_results or self.max_results
        results = []

        # 1. 웹 검색
        print(f"  🔍 '{topic}' 관련 블로그 검색 중...")
        search_results = self.search_web(topic, limit)
        search_results = self._filter_spam(search_results)

        if not search_results:
            print("  ⚠ 검색 결과가 없습니다.")
            return results

        print(f"  → {len(search_results)}개 URL 발견")

        # 2. 각 URL 크롤링
        for i, item in enumerate(search_results):
            url = item["url"]
            title = item.get("title", "")

            # robots.txt 확인
            if not self.check_robots(url):
                print(f"  🚫 [{i+1}] robots.txt 차단: {url[:60]}...")
                results.append(CrawlResult(
                    url=url, title=title, text="",
                    platform=self.detect_platform(url),
                    success=False, error="robots.txt blocked",
                ))
                continue

            # 크롤링
            result = self.crawl_blog_content(url, title)
            results.append(result)

            status = "✓" if result.success else "✗"
            print(f"  {status} [{i+1}] {result.title[:40]}... ({result.char_count}자)")

        success_count = sum(1 for r in results if r.success)
        print(f"  📊 크롤링 완료: {success_count}/{len(results)} 성공")

        return results

    def search_web(self, topic: str, max_results: int = 10) -> list[dict]:
        """DuckDuckGo 검색으로 관련 블로그 URL 수집."""
        try:
            from ddgs import DDGS
        except ImportError:
            try:
                from duckduckgo_search import DDGS
            except ImportError:
                print("  ⚠ ddgs 패키지가 필요합니다: pip install ddgs")
                return []

        query = f"{topic} 블로그"
        if self.platforms:
            platform_map = {
                "naver": "site:blog.naver.com",
                "tistory": "site:tistory.com",
            }
            site_filter = " OR ".join(
                platform_map.get(p, "") for p in self.platforms if p in platform_map
            )
            if site_filter:
                query = f"{topic} ({site_filter})"

        self._rate_limit_wait()

        try:
            with DDGS() as ddgs:
                results = list(ddgs.text(
                    query,
                    region="kr-kr",
                    max_results=max_results,
                ))
            return [
                {"url": r["href"], "title": r["title"], "snippet": r.get("body", "")}
                for r in results
            ]
        except Exception as e:
            print(f"  ⚠ 검색 오류: {sanitize_log(str(e))}")
            return []

    def check_robots(self, url: str) -> bool:
        """robots.txt 크롤링 허용 여부 확인."""
        try:
            parsed = urlparse(url)
            robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"

            rp = RobotFileParser()
            rp.set_url(robots_url)
            self._rate_limit_wait()
            rp.read()

            return rp.can_fetch(_USER_AGENT, url)
        except Exception:
            # robots.txt 읽기 실패 시 보수적으로 허용
            return True

    def crawl_blog_content(self, url: str, title: str = "") -> CrawlResult:
        """단일 블로그 URL에서 본문 텍스트 추출."""
        platform = self.detect_platform(url)

        self._rate_limit_wait()

        try:
            import trafilatura

            downloaded = trafilatura.fetch_url(url)
            if not downloaded:
                return CrawlResult(
                    url=url, title=title, text="",
                    platform=platform, success=False,
                    error="fetch failed",
                )

            text = trafilatura.extract(
                downloaded,
                include_comments=False,
                include_tables=False,
            )

            if not text or len(text) < 100:
                return CrawlResult(
                    url=url, title=title, text="",
                    platform=platform, success=False,
                    error="insufficient content",
                )

            # 민감정보 제거
            from core.sanitizer import mask_regex
            text, _ = mask_regex(text)

            # 헤딩 추출
            headings = self._extract_headings(downloaded)

            # 제목 추출 (trafilatura에서)
            metadata = trafilatura.extract_metadata(downloaded)
            if metadata and metadata.title:
                title = title or metadata.title

            paragraphs = [p for p in text.split("\n\n") if p.strip()]

            return CrawlResult(
                url=url,
                title=title,
                text=text,
                headings=headings,
                paragraph_count=len(paragraphs),
                char_count=len(text.replace(" ", "").replace("\n", "")),
                platform=platform,
                success=True,
            )

        except ImportError:
            print("  ⚠ trafilatura 패키지가 필요합니다: pip install trafilatura")
            return CrawlResult(
                url=url, title=title, text="",
                platform=platform, success=False,
                error="trafilatura not installed",
            )
        except Exception as e:
            return CrawlResult(
                url=url, title=title, text="",
                platform=platform, success=False,
                error=sanitize_log(str(e)),
            )

    def detect_platform(self, url: str) -> str:
        """URL에서 블로그 플랫폼 감지."""
        url_lower = url.lower()
        if "blog.naver.com" in url_lower or "m.blog.naver.com" in url_lower:
            return "naver"
        elif "tistory.com" in url_lower:
            return "tistory"
        elif "velog.io" in url_lower:
            return "velog"
        elif "wordpress" in url_lower or "wp-content" in url_lower:
            return "wordpress"
        elif "brunch.co.kr" in url_lower:
            return "brunch"
        return "other"

    def _filter_spam(self, results: list[dict]) -> list[dict]:
        """검색 결과에서 광고/스팸 필터링."""
        filtered = []
        for r in results:
            url = r.get("url", "")
            is_spam = any(domain in url.lower() for domain in _SPAM_DOMAINS)
            if not is_spam:
                filtered.append(r)
        return filtered

    def _extract_headings(self, html: str) -> list[str]:
        """HTML에서 H1~H3 헤딩 추출."""
        headings = []
        pattern = re.compile(r"<h([1-3])[^>]*>(.*?)</h\1>", re.IGNORECASE | re.DOTALL)
        for match in pattern.finditer(html):
            text = re.sub(r"<[^>]+>", "", match.group(2)).strip()
            if text:
                headings.append(text)
        return headings

    def _rate_limit_wait(self):
        """Rate Limiting: 마지막 요청 이후 최소 간격 대기."""
        now = time.time()
        elapsed = now - self._last_request_time
        if elapsed < self.rate_limit:
            time.sleep(self.rate_limit - elapsed)
        self._last_request_time = time.time()
