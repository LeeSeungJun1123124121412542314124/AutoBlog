"""패턴 엔진 모듈.

패턴 설정(PatternConfig)을 Claude 프롬프트 텍스트로 변환하고,
생성된 글의 패턴 적합도를 검증한다.
"""

import re


def build_pattern_context(pattern_config: dict) -> str:
    """패턴 설정을 system prompt에 추가할 컨텍스트 텍스트로 변환.

    Args:
        pattern_config: PatternConfig dict (YAML에서 로드)

    Returns:
        프롬프트에 추가할 텍스트
    """
    parts = []
    name = pattern_config.get("display_name", pattern_config.get("name", ""))
    parts.append(f"\n글쓰기 패턴: {name}")

    # 구조 지시
    structure = pattern_config.get("structure", {})
    sections = structure.get("sections", [])
    if sections:
        parts.append("\n글 구조 (반드시 아래 순서와 섹션명을 따르세요):")
        for i, section in enumerate(sections, 1):
            required = "필수" if section.get("required", True) else "선택"
            target = section.get("target_length", "")
            desc = section.get("description", "")
            parts.append(f"  {i}. {section['name']} ({required}, {target}): {desc}")

    # 톤 지시
    tone = pattern_config.get("tone", {})
    if tone:
        style_map = {
            "friendly": "친근하고 편안한 말투",
            "professional": "전문적이고 객관적인 말투",
            "casual": "캐주얼하고 가벼운 말투",
            "enthusiastic": "열정적이고 흥미를 유발하는 말투",
        }
        person_map = {
            "1st": "1인칭 (나/저)",
            "2nd": "2인칭 (~하세요)",
            "3rd": "3인칭 (객관적 서술)",
        }
        style = style_map.get(tone.get("style", ""), tone.get("style", ""))
        person = person_map.get(tone.get("person", ""), "")

        parts.append(f"\n톤/스타일: {style}")
        if person:
            parts.append(f"인칭: {person}")

        emoji = tone.get("emoji_usage", "none")
        emoji_map = {
            "none": "이모지 사용 금지",
            "minimal": "이모지 최소한만 (제목에 1-2개)",
            "moderate": "이모지 적절히 사용",
            "heavy": "이모지 적극 활용",
        }
        parts.append(f"이모지: {emoji_map.get(emoji, emoji)}")

    # 길이 지시
    length = pattern_config.get("length", {})
    target = length.get("target_chars")
    if target:
        min_chars = length.get("min_chars", target - 300)
        max_chars = length.get("max_chars", target + 300)
        parts.append(f"\n분량: {min_chars}~{max_chars}자 (목표 {target}자)")

    # 추가 프롬프트 지시
    additions = pattern_config.get("prompt_additions", [])
    if additions:
        parts.append("\n추가 지시사항:")
        for addition in additions:
            parts.append(f"  - {addition}")

    # 키워드 가이드
    keyword_guide = pattern_config.get("keyword_guide", {})
    must_include = keyword_guide.get("must_include", [])
    recommended = keyword_guide.get("recommended", [])
    if must_include:
        parts.append(f"\n반드시 포함할 키워드: {', '.join(must_include)}")
    if recommended:
        parts.append(f"추천 키워드: {', '.join(recommended)}")

    return "\n".join(parts)


def validate_fitness(content: str, pattern_config: dict) -> dict:
    """생성된 글의 패턴 적합도 검증.

    Args:
        content: 생성된 마크다운 글
        pattern_config: PatternConfig dict

    Returns:
        {
            "score": float (0.0 ~ 1.0),
            "details": {
                "structure_score": float,
                "length_score": float,
                "section_matches": [{"name": str, "found": bool}],
            }
        }
    """
    structure_result = _check_structure(content, pattern_config)
    length_result = _check_length(content, pattern_config)

    keyword_result = _check_keywords(content, pattern_config)

    # 가중 평균: 구조 50%, 길이 30%, 키워드 20%
    score = (
        structure_result["score"] * 0.5
        + length_result["score"] * 0.3
        + keyword_result["score"] * 0.2
    )

    return {
        "score": round(score, 2),
        "details": {
            "structure_score": structure_result["score"],
            "length_score": length_result["score"],
            "keyword_score": keyword_result["score"],
            "section_matches": structure_result["matches"],
            "missing_keywords": keyword_result.get("missing", []),
        },
    }


def _check_keywords(content: str, config: dict) -> dict:
    """키워드 포함 여부 검사."""
    keyword_guide = config.get("keyword_guide", {})
    must_include = keyword_guide.get("must_include", [])

    if not must_include:
        return {"score": 1.0, "missing": []}

    content_lower = content.lower()
    missing = [kw for kw in must_include if kw.lower() not in content_lower]
    found = len(must_include) - len(missing)
    score = found / max(len(must_include), 1)

    return {"score": round(score, 2), "missing": missing}


def _check_structure(content: str, config: dict) -> dict:
    """구조 적합도 검사."""
    sections = config.get("structure", {}).get("sections", [])
    if not sections:
        return {"score": 1.0, "matches": []}

    # 마크다운 헤딩 추출
    headings = re.findall(r'^#{1,3}\s+(.+)$', content, re.MULTILINE)
    headings_lower = [h.strip().lower() for h in headings]

    matches = []
    required_count = 0
    required_found = 0

    for section in sections:
        name = section["name"]
        required = section.get("required", True)
        found = any(name.lower() in h for h in headings_lower)

        matches.append({"name": name, "found": found, "required": required})

        if required:
            required_count += 1
            if found:
                required_found += 1

    score = required_found / max(required_count, 1)
    return {"score": round(score, 2), "matches": matches}


def _check_length(content: str, config: dict) -> dict:
    """길이 적합도 검사."""
    length = config.get("length", {})
    target = length.get("target_chars")
    if not target:
        return {"score": 1.0}

    min_chars = length.get("min_chars", target - 300)
    max_chars = length.get("max_chars", target + 300)

    actual = len(content.replace("\n", "").replace(" ", "").replace("#", ""))

    if min_chars <= actual <= max_chars:
        score = 1.0
    elif actual < min_chars:
        score = max(actual / min_chars, 0.0)
    else:
        score = max(1.0 - (actual - max_chars) / max_chars, 0.0)

    return {"score": round(score, 2)}
