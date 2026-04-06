"""Claude API 기반 블로그 글 생성 모듈.

코드 분석 결과와 메모를 기반으로 일반인 대상의 프로그램 소개 글을 생성한다.
2,000자 제한, 친근한 말투, 코드 블록 미포함이 기본 규칙이다.
"""

import time
from pathlib import Path

from anthropic import Anthropic, APIError

from core.log_sanitizer import sanitize_log

BLOG_STYLE = {
    "tone": "친근한 말투",
    "max_length": 2000,
    "audience": "코딩을 모르는 일반인",
    "structure": ["도입", "해결", "히스토리", "사용법", "마무리"],
    "no_code_blocks": True,
    "few_shot_examples": [
        "examples/sample_post_1.md",
        "examples/sample_post_2.md",
    ],
}

SYSTEM_PROMPT = """역할: 일반인 대상 프로그램 소개 블로그 작성자

출력 규칙:
- 독자는 코딩을 모르는 일반인
- 기술 용어 사용 시 반드시 쉬운 설명 병기
- 코드를 그대로 보여주지 않음 (기능 설명으로 대체)
- [MASKED_xxx]가 있으면 무시, 글에 절대 포함하지 않음
- 글 구조:
  1. 도입: 어떤 불편함/문제가 있었는지
  2. 해결: 이 프로그램이 뭘 해주는지
  3. 히스토리: 만들면서 겪은 이야기 (시행착오, 개선 과정)
  4. 사용법: 어떻게 쓰면 되는지 (간단하게)
  5. 마무리: 앞으로의 계획 또는 한줄 소감
- 톤: 친근하고 편안한 말투
- 분량: 지시된 글자수 범위를 엄수
- 마지막에 "## AI가 파악한 기능 목록"을 별도 섹션으로 출력
- 출력 형식: 마크다운
"""

MAX_RETRIES = 3
RETRY_DELAY = 5


def _load_few_shot_examples() -> str:
    """few-shot 예시 글 로드."""
    examples = []
    for path in BLOG_STYLE["few_shot_examples"]:
        p = Path(path)
        if p.exists():
            examples.append(f"--- 예시 ---\n{p.read_text(encoding='utf-8')}\n--- 예시 끝 ---")
    if examples:
        return "\n\n".join(examples)
    return ""


def _build_user_prompt(analysis: dict, memo: str = "") -> str:
    """분석 결과 + 메모를 사용자 프롬프트로 조합."""
    parts = []

    if memo:
        parts.append(f"개발자 메모:\n{memo}")

    if analysis.get("readme"):
        parts.append(f"README:\n{analysis['readme'][:2000]}")

    if analysis.get("tech_stack"):
        parts.append(f"사용 기술: {', '.join(analysis['tech_stack'])}")

    if analysis.get("functions"):
        parts.append(f"주요 함수: {', '.join(analysis['functions'][:20])}")

    if analysis.get("classes"):
        parts.append(f"주요 클래스: {', '.join(analysis['classes'][:10])}")

    # 코드 파일 내용 (우선순위순)
    files = analysis.get("files", [])
    for f in files[:5]:  # 상위 5개 파일만
        content = f.get("content", "")
        if content:
            parts.append(f"파일 [{f['path']}] ({f.get('language', 'Unknown')}):\n```\n{content[:3000]}\n```")

    return "\n\n".join(parts)


def _build_trend_context(trend_report: dict) -> str:
    """트렌드 리포트를 system prompt 컨텍스트로 변환."""
    analysis = trend_report.get("analysis", {})
    parts = ["\n\n참고할 트렌드 분석 결과:"]

    structure = analysis.get("common_structure", [])
    if structure:
        parts.append(f"- 인기 글 구조: {' → '.join(structure)}")

    avg = analysis.get("avg_length", {})
    if avg.get("chars"):
        parts.append(f"- 경쟁 글 평균 길이: {avg['chars']:,}자")

    keywords = analysis.get("top_keywords", [])
    if keywords:
        kw_str = ", ".join(kw["keyword"] for kw in keywords[:5])
        parts.append(f"- 자주 사용되는 키워드: {kw_str}")

    tone = analysis.get("tone", {})
    if tone.get("style"):
        parts.append(f"- 경쟁 글 문체: {tone['style']} (격식도 {tone.get('formality', 0.5):.1f})")

    elements = analysis.get("common_elements", [])
    if elements:
        parts.append(f"- 공통 요소: {', '.join(elements[:4])}")

    recs = trend_report.get("recommendations", [])
    if recs:
        parts.append("- 추천사항:")
        for rec in recs[:3]:
            parts.append(f"  • {rec}")

    return "\n".join(parts)


