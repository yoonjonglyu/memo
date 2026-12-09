# 📝 MemoFlow : 간편한 메모와 휘발성 플래너

<p align="center">
  <a href="https://github.com/yoonjonglyu/memo/blob/main/README.md"><strong>English</strong></a> | 
  <a href="https://github.com/yoonjonglyu/memo/blob/main/packages/demo/README.md">한국어</a>
</p>

> **"기록은 빠르게, 관리는 가볍게"**  
> 복잡한 기능 없이 즉각적인 메모와 단기 일정을 관리하는 **로컬 퍼스트 휘발성 플래너**입니다.  
> 개인 구글 드라이브 블록 단위 동기화로 Android, Windows, Web 어디서든 동일한 경험을 제공합니다.

---

## 🔹 Service Concept

기존의 무거운 캘린더나 복잡한 노트 앱과 차별화된 **가벼움과 집중**을 지향합니다.

- **단기 집중**: 빠르게 기록하고 완료 즉시 비워내는 휘발성 일정을 관리합니다.
- **테트리스 디자인**: 6종 컬러 블록(`Memo`, `Todo`, `Note`, `Draft`, `Focus Timer`, `Counter`)을 고정(`HOLD`)·회전(`1×1`/`2×1`/`Compact`)·밀착 배치(`grid-flow-dense`)하고 완료 시 콤보로 정리합니다.
- **오프라인 퍼스트**: `IndexedDB`(`memoflow_db`) 우선 저장 및 기존 `localStorage` 데이터 무손실 자동 마이그레이션·폴백, Capacitor Filesystem을 통해 네트워크 없이도 즉시 기록합니다.

---

## 🚀 Key Features

### 1. 6종 테트리스 블록 & 휘발성 UX

- **6종 블록 타입**: `Memo`(빠른 메모), `Todo`(100% 완료 시 `Clear` 지원), `Note`(제목+구조화 메모), `Draft`(장문 작성+글자 수 카운트), `Focus Timer`(5m/10m/25m 프리셋 + Web Audio 완료 차임·브라우저 알림), `Counter`(습관/체크인 카운터 + 목표 진행률)
- **HOLD 슬롯 & 블록 회전**: 중요한 카드는 상단 `HOLD SLOT`에 고정하고, 카드별 회전 버튼으로 `기본(1×1)` → `가로 확장(2×1)` → `1줄 접힘(Compact)` 전환을 지원합니다.
- **TTL 자동 만료 · Undo · 30일 휴지통**: 블록별 유효기간(`Today`, `24h`, `7d`, `∞`)을 설정해 자동 정리하고, 삭제/클리어 직후 `Undo` 토스트 또는 설정 내 30일 `Trash`에서 즉시 복원할 수 있습니다.
- **검색 · `#태그` · 타입 필터**: `Ctrl/Cmd + K` 즉시 검색, 본문 `#태그` 자동 추출 필터 칩, 상단 블록 타입별 필터를 지원합니다.
- **데일리 클리어 콤보 & Flow Log**: `FlowLog`에서 활동/상태 로그와 함께 오늘의 클리어 수, 콤보 체인, 점수, 랭크(`READY` → `T-SPIN MASTER`)를 확인할 수 있습니다.
- **3종 테마 프리셋**: `Light`, `Dark`, `Tetris`(아케이드 그리드 + 네온 컬러) 테마를 원클릭 전환할 수 있습니다.

### 2. 로컬 퍼스트 저장소 & 스마트 동기화

- **Google Drive 블록 단위 LWW 병합 동기화**: 별도 서버 없이 개인 구글 드라이브(`MemoFlow/backup.json`)와 블록·툼스톤·`FlowLog`를 Last-Write-Wins 방식으로 병합하며, 동기화 전 Diff 미리보기를 제공합니다.
- **자동 롤백 스냅샷**: Smart Sync, 강제 다운로드, JSON 가져오기 직전 상태를 로컬에 최대 5개 자동 스냅샷으로 저장해 오프라인에서도 언제든 롤백할 수 있습니다.
- **v1 / v2 호환 Export & Import**: `JSON`(schema v2), `Markdown`, `HTML` 내보내기 및 기존 v1 배열 JSON과 v2 JSON 모두 무손실 가져오기를 지원합니다.

