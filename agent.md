# MemoFlow (`memo`) Agent Guide

> **"Fast to Record, Light to Manage"** — 빠른 기록과 가벼운 관리에 집중한 크로스 플랫폼 휘발성 메모/플래너 프로젝트 요약 문서입니다.

---

## 1. 프로젝트 개요

- **프로젝트명 / 버전**: MemoFlow (`packages/demo` 기준 `v2.0.8`)
- **서비스 컨셉**:
  - 무거운 캘린더·노트 앱과 달리 **단기 일정과 즉각적인 메모 작성·삭제**에 특화된 휘발성 플래너
  - 로고 컬러 기반 **테트리스 블록 컨셉**의 미니멀 UI
  - **오프라인 퍼스트**: `IndexedDB` (`memoflow_db`) 우선 저장 + `localStorage` 자동 폴백/하위 호환(`MEMO_LIST`·`MEMO_CONFIG` 자동 무손실 마이그레이션) 및 Capacitor Filesystem으로 네트워크 없이 기록하고, 필요 시 별도 백엔드 없이 **개인 Google Drive**로 블록 단위 LWW(Last-Write-Wins) 병합·백업 동기화
- **지원 플랫폼**:
  - **Web / PWA**: Webpack 5 + Workbox Service Worker, GitHub Pages 배포 (`https://yoonjonglyu.github.io/memo/`)
  - **Android**: Capacitor 8 기반 네이티브 앱 (`packages/demo/android/`, `.gitignore` 대상)
  - **Desktop**: Electron 23 + Electron Forge 6 (`dist/index.html` 로드)

---

## 2. 모노레포 구조

- **패키지 매니저 & 워크스페이스**: `pnpm` (`pnpm-workspace.yaml`: `packages/*`, `lerna.json`: `npmClient: "pnpm"`, `useWorkspaces: true`)
  - *참고*: `README.md`에는 `yarn` 명령 예시가 남아 있으나 실제 락파일(`pnpm-lock.yaml`)과 설정은 `pnpm` 기준입니다.
- **패키지 목록**:
  1. `packages/demo` (`memo-flow`, `v2.0.8`): 메인 크로스 플랫폼 애플리케이션 (Web / PWA / Android / Electron)
  2. `packages/isa-react-memo` (`isa-react-memo`, `v1.0.0`): 6종 테트리스 블록(`Memo`, `Todo`, `Note`, `Draft`, `Timer`, `Counter`), 테마(`light`/`dark`/`tetris`), v1/v2 백업 마이그레이션(`parseBackupPayload`) 및 LWW 병합·필터 유틸(`mergeBlocksLWW`, `extractTagsFromBlocks`, `matchesBlockFilter`)을 제공하는 독립 React 컴포넌트 라이브러리 (`babel` 트랜스파일 + `tsc --emitDeclarationOnly`). 현재 `packages/demo`는 자체 `src/` 구현을 사용합니다.

---

## 3. 기술 스택 (`packages/demo` 기준)

| 영역 | 기술 스택 |
| :--- | :--- |
| **Core** | React 18.2, TypeScript 4.9 (`strict: true`), Recoil 0.7, Axios 1.3, `isa-util` (`FlushQueue`, `download`, `loadCDN`, 타입 가드) |
| **Styling** | Tailwind CSS 4.1 (`@tailwindcss/postcss`), Styled-components 5, FontAwesome 6 |
| **Design Tokens** | `src/index.css` `@theme`: `--color-memo-m: #008b8b`, `--color-memo-o: #5d6dff`, `--color-memo-m2: #ff8c00`, `--color-memo-e: #ff5f5f`, `--radius-tetris: 2px` |
| **Build** | Webpack 5 (`webpack.config.js` + `build/webpack.{common,dev,prod}.js`), Babel 7, PostCSS 8, Workbox (`GenerateSW`), FaviconsWebpackPlugin |
| **Cross-Platform** | Capacitor 8 (`@capacitor/app`, `browser`, `core`, `filesystem`, `share`, `splash-screen`, `@capawesome/capacitor-google-sign-in`), Electron 23, Electron Forge 6 |
| **Testing & Docs** | Storybook 8 (`@storybook/react-webpack5`, Interaction Testing, a11y, Chromatic), MSW 2 (`msw-storybook-addon`), Jest 29 + React Testing Library (`ts-jest`, `babel-jest`, `jsdom`) |