_PLATFORM_HINTS = {
    "blog": "자체 블로그에 발행됩니다. 마크다운 포맷으로 작성하세요.",
    "naver": "네이버 블로그에 발행됩니다. SEO 키워드를 자연스럽게 포함하고, 검색 유입을 고려한 제목을 사용하세요.",
    "tistory": "티스토리에 발행됩니다. 마크다운 포맷으로 작성하세요.",
    "all": "여러 플랫폼에 발행됩니다. 범용적인 표현과 마크다운 포맷을 사용하세요.",
}


def generate_post(
    analysis: dict,
    memo: str = "",
    api_key: str = None,
    style: dict = None,
    trend_report: dict = None,
    pattern_config: dict = None,
    creativity: float = 0.7,
    conciseness: float = 0.5,
    include_emoji: bool = False,
    platform: str = "blog",
) -> dict:
    """코드 분석 결과 + 메모 기반으로 블로그 글 생성.

    Args:
        analysis: analyzer 모듈의 출력 (scan_project or analyze_code 결과)
        memo: 개발자 메모
        api_key: Claude API 키
        style: 글 스타일 설정 (기본: BLOG_STYLE)
        trend_report: 트렌드 리포트 dict (trend_analyzer 출력)
        pattern_config: 글쓰기 패턴 설정 dict (pattern_library 출력)
        creativity: 창의성 0.1~1.0 → Claude temperature 0.3~1.0 (기본 0.7)
        conciseness: 글 길이 0.1(짧게)~1.0(길게) (기본 0.5)
        include_emoji: 이모지 포함 여부 (기본 False)
        platform: 발행 플랫폼 blog|naver|tistory|all (기본 blog)

    Returns:
        {
            "title": "글 제목",
            "content": "마크다운 본문",
            "ai_features": ["기능1", "기능2"],
            "tags": ["태그1", "태그2"],
            "char_count": 1847,
            "pattern_used": str | None,
            "fitness_score": float | None,
        }
    """
    if style is None:
        style = BLOG_STYLE

    # creativity → temperature (0.3~1.0)
    temperature = round(0.3 + (max(0.0, min(1.0, creativity)) * 0.7), 2)

    # conciseness → 목표 최대 길이 (재생성 안전장치 min_length는 1000 고정)
    min_length = 1000
    target_max = int(1500 + conciseness * 1000)  # 0.1→1600, 0.5→2000, 1.0→2500

    client = Anthropic(api_key=api_key)

    system = SYSTEM_PROMPT

    # 패턴 컨텍스트 주입 (1순위) — 패턴의 length/emoji가 수동 설정보다 우선
    if pattern_config:
        try:
            from core.pattern_engine import build_pattern_context
            system += build_pattern_context(pattern_config)
            target_max = pattern_config.get("length", {}).get("max_chars", target_max)
            min_length = pattern_config.get("length", {}).get("min_chars", min_length)
            # 패턴에 emoji_usage가 있으면 include_emoji 무시
            pattern_emoji = pattern_config.get("tone", {}).get("emoji_usage", "")
            if pattern_emoji:
                include_emoji = pattern_emoji not in ("none",)
        except Exception as e:
            print(f"  ⚠ 패턴 적용 실패, 기본 스타일로 진행: {sanitize_log(str(e))}")
            pattern_config = None

    # 분량 지시 동적 주입
    system += f"\n- 분량 기준: {min_length}자 이상 {target_max}자 이내 (엄수)"

    # 이모지 지시 주입
    emoji_instruction = (
        "\n- 섹션 제목에 적절한 이모지를 포함하세요 (예: ## 🚀 핵심 기능)"
        if include_emoji
        else "\n- 이모지를 사용하지 마세요"
    )
    system += emoji_instruction

    # 플랫폼 힌트 주입
    hint = _PLATFORM_HINTS.get(platform, _PLATFORM_HINTS["blog"])
    system += f"\n- 발행 플랫폼: {hint}"

    # 트렌드 컨텍스트 주입 (3순위)
    if trend_report:
        system += _build_trend_context(trend_report)

    # few-shot 예시 (마지막)
    few_shot = _load_few_shot_examples()
    if few_shot:
        system += f"\n\n참고할 글 스타일 예시:\n{few_shot}"

    user_prompt = _build_user_prompt(analysis, memo)
    user_prompt += f"\n\n위 정보를 바탕으로 블로그 글을 작성해주세요. (최소 {min_length}자 이상, 최대 {target_max}자)"

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            response = client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=4096,
                temperature=temperature,
                system=system,
                messages=[{"role": "user", "content": user_prompt}],
            )
            content = response.content[0].text
            result = _parse_response(content)

            # 글자수 체크 → 미달/초과 시 1회 자동 재요청
            if result["char_count"] > target_max and attempt < MAX_RETRIES:
                print(f"  ⚠ 글자수 초과 ({result['char_count']}자 > {target_max}자), 줄여서 재생성 중...")
                user_prompt += f"\n\n[중요] 이전 결과가 {result['char_count']}자였습니다. 반드시 {target_max}자 이내로 줄여주세요."
                continue
            if result["char_count"] < min_length and attempt < MAX_RETRIES:
                print(f"  ⚠ 글자수 부족 ({result['char_count']}자 < {min_length}자), 늘려서 재생성 중...")
                user_prompt += f"\n\n[중요] 이전 결과가 {result['char_count']}자로 너무 짧습니다. 최소 {min_length}자 이상 작성해주세요."
                continue

            # 패턴 적합도 검증
            result["pattern_used"] = None
            result["fitness_score"] = None
            if pattern_config:
                from core.pattern_engine import validate_fitness
                from core.pattern_learner import update_stats
                fitness = validate_fitness(result["content"], pattern_config)
                result["pattern_used"] = pattern_config.get("name")
                result["fitness_score"] = fitness["score"]
                update_stats(pattern_config["name"], fitness["score"])

            return result

        except APIError as e:
            if attempt < MAX_RETRIES:
                print(f"  ⚠ Claude API 오류 (시도 {attempt}/{MAX_RETRIES}): {sanitize_log(str(e))}")
                print(f"  → {RETRY_DELAY}초 후 재시도...")
                time.sleep(RETRY_DELAY)
            else:
                print(f"  ✗ Claude API {MAX_RETRIES}회 실패: {sanitize_log(str(e))}")
                raise

        except Exception as e:
            print(f"  ✗ 예기치 않은 오류: {sanitize_log(str(e))}")
            raise


