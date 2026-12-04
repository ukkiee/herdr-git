# herdr-git에 기여하기

[English](CONTRIBUTING.md) | **한국어**

버그 신고, 아이디어, 풀 리퀘스트를 환영합니다. 이슈와 풀 리퀘스트는 영어나 한국어로
쓰면 됩니다.

- 보안 문제는 공개 이슈에 올리지 마세요. 비공개로 신고하는 방법은
  [SECURITY.ko.md](SECURITY.ko.md) 파일에 있습니다.
- 참여하는 모든 사람은 [행동 강령](CODE_OF_CONDUCT.ko.md)을 따릅니다.

## 시작하기 전에

- **큰 변경은 이슈로 시작합니다.** 새 화면, 새 git 동작, 동작 방식의 변경이라면 먼저 기능
  요청을 열어, 코드를 쓰기 전에 생각을 맞춥니다. 작은 수정은 바로 풀 리퀘스트로 보내도
  됩니다.
- **풀 리퀘스트는 작게** 합니다. 변경 하나와 그 테스트, 문서를 담습니다.

## 준비

필요한 것:

- mod를 써 볼 [Herdr](https://herdr.dev) 데스크톱 앱(0.1.19 이상)
- `install.mjs`를 돌리는 `node`
- `git` 2.37 이상
- 테스트와 린트를 돌리는 `bun`

그다음 클론에서 `bun install`을 한 번 실행합니다. 저장소의 유일한 의존성(개발용)인
oxlint를 설치합니다.

## 코드 구성

- **mod는 순수 JS입니다.** `mods/git-tools/` 아래에 있고, 의존성도 빌드 단계도 없습니다.
  Herdr는 mod를 QuickJS로 돌리는데, QuickJS에는 bun과 node에 있는 것 일부가 없습니다. 그래서
  린트가 `mods/git-tools/`에서 `setTimeout`, `setInterval`, `Intl`, `navigator`,
  `process` 전역과 `Promise.race`를 막습니다. 테스트는 bun이나 node에서 돌아 이 제한 밖입니다.
- **포트와 어댑터 구조입니다.** `core/`(`domain/`, `app/`, `ports/`, `i18n/`)에 git 로직,
  `adapters/in/`에 Herdr 화면, `adapters/out/`에 git 실행기와 그 밖의 입출력이 있고,
  `main.js`, `mod.json`, `icons/`는 mod 루트에 둡니다. import는 `adapters/in` → `core` ←
  `adapters/out` 방향으로만 갑니다. `core/`가 `herdr`, `gpui-*`, `adapters/`를 import하거나
  import가 순환하면 린트가 실패합니다. 화면은 out 어댑터를 바로 import해도 됩니다.
- **화면은 `ui.js` `notify(n, t)`로 알립니다.** 오류 띠처럼 git 글의 URL 자격 증명을 가리고, 생략
  줄을 화면의 언어로 씁니다. 다른 파일이 Herdr의 `notify`를 import하면 린트가, `t` 없이 부르면
  `failure-fields.test.mjs`가 실패합니다.
- **판단은 git 모듈과 순수 모듈**(`core/`, `adapters/in/logic`)에 둡니다. 화면의 모양과
  동작에는 자동 테스트가 없기 때문입니다(화면 모듈을 돌리는 테스트 넷은 정해진 몇 장면만 봅니다:
  하나는 Log panel을 그리고 peek 밑에서 포커스를 따르는 다른 패널도 시작해 보고, 하나는 VCS widget을
  시작하고, 하나는 Git console을 돌리고, 하나는 Push dialog를 그립니다).
- **mod 코드를 쓰기 전에** Herdr 앱 홈(`~/.config/herdr-app`)의 `AGENTS.md`, Herdr의 mod
  작성 안내를 읽으세요.

더 자세한 것은 문서에 있습니다.

- [`docs/design.md`](docs/design.md)(한국어): mod의 구조, 규칙과 그 이유, 테스트 경계,
  알려진 한계
- [`docs/herdr-mod-platform.md`](docs/herdr-mod-platform.md)(한국어): 설계가 기대는 Herdr mod
  플랫폼의 관측된 한계
- [`docs/adr/`](docs/adr)(한국어): 되돌리기 어려운 결정
- [`RECIPE.md`](RECIPE.md)(영어): 빌드가 하는 일, 화면별로
- [`GLOSSARY.md`](GLOSSARY.md)(한국어, 영어 용어 포함): 이 프로젝트의 용어. 코드와 문서에서
  이 용어를 씁니다.

## 테스트와 검사

- `bun run lint`: `.oxlintrc.json` 규칙으로 도는 oxlint. 경고도 실패로 칩니다.
- `bun tools/check.mjs`: 저장소의 모든 `*.test.mjs`를 돌린 뒤 `herdr-app check mods/git-tools`를
  돌립니다(`herdr-app`이 `PATH`에 없으면 건너뛰었다고 적습니다).
- `bun run check`: 린트 뒤에 `bun tools/check.mjs`. 푸시하기 전에 돌리세요.
- 테스트는 모듈 옆에 있습니다. `x.js` 옆의 `x.test.mjs`입니다. 하나만 돌리려면
  `bun <파일>.test.mjs`.
- git 로직은 `exec`를 인자로 받습니다. 그 테스트는 진짜 임시 저장소에서 로직을 돌린 뒤 저장소의
  상태(커밋에 든 파일, 인덱스, 작업 트리, ref, 원격)를 git으로 다시 읽어 확인하고, 어떤 git
  명령을 불렀는지는 보지 않습니다. 예외는 옵션 없는 `--force`를 만들지 않는다는 규칙으로, 그
  테스트는 실행 인자를 기록해 확인합니다.
- 프로그램을 띄우는 테스트(`node:child_process`를 import하는 것)는 다른 무엇보다 먼저
  `tools/test-env.mjs`를 import합니다. 이 파일이 git 훅이 거는 변수(`GIT_DIR`, `GIT_INDEX_FILE` 등)를
  테스트의 환경에서 빼므로, 훅 안에서 돌린 테스트도 자기 임시 저장소에만 씁니다. 그러지 않은
  테스트는 `tools/test-env.test.mjs`가 실패시킵니다.
- CI는 `main`에 푸시할 때마다, 그리고 풀 리퀘스트마다 린트와 `bun tools/check.mjs`를 돌린 뒤
  `node layout.test.mjs`와 `node install.test.mjs`를 돌립니다. 사용자는 `node`로 설치하므로
  설치 쪽은 node에서도 통과해야 합니다.

## Herdr에서 확인하기

화면의 모양과 동작에는 자동 테스트가 없으니 바꾼 것을 앱에서 직접 봅니다. 무엇을 볼지는
[RECIPE.md](RECIPE.md)의 "Done when"에 있습니다.

1. Herdr가 켜진 채로 클론에서 `node install.mjs`를 실행합니다. 설치된 것과 다른 파일만
   복사하고, `git-tools` 레이아웃을 다시 만들어 그 레이아웃으로 바꿉니다.
2. `herdr-app check mods/git-tools`는 mod를 한 번 불러 잘못된 것을 알려 줍니다.
   `herdr-app status`는 창이 보이는 것과 오류를 보여 줍니다.
3. 파일을 바꾸는 설치마다 mod가 다시 불려 오고, 다시 불러오기가 쥔 메모리는 Herdr를 다시
   시작할 때까지 남습니다([`docs/design.md`](docs/design.md) 5절). 화면에 `Null"null"` 띠가
   보이면 Herdr를 다시 시작하세요.

Herdr 갤러리가 복사하는 레이아웃 `layouts/git-tools.json`은 생성물입니다. Herdr를 업데이트한
뒤에는 자기 `main` 레이아웃으로 다시 만듭니다(`$HERDR_APP_HOME`을 정했다면 그 안의 것):

```sh
node layout.mjs --portable ~/.config/herdr-app/layouts/main.json layouts/git-tools.json
```

`layout.test.mjs`는 앱 홈에 `main` 레이아웃이 있을 때만 이 파일과 비교하고(CI에는 없어서
건너뜁니다), 다르면 실패합니다. 레이아웃을 바꾸지 않는 풀 리퀘스트에서 내 Herdr 버전이 파일의
`cloned_from` 버전과 달라 실패하면, 그 풀 리퀘스트에서 파일을 다시 만들지 말고 풀 리퀘스트에
그렇게 적어 주세요. 관리자가 따로 맞춥니다.

## 문서 맞추기

mod가 하는 일이 바뀌면 같은 풀 리퀘스트에서 문서도 바꿉니다.

- **README.md와 README.ko.md 둘 다.** 두 파일의 절 개수가 다르거나, 같은 자리 절의 숫자가
  서로 다르면 `tools/docs.test.mjs`가 실패합니다.
- **RECIPE.md.** 같은 테스트가 모듈의 export, 공유 상태 키처럼 RECIPE가 코드에서 옮겨 적은
  사실을 확인합니다.
- **GLOSSARY.md**: 새 용어가 생겼을 때.
- **docs/design.md**: 구조나 규칙이 바뀌었을 때.

## 풀 리퀘스트

- 풀 리퀘스트 양식을 채워 주세요. 무엇을 왜 바꿨는지, 어떻게 확인했는지, 화면이 바뀌었다면
  스크린샷.
- 커밋 제목은 기록의 꼴을 따릅니다. 종류, 쌍점, 그 커밋이 하는 일 순서이고, 영어나 한국어로
  씁니다. 예: `fix: …`. 쓰는 종류는 `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`(CI·도구)이고,
  `fix(git): …`처럼 종류 뒤에 범위를 붙여도 됩니다.