---

## 4. 아키텍처 및 디렉터리 구조 (`packages/demo/src`)

### 진입점 및 실행 흐름
- `src/index.tsx`:
  - `process.env.NODE_ENV === 'development'`: MSW 서비스 워커(`src/mocks/worker.ts`) 실행 (`onUnhandledRequest: 'bypass'`) 후 렌더링
  - `process.env.NODE_ENV !== 'development'`: `/memo/service-worker.js` 등록 후 렌더링
- `src/App.tsx`: `RecoilRoot` > `ModalProvider` > `IndexPage` (`src/pages/index.tsx`)

### 주요 디렉터리 역할

- **`pages/index.tsx`**
  - 단일 메인 페이지. 상단 헤더(`MemoHeader`), 정렬 스위치(`SortSwitch`), 메인 보드(`MemoFeature`), 우측 로그 사이드바(`LogPanel`), 설정 모달(`SettingFeature`), 종료 확인 모달(`ExitModal`)을 조합합니다.
  - Android 하드웨어 뒤로가기(`useBackButton`) 처리 우선순위: **Setting 모달 닫기 → Log 패널 닫기 → Edit 모드 종료 → Exit 모달 표시**

- **`components/`** (Atomic Design)
  - `atoms/`, `molecules/`, `organisms/`, `layouts/`로 구성되며 대다수 컴포넌트에 `.stories.tsx`가 함께 위치합니다.
  - `organisms/Timer.tsx` (포모도로/카운트다운), `organisms/Counter.tsx` (체크인/카운터), `molecules/UndoToast.tsx` (삭제/클리어 즉시 복구), `layouts/BoardLayout.tsx` (반응형 CSS Grid `grid-flow-dense` 기반 Well 레이아웃)

- **`features/`** (도메인 UI 모듈)
  - `memo/`:
    - `MemoFeature` (`index.tsx`): `HOLD SLOT`(핀 고정 블록) + `BoardLayout`(일반 블록) 분리 렌더링, `wide`(`sm:col-span-2`) 배치, `MemoFilterState` 검색/타입/태그 필터 적용, `UndoToast` 연동, 30초 주기 만료 블록 자동 정리(`sweepExpiredBlocks`)
    - `MemoHeader`: 편집 모드, 로그 패널, 설정 모달 토글 버튼 + 동기화 상태·데일리 콤보 인디케이터 제공
    - `MemoItem`: `memo` / `todo` / `note` / `draft` / `timer` / `counter` 6종 카드 렌더링, 블록 회전(`rotate-block`: `normal`→`wide`→`compact` 1줄 접힘), HOLD 핀 토글, TTL 만료 설정(`∞`/`Today`/`24h`/`7d`), Todo 100% 완료 시 `CLEAR` 버튼, 편집 모드 시 순서 이동(`move-prev`/`move-next`) 및 삭제 버튼 표시
    - `MemoModal`: 새 카드 생성 모달 (`BLOCK_TYPE_LIST` 기반)
  - `setting/`:
    - `SettingFeature` (`index.tsx`): Step 기반 모달 라우팅
      - Step 0 (`SettingModal`): Google Drive 연결 및 Smart Sync(미리보기 Diff 포함)·Force Upload/Download, Import/Export/Trash/Snapshots/Get Started 이동, 3종 테마 선택(`light`/`dark`/`tetris`), 앱 정보(버전·Storage Engine·Last Sync·문의·개인정보처리방침)
      - Step 1 (`SettingImport`): JSON 파일 가져오기 (`FlowLog` 병합 및 자동 스냅샷 포함)
      - Step 2 (`SettingExport`): HTML / JSON / Markdown 내보내기 (`FlowLog` 포함)
      - Step 3 (`SettingDownload`): Web / Android 링크 안내
      - Step 4 (`SettingTrash`): 최근 30일 소프트 삭제된 블록 조회·복원(`Restore`)·영구 삭제(`Purge`)·비우기
      - Step 5 (`SettingSnapshots`): Sync/Download/Import 직전 자동 저장된 로컬 롤백 스냅샷(최대 5개) 및 수동 스냅샷 조회·롤백·삭제
  - `log/`:
    - `LogPanel`: 활동/상태 로그 사이드바. `Today`, `Yesterday`, `This Week`, `Older` 날짜 그룹화, 데일리 클리어 콤보 보드(`Combo`/`Cleared`/`Score`/`Rank`), `all` / `activity` / `status` 필터, 하단 Status 로그 직접 입력 지원

