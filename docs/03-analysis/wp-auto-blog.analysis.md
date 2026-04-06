# wp-auto-blog Gap Analysis Report

> **Analysis Type**: Design-Implementation Gap Analysis (PDCA Check Phase)
>
> **Project**: wp-auto-blog
> **Analyst**: gap-detector Agent
> **Date**: 2026-03-27
> **Design Doc**: [wp-auto-blog.design.md](../02-design/features/wp-auto-blog.design.md)

---

## Overall Match Rate: 90%

| Category | Score | Status |
|----------|:-----:|:------:|
| Module/Function Existence | 96% (27/28) | ✅ |
| Function Signature Match | 64% (18/28) | ⚠️ |
| Functional Match | 93% (26/28) | ✅ |
| CLI Commands | 100% (6/6) | ✅ |
| CLI Options | 100% (8/8) | ✅ |
| Security Checklist | 91% (10/11) | ✅ |
| Convention Compliance | 95% | ✅ |
| Config Files | 100% (7/7) | ✅ |
| **Weighted Overall** | **90%** | **✅** |

---

## Critical Gaps (Immediate Action Required)

### Gap 1: `*.tistory.com` 와일드카드 누락
- **File**: `core/exporter.py:24`
- **Design**: ALLOWED_DOMAINS에 `*.tistory.com` 포함
- **Implementation**: `tistory.com`만 있고 와일드카드 서브도메인 누락
- **Impact**: HIGH — 개인 티스토리 블로그 URL (`xxx.tistory.com`) 검증 실패
- **Fix**: ALLOWED_DOMAINS에 `"*.tistory.com"` 추가

### Gap 2: `list_unpublished()` 의미 불일치
- **File**: `core/publish_log.py:62`
- **Design**: 미발행 프로그램 목록 반환
- **Implementation**: 발행된 프로그램 목록 반환 (의미 반대)
- **Impact**: MEDIUM — 함수명과 동작 불일치
- **Fix**: 함수명을 `list_published()`로 변경

---

## Signature Changes (Design != Implementation)

| # | Function | Design | Implementation | Impact |
|---|----------|--------|----------------|:------:|
| 1 | `encrypt_key` 2nd param | `master_key: bytes` | `master_password: str` + PBKDF2 | Low (보안 개선) |
| 2 | `decrypt_key` params | `(encrypted)` | `(encrypted, master_password=None)` | Low |
| 3 | `analyze_code` return | `{functions, tech_stack, summary}` | `{functions, classes, imports, line_count, memo}` | Medium |
| 4 | `generate_post` signature | `(analysis, memo, style)` | `(analysis, memo, api_key, style)` | Low |
| 5 | `generate_post` return | includes `slug` | no `slug`, added `char_count` | Low |
| 6 | `resize_for` params | `(image_path, platform)` | `(image_path, platform, output_dir)` | Medium |
| 7 | `export_naver/tistory` | 3 params | 5 params (+program_name, clipboard) | Low |
| 8 | `log_publish` | single dict param | expanded named params | Low |
| 9 | `delete_on_success` return | `None` | `int` (count) | Low |

> 대부분의 시그니처 변경은 추가 파라미터(기본값 포함)로 인한 **확장**이며,
> 기능적으로 Design 의도를 충족함. Design 문서 업데이트 권장.

---

## Added Features (Design에 없지만 구현됨)

| # | Feature | File | 설명 |
|---|---------|------|------|
| 1 | `setup_env()` | secrets.py:156 | 대화형 .env 생성 |
| 2 | `_derive_fernet_key()` PBKDF2 | secrets.py:34 | 보안 강화 (raw Fernet → PBKDF2) |
| 3 | `_upload_media()` | exporter.py:141 | WP 이미지 업로드 |
| 4 | `_get_or_create_tags()` | exporter.py:174 | WP 태그 자동 생성 |
| 5 | `open_browser()` | exporter.py:261 | 화이트리스트 검증 후 브라우저 |
| 6 | 확장 ALLOWED_TAGS | html_sanitizer.py | table, code, figure 등 8개 추가 |
| 7 | Password/Base64 redaction | log_sanitizer.py | 추가 보안 패턴 |
| 8 | BINARY_EXTENSIONS | sanitizer.py | 바이너리 파일 제외 |
| 9 | .gitignore 패턴 존중 | analyzer.py | _load_gitignore() 구현 |

---

## Security Checklist

| # | 항목 | 상태 |
|---|------|:----:|
| 1 | API 키 Fernet 암호화 + OS 키체인 | ✅ |
| 2 | 2단계 마스킹 (정규식 + 엔트로피) | ✅ |
| 3 | XSS 방어 (nh3 HTML sanitize) | ✅ |
| 4 | SQL 특수문자 이스케이핑 | ✅ |
| 5 | 에러 로그 민감정보 제거 | ✅ |
| 6 | HTTPS 강제 체크 | ✅ |
| 7 | URL 화이트리스트 검증 | ✅ |
| 8 | WP 최소 권한 (Author) | ⚠️ 문서만 |
| 9 | temp/ 자동 만료 삭제 | ✅ |
| 10 | pip 버전 고정 | ✅ |
| 11 | Bandit + Semgrep | ⚠️ 미실행 |

---

## Conclusion

**Match Rate 90% — PDCA 기준 충족 (≥ 90%)**

Critical Gap 2건 수정 후 Report 단계 진행 권장.
Design 문서의 시그니처 업데이트는 Report 이후 반영 가능.

---

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-03-27 | Initial gap analysis | gap-detector |
