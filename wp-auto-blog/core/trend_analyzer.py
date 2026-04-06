"""트렌드 분석 모듈.

수집된 블로그 텍스트를 분석하여 구조, 키워드, 문체 인사이트를 생성한다.
원문은 분석 후 폐기하며, 분석 결과(통계/요약)만 반환한다.
"""

import re
from collections import Counter
from datetime import datetime, timezone, timedelta

# 한국어 불용어 (기본)
_STOPWORDS = {
    "이", "그", "저", "것", "수", "등", "및", "더", "또", "위",
    "때", "중", "후", "전", "내", "외", "간", "말", "분", "점",
    "의", "에", "를", "을", "는", "은", "가", "이", "와", "과",
    "도", "로", "으로", "에서", "까지", "부터", "보다", "처럼",
    "하다", "있다", "되다", "없다", "않다", "같다", "대한",
    "합니다", "입니다", "습니다", "있습니다", "됩니다",
    "그리고", "하지만", "그런데", "그래서", "때문에",
    "있는", "하는", "되는", "않는", "같은", "이런", "그런",
}

# 이모지 패턴
_EMOJI_PATTERN = re.compile(
    "[\U0001F600-\U0001F64F"
    "\U0001F300-\U0001F5FF"
    "\U0001F680-\U0001F6FF"
    "\U0001F1E0-\U0001F1FF"
    "\U00002702-\U000027B0"
    "\U0000FE00-\U0000FE0F"
    "\U0001F900-\U0001F9FF"
    "\U0001FA00-\U0001FA6F]+",
    flags=re.UNICODE,
)


