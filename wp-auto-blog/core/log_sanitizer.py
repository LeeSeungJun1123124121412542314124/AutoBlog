"""에러 로그 민감정보 제거 모듈.

모든 로그 출력 전에 sanitize_log()를 거쳐서
API 키, Authorization 헤더, 암호화된 값 등을 자동 제거한다.
"""

import re

_PATTERNS = [
    # Authorization 헤더 값
    (re.compile(r"(Authorization:\s*)(Basic\s+\S+|Bearer\s+\S+)", re.IGNORECASE), r"\1[REDACTED_AUTH]"),
    # ENC: 암호화된 값
    (re.compile(r"ENC:[A-Za-z0-9_=+/\-]{10,}"), "[REDACTED_ENC]"),
    # API 키 패턴
    (re.compile(r"sk-[A-Za-z0-9_\-]{20,}"), "[REDACTED_KEY]"),
    (re.compile(r"ghp_[A-Za-z0-9]{36,}"), "[REDACTED_KEY]"),
    (re.compile(r"AIza[A-Za-z0-9_\-]{30,}"), "[REDACTED_KEY]"),
    (re.compile(r"AKIA[A-Z0-9]{16,}"), "[REDACTED_KEY]"),
    # 비밀번호 패턴
    (re.compile(r"(password|passwd|pwd)\s*[=:]\s*\S+", re.IGNORECASE), r"\1=[REDACTED_PASSWORD]"),
    # Base64로 인코딩된 인증 정보 (Basic auth)
    (re.compile(r"Basic\s+[A-Za-z0-9+/=]{20,}"), "Basic [REDACTED_BASE64]"),
    # .env 파일 경로의 값
    (re.compile(r"(\.env[^=]*=\s*)\S+"), r"\1[REDACTED_ENV_VALUE]"),
]


def sanitize_log(message: str) -> str:
    """로그 메시지에서 민감정보를 자동 제거.

    Authorization 헤더, ENC: 토큰, API 키 패턴,
    비밀번호, Base64 인증 정보 등을 마스킹한다.
    """
    result = message
    for pattern, replacement in _PATTERNS:
        result = pattern.sub(replacement, result)
    return result
