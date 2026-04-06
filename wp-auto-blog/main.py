#!/usr/bin/env python3
"""wp-auto-blog - WordPress 자동 블로그 + 크로스포스팅 CLI.

코드와 메모만 넣으면 Claude API가 일반인 대상의 소개글을 자동 생성하고,
워드프레스에 자동 발행 + 네이버/티스토리 복붙용 원고까지 동시에 준비해준다.

Usage:
    python main.py setup                           최초 세팅
    python main.py memo <program-name>             코드+메모 -> 글 생성
    python main.py scan <project-path>             프로젝트 스캔 -> 글 생성
    python main.py post <program-name>             직접 작성 글 -> 발행
    python main.py log                             발행 이력 조회
    python main.py cleanup                         temp + 로그 정리
"""

import argparse
import sys
from pathlib import Path

from core.log_sanitizer import sanitize_log


def cmd_setup(args):
    """최초 세팅: 마스터 키 키체인 등록 + API 키 암호화."""
    from core.secrets import setup_master_key, setup_env, _get_master_key

    print("═" * 50)
    print("  wp-auto-blog 초기 설정")
    print("═" * 50)

    setup_master_key()
    master_key = _get_master_key()
    if master_key:
        setup_env(master_key)


def cmd_memo(args):
    """입력 방식 1: 코드+메모 폴더 -> 글 생성 -> 발행."""
    program = args.program_name
    memo_dir = Path("memos") / program

    if not memo_dir.exists():
        print(f"✗ memos/{program}/ 폴더가 없습니다.")
        print(f"  -> memos/{program}/ 에 코드 파일과 memo.txt를 넣어주세요.")
        sys.exit(1)

    # 메모 읽기
    memo = ""
    memo_file = memo_dir / "memo.txt"
    if memo_file.exists():
        memo = memo_file.read_text(encoding="utf-8")

    # 코드 파일 수집
    code_files = []
    for f in memo_dir.iterdir():
        if f.is_file() and f.name != "memo.txt" and f.suffix in (".py", ".js", ".ts", ".java", ".go", ".rs", ".c", ".cpp", ".rb", ".php", ".md"):
            code_files.append(f)

    if not code_files and not memo:
        print(f"✗ memos/{program}/ 에 코드 파일이나 memo.txt가 없습니다.")
        sys.exit(1)

    # 코드 분석
    from core.analyzer import analyze_code
    from core.sanitizer import mask_all, summarize_masked

    combined_code = ""
    for f in code_files:
        content = f.read_text(encoding="utf-8", errors="ignore")
        combined_code += f"\n# === {f.name} ===\n{content}\n"

    # 마스킹
    masked_code, mask_results = mask_all(combined_code)
    print(f"\n🔒 {summarize_masked(mask_results)}")

    # 분석
    analysis = analyze_code(masked_code, memo)
    analysis["files"] = [{"path": f.name, "content": masked_code, "language": f.suffix}]

    # 스크린샷 이미지 찾기
    images = [str(f) for f in memo_dir.iterdir() if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".gif")]

    _generate_and_publish(program, analysis, memo, images, args)


def cmd_scan(args):
    """입력 방식 2: 프로젝트 폴더 스캔 -> 글 생성 -> 발행."""
    project_path = args.project_path
    memo = args.memo or ""

    if not Path(project_path).exists():
        print(f"✗ 경로를 찾을 수 없습니다: {project_path}")
        sys.exit(1)

    from core.analyzer import scan_project
    from core.sanitizer import summarize_masked

    print(f"📂 프로젝트 스캔 중: {project_path}")
    analysis = scan_project(project_path)

    if "error" in analysis:
        print(f"✗ {analysis['error']}")
        sys.exit(1)

    print(f"  -> {analysis['total_files']}개 파일 분석 완료")
    if analysis["tech_stack"]:
        print(f"  -> 기술 스택: {', '.join(analysis['tech_stack'][:10])}")

    # 프로그램 이름 = 폴더명
    program = Path(project_path).name

    _generate_and_publish(program, analysis, memo, [], args)


