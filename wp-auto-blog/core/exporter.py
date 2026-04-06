"""플랫폼별 내보내기 모듈.

WordPress REST API 자동 발행, 네이버/티스토리 원고 저장,
URL 화이트리스트 검증, SQL 특수문자 이스케이핑을 담당한다.
"""

import re
import time
import webbrowser
from pathlib import Path

import requests

from core.html_sanitizer import sanitize
from core.log_sanitizer import sanitize_log

try:
    import pyperclip
    HAS_PYPERCLIP = True
except ImportError:
    HAS_PYPERCLIP = False

# URL 화이트리스트
ALLOWED_DOMAINS = [
    "blog.naver.com",
    "naver.com",
    "tistory.com",
    "*.tistory.com",
]

MAX_RETRIES = 3
RETRY_DELAY = 5

# SQL 이스케이핑 대상
_SQL_ESCAPE_MAP = {
    "'": "&#39;",
    '"': "&quot;",
    ";": "&#59;",
    "--": "&#45;&#45;",
    "/*": "&#47;&#42;",
}
_SQL_KEYWORDS = re.compile(r"\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|EXEC)\b", re.IGNORECASE)


def escape_fields(title: str, slug: str) -> tuple[str, str]:
    """title, slug에서 SQL 특수문자 이스케이핑."""
    safe_title = title
    safe_slug = slug

    for char, escape in _SQL_ESCAPE_MAP.items():
        safe_title = safe_title.replace(char, escape)

    safe_slug = re.sub(r"[^a-zA-Z0-9가-힣\-_]", "", slug)
    safe_slug = _SQL_KEYWORDS.sub("", safe_slug)

    return safe_title, safe_slug


def validate_url(url: str) -> bool:
    """브라우저 열기 전 URL 화이트리스트 검증."""
    from urllib.parse import urlparse
    parsed = urlparse(url)
    domain = parsed.netloc.lower()

    for allowed in ALLOWED_DOMAINS:
        if allowed.startswith("*."):
            if domain.endswith(allowed[1:]):
                return True
        elif domain == allowed or domain.endswith("." + allowed):
            return True
    return False


def export_wordpress(
    html_content: str,
    title: str,
    slug: str,
    tags: list[str] = None,
    featured_image_path: str = None,
    config: dict = None,
    draft: bool = False,
) -> dict:
    """WordPress REST API로 글 발행.

    흐름:
    1. HTML sanitize → XSS 방어
    2. escape_fields → SQL 특수문자 이스케이핑
    3. featured_image가 있으면 WP Media API로 업로드
    4. POST /wp-json/wp/v2/posts

    Returns: {"post_id": 123, "url": "https://...", "status": "publish/draft"}
    """
    safe_html = sanitize(html_content)
    safe_title, safe_slug = escape_fields(title, slug)

    wp_url = config["WP_URL"].rstrip("/")
    auth = (config["WP_USER"], config["WP_APP_PASSWORD"])

    # 이미지 업로드 (있으면)
    featured_media_id = None
    if featured_image_path and Path(featured_image_path).exists():
        featured_media_id = _upload_media(wp_url, auth, featured_image_path)

    # 글 발행
    post_data = {
        "title": safe_title,
        "slug": safe_slug,
        "content": safe_html,
        "status": "draft" if draft else "publish",
    }

    if tags:
        post_data["tags"] = _get_or_create_tags(wp_url, auth, tags)

    if featured_media_id:
        post_data["featured_media"] = featured_media_id

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            resp = requests.post(
                f"{wp_url}/wp-json/wp/v2/posts",
                json=post_data,
                auth=auth,
                timeout=30,
            )
            resp.raise_for_status()
            result = resp.json()
            return {
                "post_id": result["id"],
                "url": result.get("link", ""),
                "status": result.get("status", ""),
            }
        except requests.RequestException as e:
            if attempt < MAX_RETRIES:
                print(f"  ⚠ WP API 오류 (시도 {attempt}/{MAX_RETRIES}): {sanitize_log(str(e))}")
                time.sleep(RETRY_DELAY)
            else:
                print(f"  ✗ WP API {MAX_RETRIES}회 실패: {sanitize_log(str(e))}")
                raise