- **`domain/`** (도메인 모델 · 마이그레이션 · 레지스트리)
  - `domain/block.ts`: v2 블록 엔티티 스키마(`id`, `idx`, `type`, `props`, `createdAt`, `updatedAt`, `deletedAt`, `order`, `pinned`, `expiresAt`, `size`), `MemoFlowBackupV2`(`logs` 포함), `generateBlockId()`, `createOnboardingBlocks()`
  - `domain/migration.ts`: v1(`{ idx, type, props }[]`) 및 v2(`schemaVersion: 2`) 백업 무손실 파싱(`parseBackupPayload`, `normalizeBlock`) 및 `toActiveBlocks()`
  - `domain/blockRegistry.ts`: 6종 블록(`memo`, `todo`, `note`, `draft`, `timer`, `counter`)의 컬러·기본 생성기·Markdown/HTML 변환기·검색 텍스트 추출·`#태그` 파싱/필터링(`BLOCK_REGISTRY`, `BLOCK_TYPE_LIST`, `extractTagsFromBlocks`, `matchesBlockFilter`)를 단일 진실 공급원으로 관리
  - `domain/combo.ts`: `FlowLog[]` 기반 데일리 클리어 콤보·점수·랭크 계산(`calculateDailyCombo`)

- **`repositories/`** (로컬 퍼스트 Port & Adapter 저장소)
  - `repositories/blockRepository.ts`: `BlockRepository` 인터페이스 및 30일 툼스톤 정리(`TOMBSTONE_TTL_MS`)
  - `repositories/indexedDbBlockRepository.ts`: 네이티브 IndexedDB(`memoflow_db`: `blocks`, `config`, `meta` 스토어) 비동기 어댑터, 최초 실행 시 `localStorage` `MEMO_LIST`/`MEMO_CONFIG` 무손실 자동 마이그레이션(기존 키 보존)
  - `repositories/localStorageBlockRepository.ts`: `MEMO_LIST`, `MEMO_CONFIG`, `MEMO_TOMBSTONES`, `MEMO_META` 기반 하위 호환 폴백 어댑터
  - `repositories/memoryBlockRepository.ts`: 테스트용 인메모리 어댑터
  - `repositories/index.ts`: `getBlockRepository()`(IndexedDB 우선 → LocalStorage 자동 폴백)

- **`store/`** (Recoil 상태)
  - `memo/memoListState.ts`: `MemoState` atom (`BlockEntity[]`) + `MemoListState` selector (`deletedAt === null` 활성 블록 필터링 및 `MemoConfigState.sort`에 따른 `'oldest'`/`'latest'` 정렬)
  - `memo/memoFilterState.ts`: `MemoFilterState` (`types`, `searchQuery`, `tag`)
  - `toast/undoToastState.ts`: `UndoToastState` (삭제/클리어 즉시 복구 토스트 상태)
  - `config/memoConfigState.ts`: `MemoConfigState` (`{ sort: 'latest' | 'oldest', theme?: 'light' | 'dark' | 'tetris' }`)
  - `log/flowLogState.ts`: `FlowLogState` (`localStorageEffect('FLOW_LOGS')`), `FlowLogFilterState`, `VisibleLogsSelector` (`activity` 로그는 최근 7일만 유지, `status` 로그는 무기한 유지)
  - `sync/syncState.ts`: `SyncState` (`status: 'idle' | 'offline' | 'dirty' | 'syncing' | 'synced' | 'error'`, `connected`, `lastSyncedAt`, `lastError`, `storageEngine`)

