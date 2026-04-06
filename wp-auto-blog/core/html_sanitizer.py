"""XSS 방어를 위한 HTML Sanitize 모듈.

nh3 라이브러리(Rust 기반)를 사용하여 화이트리스트 방식으로
안전한 태그/속성만 허용한다.
Claude API가 생성한 HTML이 WordPress에 그대로 발행되므로 필수 적용.
"""

import nh3

ALLOWED_TAGS = {
    "p", "h2", "h3", "h4",
    "ul", "ol", "li",
    "strong", "em", "b", "i",
    "a", "img", "br",
    "blockquote", "hr",
    "pre", "code",
    "table", "thead", "tbody", "tr", "th", "td",
    "figure", "figcaption",
}

ALLOWED_ATTRIBUTES = {
    "a": {"href", "title", "rel", "target"},
    "img": {"src", "alt", "width", "height"},
    "td": {"colspan", "rowspan"},
    "th": {"colspan", "rowspan"},
}

ALLOWED_URL_SCHEMES = {"http", "https", "mailto"}


def sanitize(html: str) -> str:
    """HTML을 sanitize하여 안전한 태그/속성만 남긴다.

    차단 대상:
    - script, iframe, object, embed, form, input, style, link 태그
    - 모든 on* 이벤트 속성 (onclick, onerror, onload 등)
    - javascript: URL 스킴
    - data: URL 스킴 (img 제외)

    a href, img src: http/https만 허용
    """
    return nh3.clean(
        html,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        url_schemes=ALLOWED_URL_SCHEMES,
        link_rel="noopener noreferrer",
        strip_comments=True,
    )