### 3. 멀티 플랫폼 & 모노레포 구성

- **Mobile**: **Capacitor 8** 기반 Android 네이티브 앱
- **Desktop**: **Electron 23** & **Electron Forge 6** 기반 Windows 앱 및 Workbox PWA 지원
- **Web**: Webpack 5 기반 웹 애플리케이션
- **모노레포 패키지**:
  - `packages/demo` (`memo-flow`, `v2.0.8`): 메인 크로스 플랫폼 애플리케이션
  - `packages/isa-react-memo` (`isa-react-memo`, `v1.0.0`): 6종 블록 컴포넌트와 테마/회전 크기, v1/v2 마이그레이션 및 LWW 병합 유틸을 제공하는 독립 React 라이브러리

---

## 🛠 Tech Stack

| Category | Tech Stack |
| :--- | :--- |
| **Core** | `React 18`, `TypeScript 4.9`, `Recoil`, `Axios`, `isa-util` |
| **Styling** | `Tailwind CSS 4`, `Styled-components 5`, `FontAwesome 6` |
| **Storage & Sync** | `IndexedDB` (`memoflow_db`), `localStorage`, Google Drive API v3 |
| **Build & Tool** | `pnpm` Workspace, `Lerna 6`, `Webpack 5`, `Babel 7`, `Workbox` |
| **Platform** | `Capacitor 8` (Android), `Electron 23` (Desktop) |
| **Testing & Docs** | `Jest 29`, `React Testing Library`, `Storybook 8`, `MSW 2` |

---

## 📈 Version Log

크로매틱(Chromatic) 스토리북 아카이브와 최신 릴리스 내역입니다.

