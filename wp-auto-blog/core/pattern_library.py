"""글쓰기 패턴 라이브러리 모듈.

YAML 기반 패턴 파일을 로드하고 주제에 맞는 패턴을 매칭한다.
패턴 목록 관리, 유효성 검증, 저장 기능을 제공한다.
"""

from pathlib import Path

import yaml

PATTERNS_DIR = Path(__file__).parent.parent / "patterns"
LEARNED_DIR = PATTERNS_DIR / "_learned"


def _ensure_dirs():
    """패턴 디렉토리 생성."""
    PATTERNS_DIR.mkdir(parents=True, exist_ok=True)
    LEARNED_DIR.mkdir(parents=True, exist_ok=True)


def load_pattern(name: str) -> dict | None:
    """이름으로 패턴 로드.

    Args:
        name: 패턴 이름 (예: "tutorial")

    Returns:
        PatternConfig dict 또는 None
    """
    # 활성 패턴 검색
    path = PATTERNS_DIR / f"{name}.yaml"
    if path.exists():
        return _load_yaml(path)

    # 학습된 패턴 검색
    path = LEARNED_DIR / f"{name}.yaml"
    if path.exists():
        return _load_yaml(path)

    path = LEARNED_DIR / f"{name}_suggested.yaml"
    if path.exists():
        return _load_yaml(path)

    return None


def list_patterns(include_suggested: bool = False) -> list[dict]:
    """사용 가능한 패턴 목록 반환.

    Args:
        include_suggested: suggested 상태 패턴 포함 여부

    Returns:
        [{"name", "display_name", "description", "status", "source"}, ...]
    """
    _ensure_dirs()
    patterns = []

    # 기본 패턴
    for path in sorted(PATTERNS_DIR.glob("*.yaml")):
        config = _load_yaml(path)
        if config:
            status = config.get("status", "active")
            if status != "active" and not include_suggested:
                continue
            patterns.append(_summarize(config))

    # 학습된 패턴
    for path in sorted(LEARNED_DIR.glob("*.yaml")):
        config = _load_yaml(path)
        if config:
            status = config.get("status", "suggested")
            if status == "suggested" and not include_suggested:
                continue
            patterns.append(_summarize(config))

    return patterns


def match_pattern(topic: str, tags: list[str] | None = None) -> dict | None:
    """주제/태그 기반 최적 패턴 매칭.

    Args:
        topic: 글 주제
        tags: 태그 목록

    Returns:
        가장 적합한 PatternConfig dict 또는 None
    """
    _ensure_dirs()
    tags = tags or []
    topic_lower = topic.lower()
    tags_lower = [t.lower() for t in tags]

    best_match = None
    best_score = -1

    all_patterns = []
    for path in PATTERNS_DIR.glob("*.yaml"):
        config = _load_yaml(path)
        if config and config.get("status") == "active":
            all_patterns.append(config)

    for path in LEARNED_DIR.glob("*.yaml"):
        config = _load_yaml(path)
        if config and config.get("status") == "active":
            all_patterns.append(config)

    for config in all_patterns:
        score = _calc_match_score(config, topic_lower, tags_lower)
        priority = config.get("matching", {}).get("priority", 99)

        # score가 같으면 priority가 낮은 것 우선
        effective_score = score * 1000 - priority

        if effective_score > best_score:
            best_score = effective_score
            best_match = config

    # 최소 점수 이상이어야 매칭
    if best_score > 0:
        return best_match

    return None


def save_pattern(name: str, config: dict, learned: bool = False):
    """패턴을 YAML 파일로 저장.

    Args:
        name: 패턴 이름
        config: PatternConfig dict
        learned: True면 _learned/ 디렉토리에 저장
    """
    _ensure_dirs()
    target_dir = LEARNED_DIR if learned else PATTERNS_DIR
    path = target_dir / f"{name}.yaml"

    path.write_text(
        yaml.dump(config, allow_unicode=True, default_flow_style=False, sort_keys=False),
        encoding="utf-8",
    )
    return path


def validate_yaml(path: str | Path) -> tuple[bool, list[str]]:
    """패턴 YAML 유효성 검증.

    Returns:
        (유효 여부, 오류 메시지 목록)
    """
    errors = []
    path = Path(path)

    if not path.exists():
        return False, ["파일이 존재하지 않습니다"]

    config = _load_yaml(path)
    if not config:
        return False, ["YAML 파싱 실패"]

    required_fields = ["name", "structure", "tone", "length"]
    for field in required_fields:
        if field not in config:
            errors.append(f"필수 필드 누락: {field}")

    structure = config.get("structure", {})
    sections = structure.get("sections", [])
    if not sections:
        errors.append("structure.sections가 비어 있습니다")

    for i, section in enumerate(sections):
        if "name" not in section:
            errors.append(f"sections[{i}].name 누락")
        if "required" not in section:
            errors.append(f"sections[{i}].required 누락")

    tone = config.get("tone", {})
    if "style" not in tone:
        errors.append("tone.style 누락")

    length = config.get("length", {})
    if "target_chars" not in length:
        errors.append("length.target_chars 누락")

    return len(errors) == 0, errors


def _load_yaml(path: Path) -> dict | None:
    """YAML 파일 로드."""
    try:
        content = path.read_text(encoding="utf-8")
        return yaml.safe_load(content)
    except Exception:
        return None


def _summarize(config: dict) -> dict:
    """패턴 요약 정보."""
    return {
        "name": config.get("name", ""),
        "display_name": config.get("display_name", ""),
        "description": config.get("description", ""),
        "status": config.get("status", "active"),
        "source": config.get("source", "manual"),
    }


def _calc_match_score(config: dict, topic_lower: str, tags_lower: list[str]) -> int:
    """매칭 점수 계산."""
    matching = config.get("matching", {})
    pattern_tags = [t.lower() for t in matching.get("tags", [])]
    pattern_keywords = [k.lower() for k in matching.get("keywords", [])]

    score = 0

    # 태그 매칭
    for tag in tags_lower:
        if tag in pattern_tags:
            score += 3

    # 키워드 매칭 (주제에 키워드 포함 여부)
    for keyword in pattern_keywords:
        if keyword in topic_lower:
            score += 2

    # 태그가 키워드에 포함
    for tag in tags_lower:
        if tag in pattern_keywords:
            score += 1

    return score