def cmd_post(args):
    """입력 방식 3: 직접 작성 글 -> 발행."""
    program = args.program_name
    post_file = Path("posts") / f"{program}.md"

    if not post_file.exists():
        print(f"✗ posts/{program}.md 파일이 없습니다.")
        sys.exit(1)

    content = post_file.read_text(encoding="utf-8")

    # 제목 추출 (첫 번째 # 라인)
    title = program
    for line in content.split("\n"):
        if line.startswith("#"):
            title = line.lstrip("#").strip()
            break

    from core.converter import to_html, to_markdown, to_naver_text
    from core.html_sanitizer import sanitize

    post_data = {
        "title": title,
        "content": content,
        "ai_features": [],
        "tags": [],
        "char_count": len(content.replace("\n", "").replace(" ", "")),
    }

    _preview_and_confirm(post_data)

    if not args.dry_run:
        _export_all(program, post_data, [], args)


def cmd_log(args):
    """발행 이력 조회."""
    from core.publish_log import get_status

    entries = get_status()
    if not entries:
        print("아직 발행 이력이 없습니다.")
        return

    print(f"\n📋 발행 이력 ({len(entries)}건)")
    print("─" * 60)
    for e in entries:
        platforms = ", ".join(e.get("platforms", {}).keys())
        print(f"  [{e['published_at'][:10]}] {e['program']} -> {platforms}")
        print(f"    제목: {e['title']}")
        print()


def cmd_research(args):
    """트렌드 수집: 주제 관련 타 블로그 분석."""
    topic = args.topic

    from core.trend_cache import load_report, save_report, is_valid
    from core.trend_collector import TrendCollector
    from core.trend_analyzer import TrendAnalyzer

    # --list: 캐시 목록 조회
    if getattr(args, "list_cache", False):
        from core.trend_cache import list_cached
        entries = list_cached()
        if not entries:
            print("캐시된 트렌드 리포트가 없습니다.")
            return
        print(f"\n📦 캐시된 트렌드 리포트 ({len(entries)}개)")
        print("─" * 50)
        for e in entries:
            status = "✅" if e["valid"] else "⏰ 만료"
            print(f"  {status} {e['topic']} ({e['collected_at'][:10]})")
        return

    # --cleanup: 만료 캐시 정리
    if getattr(args, "cleanup_cache", False):
        from core.trend_cache import cleanup_expired
        deleted = cleanup_expired()
        print(f"🧹 만료된 트렌드 캐시 {deleted}건 삭제")
        return

    # 캐시 확인
    if not args.no_cache and is_valid(topic):
        cached = load_report(topic)
        if cached:
            print(f"📦 캐시된 트렌드 리포트 사용 (24시간 이내)")
            _display_trend_report(cached)
            return

    # 수집 실행
    print(f"\n🔍 트렌드 수집 시작: '{topic}'")
    print("─" * 50)

    collector = TrendCollector(
        rate_limit=1.0,
        max_results=args.max_results,
        platforms=args.platforms.split(",") if args.platforms else None,
    )
    crawl_results = collector.collect(topic)

    if not crawl_results:
        print("  ✗ 수집 결과가 없습니다.")
        return

    # 분석
    ai_mode = getattr(args, "ai_analysis", False)
    api_key = None
    if ai_mode:
        from core.secrets import load_config
        config = load_config()
        api_key = config.get("CLAUDE_API_KEY")
        print("\n📊 트렌드 분석 중 (AI 보강 모드)...")
    else:
        print("\n📊 트렌드 분석 중...")
    analyzer = TrendAnalyzer(ai_analysis=ai_mode, api_key=api_key)
    report = analyzer.analyze(topic, crawl_results)

    # 캐시 저장
    save_report(topic, report)

    # 결과 표시
    _display_trend_report(report)

    # 패턴 제안 (선택)
    if args.suggest_pattern:
        from core.pattern_learner import suggest_from_trend
        suggestions = analyzer.get_pattern_suggestions(report)
        suggest_from_trend(suggestions)


