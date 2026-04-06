"""이미지 처리 모듈.

플랫폼별 리사이즈와 썸네일 자동 생성(Pillow)을 담당한다.
Pillow 미설치 시 원본 복사만 수행 (graceful degradation).
"""

import shutil
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
    HAS_PILLOW = True
except ImportError:
    HAS_PILLOW = False

# 플랫폼별 이미지 크기 (가로 px, None=비율유지)
PLATFORM_SIZES = {
    "wordpress": None,
    "naver": 860,
    "tistory": 800,
}

THUMBNAIL_SIZE = (1200, 630)

# 썸네일 기본 색상
THUMB_BG_COLOR = (70, 71, 211)  # primary indigo
THUMB_TEXT_COLOR = (255, 255, 255)


def resize_for(image_path: str, platform: str, output_dir: str) -> str | None:
    """플랫폼별 이미지 리사이즈.

    Pillow 미설치 시 원본을 output_dir에 복사.
    Returns: 출력 파일 경로 또는 None
    """
    src = Path(image_path)
    if not src.exists():
        return None

    dst_dir = Path(output_dir)
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst = dst_dir / src.name

    target_width = PLATFORM_SIZES.get(platform)

    if not HAS_PILLOW or target_width is None:
        shutil.copy2(src, dst)
        return str(dst)

    with Image.open(src) as img:
        if img.width > target_width:
            ratio = target_width / img.width
            new_height = int(img.height * ratio)
            img = img.resize((target_width, new_height), Image.LANCZOS)

        img.save(dst, quality=90)

    return str(dst)


def generate_thumb(
    program_name: str,
    description: str = "",
    output_path: str = None,
    template_path: str = None,
) -> str | None:
    """Pillow 텍스트 오버레이 방식 썸네일 생성.

    - 배경: 단색 (또는 템플릿 이미지)
    - 텍스트: 프로그램명 (큰 글씨) + 한줄 설명 (작은 글씨)
    - 크기: 1200x630px (OG 이미지 표준)

    Returns: 썸네일 파일 경로 또는 None (Pillow 미설치 시)
    """
    if not HAS_PILLOW:
        print("  ⚠ Pillow 미설치 — 썸네일 생성 건너뜀")
        return None

    width, height = THUMBNAIL_SIZE

    # 배경: 템플릿 또는 단색
    if template_path and Path(template_path).exists():
        img = Image.open(template_path).resize((width, height), Image.LANCZOS)
    else:
        img = Image.new("RGB", (width, height), THUMB_BG_COLOR)

    draw = ImageDraw.Draw(img)

    # 폰트 (시스템 기본 사용, 없으면 기본 폰트)
    try:
        font_large = ImageFont.truetype("arial.ttf", 64)
        font_small = ImageFont.truetype("arial.ttf", 32)
    except (OSError, IOError):
        font_large = ImageFont.load_default()
        font_small = font_large

    # 프로그램명 (중앙)
    bbox = draw.textbbox((0, 0), program_name, font=font_large)
    text_width = bbox[2] - bbox[0]
    x = (width - text_width) // 2
    y = height // 2 - 60
    draw.text((x, y), program_name, fill=THUMB_TEXT_COLOR, font=font_large)

    # 설명 (프로그램명 아래)
    if description:
        desc = description[:50]  # 최대 50자
        bbox_desc = draw.textbbox((0, 0), desc, font=font_small)
        desc_width = bbox_desc[2] - bbox_desc[0]
        x_desc = (width - desc_width) // 2
        draw.text((x_desc, y + 80), desc, fill=(200, 200, 255), font=font_small)

    # 저장
    if output_path is None:
        output_path = f"temp/thumb_{program_name.replace(' ', '_')}.png"

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    img.save(output_path, "PNG")
    return output_path
