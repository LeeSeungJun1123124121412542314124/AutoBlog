"""발행 이력 관리 모듈.

data/publish_log.json에 발행 기록을 저장하고 조회한다.
"""

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

LOG_PATH = Path(__file__).parent.parent / "data" / "publish_log.json"


def _load() -> dict:
    """발행 로그 파일 로드."""
    if not LOG_PATH.exists():
        return {"entries": []}
    return json.loads(LOG_PATH.read_text(encoding="utf-8"))


def _save(data: dict) -> None:
    """발행 로그 파일 저장."""
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    LOG_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def log_publish(
    program: str,
    title: str,
    mode: str,
    platforms: dict,
    masking_summary: str = "",
    char_count: int = 0,
    tags: list[str] = None,
) -> None:
    """발행 기록 저장."""
    data = _load()
    entry = {
        "id": str(uuid.uuid4()),
        "program": program,
        "title": title,
        "mode": mode,
        "platforms": platforms,
        "masking_summary": masking_summary,
        "char_count": char_count,
        "tags": tags or [],
        "published_at": datetime.now(timezone.utc).isoformat(),
    }
    data["entries"].append(entry)
    _save(data)


def get_status(program: str = None) -> list[dict]:
    """프로그램별 발행 상태 조회. program=None이면 전체."""
    data = _load()
    entries = data.get("entries", [])
    if program:
        entries = [e for e in entries if e["program"] == program]
    return entries


def list_published() -> list[str]:
    """발행된 프로그램 목록 반환."""
    data = _load()
    return list({e["program"] for e in data.get("entries", [])})