def cmd_patterns(args):
    """글쓰기 패턴 관리."""
    action = args.action

    if action == "list":
        from core.pattern_library import list_patterns
        patterns = list_patterns(include_suggested=args.all)

        if not patterns:
            print("사용 가능한 패턴이 없습니다.")
            return

        print(f"\n📋 글쓰기 패턴 ({len(patterns)}개)")
        print("─" * 50)
        for p in patterns:
            status = "✅" if p["status"] == "active" else "💡"
            source = f" [{p['source']}]" if p["source"] != "manual" else ""
            print(f"  {status} {p['name']}: {p['display_name']}{source}")
            print(f"     {p['description']}")

    elif action == "show":
        if not args.pattern_name:
            print("✗ 패턴 이름을 지정해주세요: patterns show <name>")
            return
        from core.pattern_library import load_pattern
        config = load_pattern(args.pattern_name)
        if not config:
            print(f"✗ 패턴을 찾을 수 없습니다: {args.pattern_name}")
            return

        print(f"\n📝 패턴: {config.get('display_name', config['name'])}")
        print("─" * 50)
        for section in config.get("structure", {}).get("sections", []):
            req = "필수" if section.get("required") else "선택"
            print(f"  [{req}] {section['name']}: {section.get('description', '')}")
        tone = config.get("tone", {})
        print(f"\n  톤: {tone.get('style', '')} / 격식도: {tone.get('formality', '')}")
        length = config.get("length", {})
        print(f"  길이: {length.get('min_chars', '')}~{length.get('max_chars', '')}자")

    elif action == "approve":
        if not args.pattern_name:
            print("✗ 패턴 이름을 지정해주세요: patterns approve <name>")
            return
        from core.pattern_learner import approve_suggestion
        approve_suggestion(args.pattern_name)

    elif action == "train":
        from core.publish_log import get_status
        from core.pattern_learner import learn_from_posts
        from core.secrets import load_config

        posts = get_status()
        if not posts:
            print("✗ 발행 이력이 없습니다.")
            return

        config = load_config()
        print(f"\n🎓 {len(posts)}개 글에서 패턴 학습 중...")
        results = learn_from_posts(posts, api_key=config.get("CLAUDE_API_KEY"))
        if results:
            print(f"  ✅ {len(results)}개 패턴 제안 생성됨 (patterns list --all로 확인)")
        else:
            print("  패턴을 추출하지 못했습니다.")

    elif action == "stats":
        from core.pattern_learner import get_stats
        stats = get_stats()
        if not stats:
            print("아직 패턴 사용 통계가 없습니다.")
            return

        print(f"\n📊 패턴 사용 통계")
        print("─" * 50)
        for name, data in stats.items():
            print(f"  {name}: {data['usage_count']}회 사용, 평균 적합도 {data['avg_fitness_score']:.0%}")

    else:
        print(f"✗ 알 수 없는 액션: {action}")
        print("  사용 가능: list, show, approve, train, stats")


def _display_trend_report(report: dict):
    """트렌드 리포트 표시."""
    print(f"\n📊 트렌드 리포트: '{report.get('topic', '')}'")
    print("─" * 50)

    sources = report.get("sources", [])
    crawled = sum(1 for s in sources if s.get("crawled"))
    print(f"  수집: {crawled}/{len(sources)}개 블로그")

    analysis = report.get("analysis", {})

    structure = analysis.get("common_structure", [])
    if structure:
        print(f"  공통 구조: {' → '.join(structure)}")

    avg = analysis.get("avg_length", {})
    if avg.get("chars"):
        print(f"  평균 길이: {avg['chars']:,}자 ({avg.get('paragraphs', 0)}단락)")

    keywords = analysis.get("top_keywords", [])
    if keywords:
        print(f"  인기 키워드: {', '.join(kw['keyword'] for kw in keywords[:5])}")

    tone = analysis.get("tone", {})
    if tone:
        print(f"  문체: {tone.get('style', '')} (격식도 {tone.get('formality', 0):.1f})")

    recs = report.get("recommendations", [])
    if recs:
        print(f"\n  💡 추천:")
        for rec in recs:
            print(f"    • {rec}")
    print()