def _upload_media(wp_url: str, auth: tuple, image_path: str) -> int | None:
    """WordPress Media API로 이미지 업로드."""
    path = Path(image_path)
    content_type_map = {
        ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".gif": "image/gif", ".webp": "image/webp",
    }
    content_type = content_type_map.get(path.suffix.lower(), "application/octet-stream")

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            with open(path, "rb") as f:
                resp = requests.post(
                    f"{wp_url}/wp-json/wp/v2/media",
                    headers={
                        "Content-Disposition": f'attachment; filename="{path.name}"',
                        "Content-Type": content_type,
                    },
                    data=f.read(),
                    auth=auth,
                    timeout=60,
                )
            resp.raise_for_status()
            return resp.json()["id"]
        except requests.RequestException as e:
            if attempt < MAX_RETRIES:
                print(f"  ⚠ 이미지 업로드 재시도 ({attempt}/{MAX_RETRIES}): {sanitize_log(str(e))}")
                time.sleep(RETRY_DELAY)
            else:
                print(f"  ✗ 이미지 업로드 {MAX_RETRIES}회 실패. 이미지 없이 발행합니다.")
                return None


def _get_or_create_tags(wp_url: str, auth: tuple, tag_names: list[str]) -> list[int]:
    """WP에서 태그 ID를 조회하거나 없으면 생성."""
    tag_ids = []
    for name in tag_names:
        try:
            resp = requests.get(
                f"{wp_url}/wp-json/wp/v2/tags",
                params={"search": name},
                auth=auth,
                timeout=10,
            )
            existing = resp.json()
            if existing:
                tag_ids.append(existing[0]["id"])
            else:
                resp = requests.post(
                    f"{wp_url}/wp-json/wp/v2/tags",
                    json={"name": name},
                    auth=auth,
                    timeout=10,
                )
                tag_ids.append(resp.json()["id"])
        except Exception:
            pass
    return tag_ids


def export_naver(
    text_content: str,
    images: list[str] = None,
    output_dir: str = "output/naver_ready",
    program_name: str = "post",
    clipboard: bool = False,
) -> str:
    """네이버 원고 + 리사이즈 이미지를 저장."""
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    # 텍스트 저장
    txt_path = out / f"{program_name}.txt"
    txt_path.write_text(text_content, encoding="utf-8")

    # 이미지 리사이즈
    if images:
        from core.image_processor import resize_for
        img_dir = out / "images"
        for img_path in images:
            resize_for(img_path, "naver", str(img_dir))

    # 클립보드 복사
    if clipboard and HAS_PYPERCLIP:
        pyperclip.copy(text_content)
        print("  → 네이버 원고 클립보드 복사 완료")

    return str(txt_path)


def export_tistory(
    md_content: str,
    images: list[str] = None,
    output_dir: str = "output/tistory_ready",
    program_name: str = "post",
    clipboard: bool = False,
) -> str:
    """티스토리 원고 + 리사이즈 이미지를 저장."""
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    # 마크다운 저장
    md_path = out / f"{program_name}.md"
    md_path.write_text(md_content, encoding="utf-8")

    # 이미지 리사이즈
    if images:
        from core.image_processor import resize_for
        img_dir = out / "images"
        for img_path in images:
            resize_for(img_path, "tistory", str(img_dir))

    # 클립보드 복사
    if clipboard and HAS_PYPERCLIP:
        pyperclip.copy(md_content)
        print("  → 티스토리 원고 클립보드 복사 완료")

    return str(md_path)


def open_browser(url: str) -> None:
    """화이트리스트 검증 후 브라우저 열기."""
    if validate_url(url):
        webbrowser.open(url)
    else:
        print(f"  ⚠ 허용되지 않은 URL입니다: {url}")
        confirm = input("  열겠습니까? (y/n): ").strip().lower()
        if confirm == "y":
            webbrowser.open(url)