def regenerate(
    previous: dict,
    feedback: str,
    api_key: str = None,
) -> dict:
    """사용자 피드백 반영하여 재생성."""
    client = Anthropic(api_key=api_key)

    messages = [
        {"role": "user", "content": f"이전에 생성한 블로그 글:\n\n{previous['content']}"},
        {"role": "assistant", "content": "네, 이전 글을 확인했습니다. 수정 사항을 알려주세요."},
        {"role": "user", "content": f"다음 피드백을 반영해서 다시 써주세요:\n{feedback}\n\n2,000자 이내로 유지해주세요."},
    ]

    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=4096,
        system=SYSTEM_PROMPT,
        messages=messages,
    )
    content = response.content[0].text
    return _parse_response(content)


def _parse_response(content: str) -> dict:
    """Claude 응답을 파싱하여 제목, 본문, 기능 목록 분리."""
    lines = content.strip().split("\n")
    title = ""
    body_lines = []
    features = []
    tags = []

    in_features = False

    for line in lines:
        # 제목 추출 (첫 번째 # 또는 ##)
        if not title and line.startswith("#"):
            title = line.lstrip("#").strip()
            # 대괄호 접두사 제거
            if title.startswith("[") and "]" in title:
                title = title[title.index("]") + 1:].strip()
            continue

        # AI 기능 목록 섹션
        if "AI가 파악한 기능 목록" in line:
            in_features = True
            continue

        if in_features:
            stripped = line.strip()
            if stripped.startswith(("-", "*", "•")) or (stripped and stripped[0].isdigit() and "." in stripped[:3]):
                feature = stripped.lstrip("-*•0123456789. ").strip()
                if feature:
                    features.append(feature)
            continue

        body_lines.append(line)

    body = "\n".join(body_lines).strip()
    char_count = len(body.replace("\n", "").replace(" ", ""))

    # 태그 추출 (본문에서 핵심 키워드)
    if features:
        tags = [f.split("(")[0].strip()[:20] for f in features[:5]]

    return {
        "title": title or "프로그램 소개",
        "content": body,
        "ai_features": features,
        "tags": tags,
        "char_count": char_count,
    }
