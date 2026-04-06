"""포맷 변환 엔진 모듈.

마크다운 → HTML (WordPress), 마크다운 정리 (티스토리),
서식 텍스트 (네이버) 변환을 담당한다.
"""

import re

import markdown
import html2text

from core.html_sanitizer import sanitize


def to_html(markdown_content: str) -> str:
    """마크다운 → WordPress용 HTML.

    변환 후 html_sanitizer.sanitize() 적용으로 XSS 방어.
    """
    raw_html = markdown.markdown(
        markdown_content,
        extensions=["extra", "nl2br", "sane_lists"],
    )
    return sanitize(raw_html)


def to_markdown(content: str, tags: list[str] = None) -> str:
    """티스토리용 마크다운 정리.

    제목: ##, ###
    하단 태그 목록 자동 생성
    """
    result = content.strip()

    # 태그 추가
    if tags:
        tag_line = " ".join(f"#{tag.replace(' ', '_')}" for tag in tags)
        result += f"\n\n---\n\n{tag_line}"

    return result


def to_naver_text(content: str, tags: list[str] = None) -> str:
    """네이버 블로그용 서식 텍스트 변환.

    - 소제목: ■
    - 리스트: ▶
    - 구분선: ---
    - 하단 해시태그 자동 생성
    """
    # 마크다운 → plain text (html2text 경유)
    html_content = markdown.markdown(content, extensions=["extra", "nl2br"])
    h = html2text.HTML2Text()
    h.ignore_links = False
    h.ignore_images = True
    h.body_width = 0
    text = h.handle(html_content)

    # 제목 변환: ## → ■, ### → ▶
    text = re.sub(r"^## (.+)$", r"■ \1", text, flags=re.MULTILINE)
    text = re.sub(r"^### (.+)$", r"▶ \1", text, flags=re.MULTILINE)

    # 나머지 마크다운 기호 정리
    text = re.sub(r"^#{1,6}\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)  # bold 제거
    text = re.sub(r"\*(.+?)\*", r"\1", text)  # italic 제거
    text = re.sub(r"^[-*] ", "▶ ", text, flags=re.MULTILINE)  # 리스트

    # 해시태그 추가
    if tags:
        hashtags = " ".join(f"#{tag.replace(' ', '')}" for tag in tags)
        text += f"\n\n---\n{hashtags}"

    return text.strip()
