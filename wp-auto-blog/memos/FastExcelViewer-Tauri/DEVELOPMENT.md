# FastExcelViewer-Tauri

Tauri 기반 고성능 Excel 뷰어 데스크톱 애플리케이션.
Rust 백엔드에서 Excel 파일을 파싱하고, React 프론트엔드에서 가상화된 그리드로 렌더링한다.

## 기술 스택

| 영역 | 기술 | 버전 | 역할 |
|------|------|------|------|
| 데스크톱 프레임워크 | Tauri | 2.9.5 | 네이티브 윈도우, IPC, 번들링 |
| 백엔드 언어 | Rust | 1.77.2+ | Excel 파싱, 파일 시스템 |
| Excel 파싱 | umya-spreadsheet | 2.3 | .xlsx 읽기/쓰기 |
| 비동기 런타임 | Tokio | 1.x | 논블로킹 I/O |
| 프론트엔드 | React + TypeScript | 19.x / 5.9 | UI |
| 빌드 도구 | Vite | 7.x | 번들링, HMR |
| 스타일링 | Tailwind CSS | 4.x | 유틸리티 CSS |
| 상태관리 | Zustand | 5.x | 전역 상태 |
| 가상화 | @tanstack/react-virtual | 3.x | 대용량 행 렌더링 |
| 파일 다이얼로그 | @tauri-apps/plugin-dialog | 2.x | 폴더 선택 다이얼로그 |

## 실행 방법

```bash
# 개발 모드 (Vite HMR + Rust 핫리로드)
npm run tauri:dev

# 프로덕션 빌드 (exe + msi + nsis 설치파일)
npm run tauri:build
```

빌드 결과물: `src-tauri/target/release/bundle/`

## 프로젝트 구조

```
FastExcelViewer-Tauri/
├── src/                          # React 프론트엔드
│   ├── main.tsx                  # React 진입점
│   ├── App.tsx                   # 메인 레이아웃
│   ├── index.css                 # 글로벌 스타일 (Tailwind)
│   ├── components/
│   │   ├── DataGrid.tsx          # 메인 그리드 (가상화 + 병합셀 오버레이)
│   │   ├── FileExplorer.tsx      # 좌측 파일 탐색기 사이드바
│   │   ├── SearchBar.tsx         # 셀 내용 검색 (Ctrl+F)
│   │   ├── SheetTabs.tsx         # 시트 탭 네비게이션
│   │   └── Toolbar.tsx           # 상단 툴바
│   ├── store/
│   │   └── useAppStore.ts        # Zustand 전역 상태
│   └── utils/
│       └── tauri-commands.ts     # Tauri IPC 래퍼 + 타입 정의
├── src-tauri/                    # Rust 백엔드
│   ├── src/
│   │   ├── main.rs               # Tauri 앱 진입점
│   │   ├── lib.rs                # Tauri 커맨드 핸들러 (7개)
│   │   └── excel.rs              # Excel 파싱 로직 (umya-spreadsheet)
│   ├── Cargo.toml                # Rust 의존성
│   ├── tauri.conf.json           # Tauri 설정 (윈도우, 빌드, 번들)
│   └── capabilities/             # 보안 권한 설정
├── package.json                  # NPM 의존성 + 스크립트
└── DEVELOPMENT.md                # 이 문서
```

## 아키텍처

### 데이터 흐름

```
사용자 → 폴더 선택 → list_excel_files (Rust)
       → 파일 클릭 → get_excel_sheets (Rust) → 시트 목록
                   → read_excel_sheet (Rust) → SheetData (JSON)
                   → Zustand Store 업데이트
                   → DataGrid 가상화 렌더링
```

### 컴포넌트 계층

```
App
├── Toolbar              상단바: 검색, Excel에서 열기, 폴더 열기 버튼
│   └── SearchBar        Ctrl+F 검색, 300ms 디바운스, 매치 하이라이트
├── FileExplorer         좌측 사이드바 (320px): 폴더 선택, 파일 목록, 기본폴더 저장
├── SheetTabs            시트 탭: 시트명 + 행×열 카운트 표시
└── DataGrid             메인 영역: 가상화 그리드 + 셀 편집 + 병합셀 오버레이
```

### Tauri 커맨드 (Rust → Frontend IPC)

| 커맨드 | 기능 | 비동기 |
|--------|------|--------|
| `get_excel_sheets` | 시트 목록 조회 (이름, 행수, 열수) | spawn_blocking |
| `read_excel_sheet` | 시트 전체 데이터 읽기 (셀값, 스타일, 병합, 크기) | spawn_blocking |
| `read_excel_sheet_range` | 범위 지정 읽기 (페이지네이션용, 예비) | spawn_blocking |
| `list_excel_files` | 폴더 내 Excel 파일 재귀 탐색 | 동기 |
| `update_excel_cell` | 셀 값 수정 후 파일 저장 | spawn_blocking |
| `open_in_excel` | OS 기본 앱(Excel)으로 파일 열기 | 동기 |
| `open_folder` | OS 파일 탐색기로 폴더 열기 | 동기 |

