# LocalStudio

공개 GitHub 저장소나 직접 입력한 작품을 바탕으로 취업용 포트폴리오를 만드는 한국어 Windows 앱입니다. 로컬 AI로 한국어 소개를 다듬고, 디자인과 애니메이션을 선택해 독립 HTML 또는 HTML과 PDF를 담은 ZIP을 만들 수 있습니다. 영상과 모션 그래픽을 편집하는 타임라인도 제공합니다.

![LocalStudio 홈](../evidence/ux/home.png)

## 포트폴리오 만들기

1. 홈에서 **GitHub 포트폴리오 만들기**를 누릅니다. 공개 저장소나 프로필 주소를 입력하거나 **작품 직접 입력**을 선택합니다.
2. **내용 작성**에서 작품 설명을 확인합니다. 이름, 지원 직무, 역할, 성과는 선택 사항입니다. AI 초안은 검토 후 직접 적용합니다.
3. **디자인**에서 Open Design 스타일과 구성을 선택하고 PC와 모바일 화면을 비교합니다. 인터랙티브 쇼케이스에서는 AI 테마도 검토할 수 있습니다.
4. **미리보기·제출**에서 오류를 확인하고 제출 파일을 만듭니다. 프로젝트를 다시 수정하려면 별도의 **편집용 ZIP**을 보관합니다.

![예시 데이터로 확인한 내용 작성과 미리보기](../evidence/ux/content.png)

## 실행 환경

이 저장소는 기존 Windows 설치 환경에서 사용하는 앱과 소스의 보관본입니다. 기존 환경에서는 저장소 루트의 `LocalStudio.exe`를 실행합니다. 다른 PC에는 아래 항목을 별도로 준비해야 합니다.

- Windows x64, WebView2 Runtime, 로컬 Chrome
- `%USERPROFILE%\.codex\tooling\design-studio` 아래의 Node.js 26.11.1과 기존 Open Design, HTML Video, Motion Anything, OpenMotion 소스 및 의존성
- 영상 처리용 FFmpeg와 AI 기능별 로컬 런타임 및 모델

앱 사용 중 공개 주소 확인은 GitHub에 연결합니다. 개인 프로젝트, 모델 가중치, 포트폴리오 원본과 해당 자료 전용 검사, 내부 작업 기록과 테스트 로그는 이 저장소에서 제외했습니다. [설치본 사용 설명서](../README.md)와 [기능 안내](../FEATURES.md)의 일부 자료 링크와 예시 ZIP을 읽는 테스트는 기존 PC에 있는 파일을 참조합니다.

## 소스와 검증

| 경로 | 내용 |
| --- | --- |
| `host/`, `ui/`, `server.cjs` | Windows 실행 창, 홈과 편집기, 로컬 서버 |
| `core/`, `catalog/`, `render/` | 프로젝트 저장, 스타일, HTML·PDF·영상 출력 |
| `ai/` | 로컬 모델 실행과 작업 관리 |
| `tests/`, `tools/` | 동작 검사, 빌드 및 유지보수 |

Node.js로 `node tools/release.cjs`를 실행하면 앱 파일이 보관한 SHA-256 목록과 일치하는지 확인합니다. `node tests/github-portfolio.cjs`는 기본적으로 모의 응답으로 저장소 가져오기를 검사합니다. 전체 UI 검사는 설치본의 런타임과 예시 파일을 사용합니다.

사용한 코드, 글꼴, 실행 구성 요소의 출처와 고지는 [장면 모듈 안내](../tools/generative-scene/NOTICE.md), [licenses](../licenses/) 및 [catalog/licenses](../catalog/licenses/)에서 확인할 수 있습니다.
