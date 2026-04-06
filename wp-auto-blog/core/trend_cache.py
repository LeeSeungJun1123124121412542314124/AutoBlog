"""트렌드 리포트 캐시 관리 모듈.

JSON 파일 기반 캐시로 동일 주제의 중복 크롤링을 방지한다.
기본 유효기간 24시간, 만료된 캐시는 자동 정리.
"""

import json
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path

CACHE_DIR = Path(__file__).parent.parent / "data" / "trends"
CACHE_INDEX = CACHE_DIR / ".cache_index.json"
DEFAULT_TTL_HOURS = 24


def _ensure_dir():
    """캐시 디렉토리 생성."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _sanitize_filename(topic: str) -> str:
    """주제를 파일명으로 변환."""
    name = re.sub(r'[\\/*?:"<>|]', "", topic)
    name = name.replace(" ", "_")
    return name[:80]


def _load_index() -> dict:
    """캐시 인덱스 로드."""
    if CACHE_INDEX.exists():
        try:
            return json.loads(CACHE_INDEX.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            pass
    return {"entries": {}}


def _save_index(index: dict):
    """캐시 인덱스 저장."""
    _ensure_dir()
    CACHE_INDEX.write_text(
        json.dumps(index, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def save_report(topic: str, report: dict, ttl_hours: int = DEFAULT_TTL_HOURS):
    """트렌드 리포트 캐시 저장.

    Args:
        topic: 검색 주제
        report: TrendReport dict
        ttl_hours: 캐시 유효 시간
    """
    _ensure_dir()

    now = datetime.now(timezone.utc)
    date_str = now.strftime("%Y-%m-%d")
    filename = f"{_sanitize_filename(topic)}_{date_str}.json"
    filepath = CACHE_DIR / filename

    report["collected_at"] = now.isoformat()
    report["expires_at"] = (now + timedelta(hours=ttl_hours)).isoformat()

    filepath.write_text(
        json.dumps(report, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # 인덱스 업데이트
    index = _load_index()
    index["entries"][topic] = {
        "file": filename,
        "collected_at": report["collected_at"],
        "expires_at": report["expires_at"],
    }
    _save_index(index)

    return filepath


def load_report(topic: str) -> dict | None:
    """캐시된 트렌드 리포트 로드.

    유효한 캐시가 있으면 반환, 없거나 만료되면 None.
    """
    index = _load_index()
    entry = index["entries"].get(topic)
    if not entry:
        return None

    # 만료 확인
    if not is_valid(topic):
        return None

    filepath = CACHE_DIR / entry["file"]
    if not filepath.exists():
        return None

    try:
        return json.loads(filepath.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None


def is_valid(topic: str) -> bool:
    """캐시 유효 여부 확인."""
    index = _load_index()
    entry = index["entries"].get(topic)
    if not entry:
        return False

    try:
        expires = datetime.fromisoformat(entry["expires_at"])
        now = datetime.now(timezone.utc)
        return now < expires
    except (ValueError, KeyError):
        return False


def invalidate(topic: str) -> bool:
    """특정 주제의 캐시 무효화.

    Returns:
        삭제 성공 여부
    """
    index = _load_index()
    entry = index["entries"].get(topic)
    if not entry:
        return False

    filepath = CACHE_DIR / entry["file"]
    if filepath.exists():
        filepath.unlink()

    del index["entries"][topic]
    _save_index(index)
    return True


def cleanup_expired():
    """만료된 캐시 파일 삭제.

    Returns:
        삭제된 파일 수
    """
    index = _load_index()
    now = datetime.now(timezone.utc)
    expired_topics = []
    deleted = 0

    for topic, entry in index["entries"].items():
        try:
            expires = datetime.fromisoformat(entry["expires_at"])
            if now >= expires:
                expired_topics.append(topic)
                filepath = CACHE_DIR / entry["file"]
                if filepath.exists():
                    filepath.unlink()
                    deleted += 1
        except (ValueError, KeyError):
            expired_topics.append(topic)

    for topic in expired_topics:
        del index["entries"][topic]

    if expired_topics:
        _save_index(index)

    return deleted


def list_cached() -> list[dict]:
    """캐시된 리포트 목록 반환."""
    index = _load_index()
    result = []
    for topic, entry in index["entries"].items():
        valid = is_valid(topic)
        result.append({
            "topic": topic,
            "file": entry["file"],
            "collected_at": entry.get("collected_at", ""),
            "expires_at": entry.get("expires_at", ""),
            "valid": valid,
        })
    return result