def cmd_cleanup(args):
    """temp + 로그 정리."""
    from core.temp_manager import expire_old

    expired = expire_old()
    print(f"🧹 만료된 temp 파일 삭제: {expired}건")

    # 오래된 로그 정리
    logs_dir = Path("logs")
    if logs_dir.exists():
        import os
        from datetime import datetime, timezone, timedelta
        now = datetime.now(timezone.utc)
        log_count = 0
        for f in logs_dir.glob("*.log"):
            mtime = datetime.fromtimestamp(os.path.getmtime(f), tz=timezone.utc)
            if now - mtime > timedelta(days=30):
                f.unlink()
                log_count += 1
        if log_count:
            print(f"  -> 30일 이상 로그 삭제: {log_count}건")

    print("정리 완료!")


def _generate_and_publish(program, analysis, memo, images, args):
    """글 생성 -> 미리보기 -> 발행 공통 흐름."""
    if args.dry_run:
        print("\n🏃 Dry-run 모드: Claude API를 호출하지 않습니다.")
        print("  -> 분석 결과:")
        print(f"    함수: {analysis.get('functions', [])[:5]}")
        print(f"    클래스: {analysis.get('classes', [])[:5]}")
        print(f"    파일 수: {len(analysis.get('files', []))}")
        return

    from core.secrets import load_config
    from core.generator import generate_post, regenerate

    config = load_config()

    # 트렌드 리포트 로드 (있으면)
    trend_report = None
    if getattr(args, "with_trend", False) and memo:
        from core.trend_cache import load_report
        trend_report = load_report(memo)
        if trend_report:
            print("  📊 트렌드 리포트 반영 중...")

    # 패턴 로드
    pattern_config = None
    pattern_name = getattr(args, "pattern", None)
    if pattern_name:
        from core.pattern_library import load_pattern
        pattern_config = load_pattern(pattern_name)
        if pattern_config:
            print(f"  📝 패턴 적용: {pattern_config.get('display_name', pattern_name)}")
        else:
            print(f"  ⚠ 패턴 '{pattern_name}'을 찾을 수 없습니다. 기본 스타일로 진행.")
    elif getattr(args, "auto_pattern", False):
        from core.pattern_library import match_pattern
        tags = getattr(args, "tags", []) or []
        pattern_config = match_pattern(program, tags)
        if pattern_config:
            print(f"  📝 자동 매칭 패턴: {pattern_config.get('display_name', '')}")

    print("\n✨ Claude API로 블로그 글 생성 중...")
    post_data = generate_post(
        analysis=analysis,
        memo=memo,
        api_key=config["CLAUDE_API_KEY"],
        trend_report=trend_report,
        pattern_config=pattern_config,
    )

    if post_data.get("pattern_used"):
        score = post_data.get("fitness_score", 0)
        print(f"  📏 패턴 적합도: {score:.0%} ({post_data['pattern_used']})")

    # 미리보기 + 확인 루프
    while True:
        choice = _preview_and_confirm(post_data)

        if choice == "y":
            break
        elif choice == "n":
            print("  -> 재생성 중...")
            post_data = generate_post(analysis=analysis, memo=memo, api_key=config["CLAUDE_API_KEY"])
        elif choice == "e":
            print("  -> 수동 수정 후 Enter를 누르세요 (temp/에 저장됨)")
            from core.temp_manager import save_backup
            path = save_backup(program, {
                "title": post_data["title"],
                "body_markdown": post_data["content"],
                "ai_features": post_data["ai_features"],
                "tags": post_data["tags"],
            })
            print(f"  -> 파일: {path}")
            input("  수정 후 Enter -> ")
            # 수정된 파일 다시 읽기
            import json
            edited = json.loads(Path(path).read_text(encoding="utf-8"))
            post_data["content"] = edited["content"]["body_markdown"]
            post_data["title"] = edited["content"]["title"]
            break

    _export_all(program, post_data, images, args)