- [**초기 버전**](https://64105a493828b256671845d2-ijtzcntnsm.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-ui-atoms-floatbtn--basic) : UI 원자(Atoms) 단위 설계
- [**v1.0.1**](https://64105a493828b256671845d2-pphrrzkvqx.chromatic.com/?path=/docs/%EB%A9%94%EB%AA%A8-page-index--docs) : 페이지 단위 문서화 적용
- [**v2.0.0**](https://64105a493828b256671845d2-kcsdeyunzi.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-page-index--basic) : 인터랙션 테스트 적용 완료
- [**v2.0.2**](https://64105a493828b256671845d2-wlfyjvsxmm.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-page-index--basic) : 온보딩 튜토리얼 + App BACK EXIT 모달
- [**v2.0.6**](https://64105a493828b256671845d2-upakptadnq.chromatic.com/?path=/story/%EB%A9%94%EB%AA%A8-page-index--basic) : 메모 정렬 + 구글 드라이브 sync + 개인정보처리방침
- **v2.0.7** : Flow Log 활동/상태 타임라인(`FLOW_LOGS`) 도입
- **v2.0.8** : 로컬 퍼스트 `IndexedDB` 저장소(v1 무손실 자동 마이그레이션), 블록 단위 LWW Smart Sync + Diff 미리보기, 로컬 롤백 스냅샷, `HOLD` 슬롯, 블록 회전(`1×1`/`2×1`/`Compact`), `TTL` 자동 만료, 30일 휴지통 & `Undo` 토스트, `Ctrl+K` 검색 & `#태그` 필터, `Focus Timer`(사운드/알림) & `Counter`, 데일리 클리어 콤보, `Light`/`Dark`/`Tetris` 테마 및 `isa-react-memo` v1.0.0 업데이트

---

## 📦 Installation & Setup

```bash
# 1. 레포지토리 클론
git clone https://github.com/yoonjonglyu/memo.git
cd memo

# 2. 워크스페이스 의존성 설치
pnpm install

# 3. 환경 변수 설정 (packages/demo/.env 파일 생성)
# googleClientId=your_google_web_client_id
# googleDevKey=your_google_developer_key
# googleClientIdAndroid=your_google_android_client_id

# 4. 실행 스크립트 (packages/demo)
pnpm --filter memo-flow dev        # Web 개발 서버 실행 (http://localhost:38888)
pnpm --filter memo-flow build      # 프로덕션 빌드 (packages/demo/dist 생성)
pnpm --filter memo-flow dev:pc     # Electron 데스크탑 앱 실행 (build 선행 필요)
pnpm --filter memo-flow storybook  # Storybook 8 UI 테스트 환경 실행
pnpm --filter memo-flow test       # Jest 단위 테스트 실행

# 5. 라이브러리 패키지 (packages/isa-react-memo)
pnpm --filter isa-react-memo build # dist/ JS 및 .d.ts 선언 파일 빌드
pnpm --filter isa-react-memo test  # 패키지 스모크 & 도메인 테스트 실행
```

---

## 📁 Project Structure

```txt
packages/
├── demo/                         # 메인 MemoFlow 애플리케이션 (v2.0.8)
│   ├── src/
│   │   ├── api/                  # Axios 인스턴스, MemoApi 파사드, Google Drive v3 API
│   │   ├── components/           # Atomic Design UI (atoms, molecules, organisms, layouts)
│   │   ├── domain/               # 블록 엔티티, v1/v2 마이그레이션, Block Registry, 콤보 계산
│   │   ├── features/             # 도메인 UI (memo, setting, log)
│   │   ├── hooks/                # ViewModel & 도메인 커스텀 훅
│   │   ├── mocks/                # MSW 핸들러 및 브라우저 워커
│   │   ├── pages/                # 메인 IndexPage
│   │   ├── providers/            # ModalProvider 포탈 컨텍스트
│   │   ├── repositories/         # BlockRepository (IndexedDB, LocalStorage, Memory)
│   │   ├── services/             # driveService, syncEngine(LWW), snapshotService, notificationService
│   │   ├── store/                # Recoil 상태 (memo, config, log, sync, toast)
│   │   └── index.css             # Tailwind 4 토큰 및 Light/Dark/Tetris 테마 스타일
│   ├── electron/                 # Electron 메인/프리로드 프로세스 설정
│   └── android/                  # Capacitor 8 기반 안드로이드 네이티브 프로젝트
└── isa-react-memo/               # 독립 배포용 로컬 퍼스트 React 블록 라이브러리 (v1.0.0)
```

---

## 🚀 이런 분들에게 추천!

✔ 빠르게 기록하고 완료 즉시 비워내는 스타일  
✔ 단기 일정과 체크리스트, 포커스 타이머를 가볍게 관리하고 싶은 경우  
✔ 복잡한 캘린더 앱 대신 구글 드라이브 동기화가 되는 로컬 퍼스트 메모 도구를 원하는 경우

📌 **MemoFlow(Web) 바로가기 → [🔗 프로젝트 링크](https://yoonjonglyu.github.io/memo/)**  
📌 **MemoFlow(Android) 바로가기 → [🔗 구글플레이스토어 링크](https://play.google.com/store/apps/details?id=com.yoonjongryu.memo)**

---

## 🤝 Contributing

이 프로젝트는 개인 포트폴리오 및 생산성 도구 목적으로 제작되었습니다. 코드 리뷰나 개선 제안은 이슈(Issue)를 통해 언제나 환영합니다!

- **Author**: ISA ([@yoonjonglyu](https://github.com/yoonjonglyu))
- **License**: [Apache License 2.0](https://github.com/yoonjonglyu/memo/blob/main/LICENSE) — Copyright 2023-2026 ISA (`packages/isa-react-memo`는 MIT 라이선스).