- **`hooks/`** (ViewModel / 도메인 로직)
  - `useMemo.ts`: `blockId` 기반 6종 카드 CRUD, `FlushQueue({ debounceMs: 15 })` 기반 Repository 디바운스 저장, 소프트 삭제/클리어 + Undo 복구, HOLD 핀(`handleTogglePin`), 블록 회전(`handleRotateBlock`), TTL 만료(`handleSetExpiration`, `sweepExpiredBlocks`), 순서 이동(`handleMoveBlock`), 휴지통 API(`getTrashBlocks`, `hardDeleteTrashBlock`, `emptyTrash`), Note 편집 시 `noteDraftCache` + 직렬 Promise 큐(`addToNoteQueue`) 및 `lastMyActionId` 세션 가드
  - `useConfig.ts`: `BlockRepository` 기반 정렬 설정 초기화/토글 및 `SyncState.storageEngine` 동기화
  - `useLog.ts`: Activity / Status 로그 추가, 7일 경과 Activity 로그 정리 및 최대 `1000`건(`MAX_LOG_COUNT`) 제한
  - `useGoogleAuth.ts` / `useGoogleDrive.ts`: Web(`https://accounts.google.com/gsi/client`)과 Android(`@capawesome/capacitor-google-sign-in`) 분기 OAuth (`https://www.googleapis.com/auth/drive.file` 스코프), Drive Smart Sync 미리보기(`previewSync`)·실행(`executeSmartSync`), Force Upload/Download
  - `useExport.ts` / `useImport.ts`: `BLOCK_REGISTRY` 기반 HTML/Markdown 내보내기 및 `schemaVersion: 2` JSON 내보내기(`memoflow_*`), v1/v2 JSON 호환 가져오기(Web: `isa-util` `download`, Native: `@capacitor/filesystem` + `@capacitor/share`)
  - `useBackButton.ts`, `useDownload.ts`, `useType.ts`

- **`api/` & `services/`**
  - `api/core.ts`: Axios 인스턴스 (`timeout: 2500`). 응답 인터셉터가 `res.data`를 직접 반환합니다.
  - `api/memoApi.ts`: `getBlockRepository()`로 위임하는 하위 호환 파사드
  - `api/googleApi.ts` & `services/driveService.ts`: Google Drive v3 API를 통해 `MemoFlow` 폴더 및 `backup.json` 메타(`modifiedTime`) 조회·생성·업로드·다운로드 수행
  - `services/syncEngine.ts`: `mergeBlocksLWW()` 블록 단위 Last-Write-Wins 병합, 툼스톤 전파, v1 원격 백업 자동 업그레이드 및 Diff 요약 산출
  - `services/snapshotService.ts`: Sync/Download/Import/Rollback 직전 자동 스냅샷(최대 5개) 저장·복원·삭제
  - `services/notificationService.ts`: Web Audio API 기반 Focus Timer 완료 4음 차임 및 브라우저 `Notification` 알림

- **`providers/ModalProvider.tsx`** & **`mocks/`**
  - `ModalProvider`: React Context + `createPortal` 기반 `#modal-container` 제공
  - `mocks/handlers.ts`, `mocks/worker.ts`: 개발 환경 및 Storybook용 MSW 모의 API

---

## 5. 주요 스크립트 및 실행 방법

주요 명령은 `packages/demo` 패키지 기준으로 실행합니다 (`pnpm --filter memo-flow <script>` 또는 `cd packages/demo && pnpm <script>`).

| 스크립트 | 설명 |
| :--- | :--- |
| `dev` | Webpack Dev Server 실행 (`http://localhost:38888`, MSW 활성) |
| `build` | 프로덕션 번들 빌드 (`packages/demo/dist/` 생성, Workbox SW 포함) |
| `storybook` | Storybook 8 개발 서버 실행 (`http://localhost:6006`) |
| `build-storybook` | Storybook 정적 빌드 |
| `test-storybook` | Storybook 인터랙션 테스트 실행 (`--watch`) |
| `chromatic` | Chromatic 배포 |
| `test` | Jest + React Testing Library 실행 (`jest --watchAll`) |
| `dev:pc` | Electron 앱 실행 (`dist/index.html`을 로드하므로 `build` 선행 필요) |
| `start` / `package` / `make` | Electron Forge 실행 및 데스크톱 패키지 생성 |
| `deploy` | `predeploy`(`pnpm run build`) 후 `gh-pages -d dist` 배포 |