def _preview_and_confirm(post_data: dict) -> str:
    """미리보기 표시 + 사용자 확인."""
    print()
    print("─" * 50)
    print(f"📝 생성된 블로그 글 미리보기")
    print("─" * 50)
    print(f"제목: {post_data['title']}")
    print()
    # 본문 미리보기 (앞 500자)
    preview = post_data["content"][:500]
    if len(post_data["content"]) > 500:
        preview += "\n... (이하 생략)"
    print(preview)
    print()
    print("─" * 50)

    if post_data.get("ai_features"):
        print("🔍 AI가 파악한 기능 목록:")
        for i, f in enumerate(post_data["ai_features"], 1):
            print(f"  {i}. {f}")
        print()

    print(f"📊 글자 수: {post_data.get('char_count', '?')}자")
    print("─" * 50)

    choice = input("[y] 발행  [n] 재생성  [e] 수동 수정 후 발행 -> ").strip().lower()
    return choice if choice in ("y", "n", "e") else "y"


def _export_all(program, post_data, images, args):
    """3개 플랫폼 동시 출력."""
    from core.secrets import load_config
    from core.converter import to_html, to_markdown, to_naver_text
    from core.exporter import export_wordpress, export_naver, export_tistory, open_browser
    from core.image_processor import generate_thumb
    from core.publish_log import log_publish
    from core.temp_manager import save_backup, delete_on_success
    from core.sanitizer import summarize_masked

    config = load_config()
    platforms_result = {}

    # temp 백업
    save_backup(program, {
        "title": post_data["title"],
        "body_markdown": post_data["content"],
        "ai_features": post_data["ai_features"],
        "tags": post_data["tags"],
    })

    # 썸네일 생성
    thumb_path = None
    if not args.no_wp:
        thumb_path = generate_thumb(
            post_data["title"],
            post_data["ai_features"][0] if post_data.get("ai_features") else "",
        )

    # 1. WordPress
    if not args.no_wp:
        print("\n📤 WordPress 발행 중...")
        try:
            html_content = to_html(post_data["content"])
            slug = program.replace(" ", "-").lower()
            wp_result = export_wordpress(
                html_content=html_content,
                title=post_data["title"],
                slug=slug,
                tags=post_data.get("tags", []),
                featured_image_path=thumb_path,
                config=config,
                draft=args.draft,
            )
            platforms_result["wordpress"] = wp_result
            status = "임시저장" if args.draft else "발행"
            print(f"  ✅ WordPress {status} 완료: {wp_result.get('url', '')}")
        except Exception as e:
            print(f"  ✗ WordPress 실패: {sanitize_log(str(e))}")
            print(f"  -> temp/에 백업되어 있습니다. 수동 발행 가능합니다.")
            platforms_result["wordpress"] = {"status": "failed"}

    # 2. 네이버
    if not args.wp_only:
        print("\n📤 네이버 원고 생성 중...")
        naver_text = to_naver_text(post_data["content"], post_data.get("tags", []))
        naver_path = export_naver(
            naver_text, images,
            program_name=program,
            clipboard=args.clipboard,
        )
        platforms_result["naver"] = {"file": naver_path, "status": "saved"}
        print(f"  ✅ 네이버 원고 저장: {naver_path}")

        if args.open_browser:
            open_browser("https://blog.naver.com")

    # 3. 티스토리
    if not args.wp_only:
        print("\n📤 티스토리 원고 생성 중...")
        tistory_md = to_markdown(post_data["content"], post_data.get("tags", []))
        tistory_path = export_tistory(
            tistory_md, images,
            program_name=program,
            clipboard=args.clipboard,
        )
        platforms_result["tistory"] = {"file": tistory_path, "status": "saved"}
        print(f"  ✅ 티스토리 원고 저장: {tistory_path}")

        if args.open_browser:
            open_browser("https://www.tistory.com")

    # 발행 로그 기록
    log_publish(
        program=program,
        title=post_data["title"],
        mode=getattr(args, "mode", "memo"),
        platforms=platforms_result,
        char_count=post_data.get("char_count", 0),
        tags=post_data.get("tags", []),
    )

    # temp 삭제 (성공 시)
    if platforms_result.get("wordpress", {}).get("status") in ("publish", "draft"):
        deleted = delete_on_success(program)
        if deleted:
            print(f"\n🗑 temp 백업 {deleted}건 삭제")

    print("\n✅ 완료!")