class TrendAnalyzer:
    """트렌드 분석기."""

    def __init__(self, ai_analysis: bool = False, api_key: str | None = None):
        self.ai_analysis = ai_analysis
        self.api_key = api_key

    def analyze(
        self,
        topic: str,
        crawl_results: list,
        cache_hours: int = 24,
    ) -> dict:
        """수집 결과를 종합 분석하여 TrendReport 생성."""
        successful = [r for r in crawl_results if r.success and r.text]

        if not successful:
            return self._empty_report(topic, crawl_results, cache_hours)

        texts = [r.text for r in successful]
        text_with_headings = [
            {"text": r.text, "headings": r.headings}
            for r in successful
        ]

        # 분석 실행
        structure = self.analyze_structure(text_with_headings)
        keywords = self.extract_keywords(texts)
        tone = self.analyze_tone(texts)
        common_elements = self._detect_common_elements(text_with_headings)

        # 평균 길이 계산
        char_counts = [r.char_count for r in successful]
        paragraph_counts = [r.paragraph_count for r in successful]
        section_counts = [len(r.headings) for r in successful]

        avg_length = {
            "chars": round(sum(char_counts) / len(char_counts)),
            "paragraphs": round(sum(paragraph_counts) / len(paragraph_counts)),
            "sections": round(sum(section_counts) / max(len(section_counts), 1)),
        }

        analysis = {
            "common_structure": structure,
            "avg_length": avg_length,
            "top_keywords": keywords,
            "tone": tone,
            "common_elements": common_elements,
        }

        # AI 분석 보강
        ai_insights = None
        if self.ai_analysis and self.api_key and successful:
            ai_insights = self._ai_enhance(topic, successful, analysis)
            if ai_insights:
                # AI 결과로 기존 분석 보강
                if ai_insights.get("structure"):
                    analysis["common_structure"] = ai_insights["structure"]
                if ai_insights.get("keywords"):
                    # AI 키워드를 기존에 병합 (중복 제거)
                    existing_kw = {kw["keyword"] for kw in analysis["top_keywords"]}
                    for kw in ai_insights["keywords"]:
                        if kw not in existing_kw:
                            analysis["top_keywords"].append({"keyword": kw, "frequency": 0})
                if ai_insights.get("tone"):
                    analysis["tone"].update(ai_insights["tone"])
                analysis["ai_enhanced"] = True
                analysis["ai_insights"] = ai_insights.get("summary", "")

        recommendations = self._generate_recommendations(analysis)

        now = datetime.now(timezone.utc)
        report = {
            "topic": topic,
            "collected_at": now.isoformat(),
            "expires_at": (now + timedelta(hours=cache_hours)).isoformat(),
            "search_query": f"{topic} 블로그",
            "sources": [
                {
                    "url": r.url,
                    "title": r.title,
                    "platform": r.platform,
                    "crawled": r.success,
                    "robots_allowed": r.error != "robots.txt blocked",
                    "char_count": r.char_count,
                }
                for r in crawl_results
            ],
            "analysis": analysis,
            "recommendations": recommendations,
        }

        return report

    def analyze_structure(self, texts: list[dict]) -> list[str]:
        """글 구조 패턴 분석."""
        all_headings = []
        for item in texts:
            headings = item.get("headings", [])
            if headings:
                all_headings.append(headings)

        if not all_headings:
            return self._infer_structure_from_text(texts)

        # 헤딩 패턴 빈도 분석
        heading_counter = Counter()
        for headings in all_headings:
            for h in headings:
                normalized = self._normalize_heading(h)
                if normalized:
                    heading_counter[normalized] += 1

        # 빈도 상위 항목 = 공통 구조
        total = len(all_headings)
        common = [
            h for h, count in heading_counter.most_common(10)
            if count >= max(total * 0.3, 1)
        ]

        if not common:
            return ["도입", "본론", "결론"]

        return common[:7]

    def extract_keywords(self, texts: list[str], top_n: int = 10) -> list[dict]:
        """빈도 기반 핵심 키워드 추출."""
        word_counter = Counter()

        for text in texts:
            words = self._tokenize(text)
            for word in words:
                if word not in _STOPWORDS and len(word) >= 2:
                    word_counter[word] += 1

        return [
            {"keyword": word, "frequency": count}
            for word, count in word_counter.most_common(top_n)
        ]

    def analyze_tone(self, texts: list[str]) -> dict:
        """문체/어조 분석."""
        all_sentences = []
        emoji_count = 0
        formal_count = 0
        informal_count = 0

        for text in texts:
            sentences = re.split(r'[.!?。]\s*', text)
            sentences = [s.strip() for s in sentences if len(s.strip()) > 5]
            all_sentences.extend(sentences)

            emoji_count += len(_EMOJI_PATTERN.findall(text))

            # 격식체 vs 비격식체 판단
            formal_count += len(re.findall(r'(?:습니다|입니다|됩니다|겠습니다)', text))
            informal_count += len(re.findall(r'(?:해요|에요|죠|거든요|네요|세요)', text))

        avg_sentence_length = 0.0
        if all_sentences:
            lengths = [len(s.replace(" ", "")) for s in all_sentences]
            avg_sentence_length = round(sum(lengths) / len(lengths), 1)

        # 격식도 (0.0 ~ 1.0)
        total_markers = formal_count + informal_count
        formality = 0.5
        if total_markers > 0:
            formality = round(formal_count / total_markers, 2)

        # 스타일 결정
        if formality > 0.7:
            style = "professional"
        elif formality < 0.3:
            style = "casual"
        else:
            style = "friendly"

        # 이모지 사용 빈도
        total_chars = sum(len(t) for t in texts)
        emoji_ratio = emoji_count / max(total_chars, 1) * 1000
        if emoji_ratio == 0:
            emoji_usage = "none"
        elif emoji_ratio < 1:
            emoji_usage = "minimal"
        elif emoji_ratio < 5:
            emoji_usage = "moderate"
        else:
            emoji_usage = "heavy"

        return {
            "style": style,
            "formality": formality,
            "emoji_usage": emoji_usage,
            "avg_sentence_length": avg_sentence_length,
        }

    def get_pattern_suggestions(self, report: dict) -> dict:
        """트렌드 리포트로부터 글쓰기 패턴 제안 데이터 생성.

        writing-pattern 모듈의 pattern_learner.suggest_from_trend()에서 소비.
        """
        analysis = report.get("analysis", {})

        return {
            "suggested_structure": analysis.get("common_structure", []),
            "suggested_tone": analysis.get("tone", {}),
            "suggested_keywords": [
                kw["keyword"] for kw in analysis.get("top_keywords", [])[:5]
            ],
            "suggested_length": analysis.get("avg_length", {}),
            "source_topic": report.get("topic", ""),
            "confidence": self._calc_confidence(report),
        }

    def _detect_common_elements(self, texts: list[dict]) -> list[str]:
        """공통 요소 감지."""
        elements = Counter()

        for item in texts:
            text = item.get("text", "")
            text_lower = text.lower()

            if any(w in text_lower for w in ["다운로드", "download", "설치"]):
                elements["다운로드/설치 안내"] += 1
            if any(w in text_lower for w in ["스크린샷", "캡처", "화면"]):
                elements["스크린샷/이미지"] += 1
            if any(w in text_lower for w in ["faq", "자주 묻는", "질문"]):
                elements["FAQ 섹션"] += 1
            if re.search(r'(?:1\.|첫째|step\s*1)', text_lower):
                elements["단계별 가이드"] += 1
            if any(w in text_lower for w in ["장점", "단점", "비교"]):
                elements["장단점 비교"] += 1
            if any(w in text_lower for w in ["무료", "free", "공짜"]):
                elements["무료 강조"] += 1
            if any(w in text_lower for w in ["주의", "경고", "조심", "팁"]):
                elements["주의사항/팁"] += 1

        total = len(texts)
        return [
            elem for elem, count in elements.most_common()
            if count >= max(total * 0.3, 1)
        ]

    def _generate_recommendations(self, analysis: dict) -> list[str]:
        """분석 결과로부터 글쓰기 추천 사항 생성."""
        recs = []

        structure = analysis.get("common_structure", [])
        if structure:
            recs.append(f"대부분 '{' → '.join(structure[:4])}' 구조를 사용")

        avg = analysis.get("avg_length", {})
        if avg.get("chars"):
            recs.append(f"평균 {avg['chars']:,}자 내외")

        tone = analysis.get("tone", {})
        style_map = {
            "friendly": "친근한 말투",
            "professional": "전문적인 말투",
            "casual": "캐주얼한 말투",
        }
        if tone.get("style"):
            recs.append(f"{style_map.get(tone['style'], tone['style'])} 사용 추천")

        keywords = analysis.get("top_keywords", [])
        if keywords:
            top3 = [kw["keyword"] for kw in keywords[:3]]
            recs.append(f"핵심 키워드: {', '.join(top3)}")

        elements = analysis.get("common_elements", [])
        if elements:
            recs.append(f"공통 요소: {', '.join(elements[:3])}")

        return recs

    def _normalize_heading(self, heading: str) -> str:
        """헤딩 텍스트 정규화."""
        h = heading.strip()
        h = re.sub(r'^\d+[.)]\s*', '', h)
        h = re.sub(r'[#*_]', '', h)
        return h.strip()[:30]

    def _infer_structure_from_text(self, texts: list[dict]) -> list[str]:
        """헤딩이 없는 경우 텍스트에서 구조 추론."""
        return ["도입", "본론", "결론"]

    def _tokenize(self, text: str) -> list[str]:
        """간단한 한국어 토큰화 (공백 + 조사 분리)."""
        # 공백 기반 분리
        words = re.findall(r'[가-힣]{2,}', text)
        return words

    def _calc_confidence(self, report: dict) -> float:
        """패턴 제안 신뢰도 계산."""
        sources = report.get("sources", [])
        crawled = sum(1 for s in sources if s.get("crawled"))
        if crawled == 0:
            return 0.0
        return min(round(crawled / 5, 2), 1.0)

    def _ai_enhance(self, topic: str, successful: list, basic_analysis: dict) -> dict | None:
        """Claude API로 분석 보강.

        수집된 텍스트 요약본을 Claude에 보내서 더 정확한 구조/톤/키워드를 분석.
        원문이 아닌 요약+통계만 전송하여 비용 최소화.
        """
        try:
            from anthropic import Anthropic
            client = Anthropic(api_key=self.api_key)

            # 텍스트 요약본 준비 (각 글 앞 500자 + 헤딩)
            summaries = []
            for r in successful[:5]:
                headings = ", ".join(r.headings[:10]) if r.headings else "헤딩 없음"
                snippet = r.text[:500].replace("\n", " ")
                summaries.append(
                    f"[{r.platform}] {r.title}\n"
                    f"  헤딩: {headings}\n"
                    f"  길이: {r.char_count}자\n"
                    f"  앞부분: {snippet}..."
                )

            basic_stats = (
                f"기본 분석 결과:\n"
                f"- 공통 구조: {basic_analysis.get('common_structure', [])}\n"
                f"- 키워드: {[kw['keyword'] for kw in basic_analysis.get('top_keywords', [])[:5]]}\n"
                f"- 문체: {basic_analysis.get('tone', {})}\n"
                f"- 평균 길이: {basic_analysis.get('avg_length', {})}"
            )

            prompt = f"""'{topic}' 주제로 작성된 블로그 글 {len(summaries)}개를 분석했습니다.

{chr(10).join(summaries)}

{basic_stats}

위 데이터를 기반으로 아래 JSON만 반환하세요 (다른 텍스트 없이):
{{
    "structure": ["섹션1", "섹션2", ...],
    "keywords": ["핵심키워드1", "핵심키워드2", ...],
    "tone": {{"style": "friendly|professional|casual", "formality": 0.0~1.0}},
    "writing_tips": ["팁1", "팁2", "팁3"],
    "summary": "이 주제의 블로그 트렌드를 1-2문장으로 요약"
}}"""

            response = client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=1024,
                messages=[{"role": "user", "content": prompt}],
            )

            result_text = response.content[0].text.strip()
            # JSON 추출
            if "```" in result_text:
                result_text = result_text.split("```")[1]
                if result_text.startswith("json"):
                    result_text = result_text[4:]
                result_text = result_text.strip()

            import json
            result = json.loads(result_text)

            # 토큰 사용량 기록
            usage = response.usage
            print(f"  🤖 AI 분석 완료 (입력 {usage.input_tokens} + 출력 {usage.output_tokens} 토큰)")

            return result

        except Exception as e:
            from core.log_sanitizer import sanitize_log
            print(f"  ⚠ AI 분석 보강 실패 (기본 분석만 사용): {sanitize_log(str(e))}")
            return None

    def _empty_report(self, topic, crawl_results, cache_hours):
        """빈 리포트 생성 (크롤링 실패 시)."""
        now = datetime.now(timezone.utc)
        return {
            "topic": topic,
            "collected_at": now.isoformat(),
            "expires_at": (now + timedelta(hours=cache_hours)).isoformat(),
            "search_query": f"{topic} 블로그",
            "sources": [
                {
                    "url": r.url, "title": r.title, "platform": r.platform,
                    "crawled": False, "robots_allowed": True, "char_count": 0,
                }
                for r in crawl_results
            ],
            "analysis": {
                "common_structure": [],
                "avg_length": {"chars": 0, "paragraphs": 0, "sections": 0},
                "top_keywords": [],
                "tone": {"style": "friendly", "formality": 0.5, "emoji_usage": "none", "avg_sentence_length": 0},
                "common_elements": [],
            },
            "recommendations": ["크롤링 결과가 부족하여 추천 생성 불가"],
        }
