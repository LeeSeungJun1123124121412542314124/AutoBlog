"""temp 폴더 관리 모듈.

마스킹된 상태의 데이터만 백업하고, 발행 성공 시 삭제, 7일 후 만료 삭제한다.
원본 코드는 temp/에 저장하지 않는다.
"""

import json
from datetime import datetime, timezone, timedelta
from pathlib import Path

TEMP_DIR = Path(__file__).parent.parent / "temp"
EXPIRY_DAYS = 7


def save_backup(program: str, content: dict) -> str:
    """마스킹된 상태의 데이터를 temp/에 백업.

    Args:
        program: 프로그램 이름
        content: {"title": ..., "body_markdown": ..., "ai_features": [...], "tags": [...]}

    Returns: 백업 파일 경로
    """
    TEMP_DIR.mkdir(parents=True, exist_ok=True)

    now = datetime.now(timezone.utc)
    backup = {
        "program": program,
        "created_at": now.isoformat(),
        "expires_at": (now + timedelta(days=EXPIRY_DAYS)).isoformat(),
        "content": content,
    }

    filename = f"{program}_{now.strftime('%Y%m%d_%H%M%S')}.json"
    filepath = TEMP_DIR / filename
    filepath.write_text(json.dumps(backup, ensure_ascii=False, indent=2), encoding="utf-8")
    return str(filepath)


def delete_on_success(program: str) -> int:
    """발행 성공 시 해당 프로그램의 temp/ 파일 삭제.

    Returns: 삭제된 파일 수
    """
    if not TEMP_DIR.exists():
        return 0

    count = 0
    for f in TEMP_DIR.glob(f"{program}_*.json"):
        f.unlink()
        count += 1
    return count


def expire_old() -> int:
    """만료된 (7일 경과) temp 파일 자동 삭제.

    Returns: 삭제된 파일 수
    """
    if not TEMP_DIR.exists():
        return 0

    now = datetime.now(timezone.utc)
    count = 0

    for f in TEMP_DIR.glob("*.json"):
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            expires = datetime.fromisoformat(data.get("expires_at", ""))
            if now >= expires:
                f.unlink()
                count += 1
        except (json.JSONDecodeError, ValueError, KeyError):
            # 파싱 불가 파일은 30일 경과 시 삭제
            import os
            mtime = datetime.fromtimestamp(os.path.getmtime(f), tz=timezone.utc)
            if now - mtime > timedelta(days=30):
                f.unlink()
                count += 1

    return count