def main():
    parser = argparse.ArgumentParser(
        description="wp-auto-blog - WordPress 자동 블로그 + 크로스포스팅",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    subparsers = parser.add_subparsers(dest="command", help="사용 가능한 명령어")

    # setup
    subparsers.add_parser("setup", help="최초 세팅 (마스터 키 + API 키 암호화)")

    # memo
    p_memo = subparsers.add_parser("memo", help="코드+메모 -> 글 생성 -> 발행")
    p_memo.add_argument("program_name", help="프로그램 이름 (memos/ 하위 폴더명)")

    # scan
    p_scan = subparsers.add_parser("scan", help="프로젝트 스캔 -> 글 생성 -> 발행")
    p_scan.add_argument("project_path", help="프로젝트 폴더 경로")
    p_scan.add_argument("--memo", help="간단한 설명 메모", default="")

    # post
    p_post = subparsers.add_parser("post", help="직접 작성 글 -> 발행")
    p_post.add_argument("program_name", help="프로그램 이름 (posts/이름.md)")

    # log
    subparsers.add_parser("log", help="발행 이력 조회")

    # cleanup
    subparsers.add_parser("cleanup", help="temp + 로그 정리")

    # research (트렌드 수집)
    p_research = subparsers.add_parser("research", help="트렌드 수집: 주제 관련 타 블로그 분석")
    p_research.add_argument("topic", help="검색 주제/키워드")
    p_research.add_argument("--max-results", type=int, default=10, help="검색 결과 수 (기본: 10)")
    p_research.add_argument("--platforms", help="플랫폼 필터 (콤마 구분: naver,tistory)")
    p_research.add_argument("--no-cache", action="store_true", help="캐시 무시하고 새로 수집")
    p_research.add_argument("--suggest-pattern", action="store_true", help="트렌드 기반 패턴 제안")
    p_research.add_argument("--ai-analysis", action="store_true", help="Claude AI로 분석 보강")
    p_research.add_argument("--list", dest="list_cache", action="store_true", help="캐시된 리포트 목록")
    p_research.add_argument("--cleanup", dest="cleanup_cache", action="store_true", help="만료된 캐시 정리")

    # patterns (패턴 관리)
    p_patterns = subparsers.add_parser("patterns", help="글쓰기 패턴 관리")
    p_patterns.add_argument("action", choices=["list", "show", "approve", "train", "stats"], help="수행할 작업")
    p_patterns.add_argument("pattern_name", nargs="?", help="패턴 이름 (show/approve 시)")
    p_patterns.add_argument("--all", action="store_true", help="제안 패턴도 포함")

    # 공통 옵션
    for p in [p_memo, p_scan, p_post]:
        p.add_argument("--draft", action="store_true", help="WP에 임시저장만")
        p.add_argument("--dry-run", action="store_true", help="API 호출 없이 테스트")
        p.add_argument("--wp-only", action="store_true", help="WP만 발행")
        p.add_argument("--no-wp", action="store_true", help="원고만 생성")
        p.add_argument("--category", default="소개", help="카테고리 (기본: 소개)")
        p.add_argument("--clipboard", action="store_true", help="클립보드 복사")
        p.add_argument("--open-browser", action="store_true", help="글쓰기 페이지 열기")
        p.add_argument("--verbose", action="store_true", help="상세 로그")
        p.add_argument("--pattern", help="글쓰기 패턴 이름 (예: tutorial, program-intro)")
        p.add_argument("--auto-pattern", action="store_true", help="주제 기반 패턴 자동 매칭")
        p.add_argument("--with-trend", action="store_true", help="캐시된 트렌드 리포트 반영")

    args = parser.parse_args()

    if args.command is None:
        parser.print_help()
        sys.exit(0)

    commands = {
        "setup": cmd_setup,
        "memo": cmd_memo,
        "scan": cmd_scan,
        "post": cmd_post,
        "log": cmd_log,
        "cleanup": cmd_cleanup,
        "research": cmd_research,
        "patterns": cmd_patterns,
    }

    try:
        commands[args.command](args)
    except KeyboardInterrupt:
        print("\n중단됨.")
        sys.exit(1)
    except Exception as e:
        print(f"\n✗ 오류: {sanitize_log(str(e))}")
        if getattr(args, "verbose", False):
            import traceback
            traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()
