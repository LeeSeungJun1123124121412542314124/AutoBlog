"""패턴 학습 모듈.

기존 발행 글이나 트렌드 분석 결과에서 글쓰기 패턴을 추출/제안한다.
제안된 패턴은 사용자 승인 후 활성화된다.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

from core.log_sanitizer import sanitize_log

PATTERNS_DIR = Path(__file__).parent.parent / "patterns"
LEARNED_DIR = PATTERNS_DIR / "_learned"
STATS_FILE = Path(__file__).parent.parent / "data" / "pattern_stats.json"


def _ensure_dirs():
    """디렉토리 생성."""
    LEARNED_DIR.mkdir(parents=True, exist_ok=True)
    STATS_FILE.parent.mkdir(parents=True, exist_ok=True)


def suggest_from_trend(trend_suggestions: dict) -> dict | None:
    """트렌드 분석 결과로부터 패턴 제안 생성.

    Args:
        trend_suggestions: TrendAnalyzer.get_pattern_suggestions() 결과
            {suggested_structure, suggested_tone, suggested_keywords,
             suggested_length, source_topic, confidence}

    Returns:
        생성된 PatternConfig dict 또는 None (신뢰도 부족 시)
    """
    confidence = trend_suggestions.get("confidence", 0)
    if confidence < 0.3:
        print(f"  ⚠ 트렌드 신뢰도 부족 ({confidence:.0%}), 패턴 제안 건너뜀")
        return None

    topic = trend_suggestions.get("source_topic", "unknown")
    name = _topic_to_name(topic)

    structure = trend_suggestions.get("suggested_structure", [])
    tone = trend_suggestions.get("suggested_tone", {})
    keywords = trend_suggestions.get("suggested_keywords", [])
    avg_length = trend_suggestions.get("suggested_length", {})

    # 구조를 sections으로 변환
    sections = []
    for i, section_name in enumerate(structure[:6]):
        sections.append({
            "name": section_name,
            "description": f"트렌드 분석에서 발견된 '{section_name}' 섹션",
            "target_length": "200-400자",
            "required": i < 3,  # 상위 3개는 필수
            "markers": ["##"],
        })

    if not sections:
        sections = [
            {"name": "도입", "description": "주제 소개", "target_length": "200-300자", "required": True, "markers": ["##"]},
            {"name": "본론", "description": "핵심 내용", "target_length": "500-800자", "required": True, "markers": ["##"]},
            {"name": "마무리", "description": "요약/정리", "target_length": "100-200자", "required": True, "markers": ["##"]},
        ]

    target_chars = avg_length.get("chars", 1800)

    config = {
        "name": name,
        "display_name": f"{topic} 트렌드 패턴",
        "description": f"'{topic}' 주제 트렌드 분석 기반 자동 생성 패턴",
        "version": "1.0",
        "status": "suggested",
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "source": "trend",
        "matching": {
            "tags": keywords[:5],
            "keywords": keywords,
            "priority": 10,
        },
        "structure": {"sections": sections},
        "tone": {
            "style": tone.get("style", "friendly"),
            "formality": tone.get("formality", 0.4),
            "emoji_usage": tone.get("emoji_usage", "moderate"),
            "person": "2nd",
        },
        "length": {
            "min_chars": max(target_chars - 400, 800),
            "max_chars": target_chars + 400,
            "target_chars": target_chars,
        },
        "prompt_additions": [],
        "keyword_guide": {
            "must_include": keywords[:3],
            "recommended": keywords[3:],
            "avoid": [],
        },
    }

    # _learned/ 에 suggested 파일로 저장
    _ensure_dirs()
    import yaml
    filepath = LEARNED_DIR / f"{name}_suggested.yaml"
    filepath.write_text(
        yaml.dump(config, allow_unicode=True, default_flow_style=False, sort_keys=False),
        encoding="utf-8",
    )

    print(f"  📝 트렌드 기반 패턴 제안 생성: {filepath.name}")
    return config


def approve_suggestion(name: str) -> bool:
    """제안된 패턴을 활성 패턴으로 승격.

    Args:
        name: 패턴 이름

    Returns:
        성공 여부
    """
    _ensure_dirs()
    suggested_path = LEARNED_DIR / f"{name}_suggested.yaml"

    if not suggested_path.exists():
        print(f"  ✗ 제안 패턴을 찾을 수 없습니다: {name}")
        return False

    import yaml
    config = yaml.safe_load(suggested_path.read_text(encoding="utf-8"))
    config["status"] = "active"

    active_path = LEARNED_DIR / f"{name}.yaml"
    active_path.write_text(
        yaml.dump(config, allow_unicode=True, default_flow_style=False, sort_keys=False),
        encoding="utf-8",
    )

    # suggested 파일 삭제
    suggested_path.unlink()
    print(f"  ✅ 패턴 승인 완료: {name}")
    return True


def reject_suggestion(name: str) -> bool:
    """제안된 패턴 거부 (삭제).

    Args:
        name: 패턴 이름

    Returns:
        성공 여부
    """
    _ensure_dirs()
    suggested_path = LEARNED_DIR / f"{name}_suggested.yaml"

    if not suggested_path.exists():
        print(f"  ✗ 제안 패턴을 찾을 수 없습니다: {name}")
        return False

    suggested_path.unlink()
    print(f"  🗑 패턴 제안 거부됨: {name}")
    return True


def list_suggestions() -> list[dict]:
    """대기 중인 제안 패턴 목록 반환."""
    _ensure_dirs()
    suggestions = []
    import yaml

    for path in sorted(LEARNED_DIR.glob("*_suggested.yaml")):
        try:
            config = yaml.safe_load(path.read_text(encoding="utf-8"))
            suggestions.append({
                "name": config.get("name", ""),
                "display_name": config.get("display_name", ""),
                "source": config.get("source", ""),
                "created_at": config.get("created_at", ""),
                "file": path.name,
            })
        except Exception:
            pass

    return suggestions


def learn_from_posts(posts: list[dict], api_key: str | None = None) -> list[dict]:
    """기존 발행 글에서 패턴 추출.

    Args:
        posts: 발행 글 목록 [{"title", "content", "tags"}, ...]
        api_key: Claude API 키 (구조 분석에 사용)

    Returns:
        추출된 패턴 제안 목록
    """
    if len(posts) < 3:
        print("  ⚠ 패턴 학습에 최소 3개 글이 필요합니다.")
        return []

    if not api_key:
        print("  ⚠ API 키가 없어 기본 분석만 수행합니다.")
        return _basic_learn(posts)

    try:
        from anthropic import Anthropic

        client = Anthropic(api_key=api_key)

        # 글 샘플 준비 (최대 5개)
        samples = []
        for post in posts[:5]:
            content = post.get("content", "")[:1500]
            samples.append(f"제목: {post.get('title', '')}\n내용:\n{content}")

        prompt = f"""아래 블로그 글들의 공통 패턴을 분석해주세요.