- **Windows PowerShell 검증 명령 (`packages/demo` 기준)**:
  - 타입 검사: `node ..\..\node_modules\typescript\bin\tsc --noEmit`
  - 단위 테스트: `node ..\..\node_modules\jest\bin\jest.js --watchAll=false --coverage=false --runInBand`
  - 프로덕션 빌드: `$env:NODE_ENV="production"; node ..\..\node_modules\webpack\bin\webpack.js --env env=prod`
- `packages/isa-react-memo`: `pnpm --filter isa-react-memo build` (`babel` 트랜스파일 + `tsc` `.d.ts` 생성 → `dist/`), `pnpm --filter isa-react-memo test` (`node __tests__/isa-react-memo.test.js`)

---

## 6. 코드 컨벤션 & 개발 시 주의사항 (Gotchas)

1. **환경 변수 이름 불일치 주의**
   - `README.md`에는 `GOOGLE_CID`, `GOOGLE_DEV_KEY`로 표기되어 있으나, 실제 `packages/demo/build/webpack.common.js`의 `DefinePlugin`은 `.env`의 `googleClientId`, `googleDevKey`, `googleClientIdAndroid`를 읽어 전역 상수 `googleCID`, `googleDevKey`, `googleClientIdAndroid`로 주입합니다.
   - Storybook(`.storybook/main.cjs`)에서는 `googleCID`, `googleDevKey`를 `'test'`로 목 주입합니다.
2. **로컬 저장소 및 v1/v2 하위 호환성**
   - `BlockRepository`는 브라우저에서 `IndexedDB` (`memoflow_db`)를 우선 사용하며, 불가 환경에서는 `localStorage`로 자동 폴백합니다. 최초 실행 시 기존 `localStorage` 키(`MEMO_LIST`, `MEMO_CONFIG`)를 무손실 마이그레이션하되 원본 키는 보존합니다.
   - `FlowLogState`는 환경과 무관하게 `localStorage('FLOW_LOGS')`를 사용합니다.
   - Export/Import 및 Google Drive 동기화는 v1 배열 JSON과 `schemaVersion: 2` JSON을 모두 지원합니다.
3. **블록 식별자 및 정렬 처리**
   - 모든 블록은 `id`(`idx`와 동기화, 기존 `init-1` 등 보존) 기준으로 CRUD 및 LWW 병합을 수행합니다. `MemoListState`가 정렬 순서(`oldest`/`latest`)를 제어하므로 UI 인덱스에 의존하지 않도록 `blockId`를 우선 전달합니다.
4. **Note 에디터 리렌더링 회피 패턴**
   - `useMemo.ts`의 `handleNote`는 타이핑 중 커서 튐을 방지하기 위해 `processNoteTaskWithSession(..., false)`(`shouldUpdateUI: false`)로 동작하며 모듈 레벨 `noteDraftCache`와 직렬 Promise 큐를 통해 불변성을 유지한 채 저장합니다. 블록 추가/삭제(`handleAddNoteItem`, `handleDeleteNoteItem`) 시에만 `shouldUpdateUI: true`로 UI를 재렌더링합니다.
5. **포맷팅 / 린트 규칙**
   - Prettier: `printWidth: 80`, `singleQuote: true`, `tabWidth: 2`, `arrowParens: "avoid"`
   - ESLint: `eslint:recommended`, `google`, `plugin:prettier/recommended`, `plugin:storybook/recommended` (`semi: always`, `no-implicit-coercion: error`)
   - 컴포넌트 Props 타입은 `<ComponentName>Props` 인터페이스 컨벤션을 따릅니다.
6. **기타 참고 사항**
   - `IndexPage.stories.tsx` 인터랙션 테스트는 `edit`, `setting`, `add-memo`, `delete-item`, `Setting`, `Cancel`, `ADD NEW BLOCK`, `CANCEL` 셀렉터에 의존하므로 유지해야 합니다.
   - Android 앱 ID 표기 차이: `capacitor.config.ts`는 `com.yoonjonglyu.memo`, `useDownload.ts` 및 README의 Play Store URL은 `com.yoonjongryu.memo`를 사용합니다.
