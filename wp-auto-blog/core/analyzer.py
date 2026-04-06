"""코드/프로젝트 분석기 모듈.

코드 파일을 분석하여 기능 목록, 기술 스택, 구조 정보를 추출한다.
프로젝트 폴더 자동 스캔 기능도 제공한다.
"""

import os
import re
from pathlib import Path

from core.sanitizer import mask_all, is_sensitive, BINARY_EXTENSIONS

# 메인 진입점으로 인식하는 파일명
ENTRY_POINTS = {
    "main.py", "app.py", "index.py", "run.py", "manage.py",
    "index.js", "index.ts", "app.js", "app.ts", "server.js", "server.ts",
    "main.go", "main.rs", "Main.java", "Program.cs",
}

# 의존성 파일
DEP_FILES = {
    "requirements.txt", "Pipfile", "pyproject.toml",
    "package.json", "yarn.lock", "pnpm-lock.yaml",
    "Cargo.toml", "go.mod", "build.gradle", "pom.xml",
}

# 스캔 제외 폴더
SKIP_DIRS = {
    ".git", "node_modules", "__pycache__", "dist", "build",
    ".venv", "venv", "env", ".tox", ".eggs", ".mypy_cache",
    ".pytest_cache", "htmlcov", "coverage",
}

# 언어별 확장자
LANGUAGE_MAP = {
    ".py": "Python", ".js": "JavaScript", ".ts": "TypeScript",
    ".jsx": "React JSX", ".tsx": "React TSX",
    ".java": "Java", ".go": "Go", ".rs": "Rust",
    ".c": "C", ".cpp": "C++", ".h": "C/C++ Header",
    ".cs": "C#", ".rb": "Ruby", ".php": "PHP",
    ".swift": "Swift", ".kt": "Kotlin",
    ".sh": "Shell", ".bash": "Bash",
}

MAX_LINES = 500


def detect_language(filepath: str) -> str:
    """파일 확장자 기반 프로그래밍 언어 감지."""
    ext = Path(filepath).suffix.lower()
    return LANGUAGE_MAP.get(ext, "Unknown")


def summarize_large(code: str, max_lines: int = MAX_LINES) -> str:
    """큰 파일에서 함수/클래스 시그니처만 추출 (요약 모드)."""
    lines = code.split("\n")
    if len(lines) <= max_lines:
        return code

    signatures = []
    for line in lines:
        stripped = line.strip()
        # Python
        if stripped.startswith(("def ", "class ", "async def ")):
            signatures.append(line)
        # JavaScript/TypeScript
        elif re.match(r"^\s*(export\s+)?(function|class|const\s+\w+\s*=\s*(?:async\s+)?(?:\(|function))", stripped):
            signatures.append(line)
        # Java/C#
        elif re.match(r"^\s*(public|private|protected|static)\s+", stripped) and "(" in stripped:
            signatures.append(line)

    header = f"# [요약 모드: 원본 {len(lines)}줄 → 시그니처만 추출]\n\n"
    return header + "\n".join(signatures)


def extract_tech(files: list[dict]) -> list[str]:
    """의존성 파일에서 사용 기술/라이브러리 추출."""
    techs = set()

    for file_info in files:
        name = Path(file_info["path"]).name
        content = file_info.get("content", "")

        if name == "requirements.txt":
            for line in content.split("\n"):
                line = line.strip()
                if line and not line.startswith("#"):
                    pkg = re.split(r"[=<>!~]", line)[0].strip()
                    if pkg:
                        techs.add(pkg)

        elif name == "package.json":
            import json
            try:
                pkg = json.loads(content)
                for section in ["dependencies", "devDependencies"]:
                    if section in pkg:
                        techs.update(pkg[section].keys())
            except json.JSONDecodeError:
                pass

        elif name == "Cargo.toml":
            in_deps = False
            for line in content.split("\n"):
                if line.strip() == "[dependencies]":
                    in_deps = True
                elif line.strip().startswith("["):
                    in_deps = False
                elif in_deps and "=" in line:
                    techs.add(line.split("=")[0].strip())

    return sorted(techs)


