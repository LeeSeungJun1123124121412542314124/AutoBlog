"""2단계 민감정보 마스킹 모듈.

1단계: 정규식 패턴 매칭 (API 키, DB URL, IP 등)
2단계: Shannon 엔트로피 검사 (고랜덤 문자열 탐지)

Claude API로 코드를 보내기 전에 반드시 mask_all()을 거쳐야 한다.
"""

import math
import re
from pathlib import Path

# 스캔 제외 파일/폴더 패턴
EXCLUDE_PATTERNS = [
    ".env", ".env.*",
    "*.config", "config.*",
    "credentials*", "secrets*",
    ".git", "node_modules", "__pycache__", "dist", "build", ".venv",
    "*.pyc", "*.pyo",
]

# 스캔 제외 확장자 (바이너리)
BINARY_EXTENSIONS = {
    ".exe", ".dll", ".so", ".dylib", ".bin",
    ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".ico", ".webp",
    ".zip", ".tar", ".gz", ".rar", ".7z",
    ".pdf", ".doc", ".docx", ".xls", ".xlsx",
    ".mp3", ".mp4", ".avi", ".mov", ".wav",
    ".db", ".sqlite", ".sqlite3",
}

# 1단계: 정규식 패턴
_REGEX_PATTERNS = {
    "API_KEY": re.compile(
        r"""(?:API_KEY|SECRET|PASSWORD|TOKEN|PRIVATE_KEY|ACCESS_KEY)\s*[=:]\s*["']([^"']{8,})["']""",
        re.IGNORECASE,
    ),
    "KNOWN_PREFIX": re.compile(
        r"""(?:sk-[A-Za-z0-9_\-]{20,}|ghp_[A-Za-z0-9]{36,}|AIza[A-Za-z0-9_\-]{30,}|AKIA[A-Z0-9]{16,})""",
    ),
    "DB_URL": re.compile(
        r"""(?:mongodb|mysql|postgresql|redis|amqp)://[^\s"']+""",
    ),
    "IP_ADDR": re.compile(
        r"""\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b""",
    ),
    "EMAIL": re.compile(
        r"""[a-zA-Z0-9_.+\-]+@[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}""",
    ),
    "URL_TOKEN": re.compile(
        r"""[?&](?:token|key|api_key|apikey|secret|access_token)=([^&\s"']+)""",
        re.IGNORECASE,
    ),
    "COMMENT_SECRET": re.compile(
        r"""(?:#|//)\s*(?:password|secret|token|key)\s*:\s*\S+""",
        re.IGNORECASE,
    ),
}

_MASK_LABELS = {
    "API_KEY": "[MASKED_API_KEY]",
    "KNOWN_PREFIX": "[MASKED_KNOWN_KEY]",
    "DB_URL": "[MASKED_DB_URL]",
    "IP_ADDR": "[MASKED_IP]",
    "EMAIL": "[MASKED_EMAIL]",
    "URL_TOKEN": "[MASKED_URL_TOKEN]",
    "COMMENT_SECRET": "[MASKED_COMMENT_SECRET]",
    "HIGH_ENTROPY": "[MASKED_HIGH_ENTROPY]",
}


def _shannon_entropy(s: str) -> float:
    """문자열의 Shannon 엔트로피 계산."""
    if not s:
        return 0.0
    freq = {}
    for c in s:
        freq[c] = freq.get(c, 0) + 1
    length = len(s)
    return -sum(
        (count / length) * math.log2(count / length)
        for count in freq.values()
    )


def mask_regex(code: str) -> tuple[str, list[dict]]:
    """1단계: 정규식 패턴 매칭으로 민감정보 마스킹.

    Returns:
        (마스킹된 코드, [{"type": "API_KEY", "count": 2}, ...])
    """
    result = code
    findings = {}

    for pattern_name, pattern in _REGEX_PATTERNS.items():
        label = _MASK_LABELS[pattern_name]
        matches = pattern.findall(result)
        if matches:
            findings[pattern_name] = len(matches)
            result = pattern.sub(label, result)

    summary = [{"type": k, "count": v} for k, v in findings.items()]
    return result, summary


def mask_entropy(code: str, threshold: float = 4.5) -> tuple[str, list[dict]]:
    """2단계: Shannon 엔트로피 기반 고랜덤 문자열 탐지.

    조건: 문자열 리터럴 중 길이 20자 이상 + 영숫자 혼합 + entropy > threshold
    """
    label = _MASK_LABELS["HIGH_ENTROPY"]
    string_pattern = re.compile(r"""["']([A-Za-z0-9+/=_\-]{20,})["']""")

    count = 0
    def _replace(match):
        nonlocal count
        value = match.group(1)
        entropy = _shannon_entropy(value)
        has_letters = any(c.isalpha() for c in value)
        has_digits = any(c.isdigit() for c in value)
        if entropy > threshold and has_letters and has_digits:
            count += 1
            return f'"{label}"'
        return match.group(0)

    result = string_pattern.sub(_replace, code)
    summary = [{"type": "HIGH_ENTROPY", "count": count}] if count > 0 else []
    return result, summary


def mask_all(code: str) -> tuple[str, list[dict]]:
    """1+2단계 순차 적용.

    Returns:
        (마스킹된 코드, 통합 결과 리스트)
    """
    code, regex_results = mask_regex(code)
    code, entropy_results = mask_entropy(code)
    return code, regex_results + entropy_results


def summarize_masked(results: list[dict]) -> str:
    """마스킹 요약 문자열 생성.

    예: "마스킹된 항목: 6건 (API키 2, DB접속 1, 고엔트로피 3)"
    """
    if not results:
        return "마스킹된 항목: 0건"

    total = sum(r["count"] for r in results)
    type_labels = {
        "API_KEY": "API키",
        "KNOWN_PREFIX": "알려진키",
        "DB_URL": "DB접속",
        "IP_ADDR": "IP",
        "EMAIL": "이메일",
        "URL_TOKEN": "URL토큰",
        "COMMENT_SECRET": "주석비밀",
        "HIGH_ENTROPY": "고엔트로피",
    }
    detail = ", ".join(
        f"{type_labels.get(r['type'], r['type'])} {r['count']}"
        for r in results if r["count"] > 0
    )
    return f"마스킹된 항목: {total}건 ({detail})"


def is_sensitive(filepath: str) -> bool:
    """파일이 스캔 제외 대상인지 판별."""
    path = Path(filepath)
    name = path.name.lower()

    # 바이너리 확장자
    if path.suffix.lower() in BINARY_EXTENSIONS:
        return True

    # 이름 기반 제외
    for pattern in EXCLUDE_PATTERNS:
        if "*" in pattern:
            import fnmatch
            if fnmatch.fnmatch(name, pattern):
                return True
        elif name == pattern or name.startswith(pattern):
            return True

    return False