### 상태 관리 (Zustand)

```typescript
// useAppStore.ts - 전역 상태
{
  currentFilePath    // 현재 열린 파일 경로
  currentFolder      // 현재 선택된 폴더
  excelFiles[]       // 폴더 내 Excel 파일 목록
  sheets[]           // 시트 메타데이터 (SheetInfo[])
  currentSheetName   // 활성 시트 이름
  currentSheetData   // 시트 데이터 (SheetData)
  isLoading          // 로딩 상태
  error              // 에러 메시지
  fileSearchQuery    // 파일명 검색어
  cellSearchQuery    // 셀 내용 검색어
  defaultFolder      // 기본 폴더 (localStorage 연동)
}
```

## 데이터 구조 (Rust ↔ TypeScript)

```typescript
interface SheetData {
  name: string;
  rows: CellData[][];       // 2D 셀 배열
  row_count: number;
  col_count: number;
  merged_cells: MergedCell[];
  column_widths: number[];   // 픽셀 (Excel 문자단위 × 7)
  row_heights: number[];     // 픽셀 (Excel 포인트 × 1.33)
}

interface CellData {
  value: string;
  style?: CellStyle;
}

interface CellStyle {
  bg_color?: string;         // "#RRGGBB" (기본색 제외)
  font_color?: string;       // "#RRGGBB" (기본 검정 제외)
  font_bold: boolean;
  font_italic: boolean;
  font_size?: number;
  horizontal_align?: string; // left, center, right
  vertical_align?: string;   // top, center, bottom
}

interface MergedCell {
  start_row: number;         // 0-indexed
  start_col: number;
  end_row: number;
  end_col: number;
}
```

## 주요 기능

### Excel 파일 처리
- 지원 형식: `.xlsx`, `.xls`, `.xlsm`, `.xlsb` (목록 탐색), `.xlsx` (읽기/쓰기)
- 네트워크 경로(UNC) 지원
- 다중 시트 지원 + 시트 탭 전환
- 셀 값 수정 후 파일 저장 (더블클릭 → Enter)

### 셀 렌더링
- **가상화**: @tanstack/react-virtual로 보이는 행만 렌더링 (overscan: 10)
- **셀 스타일**: 배경색, 글자색, 볼드, 이탤릭, 폰트크기, 수평/수직 정렬
- **병합 셀**: colSpan은 인라인, rowSpan은 absolute 오버레이 방식
- **열/행 크기**: Excel 원본 크기 반영 + 헤더 드래그로 사용자 조절

### 검색 (Ctrl+F)
- 300ms 디바운스 클라이언트 검색
- Enter/Shift+Enter로 다음/이전 매치 이동
- 매치 셀 노란색 하이라이트

### 파일 탐색기
- 폴더 선택 후 Excel 파일 재귀 탐색
- 파일명 검색 필터
- 기본 폴더 localStorage 저장

## 기술 상세

### Excel 날짜 처리 (excel.rs)
- Excel 시리얼 넘버 → YYYY-MM-DD 변환
- 1900년 2월 29일 윤년 버그 보정 포함
- chrono 없이 자체 날짜 계산

### 단위 변환
- 열 너비: Excel 문자 단위 × 7 = 픽셀 (기본 8.43문자 = 59px)
- 행 높이: Excel 포인트 × 1.33 = 픽셀 (기본 15pt = 20px)

### 인덱싱
- 프론트엔드: 0-indexed
- umya-spreadsheet: 1-indexed
- 변환: Rust 커맨드에서 `+1` 처리

### rowSpan 오버레이 구현
1. 병합 셀을 `rowSpanMerges` (다중 행)와 `colSpan` (단일 행)으로 분류
2. `mergedCellSet`으로 병합 영역 셀을 일반 렌더링에서 제외
3. rowSpan 병합은 `position: absolute` 오버레이로 그리드 위에 배치
4. `rowOffsets` / `columnOffsets`로 정확한 위치 계산

## 해결한 문제들

| 문제 | 원인 | 해결 |
|------|------|------|
| 스크롤 시 오버레이 깜빡임 | visibleRowSpanMerges 필터링 불일치 | 모든 rowSpan 병합 항상 렌더링 |
| 행 높이 불일치 | virtualizer와 오버레이 높이 계산 차이 | getRowHeight 함수 공유 |
| 열 너비 조절 불가 | 리사이즈 기능 미구현 | 헤더 드래그 핸들 + columnWidthOverrides |

## 향후 개선 사항

- [ ] 대용량 데이터 성능 최적화
- [ ] 셀 선택 및 복사 기능
- [ ] 인쇄 미리보기
- [ ] 열 고정 (Freeze Panes)