def analyze_code(code: str, memo: str = "") -> dict:
    """코드 문자열을 분석하여 기능 요약 생성."""
    lines = code.split("\n")
    functions = []
    classes = []
    imports = []

    for line in lines:
        stripped = line.strip()
        if stripped.startswith(("def ", "async def ")):
            func_name = re.match(r"(?:async\s+)?def\s+(\w+)", stripped)
            if func_name:
                functions.append(func_name.group(1))
        elif stripped.startswith("class "):
            cls_name = re.match(r"class\s+(\w+)", stripped)
            if cls_name:
                classes.append(cls_name.group(1))
        elif stripped.startswith(("import ", "from ")):
            imports.append(stripped)

    return {
        "functions": functions,
        "classes": classes,
        "imports": imports,
        "line_count": len(lines),
        "memo": memo,
    }


def scan_project(project_path: str) -> dict:
    """프로젝트 폴더를 자동 스캔.

    우선순위: README → 메인 진입점 → 핵심 모듈 → 의존성 파일 → 폴더 구조
    스캔 제외: SKIP_DIRS, BINARY_EXTENSIONS, is_sensitive()
    """
    root = Path(project_path)
    if not root.exists() or not root.is_dir():
        return {"error": f"경로를 찾을 수 없습니다: {project_path}"}

    files = []
    readme_content = ""
    structure_lines = []
    dep_files = []

    # .gitignore 패턴 로드
    gitignore_patterns = _load_gitignore(root)

    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root)

        # 제외 폴더 건너뛰기
        dirnames[:] = [
            d for d in dirnames
            if d not in SKIP_DIRS and not d.startswith(".")
        ]

        depth = rel_dir.count(os.sep)
        if depth <= 2:
            indent = "  " * depth
            structure_lines.append(f"{indent}{os.path.basename(dirpath)}/")

        for filename in filenames:
            filepath = os.path.join(dirpath, filename)
            rel_path = os.path.relpath(filepath, root)

            # 민감 파일 제외
            if is_sensitive(rel_path):
                continue

            # .gitignore 패턴 제외
            if _matches_gitignore(rel_path, gitignore_patterns):
                continue

            # 바이너리 제외
            if Path(filename).suffix.lower() in BINARY_EXTENSIONS:
                continue

            # README 우선 읽기
            if filename.lower() in ("readme.md", "readme.txt", "readme.rst", "readme"):
                try:
                    readme_content = Path(filepath).read_text(encoding="utf-8", errors="ignore")
                except Exception:
                    pass
                continue

            # 의존성 파일
            if filename in DEP_FILES:
                try:
                    content = Path(filepath).read_text(encoding="utf-8", errors="ignore")
                    dep_files.append({"path": rel_path, "content": content})
                except Exception:
                    pass
                continue

            # 코드 파일 읽기
            try:
                content = Path(filepath).read_text(encoding="utf-8", errors="ignore")
            except Exception:
                continue

            # 대용량 파일 요약
            if len(content.split("\n")) > MAX_LINES:
                content = summarize_large(content)

            # 민감정보 마스킹
            content, _ = mask_all(content)

            priority = 0
            if filename in ENTRY_POINTS:
                priority = 1
            elif filename in DEP_FILES:
                priority = 2

            files.append({
                "path": rel_path,
                "content": content,
                "language": detect_language(filename),
                "priority": priority,
            })

    # 우선순위 정렬 (낮은 번호 = 높은 우선순위)
    files.sort(key=lambda f: f["priority"])

    tech_stack = extract_tech(dep_files)

    return {
        "files": files,
        "readme": readme_content,
        "tech_stack": tech_stack,
        "structure": "\n".join(structure_lines),
        "total_files": len(files),
    }


def _load_gitignore(root: Path) -> list[str]:
    """프로젝트 루트의 .gitignore 패턴 로드."""
    gitignore = root / ".gitignore"
    if not gitignore.exists():
        return []
    patterns = []
    for line in gitignore.read_text(errors="ignore").split("\n"):
        line = line.strip()
        if line and not line.startswith("#"):
            patterns.append(line)
    return patterns


def _matches_gitignore(rel_path: str, patterns: list[str]) -> bool:
    """파일이 .gitignore 패턴에 해당하는지 체크."""
    import fnmatch
    for pattern in patterns:
        pattern = pattern.rstrip("/")
        if fnmatch.fnmatch(rel_path, pattern) or fnmatch.fnmatch(os.path.basename(rel_path), pattern):
            return True
    return False