{chr(10).join(f'--- 글 {i+1} ---{chr(10)}{s}' for i, s in enumerate(samples))}

다음 형식으로 JSON만 반환해주세요 (다른 텍스트 없이):
{{
    "common_structure": ["섹션1", "섹션2", ...],
    "tone": {{"style": "friendly|professional|casual", "formality": 0.0~1.0}},
    "avg_length": {{"chars": 숫자}},
    "common_keywords": ["키워드1", "키워드2", ...]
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

        analysis = json.loads(result_text)

        suggestion = suggest_from_trend({
            "suggested_structure": analysis.get("common_structure", []),
            "suggested_tone": analysis.get("tone", {}),
            "suggested_keywords": analysis.get("common_keywords", []),
            "suggested_length": analysis.get("avg_length", {}),
            "source_topic": "learned",
            "confidence": 0.7,
        })

        return [suggestion] if suggestion else []

    except Exception as e:
        print(f"  ⚠ AI 패턴 학습 실패: {sanitize_log(str(e))}")
        return _basic_learn(posts)


def update_stats(pattern_name: str, fitness_score: float):
    """패턴 사용 통계 업데이트.

    Args:
        pattern_name: 패턴 이름
        fitness_score: 적합도 점수
    """
    _ensure_dirs()
    stats = _load_stats()

    if pattern_name not in stats:
        stats[pattern_name] = {
            "usage_count": 0,
            "avg_fitness_score": 0.0,
            "last_used": "",
            "fitness_history": [],
        }

    entry = stats[pattern_name]
    entry["usage_count"] += 1
    entry["last_used"] = datetime.now(timezone.utc).isoformat()
    entry["fitness_history"].append(fitness_score)
    # 최근 10회만 유지
    entry["fitness_history"] = entry["fitness_history"][-10:]
    entry["avg_fitness_score"] = round(
        sum(entry["fitness_history"]) / len(entry["fitness_history"]), 2
    )

    _save_stats(stats)


def get_stats() -> dict:
    """패턴 사용 통계 반환."""
    return _load_stats()


def _load_stats() -> dict:
    """통계 파일 로드."""
    if STATS_FILE.exists():
        try:
            return json.loads(STATS_FILE.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            pass
    return {}


def _save_stats(stats: dict):
    """통계 파일 저장."""
    _ensure_dirs()
    STATS_FILE.write_text(
        json.dumps(stats, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def _topic_to_name(topic: str) -> str:
    """주제를 패턴 이름으로 변환."""
    import re
    name = re.sub(r'[^가-힣a-zA-Z0-9\s]', '', topic)
    name = name.strip().replace(' ', '-')[:40]
    return name or "auto-pattern"


def _basic_learn(posts: list[dict]) -> list[dict]:
    """API 없이 기본 패턴 추출."""
    import re

    all_headings = []
    lengths = []

    for post in posts:
        content = post.get("content", "")
        headings = re.findall(r'^#{1,3}\s+(.+)$', content, re.MULTILINE)
        all_headings.extend(headings)
        lengths.append(len(content.replace("\n", "").replace(" ", "")))

    # 공통 구조 추출
    from collections import Counter
    heading_freq = Counter(all_headings)
    common = [h for h, _ in heading_freq.most_common(5)]

    avg_chars = round(sum(lengths) / len(lengths)) if lengths else 1800

    suggestion = suggest_from_trend({
        "suggested_structure": common or ["도입", "본론", "마무리"],
        "suggested_tone": {"style": "friendly", "formality": 0.4},
        "suggested_keywords": [],
        "suggested_length": {"chars": avg_chars},
        "source_topic": "learned-basic",
        "confidence": 0.5,
    })

    return [suggestion] if suggestion else []
