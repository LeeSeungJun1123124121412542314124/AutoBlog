"""API 키 암호화/복호화 + OS 키체인 연동 모듈.

Fernet 대칭 암호화를 사용하여 .env 파일의 API 키를 보호한다.
마스터 키는 OS 키체인에만 저장되며 .env에는 절대 포함하지 않는다.
"""

import os
import sys
import getpass
import base64
from pathlib import Path

from dotenv import load_dotenv, set_key
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from core.log_sanitizer import sanitize_log

SERVICE_NAME = "wp-auto-blog"
MASTER_KEY_ACCOUNT = "master-key"
ENV_PATH = Path(__file__).parent.parent / ".env"
ENV_EXAMPLE_PATH = Path(__file__).parent.parent / ".env.example"
ENC_PREFIX = "ENC:"

# keyring은 optional
try:
    import keyring
    HAS_KEYRING = True
except ImportError:
    HAS_KEYRING = False


def _derive_fernet_key(master_password: str) -> bytes:
    """마스터 비밀번호에서 Fernet 키를 파생."""
    salt = b"wp-auto-blog-salt-v1"
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=480_000,
    )
    key = base64.urlsafe_b64encode(kdf.derive(master_password.encode()))
    return key


def _get_master_key() -> str | None:
    """OS 키체인에서 마스터 키 로드. 없으면 None 반환."""
    if not HAS_KEYRING:
        return os.environ.get("WP_MASTER_KEY")
    try:
        return keyring.get_password(SERVICE_NAME, MASTER_KEY_ACCOUNT)
    except Exception:
        return os.environ.get("WP_MASTER_KEY")


def setup_master_key() -> None:
    """마스터 키를 사용자로부터 입력받아 OS 키체인에 저장."""
    print("\n[1/4] 마스터 키를 입력하세요 (최초 1회):")
    master_key = getpass.getpass("  → ")

    if not master_key or len(master_key) < 8:
        print("  ✗ 마스터 키는 8자 이상이어야 합니다.")
        sys.exit(1)

    if HAS_KEYRING:
        try:
            keyring.set_password(SERVICE_NAME, MASTER_KEY_ACCOUNT, master_key)
            print("  → OS 키체인에 저장 완료")
        except Exception as e:
            print(f"  ✗ 키체인 저장 실패: {sanitize_log(str(e))}")
            print("  → 환경변수 WP_MASTER_KEY로 대체 사용 가능")
            sys.exit(1)
    else:
        print("  ⚠ keyring 미설치 — 환경변수 WP_MASTER_KEY로 마스터 키를 전달하세요")
        print("  → pip install keyring 으로 설치하면 OS 키체인 사용 가능")
        return


def encrypt_key(plaintext: str, master_password: str) -> str:
    """Fernet으로 암호화 후 'ENC:' 접두사 붙여 반환."""
    fernet_key = _derive_fernet_key(master_password)
    f = Fernet(fernet_key)
    token = f.encrypt(plaintext.encode())
    return f"{ENC_PREFIX}{token.decode()}"


def decrypt_key(encrypted: str, master_password: str = None) -> str:
    """마스터 키로 Fernet 복호화.

    실패 시 키 값 미노출, 안전한 에러 메시지만 출력.
    """
    if master_password is None:
        master_password = _get_master_key()

    if not master_password:
        print("✗ 마스터 키를 찾을 수 없습니다.")
        print("  → python main.py setup 으로 키를 재설정하세요")
        print("  → 또는 환경변수 WP_MASTER_KEY를 설정하세요 (headless 환경)")
        sys.exit(1)

    if not encrypted.startswith(ENC_PREFIX):
        return encrypted

    token = encrypted[len(ENC_PREFIX):]
    fernet_key = _derive_fernet_key(master_password)
    try:
        f = Fernet(fernet_key)
        return f.decrypt(token.encode()).decode()
    except InvalidToken:
        print("✗ 복호화 실패 — 마스터 키가 일치하지 않습니다.")
        print("  → python main.py setup 으로 키를 재설정하세요")
        sys.exit(1)
    except Exception as e:
        print(f"✗ 복호화 오류 — {sanitize_log(str(e))}")
        sys.exit(1)


def load_config() -> dict:
    """.env 파일 로드 + ENC: 값 자동 복호화.

    HTTPS 강제 체크: WP_URL이 https:// 아니면 즉시 중단.
    """
    if not ENV_PATH.exists():
        print("✗ .env 파일이 없습니다.")
        print("  → python main.py setup 으로 초기 설정하세요")
        sys.exit(1)

    load_dotenv(ENV_PATH)

    master_password = _get_master_key()

    config = {}
    for key in ["WP_URL", "WP_USER", "WP_APP_PASSWORD", "CLAUDE_API_KEY"]:
        value = os.getenv(key)
        if value is None:
            print(f"✗ .env에 {key}가 없습니다.")
            print("  → python main.py setup 으로 재설정하세요")
            sys.exit(1)

        if value.startswith(ENC_PREFIX):
            config[key] = decrypt_key(value, master_password)
        else:
            config[key] = value

    # HTTPS 강제 체크
    wp_url = config.get("WP_URL", "")
    if not wp_url.startswith("https://"):
        print(f"✗ WP_URL이 HTTPS가 아닙니다: {wp_url[:20]}...")
        print("  → WordPress는 반드시 HTTPS로 운영해야 합니다.")
        sys.exit(1)

    return config


def setup_env(master_password: str) -> None:
    """대화형으로 .env 파일 생성."""
    # .env.example 기반 또는 새로 생성
    if not ENV_PATH.exists():
        ENV_PATH.touch()

    # WP 응용 프로그램 비밀번호
    print("\n[2/4] WordPress 응용 프로그램 비밀번호:")
    wp_password = getpass.getpass("  → ")
    encrypted_pw = encrypt_key(wp_password, master_password)
    set_key(str(ENV_PATH), "WP_APP_PASSWORD", encrypted_pw)
    print("  → .env에 암호화 저장 완료")

    # Claude API 키
    print("\n[3/4] Claude API 키:")
    claude_key = getpass.getpass("  → ")
    encrypted_key = encrypt_key(claude_key, master_password)
    set_key(str(ENV_PATH), "CLAUDE_API_KEY", encrypted_key)
    print("  → .env에 암호화 저장 완료")

    # WordPress URL
    print("\n[4/4] WordPress URL:")
    wp_url = input("  → ").strip()
    if not wp_url.startswith("https://"):
        print("  ✗ HTTPS가 아닙니다. https:// 로 시작하는 URL을 입력하세요.")
        sys.exit(1)
    set_key(str(ENV_PATH), "WP_URL", wp_url)
    print(f"  → HTTPS 확인 ✅")
    print("  → .env에 저장 완료")

    # WP 사용자명
    print("\nWordPress 사용자명 (기본: auto-poster):")
    wp_user = input("  → ").strip() or "auto-poster"
    set_key(str(ENV_PATH), "WP_USER", wp_user)

    print(f"\n세팅 완료! 테스트: python main.py memo test --dry-run")
