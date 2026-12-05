# git-tools 설계

용어는 [GLOSSARY.md](../GLOSSARY.md) 파일을 따른다. 화면의 문구·치수·줄 하나하나와 명령 목록은
[RECIPE.md](../RECIPE.md) 파일에 있고, 이 문서는 구조, 규칙과 그 이유, 경계, 한계를 말한다.

## 1. 무엇인가

`git-tools`는 Herdr 데스크톱 앱 안에서 변경을 골라 커밋하고, 푸시하고, 브랜치와 커밋 기록을
살펴보는 mod다. Stash, Merge, Rebase, Pull, Cherry-Pick, Revert Commit, Reset과 지난 커밋 고치기,
충돌 해결, 비교 화면도 같은 mod가 한다. 의존성과 빌드 단계가 없는 JS 파일 묶음이고, `git-tools`
레이아웃 안에서 돈다. space가 다른 머신에 있으면 git 명령을 모두 그 머신에서 실행한다.

## 2. 화면 구성

모든 화면은 mod 하나의 사본이다. 사본을 연 쪽이 넘긴 `props.view`가 어느 화면인지 정하고,
`main.js` 파일은 그 값으로 길만 나눈다.

- **Commit panel** (`view-commit.js`, 아래쪽 커밋 양식은 `commit-form.js`): Changes와
  Unversioned Files를 체크박스 트리로 보여 주고, 체크한 파일만 커밋한다. 레이아웃 블록
  `changes` 자리에 들어간다. Amend가 켜진 동안에는 맨 아래에 Last commit group이 붙는다.
  Operation in progress가 있으면 변경 트리 위에 진행 중 줄(이어가기·중단·건너뛰기)과 "충돌 병합"
  노드가 붙는다. stash가 있으면 머리에 Stash tab(`commit-stash-tab.js`)이 생긴다. 픽스업·다음으로
  스쿼시를 고르면 그 커밋을 대상으로 하는 상태(버튼 하나 "커밋 및 리베이스…")가 된다.
- **Files panel** (`view-files.js`): 포커스된 pane의 폴더를 폴더마다 펼쳐 읽는 트리로 보여 준다.
  파일을 누르면 File popup이, Cmd 클릭(Windows·Linux는 Ctrl 클릭)하면 포커스된 pane 옆에 File tab이
  열리고 트리는 그대로다.
  레이아웃 블록 `files` 자리에 들어간다. 이름의 git 표시, 바뀐 파일이 든 폴더의 점, 이름의 일부로
  찾는 찾기 칸, 화살표·Enter·Esc 키, 줄의 우클릭 메뉴(옆에 열기, 새 탭으로 열기, Show Diff, 경로
  복사, Finder에서 보기)가 있다. 읽기는 `files-data.js`, 판단(누름, 메뉴, 키)은 `files-tree.js`가 한다.
- **File popup** (`view-file-popup.js`): Files panel이 연 파일을 창 위에 읽기 전용으로 보인다. 줄은
  Diff 화면과 같은 부품(`code-rows.js`)으로 그리고 편집기를 쓰지 않는다. 나가는 길은 Diff popup과
  같은 `diff-popup.js` `popupExits`다(Show Diff가 더해진다).
- **File tab** (`view-file.js`, view `compare-file`): 파일 하나를 편집하는 탭이나 옆 pane. File
  popup에서 옮긴 것, Files panel의 Cmd 클릭·메뉴, Log의 소스 편집이 이 화면이다. 커밋의 파일(저장소
  버전 열기)은 같은 화면을 읽기 전용으로 쓴다. 저장 판단은 `file-edit.js`, 쓰기는 `file-write.js`.
- **Git panel**: 시트(작업 영역과 사이드 패널을 담은 Herdr의 카드) 아래의 별도 카드인 stack `git-log`. Log panel과 Git console을 탭 두 개로 두고, stack 머리의
  탭 줄(`view-panel-tabs.js`)이 둘 가운데 하나를 앞에 낸다. 어디로 열지, 어느 탭이 앞인지는
  `git-panel.js`가 Herdr의 `layout()`으로 판단한다.
- **Log panel** (`view-log.js`): Git panel의 첫 탭, 블록 `git-log-panel`. 세 열은 각자의 파일이 그린다.
  - **Branch tree** (`log-branches.js`): HEAD, Local, Remote, Tags. 각 단계마다 현재 → Favorite
    branch → 폴더 → 나머지 이름순으로 놓고, 세로 툴바와 우클릭 메뉴가 브랜치 동작을 연다.
  - **Commit list** (`log-list.js`, 위의 검색과 필터는 `log-filters.js`, 그래프·표시 옵션은
    `log-options.js`): 그래프, 제목, Ref label, 작성자, 시각. Shift·Cmd 클릭으로 여러 커밋을 고른다.
  - **Commit details** (`log-details.js`): 고른 커밋(여럿이면 합친 변경)의 파일 트리, 전체 메시지,
    그 커밋을 담은 브랜치, 커밋 줄과 파일 줄의 우클릭 메뉴.
  - 세 열의 메뉴와 툴바 항목은 모두 `log-menus.js`의 표에서 나온다.
- **Git 버튼** (`view-log-button.js`): 탭 바의 Changes 버튼 오른쪽 블록 `git-log-button`. Git
  panel을 통째로 보이고 숨긴다(앞에 있던 탭은 그대로). macOS에서만 놓인다.
- **VCS widget** (`view-vcs-widget.js`, 팝업은 `view-vcs-popup.js`): 현재 브랜치와 받을·보낼 커밋 수,
  분리된 HEAD의 해시, Operation in progress를 보인다. macOS에서는 Git 버튼 왼쪽 블록
  `git-vcs-widget`, 다른 OS에서는 Commit list 툴바 왼쪽 끝에 그린다. 누르면 위젯 바로 아래에
  팝업(검색, 맨 위 동작, 최근·로컬·원격·태그 트리와 브랜치별 메뉴)이 열리고, 열린 채 다시 누르면
  닫히기만 한다(`popup-press.js`). 위젯이 마지막으로 읽은 목록을 바로 보이고 팝업이 뒤에서 다시 읽어
  바꾼다(`hand-over.js`). 위젯은 태그를 읽지 않으므로(`readHeads`의 `{ tags: false }`) Tags 묶음은
  팝업의 읽기가 답한 뒤에 맨 아래 접힌 채로 붙고, 그 전의 찾기에는 태그가 나오지 않는다. 브랜치 줄의 메뉴는
  팝업이 자기 안에 그 줄 옆으로 그린다.
- **VCS Operations popup** (`view-vcs-ops.js`, 판단은 `vcs-ops.js`): `cmd-shift-v`가 여는, git 동작에
  1~0 번호를 단 팝업.
- **충돌 창**: Conflicts dialog (`view-conflicts.js`)와 Merge Revisions dialog
  (`view-merge-revisions.js`). 동작이 충돌로 멈추면 그 동작을 연 사본이 Conflicts dialog를 연다.
- **동작 창**: Smart dialog (`view-smart.js`), Stash와 Unstash (`view-stash.js`, `view-unstash.js`),
  병합·리베이스·풀 (`view-merge.js`, `view-rebase.js`, `view-pull.js`), 프로젝트 업데이트
  (`view-update-project.js`), Git 재설정과 HEAD 재설정 (`view-reset.js`, `view-reset-head.js`),
  커밋 메시지 편집·커밋 삭제·커밋 스쿼시·추출 (`view-reword.js`, `view-drop-commits.js`,
  `view-squash.js`, `view-extract.js`), 커밋 리베이스 (`view-interactive-rebase.js`), 새 태그·이름
  변경·원격 정의 (`view-tag.js`, `view-rename-branch.js`, `view-remote.js`), Git Remotes dialog
  (`view-remotes.js`), 패치 파일 설정 (`view-patch.js`), Create Patch dialog와 Apply Patch dialog
  (`view-create-patch.js`, `view-apply-patch.js`), 새 워크트리 (`view-worktree.js`). 작은 팝업:
  해시로 이동 (`view-go-to-hash.js`), 태그 또는 리비전 체크아웃 (`view-checkout-ref.js`).
- **Progress bar**: 그 저장소에서 git 쓰기가 도는 동안 Commit panel(Stash tab 포함)과 Log panel 아래 띠에
  동작 이름과 좌우로 오가는 막대를 그린다(`ui.js`의 `progressBar`). 얼마나 걸릴지 모르는 fetch·pull이
  많아서 남은 양을 보이지 않는다.
- **로딩은 데이터 자리만 스켈레톤**: 읽는 동안에도 도구 줄, 검색 칸, 필터 줄, 칸 틀과 머리, 단추,
  커밋 양식, 팝업의 늘 있는 동작 줄은 진짜로 그리고, 읽어 올 데이터가 들어갈 자리에만 흐린 행을
  그린다. 그리는 도구는 `ui.js`의 `skeleton` 하나이고, 화면은 자기 진짜 행이 쓰는 수치(행 높이,
  깊이당 들여쓰기, 체크박스·아이콘 자리, 고정 폭 칸)로 행 모양만 설명한다(`skeleton.js`). 설명이
  없으면 이름 막대 하나의 기본 모양이다. 다 읽어도 칸이 움직이지 않게 하려는 것이라, 행의 칸을
  바꾸면 그 화면의 설명도 같이 고친다. 칸이 나뉜 화면(Log panel, Push dialog, 비교·History·Update
  Info 탭, Restore dialog, Merge Revisions dialog)은 칸 틀과 필터를 먼저 세우고, 로딩·오류·빈 결과를
  칸마다 그 안에서만 가른다. 목록은 칸 높이를 재어(`on_size_change`) 보이는 행 수에 한 줄을 더한
  만큼만 그린다. 재기 전 첫 그림은 720px만큼이고, 다시 그리기는 잰 높이가 행 수를 바꿀 때만
  부른다. 정해진 고정 높이 칸 하나를 채우던 방식은 큰 칸 아래를 비우고 작은 칸에도 요소를 수백 개
  만들었다. 잰 높이는 화면이 목록마다 하나씩 `skeletonSize(id)`로 만들어 자기 필드에 둔다.
  `main.js`가 init 전에 화면에 넣는 필드(`bus`, `locks`, `wait`, `t`, `lang`)에는 두지 않는다.
  `this.wait ??= …`는 이미 있는 시계 함수를 그대로 두어 화면 전체가 그려지지 않는다. 그래서
  `skeleton`은 `skeletonSize`로 만든 것이 아니면 오류를 내고, `screen-fields.test.mjs`가 그 필드에
  쓰는 줄과 겹치는 id를 잡는다. 긴 막대는 칸의 안쪽 폭에서 잘려(`max_w_full`) 끝의 24px를 비운다. 크기 감시를 단 요소는 누름 대상이 되므로, 행 수가 정해진 스켈레톤(VCS widget 블록의
  막대, 양식 칸의 값 막대)은 재지 않는다. 위젯 블록에서 재면 창 끌기를 막는다. 내용 높이로 그리는
  양식(Pull, Edit Remote)은 진짜 칸을 그리고 값 자리에만 한 줄 막대를 넣어, 다 읽어도 창 높이가
  그대로다. 막대 색은 테마의 `muted`(글자색)를 22~45% 투명도로 깜빡여, 어두운·밝은 테마 모두에서
  바탕과 대비가 같은 비율로 남는다. 깜빡임은 목록 전체에 건 Herdr의 `.loop("opacity", …)` 하나라
  다시 그리기가 없다.
  곧 답하는 읽기는 스켈레톤을 깜빡이지 않는다. Commit details는 커밋을 고른 뒤 300 ms(`later.js`
  `grace`) 동안 앞 커밋의 파일·`N files`·메시지를 누름·키·메뉴 없이 그대로 두고, 앞 내용이 없으면
  목록이 아는 메시지 아래 트리 자리를 비워 둔다. 답이 오면 한 번에 바꾸고, 300 ms가 지나야 스켈레톤이다.
  300 ms는 그사이 이어 고른 커밋으로 다시 세지 않는다: 다시 세면 빠르게 지나가는 동안 몇 커밋 전 내용이
  계속 남는다. 붙든 트리가 받은 누름은 새 커밋에 옛 줄로 작동하므로 받지 않는다. 실패 답은 곧바로 보인다.
  읽기 전에 그리는 동작이 저장소 없이 돌 수 있으면 흐리게 두고 누름을 받지 않는다(Commit panel의
  양식, `ui.js` `faded`). 그 양식은 툴팁과 오류 띠도 그리지 않는다. 아직 읽지 않은 폴더를 두고 "저장소가 아님",
  "수정할 커밋이 없음"이라 하거나 지난 저장소의 커밋 오류를 보일 수 있기 때문이다. 써 둔 메시지는
  남는다. VCS widget 팝업의 동작 줄은 위젯이 자기 저장소로 돌리므로 바로 누를 수 있다.
  Log panel은 저장소를 찾는 동안에도 세 칸을 세운다(`log-frame.js`). Branch tree와 Commit list는
  스켈레톤, Commit details는 커밋을 고르라는 안내다. 두 필터 줄은 `faded`로 흐리게, 누름과 툴팁
  없이 둔다: 그사이 바꾼 값은 아직 모르는 저장소에 걸리고, 필터 팝업은 읽을 저장소가 없다. 필터
  줄은 값도 그리지 않는다(칩은 이름, 검색칸은 placeholder): 값은 떠난 저장소의 것이고 다른
  저장소를 찾으면 비워진다. Branch tree 필터칸은 자기 글자를 둔다. 키도 받지 않게 두 입력칸은
  Input 대신 글자로 그린다(`ui.js` `heldText`). 덮개는 마우스만 막아, 이미 키보드를 쥔 입력칸이나
  Tab으로 간 입력칸은 Enter로 검색을 걸 수 있기 때문이다. 덮개는 hover도 막지 않아, 그 안의 칩과
  단추는 손 모양과 hover 색 없이 그린다(`iconButton`의 `inert`). 저장소가 있어야 하는 Fetch와 Go
  to Hash는 끄고, 저장소와 상관없는 단추(Refresh, Hide, 그래프·표시 옵션, Branch tree의
  숨기기·설정과 펼치기·접기)는 그대로 누른다. 그사이 접은 것은 처음 읽은 트리에 남고, Collapse All은
  그 트리의 브랜치 폴더까지 접는다(`foldFolders`). 접힘은 폴더를 옮길 때만 지우므로, 그사이 설정을
  바꿔 트리를 다시 읽어도 남는다. 처음 찾기가 git에 닿지 못하면 칸을 빈 채로 두고 오류 띠가 이유를
  말한다. 칸 대신 도구 줄과 안내를 그리는 것은 저장소가 아닌 폴더뿐이다. 저장소는 거의 늘
  찾아지므로, 찾은 뒤에 칸이 움직이지 않는 쪽을 고른 것이다.
  폴더를 옮기면 `render`가 건 0 ms 타이머의 `refresh`가 저장소를 비우고(`setRepo(null)`) 머문 뒤 다시
  찾는다. 저장소가 없는 동안 Log panel의 쓰기 길은 모두 저장소가 없을 때처럼 멈추므로, 찾기가 답하기
  전에는 Log panel이 어느 저장소에도 쓰지 않는다. 기억한 화면을 꺼내거나 같은 저장소라 그대로 둔 동안도
  같다(아래 "기억한 화면은 그 폴더의 저장소를 다시 찾기 전까지 쓰지 않는다"). 도구 줄의 VCS widget은 자기
  저장소를 따로 찾고 기억하며(`view-vcs-widget.js`), 그 쓰기는 위젯이 찾은 저장소로만 간다. 다른 저장소나 저장소 밖, 다른 machine으로 옮기면 그 자리에서 다시 그리기를 요청해 떠난
  저장소의 커밋을 지운다. 옮겨 간 폴더를 기억하고 그 기억의 저장소가 보이는 저장소와 같으면(같은
  저장소의 다른 폴더: 다른 탭의 터미널, Console 탭이 따르는 space 폴더) 같은 Log이므로 아무것도 비우지
  않고 행·고른 커밋·Commit details·브랜치 제한을 그대로 둔다. 찾기는 머문 뒤 그대로 돌아 확인만 하고,
  같은 저장소면 refs가 바뀌었는지만 물어(`poll`) 바뀌었을 때만 다시 읽는다. 펼쳐 읽어 둔 목록이 수만
  개일 수 있어서다. Refresh 단추(`asked`)는 전부 다시 읽는다.
  기억하지 않은 폴더는 submodule일 수 있어 같은 저장소 안이라도 비운다. 보이는 저장소 안의 그런
  `cd`(그 root나 아래 폴더, 같은 machine: `log-frame.js` `inRepo`)는 다시 그리기를 따로 요청하지 않는다.
  고른 커밋이 없으면 창은 찾기가 답할 때까지 마지막 그림을 두고, 그사이 다른 일로 그려지는 다음
  그림부터는 칸별 스켈레톤일 수 있다. 커밋을 골라 두었으면 저장소를 비우며 고른 커밋을 풀고 Commit
  details가 다시 그리기를 요청해(`setRepo`) 곧바로 칸별 스켈레톤이 된다. 찾기가 답한 저장소를 다른
  폴더의 기억으로 갖고 있으면(`foundRepo`, `recent.js` `newestKept`) 그 기억을 고른 커밋까지 곧바로
  꺼낸다. 기다리는 동안 누른 Expand All·Collapse All은 기억한 접힘보다 앞서고, 그때까지 보이던 Branch
  tree의 커서와 제한 행은 지운다(submodule 자리에서 바깥 저장소를 찾으면 같은 이름 브랜치가 있을 수
  있다). 찾은 root가 다르면(submodule) 그 저장소를 보인다. `inRepo`는 경로를 그대로 견주므로 링크로 닿은 폴더(/tmp와
  /private/tmp)는 다른 폴더다. Windows 경로만은 git이 `/`, 터미널이 `\`로 적으므로 `\`를 `/`로 바꾸고
  대소문자 없이 견준다. 도구 줄은 단추 폭과 검색칸의 최소 폭(96px)을 먼저 두고, VCS widget이 그
  나머지에서 260px까지, 필터 줄이 남은 폭에서 420px까지 가진다. 필터 줄에 들지 않는 필터 단추는
  끝에서부터 ⋯ 뒤로 접는다: 검색칸 160px 옆에 넷이 다 들면 다 두고, 아니면 ⋯와 함께 드는 앞쪽만
  둔다(`ui-size.js` `foldFilters`). 위젯 몫은 접기 계산에서는 위젯 글자로 추정한 폭(`widgetWidth`)이고,
  필터 줄의 최소 폭 계산에서는 위젯의 최대 폭이다. 그래서 추정이 조금 모자라면 검색칸이 160px에서 줄어
  받고, 줄 끝이 잘리지 않는다. 다 접은 뒤에는 검색칸의 입력 칸이 40px(라틴 글자 여섯, 한글 세 자쯤)을
  지킨다. 모자라면 검색칸의 두 토글이, 그래도 모자라면 모두 지우기가 ⋯ 뒤로 간다. 그보다 좁으면 입력
  칸이 줄고, 검색칸은 넘치는 부분을 잘라 ⋯ 위에 그리지 않는다. 접힌 것은 ⋯ 팝업에 줄에서와 같은
  모양으로, 창 폭 안에서 줄을 바꿔 놓인다. Herdr는 팝업을 창 안으로 옮길 뿐 좁히지 않기 때문이다.
  접힌 단추는 각자 자기 팝업을 연다. 그 팝업 안의 누름도 앱에는 ⋯ 팝업 밖의 누름이고, 앱은 JS에 알리기
  전에 팝업을 닫는다. 그래서 접힌 단추의 팝업이 열린 동안 ⋯ 팝업은 바깥 누름으로 닫히지 않게
  둔다(`overlay_closable(false)`). 대신 두 팝업이 각자 자기 밖의 누름을 캡처 단계에서 알리고, 같은
  누름을 둘 다 알리면 둘 다 닫는다(`log-filters.js` `pressOut`). 접힌 단추의 팝업만 알린 누름(⋯
  팝업 안의 다른 단추나 `x`)은 그 팝업만 닫는다. 패널 폭(`log-root`)은 창 픽셀로 오므로 zoom으로
  나눠 레이아웃 단위로 센다.
- **space 탭**: 비교 탭 (`view-compare-files.js`의 작업 트리·로컬·버전 세 모드,
  `view-compare-branches.js`), 비교 탭이 여는 파일 diff와 읽기 전용 파일 (`compare-diff`,
  `compare-file`), 리비전의 저장소 (`view-revision-tree.js`), 여기까지의 기록 (`view-history-tab.js`),
  Update Info tab (`view-update-info.js`), Git panel이 없는 레이아웃의 Git console (`view-console.js`).
  같은 종류의 탭이 있으면 새로 열지 않고 바꾼다(`space-tabs.js`).
- **Diff tab** (`view-diff.js`): 파일 하나의 통합 diff를 줄마다 그리는 space의 탭. 작업 파일의
  탭은 파일을 따라간다.
- **창**: Rollback dialog (`view-rollback.js`), Restore dialog (`view-restore.js`), Push dialog
  (`view-push.js`), New Branch와 Delete Branch (`view-branch-new.js`, 지울 때는 `mode: "delete"`),
  Deleted Branches dialog (`view-deleted-branches.js`, Branch tree 툴바에서 연다). 우클릭 팝업 메뉴는 `view-menu.js` 파일이 그린다.
- **점검 화면** (`view-icon-sheet.js`): Icon theme이 돌려줄 수 있는 아이콘 전부를 격자로 그리고
  앱 안에서 조회 속도를 잰다. 어느 화면에서도 열리지 않고 `tab.new` 명령으로만 연다. 글자는 영어다.

## 3. 구조

### 파일 지도

mod 폴더는 포트와 어댑터(헥사고날) 구조다. git 세계의 판단은 `core/`에, Herdr와 닿는 코드는
`adapters/`에 있다. 파일 이름은 폴더가 달라도 mod 안에서 하나뿐이라, 이 문서는 파일을 이름으로만 가리킨다.

```text
mods/git-tools/
  main.js, mod.json   길잡이와 mod 설정. Herdr가 mod 폴더 루트에서 찾는다
  icons/              아이콘 파일. 코드가 이 경로를 그대로 쓴다
  jsconfig.json, gpui-kit.d.ts   편집기의 타입 확인용
  core/               herdr도 화면도 모르는 안쪽
    domain/           git 규칙의 순수 계산
    app/              git을 부르고 결과를 해석하는 모듈(유스케이스)
    ports/            core가 git 실행기에 바라는 꼴
    i18n/             언어 판정, 문장, 문구 표
  adapters/
    in/               들어오는 쪽: Herdr 화면
      panels/         레이아웃 블록의 패널과 위젯
      tabs/           탭으로 여는 화면
      dialogs/        대화상자와 팝업
      shared/         화면들이 함께 쓰는 부품과 표
      logic/          화면 쪽 순수 계산과 데이터
    out/              나가는 쪽: git 실행기와 그 밖의 입출력
```

| 폴더 | 파일 | 책임 |
|---|---|---|
| 루트 | `main.js` | 사본을 만들고 화면에 버스·잠금·언어·시계를 넘긴 뒤 `props.view`로 화면을 고른다(`VIEWS` 표) |
| 루트 | `mod.json`, `icons/theme/`, `icons/ui/`(그 밖의 `icons/` 파일 포함) | mod 설정, 아이콘 파일 |
| `core/domain` | `tree.js`, `merge-chunks.js`, `rebase-plan.js`, `branch-order.js` | 경로 트리와 3상태 체크, 병합 덩어리, 리베이스 계획과 편집 판정, 브랜치 순서와 즐겨찾기 |
| `core/ports` | `git-port.js` | git 실행기의 꼴: `READ`, `ASK_IN_C`, `outsideRepo`, `missingFolder`, `chunks`, 결과 `{ ok, code, out, err }` |
| `core/app` | `git-root.js`, `git-status.js`, `git-commit.js`, `git-rollback.js`, `git-snapshot.js`, `git-diff.js`, `git-push.js`, `git-log.js`, `git-log-filter.js`, `git-branch.js`, `git-show.js`(`readLastCommit` 포함) | git 명령을 부르고 결과를 해석한다: 저장소 찾기, 상태, 커밋, Rollback과 그 기록, diff, push, log와 필터, 브랜치, 커밋 보기 |
| `core/app` | `git-operation.js`, `git-conflict.js`, `git-blocked.js`, `git-smart-stash.js`, `git-smart.js`, `git-stash.js`, `git-reset.js`, `git-rewrite.js`, `git-changes.js`, `git-remote.js`, `git-refs.js`, `git-compare.js`, `git-revision.js`, `git-worktree.js`, `git-heads.js`, `git-patch.js` | Operation in progress 읽기와 merge·rebase·cherry-pick·revert의 실행·판정, 충돌 파일 쓰기, Smart operation(길을 막는 파일과 막힘을 알리는 checkout, 변경을 넣어 두는 stash와 멈춘 요청의 표식, 강제 checkout과 종류별 요청), stash, reset과 하드 전 기록, 히스토리 다시 쓰기, 파일 단위 되돌리기·체리픽, pull·업데이트, 태그·이름 변경·원격, 비교·패치·가져오기, 리비전의 파일과 하위 커밋, 새 워크트리, VCS widget이 보일 브랜치, 로컬 변경의 패치와 패치 적용 |
| `core/i18n` | `i18n.js`, `messages-*.js` | 언어 판정과 문장(`translator`, `sentence`, `formatTime`, `formatDay`), 영역마다 하나인 문구 표 |
| `adapters/out` | `git.js`, `git-console.js`, `clock.js`, `folder-watch.js`, `app-files.js`, `bus.js`, `lock.js`, `files-data.js`, `file-write.js` | git 실행기(`makeGit`, `PARALLEL`, `recordWith`, `inConsole`), 콘솔 기록의 꼴과 자격 증명 가림, 사본의 git 시계, 폴더 감시와 그 취소, 앱 홈 `git-tools` 폴더의 기록·설정 파일, 버스와 잠금 값, Files panel의 폴더 읽기(`sh`, Windows는 PowerShell)와 git 표시, File tab의 저장(이 컴퓨터는 `writeTextFile`, 다른 머신은 `hc file write`) |
| `adapters/in/panels` | `view-commit.js`, `commit-form.js`, `commit-stash-tab.js`, `view-log.js`, `log-branches.js`, `log-list.js`, `log-details.js`, `log-filters.js`, `log-pick.js`, `log-rewrite.js`, `view-files.js`, `view-vcs-widget.js`, `view-log-button.js`, `view-panel-tabs.js` | 레이아웃 블록의 화면: Commit panel(양식, Stash 탭), Log panel(Branch tree, Commit list, Commit details, 필터, Cherry-Pick·Revert와 히스토리 편집 처리), Files panel, VCS widget, Git button, Git panel의 탭 줄 |
| `adapters/in/tabs` | `view-diff.js`, `view-console.js`, `view-compare-files.js`, `view-compare-branches.js`, `view-file.js`, `view-revision-tree.js`, `view-history-tab.js`, `view-update-info.js`, `view-icon-sheet.js` | 탭 화면: Diff tab, Git console(Git panel의 탭 블록이기도 하다), 비교 탭, File tab, 리비전의 저장소 보기, 기록, Update Info tab, Icon sheet |
| `adapters/in/dialogs` | 나머지 `view-*.js`(35개) | 대화상자와 팝업. 팝업은 `view-menu.js`, `view-vcs-popup.js`, `view-vcs-ops.js`, `view-go-to-hash.js`, `view-checkout-ref.js` |
| `adapters/in/shared` | `ui.js`, `serve-actions.js`, `space-tabs.js`, `code-rows.js` | `code-rows.js`: File popup의 줄(번호와 구문 색, 보이는 줄만)과 Diff 화면이 함께 쓰는 줄 부품. `ui.js`: 저장소 찾기, 행·버튼·체크박스, 보이는 행만 그리는 `WindowedList`, 창과 메뉴 열기, 툴팁(`tip`), Progress bar, 로딩 스켈레톤(`skeleton`), `uiGlyph`·`iconButton`, 쓰기 잠금과 창 요청의 화면 쪽, git-tools 탭의 저장소 기록, 실패 띠의 "콘솔에서 보기". 창이 패널에 요청하는 쓰기의 표(`SERVE_ACTIONS`), 종류마다 하나인 space 탭 |
| `adapters/in/logic` | `graph.js`, `read-turns.js`, `later.js`, `one-at-a-time.js`, `icon-theme.js`, `icon-theme-data.js`, `files-tree.js`, `file-edit.js`, `editor-language.js`, `conflicts-model.js`, `merge-revisions-model.js`, `log-menus.js`, `log-frame.js`, `log-select.js`, `log-options.js`, `vcs-ops.js`, `ui-icons.js`, `pick-notes.js`, `ui-size.js`, `focus-repo.js`, `let-go.js`, `skeleton.js`, `recent.js`, `reread.js`, `popup-press.js`, `hand-over.js`, `diff-colors.js`, `diff-syntax.js`, `facts-cache.js`, `diff-popup.js`, `shared-text.js`, `git-panel.js`, `console-wrap.js`, `commit-shown.js`, `commit-included.js` | 화면 쪽 순수 계산과 데이터: 그래프 배치, 되풀이하는 읽기의 차례, 타이머·작업으로 미룬 일과 머문 폴더 판정, 짧은 기다림, 한 번에 하나만 도는 느린 읽기, 아이콘 고르기와 생성한 아이콘 규칙, Files panel의 줄·표시·찾기 순위·키·누름·메뉴, File popup과 File tab이 글을 보는 법과 저장 판단(자르기, 읽기 전용, 줄 끝, 충돌), File tab의 구문 색, 두 충돌 창이 보일 것과 켜질 것, Log panel의 메뉴·툴바 표, Log panel이 저장소를 찾는 동안 그릴 칸과 옮김이 보이는 저장소 안인지, 여러 커밋 고르기, 그래프·표시 옵션 값, VCS Operations popup의 항목과 Branches…가 쓸 위젯, UI icon 대응, Cherry-Pick·Revert 결과의 알림, 메뉴 너비·팝업 자리·창이 자리를 채우는지·위젯 블록 폭, 패널이 따를 저장소와 탭 기록, 닫히는 화면이 쥔 데이터 비우기, 로딩 스켈레톤의 행과 조각 자리, 떠난 폴더의 기억(최근 N개)과 Commit list의 첫 묶음, Commit list를 다시 읽을 개수, 팝업을 닫은 누름과 여는 누름 가르기, 여는 쪽이 읽은 것을 팝업에 넘기기, Diff tab의 행 색과 구문 색, 커밋 메뉴가 읽은 편집 사실의 기억, Diff popup과 File popup의 여는 값과 나가는 길, 공유 값에 싣는 실패 글(자격 증명 가림과 4,000자 자르기)과 화면에 보이는 git 글의 자격 증명 가림, Git panel의 꼴과 앞에 있는 탭·여는 길, 콘솔 소프트 랩의 줄 자르기, Commit panel의 읽기가 그린 것을 바꿨는지와 포함한 파일·잠긴 행(그것이 기대는 필드가 바뀔 때만 다시 셈) |

저장소 루트에는 레이아웃 변환 `layout.mjs`, 설치 `install.mjs`, 키 `keys.json`, 린트 설정
`.oxlintrc.json`이 있고, `tools/`에 아이콘 생성기 `gen-icon-theme.mjs`와 검사 스크립트가 있다. 각 모듈의 책임과 함정은 그 파일의 머리 주석에 있다.

### 화면 코드와 git 코드의 경계

의존은 한쪽으로만 간다: `adapters/in` → `core` ← `adapters/out`.

- **core는 바깥을 모른다.** `core/` 아래 모듈은 `herdr`, `gpui-*`, `adapters/`의 어느 것도 import하지
  않는다. `.oxlintrc.json`의 core 규칙(`mods/git-tools/core/**`의 `no-restricted-imports`)이 이것을
  오류로 막는다. 그래서 bun(과 node)이 core 모듈을 그대로 불러 테스트할 수 있다. `adapters/in/logic`과
  `adapters/out`의 모듈도 `app-files.js` 말고는 herdr를 import하지 않아 같은 식으로 테스트하지만,
  린트가 지키는 것은 core뿐이다.
- **화면은 out 어댑터를 직접 import해도 된다.** `adapters/in`의 화면은 `makeGit`(`git.js`), `lock.js`,
  `bus.js` 같은 out 어댑터를 `main.js`를 거치지 않고 가져다 쓴다. 경계가 지키는 것은 core가 Herdr 없이
  테스트된다는 것이고, 화면과 out 어댑터는 어차피 사본 안에서 함께 돈다. 그래서 규칙은 core에만 건다.
  반대 방향은 막는다: out 어댑터는 화면을 import하지 않는다. `app-files.js`는 Git console 알림에 쓸
  `broadcast`를 `recordGit(call, broadcast)`의 인자로 받는다(`main.js`가 `ui.js`의 것을 넘긴다).
- **문구 표는 core에 있다**(`core/i18n`). core의 git 모듈이 사람에게 보일 글을 만들기 때문이다:
  `git-rewrite.js`의 `english()`(거절 이유의 영어 `err`, 화면은 `msg` 키로 제 언어를 쓴다),
  `git-log.js`의 `formatTime(…, "en")`, `git-remote.js`·`git-rollback.js`·`git-snapshot.js`의
  `sentence(t, …)`. 문구 표와 `i18n.js`는 herdr를 모르는 순수 코드라 core에 있어도 의존 방향이 깨지지 않는다.
- **테스트는 모듈 옆에 있다.** `x.test.mjs`는 `x.js`와 같은 폴더다. 여러 파일을 보는 테스트는 그것이 보는
  쪽에 둔다: 패널 소스를 읽거나 돌리는 `commit-move.test.mjs`·`commit-press.test.mjs`·`vcs-widget-start.test.mjs`와
  Log panel을 그려 보는 `log-wait.test.mjs`는 `adapters/in/panels`, Git console을 돌려 보는 `console-view.test.mjs`는
  `adapters/in/tabs`, Push dialog와 Git Remotes를 그려 보는 `push-shown.test.mjs`·`remotes-shown.test.mjs`는 `adapters/in/dialogs`,
  화면 전체를 훑는 `failure-fields.test.mjs`·`first-reads.test.mjs`·`screen-fields.test.mjs`·`tab-storage.test.mjs`·`ui-ids.test.mjs`는
  `adapters/in/shared`, `git-operation-*.test.mjs`·`git-rewrite-fixup.test.mjs`는 `core/app`. 설치는
  테스트를 복사하지 않는다(아래 "설치와 레이아웃").

- `git.js`의 `makeGit(exec, on)`이 실행기를 만든다. `exec`는 인자로 받고, `on`은 git을 돌릴
  머신이다. 다른 git 모듈은 모두 이 `git`과 저장소 루트를 받는다.
- **git 모듈은 실행기의 꼴만 안다.** 그 꼴(`READ`, `ASK_IN_C`, `outsideRepo`, `missingFolder`, `chunks`, 결과
  `{ ok, code, out, err }`)은 포트 `core/ports/git-port.js`에 있고, 실행기 자체(`makeGit`, `PARALLEL`,
  `recordWith`)는 out 어댑터 `adapters/out/git.js`에 있다. git 모듈은 `git-port.js`만 import하고
  `git.js`는 import하지 않는다(core 규칙이 막는다). 저장소 찾기 `repoRoot`는 git을 부르는 유스케이스라
  `core/app/git-root.js`다.
- **모듈 사이 import는 한쪽으로만 간다.** 린트가 순환을 오류로 막는다(`import/no-cycle`). Smart
  operation은 그래서 세 모듈이다: 길을 막는 파일과 막힘을 알리는 checkout(`git-blocked.js`), 변경을
  넣어 두는 stash와 멈춘 요청의 표식(`git-smart-stash.js`), 강제 checkout과 종류별 요청(`git-smart.js`,
  앞 둘을 다시 내보낸다). `git-operation.js`와 `git-remote.js`는 앞 둘만 import하고, `git-smart.js`가
  그 둘의 요청을 돌리므로 import는 한쪽으로만 간다.
- **QuickJS에 없는 것은 린트가 미리 잡는다.** 린트는 oxlint(`.oxlintrc.json`, `bun run lint`)이고 경고도
  실패로 친다. `mods/git-tools/**/*.js`에서 `setTimeout`·`setInterval`·`Intl`·`navigator`·`process` 전역과
  `Promise.race`를 막는다(core의 import 규칙은 위). 테스트(`*.test.mjs`)는 bun이나 node에서 돌므로 이
  제한 밖이다. `ui.js` 밖에서 Herdr의 `notify`를 import하는 것도 막는다(알림도 git 글의 자격 증명을
  가리도록 `ui.js` `notify`를 거친다, 4절 Git console의 자격 증명).
- 실행기 하나는 git을 동시에 `PARALLEL`(4)개까지만 돌리고 나머지는 줄 세운다. Herdr가 동시에 도는
  `exec`를 묶어 넘는 것을 곧바로 거절하는데([플랫폼](herdr-mod-platform.md)), 화면은 여러 읽기를 함께
  열고 앱이 켜질 때는 모든 화면이 한꺼번에 읽기 때문이다. 그래도 그 한도로 거절되면 아무것도 돌지 않은
  것이므로, 같은 실행기의 다른 실행이 끝난 뒤 다시 시도한다(모두 다섯 번까지). 기다릴 자기 실행이 없으면
  거절이 결과다. 거절 뒤의 재시도는 시간으로 기다리지 않는다.
  줄과 대기는 실행기 안에만 있다. 모듈 수준에 두면 한 사본이 다른 사본의 약속을 풀어, 그 일이 다른 사본 안에서
  돌다가 그 사본이 닫힐 때 버려진다.
- **답하지 않는 git 호출은 실패로 끝난다.** Herdr의 `exec`는 timeout(주지 않으면 30초)에 거절하지만, 답이
  아예 사라진 것으로 보이는 때가 있다: 도는 프로세스는 없는데 화면이 그 답을 몇 분씩 기다렸다
  ([플랫폼](herdr-mod-platform.md)). 그러면 그 답을 기다리는 화면이 "로드 중"에 멈추고 실행기 자리
  하나를 영원히 쥔다. 그래서 `main.js`가 사본마다 시계 `wait(ms, ring) → stop`(`clock.js`)을 화면에
  넘기고, 화면은 그것을 `makeGit(exec, on, { wait })`에 준다. 시계를 받은 실행기는 명령의 timeout보다 5초 더
  기다려도 답이 없으면 자리를 비우고 `git did not answer in N s.` 실패로 답한다. 읽기는 아무것도 바꾸지 않으므로
  그 전에 한 번 더 묻는다. 쓸 수 있는 명령은 이미 일을 했을 수 있어 다시 돌리지 않는다. 사본이 닫혀 시계가 던지면
  시계가 없는 것처럼 답을 기다린다. 시계는 사본의 것이라 한 사본의 기다림이 다른 사본 안에서 풀리지 않는다.
- **시계는 사본마다 타이머 하나다**(`clock.js`). 기다리는 타이머는 Herdr가 세는 호스트 작업이고, 모든 mod를
  합쳐 1,024개를 넘으면 Herdr가 거절한다([플랫폼](herdr-mod-platform.md)). 대부분의 git 호출은 몇 ms 만에
  답하는데 읽기의 마감은 35초 뒤라, 호출마다 시계를 걸면 지난 35초의 git 호출 수만큼 작업을 쥔다(space를 빠르게
  옮기면 한도에 닿는다). 그래서 한 사본의 호출들은 가장 이른 마감에 맞춘 `cx.timer.after` 하나를 함께 쓰고,
  답이 오면 호출이 자기 마감을 거둬 가며, 기다리는 호출이 없으면 타이머를 취소한다. 더 이른 마감이 오면 새 타이머를
  건 뒤 옛것을 취소한다. `cx.sleep`이 아닌 것은 취소할 수 없어 끝날 때까지 작업을 쥐기 때문이다(취소한
  `cx.timer.after`는 그 자리를 곧바로 돌려준다). Herdr가 타이머를 거절하면, 이미 걸린 타이머가 있으면 그 호출은
  그 타이머를 기다리고(늦게라도 울린다) 없으면 시계 없이 답을 기다린다.
  시계는 답을 쥐지 않는다: 시계가 호출에 닿는 길은 호출이 넘긴 `ring` 하나뿐이고, 답이 오면 호출이 그것을
  거둬 간다(`stop`). 답과 시계를 `Promise.race`로 묶으면 QuickJS에서는 시계가 끝날 때까지(읽기는 35초) 답이
  풀리지 않고, 큰 저장소의 ref 목록은 한 번에 2 MB다.
- **"읽는 중"은 다음 읽기를 영원히 막지 않는다**(`read-turns.js`). 화면이 되풀이하는 읽기(패널의 저장소 찾기,
  창의 계획, 탭의 커밋)는 차례 번호로 센다. 새로고침과 다른 저장소·폴더로 옮기기는 앞 읽기가 끝나기를 기다리지
  않고 새로 읽는다. 주기 읽기와 "바뀜"이 앞 읽기를 기다릴 때도, 시작한 지 `STUCK`(80초, 시계를 받은 실행기가
  읽기 하나에 쓰는 가장 긴 시간보다 길다)이 지난 읽기는 더 기다리지 않는다. 답은 더 새 답이 이미 보였을 때만
  버린다. 답을 잃은 읽기는 시계가 포기할 때까지 실행기 자리를 쥐고, 그 뒤에 줄 선 읽기는 git이 다시 답해도
  제 차례를 기다린다. 그래서 짧은 기준으로 자주 다시 읽는 화면(Conflicts dialog: 2초마다, 6초)은 동시에 도는
  읽기를 `most`(2)개로 묶고, 그사이의 주기 읽기와 "바뀜"은 기다리는 읽기 하나로 합쳐 하나가 끝나면 돌린다.
- 한 칸 옮길 때마다 묻는 느린 읽기는 한 번에 하나만 돌린다(`one-at-a-time.js`). Commit details의 포함 브랜치
  조회(모든 ref를 훑는다)가 그렇다. 커밋 목록을 화살표로 내려가며 지나간 커밋의 조회가 실행기 자리를 다 차지하면,
  지금 커밋의 파일 읽기가 그 뒤에서 기다린다. 밀린 조회는 가장 새것만 돈다.
- 함수는 예외를 던지지 않고 `{ ok, code, out, err, … }` 꼴의 결과를 돌려준다. 실패하면 화면은
  그 글을 패널이나 창의 오류 띠에 보인다.
- 읽기 명령에는 `READ`(`--no-optional-locks -c core.fsmonitor=false -c diff.autoRefreshIndex=false
  -c log.showSignature=false`)를 붙인다. Commit panel이 저장소 폴더를 감시하므로, 읽기가 `.git` 아래를
  고치면 그 변경이 다음 읽기를 부르고 새로고침이 끝없이 돈다. 마지막 설정은 서명 표시를 끈다:
  사용자의 `log.showSignature`가 켜져 있으면 git이 서명된 커밋의 검증 줄을 `log`·`show`가 낼 글
  앞에 붙여, 정해진 꼴로 읽는 출력이 깨진다.
- 판단은 git 모듈과 순수 모듈(`core/`, `adapters/in/logic`)에 둔다. 되살릴지, 누구를 걸지, 어떤 아이콘인지, 어느 언어인지를
  화면이 정하지 않는다. 화면의 모양과 동작에는 자동 테스트가 없기 때문이다(화면 모듈을 돌리는 테스트 여섯은
  정해진 몇 장면만 본다: `log-wait.test.mjs`는 Log panel이 그린 요소와 옮김의 다시 그리기, 뒤에 있을 때의 읽기, peek 밑에서 포커스를 따르는 네 화면의 읽기, Branches…가 연 팝업의 진행 중 항목, 쓰기가 가는 저장소를,
  `vcs-widget-start.test.mjs`는 앱을 켤 때 VCS widget이 다시 그리기를 청하는지와 위젯의 읽기가 태그를 묻지 않는지를, `console-view.test.mjs`는
  Git console의 모두 지우기와 `console-end`를 받는 콘솔을, `push-shown.test.mjs`는 Push dialog가 계획의 URL
  자격 증명을 가려 그리는지와 실패한 Push의 답·이벤트·띠가 가린 글을 한 번씩만 읽어 만드는지를, `remotes-shown.test.mjs`는 Git Remotes가 원격의 URL 자격 증명을 가려 그리는지를, `closed-dialogs.test.mjs`는 VCS popup·Merge Revisions·Create Patch·Apply Patch가 닫힌 뒤와 닫힌 뒤 답한 읽기에서 읽은 큰 값을 쥐지 않고 그리는지를).

### 사본과 상태

패널, 창, 팝업, 탭은 모두 따로 도는 사본이다. 사본 사이에는 모듈 변수로 아무것도 건네지
않는다. 모듈 코드를 사본들이 함께 쓰는지가 Herdr 빌드마다 다르므로, 모듈 수준에는 상수와 순수
함수만 두고 사본의 상태는 인스턴스에 둔다.

- **`localStorage`**: 사본마다 따로이고 재시작해도 남으며, 같은 props의 사본들은 함께 쓴다. 키는
  `commit.grouped`(보기), `commit.copy`(기록에 쓰는 사본 식별자),
  `log.branches`·`log.details`(열 폭)다.
- **공유 값**: Herdr의 공유 상태에 키 일곱 개를 둔다. 값을 쓰면 창 전체가 다시 그려지고 값은
  저장된 상태에 남으므로 작게 두고, 바뀔 때만 쓴다.
  - `git-tools.bus`: 사본 사이의 알림. 최근 사건 8개와 번호만 둔다(`bus.js`). 사건은 이름과 짧은
    인자뿐이다: `changed`, 창의 요청과 답, `console`(콘솔 기록이 늘었다), `log-options`(그래프·표시
    옵션을 바꿨다), `console-wrap`(콘솔의 소프트 랩을 바꿨다), `rewrite-target`(픽스업·스쿼시 대상 커밋, 메시지는 받는 쪽이 읽는다),
    `commit-focus`(Commit panel을 열었다, 그 space를 보이는 창의 패널이 목록에 포커스를 준다),
    `console-end`(Git Console이나 실패 띠의 "콘솔에서 보기"가 콘솔을 앞에 냈다. `panel`과 창의 활성 `space`, 또는 `tab`으로 그 콘솔을 가리키고, 그 콘솔만 모두 지우기를 풀고 기록을 다시 읽어 끝을 보인다). 큰 글은
    싣지 않는다. Merge Revisions dialog가 저장할 결과 글은 그 머신의 임시 파일
    `git-tools-result.XXXXXXXX`(이 컴퓨터는 앱 홈의 `git-tools` 폴더, 원격은 `$TMPDIR`나 `/tmp`,
    권한 0600)에 쓰고 요청에는 경로만 담는다. 패널은 저장한 뒤 그 파일을 지운다.
  - `git-tools.copy`: 앱 하나에 하나인 사본 식별자(`appCopyId`). 비교 탭의 Get과 Commit details의 Get
    from Revision이 Rollback 기록의 임시 인덱스 이름에 쓴다(아래 "임시 인덱스는 사본마다 따로다").
  - `git-tools.lock`: 저장소별 쓰기 잠금(`lock.js`).
  - `git-tools.lang`: 마지막으로 읽은 시스템 언어, `"en"` 또는 `"ko"`.
  - `git-tools.menus`: 지금 열린 팝업 메뉴의 수. 메뉴가 열려 있는 동안 어느 화면도 툴팁을 달지
    않는다(5절의 "툴팁"). 값을 쓰면 모든 사본이 다시 그려져 메뉴를 연 요소의 툴팁이 빠진다.
  - `git-tools.menu-rows`: 열린 메뉴에서 연 뒤에 정해진 행의 상태, `{key, states}`. 이벤트가 아니라 공유 값인
    것은 메뉴 사본이 시작하기 전에 답이 올 수 있어서다. 메뉴가 닫히면 비운다.
  - `git-tools.tabs`: git-tools가 연 탭과 옆에 둔 Diff의 창과 그 저장소, `{<pane>: {root, on, claim}}`. 그 창에
    포커스가 있으면 Log panel, Commit panel, VCS widget이 그 저장소를 따른다(아래 "패널이 따르는 저장소").
    닫힌 창의 항목은 다음 기록 때 빠진다.
- **모듈 변수(예외)**: `git.js`의 `failures`는 위 규칙을 벗어난다. 기록기가 받은 최근 실패 20개마다
  stderr와 stdout의 첫 줄을 두고, 실패를 받는 자리에서 오류 띠가 "콘솔에서 보기"를 달지 정할 때 읽는다
  (`inConsole`, 4절 "Git console"). 한 사본이 실행기를 여럿 만들고(폴더마다, 읽기마다) 띠는 그중 어느
  것의 글이든 보이므로, 실행기나 화면 인스턴스 하나에 둘 수 없다. 다른 사본의 띠에 가는 실패는 글로 맞추지
  않는다: 대화상자(Push, Rollback, Restore 등)의 쓰기는 패널 사본이 실행하고(`ui.js` `serveRequest`) 띠는
  대화상자에 뜨며, 실패한 push는 다른 Commit panel의 띠에도 뜬다. git을 실행한 사본이 git의 글 전체로
  판정해 이미 가는 답과 `push-failed`에 `inConsole`(참·거짓)을 싣고, 받는 화면은 그 값을 띠에 그대로
  둔다. 그래서 모듈 코드를 사본들이 함께 쓰지 않는 빌드에서도 그 띠의 링크가 맞다. 그 판정을 위해 공유
  값(저장된 상태에 남고, 쓸 때마다 창 전체를 다시 그린다)이나 버스 사건을 새로 두지 않는다.
- **패널이 따르는 저장소**: 패널은 포커스된 창의 폴더를 따른다. 포커스가 git-tools가 연 탭(Diff tab,
  비교 탭, 기록, 저장소 보기, Update Info tab, `props.folder`로 연 Commit panel·Log 탭)이나 Diff popup이
  옆에 둔 Diff 창에 있으면 그 저장소를 따르고, 터미널로
  돌아가면 다시 터미널의 폴더를 따른다(`focus-repo.js`의 `whereFocused`). 탭은 space 폴더와 다른
  저장소에서 열렸을 수 있고, space 폴더로 옮겨 가면 이어 누른 메뉴가 엉뚱한 저장소에 쓰기
  때문이다.
  - 기록은 여는 쪽과 화면이 함께 한다. 여는 쪽(`ui.js` `newTab`·`splitPane`)은 화면의 props에 다른
    화면과 겹치지 않는 열쇠(`claim`)를 넣고, `tab.new`·`pane.split` 앞뒤의 `panes()`를 견주어 새 창이
    하나면 그 창을 열쇠와 함께 기록한다(`noteOpened`). 여럿이면 어느 것이 제 창인지 몰라 기록하지 않는다.
    화면은 열 때(`init`)와, 기록에 제 창이 없는 동안 다시 그릴 때마다 제 창을 찾아 기록한다(`main.js`가
    모든 화면에서 `claimTab`을 부른다). 제 창은 Herdr의 `props().pane`이 있으면 그것, 없으면 기록에서 제
    열쇠가 붙은 창이다. 닫을 때는 지우지 않는다. Herdr는 앱을 끌 때도 사본의 `close`를 부르므로, 거기서
    지우면 다시 켠 사본이 열쇠로 찾을 항목이 없고, 한 탭에 옆에 둔 Diff가 둘이면 둘 다 짐작으로도 찾지
    못한다. 닫힌 창의 항목은 다음 기록 때 빠진다(`rememberTab`은 `panes()`에 있는 창만 남긴다). 열쇠는
    탭과 함께 저장되고 항목도 남아, 앱을 다시 켜거나 레이아웃을 바꿔 다시 시작한 사본도 창 id가 그대로면
    같은 창을 찾는다. 창 id가 바뀌면 옛 항목은 없는 창의 것이라 무시되고, 화면은 짐작으로 돌아간다.
    열쇠 때문에 그런 화면의 props는 열 때마다 달라, props로 나뉘는 `localStorage`도 열 때마다 새것이다. 그래서 그런 화면은 `localStorage`에 아무것도 두지 않는다
    (`tab-storage.test.mjs`). 열쇠가 필요한 것은 아래의 짐작이 기록된 창을 잡지 않아서다. 열쇠가
    없으면 여는 쪽이 기록한 창의 화면은 제 창을 끝내 찾지 못해, 다시 그릴 때마다 짐작하다 같은 탭의 기록
    없는 다른 git-tools 창을 제 것으로 기록하고 이름까지 붙일 수 있다.
  - 기록에 제 창이 없으면(여는 쪽이 바로 뒤의 `panes()`에서 새 창을 못 봤거나 열쇠 없이 연 탭) 짐작한
    창을 열쇠와 함께 기록한다. 짐작은 "포커스된, 그 탭에 하나뿐인, 아직 기록 없는 git-tools 창"이다.
    `newTab`으로 연 탭은 props에 자기 탭 이름(`tabName`)을 갖고, 그 이름의 탭에 하나뿐인 기록 없는 창을
    찾는다(여럿이면 그중 포커스된 것). 탭을 연달아 열면 포커스가 마지막 탭에 있어, 포커스만 보면 앞 탭
    화면이 뒤 탭의 창을 제 것으로 기록하고 제 창은 끝내 기록되지 않기 때문이다. 같은 이름의 탭이 함께
    열리지 않게 병합 커밋의 "상위 항목 변경"은 탭 이름에 부모 해시를 붙인다. 열쇠 없는 기록 항목도
    그대로 읽히고, 어느 화면의 열쇠로도 잡히지 않는다.
  - Keep Beside가 나눈 Diff 창은 탭에 혼자가 아니어서 위의 짐작에 들지 않는다. 그래서 props에 옆에 둔
    창의 id(`beside`)를 갖고, 그 창이 있는 탭에 기록 없는 git-tools 창이 하나뿐이면 그것을 잡는다. 여럿이면
    잡지 않는다: 포커스는 어느 창이 새것인지 알려 줄 뿐 어느 화면이 묻는지는 알려 주지 않아, 두 화면이
    모두 포커스된 창을 고르면 먼저 물은 쪽이 남의 창을 제 것으로 기록하고 이름 붙인다. 다른 탭의 창은
    포커스가 있어도 잡지 않는다. `beside` 창이 그사이 닫혔으면 Diff 창이 탭에 혼자일 수 있어 위의 짐작을
    쓴다. 닫힐 때 지우는 것은 탭과 같다.
  - **창의 이름**: git-tools가 연 탭과 옆에 둔 Diff 창에는 이름을 붙인다. 이름 없는 mod 창은 머리에 mod
    id를 보이기 때문이다. 탭의 창은 탭 이름, 옆에 둔 Diff 창은 파일 이름이다. 기록과 같은 두 길이고
    먼저 되는 쪽이 붙인다:
    - 여는 쪽(`newTab`, `splitPane`)이 `tab.new`·`pane.split` 앞뒤의 `panes()`로 찾은 새 창이 하나일 때
      `pane.rename`한다(`paneRename`). 여럿이면 어느 것이 제 창인지 몰라 붙이지 않는다.
    - 그 창의 화면은 `claimTab`으로 제 창을 찾은 뒤 그 창이 `panes()`에 이름 없이 있으면 붙인다
      (`ownPaneRename`): 바로 뒤의 `panes()`에 새 창이 아직 없었거나 Herdr가 여는 쪽의 이름을 거절했을
      때다. 탭 이름은 `spaces()`의 탭이 `named`일 때만 쓴다: 이름 없는 탭의 `name`은 순번이다.
    - 창에 이미 이름이 있으면(여는 쪽이 붙인 이름, 누가 바꾼 이름 포함) 건드리지 않아, 두 길이 같은 창에
      두 번 붙이지 않는다. Herdr가 이름을 거절해도 조용히 넘어간다: 창은 이미 열렸고, 옆에 두기가
      실패로 끝나면 팝업이 새 창 위에 남는다. 이름은 탭과 함께 저장된다. 열쇠 없이 기록된 창은 화면이
      잡지 않으므로, 그때 이름이 없으면 없는 채로 남는다.
  - 대화상자·메뉴·Diff popup(overlay)과 root가 없는 화면(Git console, 레이아웃 블록)은 기록하지 않는다.
    Git panel의 콘솔 블록은 props의 `panel`로 탭이 아님을 알린다(`focus-repo.js` `isTabScreen`). 콘솔은 원래
    탭 화면이라, 표시가 없으면 블록이 그릴 때마다 자기 pane을 찾고, 포커스가 기록 없는 혼자인 git-tools
    pane에 있으면 그것을 자기 것으로 기록할 수 있다.
    Diff popup이 떠 있는 동안 패널은 그 밑에서 포커스가 있던 창을 그대로 따른다. 콘솔
    탭에 포커스가 있으면 패널은 space 폴더를 따른다. 닫힌 창의 기록은 다음 기록 때 함께 지운다.
  - **peek 밑에서는 따라가지도, 새로 읽지도 않는다.** 사이드바에서 하위 에이전트를 누르면(터미널 주소를
    Cmd-클릭해도) Herdr가 창의 0.8×0.8을 덮고 나머지를 어둡게 하는 dialog로 그 터미널을 보이고(peek),
    키보드를 그 터미널에 준다([플랫폼](herdr-mod-platform.md)). `focused()`가 그 터미널을 pane 없이
    알리므로, 그대로 두면 포커스를 따르는 네 화면(Log panel과 그 도구 줄 VCS widget, Commit panel,
    Files panel, 탭 줄 VCS widget)이 가려진 채 그 터미널의 폴더로 옮겨 읽고, 닫히면 돌아오며 또 읽는다.
    그래서 peek이 열린 동안 `location()`은 같은 space에서 열기 전의 자리를 돌려준다(`focus-repo.js`
    `peekOpen`. 그 자리는 창의 것이라 모듈 값 하나에 둔다). 기억한 자리가 없으면(peek 밑에서 다시
    불러온 사본, 다른 space) Herdr가 레이아웃을 읽는 동안처럼 폴더 없이 기다리고, peek의 폴더를 쓰지 않는다.
    네 화면은 읽기가 시작되는 자리마다 묻고 미룬다(`later.js` `peekHold`): 10초 주기 읽기, 폴더 감시의
    깨움, 다른 화면의 `changed`, 앞의 읽기가 끝나기를 기다리던 다음 읽기, Commit list의 다음 묶음(닫힌 뒤
    첫 그리기가 다시 청한다). 폴더를 묻기 전에 묻는다: peek 밑에서 시작해 폴더가 없는 화면도 닫히면 읽는다.
    Log panel은 저장소 찾기, 첫
    살핌, 확인, 위젯 읽기 가운데 무엇을 미뤘는지 적어 두고, 닫히면 찾기를 미뤘으면 찾기(뒤의 목록 읽기까지)와
    확인이 했을 위젯 읽기를, 아니면 첫 살핌(제 검사를 다시 거쳐)과 확인 한 번(위젯까지)을 한다. 읽은 첫
    살핌은 저장소를 잃지 않았으면 확인의 목록 읽기를 맡는다(잃었으면 확인이 저장소를 다시 찾는다). 보던
    저장소를 확인만 하는 찾기는 제가 확인해 위젯을 한 번 더 읽을 수 있다: 찾기가 새 저장소를 찾거나 실패하면
    확인하지 않아, 위젯 읽기를 그 몫으로 미루면 빠진다. 다른 화면이 바꾼 그래프 옵션은 곧바로 받아 메뉴와
    누름이 같은 값을 보고, 그에 따른 목록 읽기와 고르지 않은 커밋 읽기(`git cherry`)만 닫힌 뒤 한다. 함께
    미룬 찾기가 있으면 목록을 읽는 옵션은 그 찾기를 확인만 하지 않는 찾기로 만들어 목록을 그 뒤 한 번
    읽고, 함께 미룬 첫 살핌은 옵션이 읽은 목록을 다시 읽지 않는다. 그 가운데 하나를 host가 거절해도
    나머지는 한다. 제 확인이 읽을 것이 없는 Log panel(저장소를 아직 못 찾은 고정 탭)도 미룬 것이 있으면
    확인에서 묻는다: 타이머가 모두 거절됐을 때 미룬 찾기가 남지 않게. Commit panel은 `refresh` 한 번(Stash tab까지),
    Files panel은 `refresh` 한 번, 위젯 블록은 위젯 읽기 한 번이다. Log panel의 위젯과 Stash tab은 제
    읽기를 주인 패널의 그 한 번에 맡긴다(`holdRead`). 따로 미루면 닫힌 뒤 같은 읽기가 두 번 돈다. 위젯이
    읽는 중에 온 `changed`도 주인이 미룬 것이 있으면 주인에게 맡겨, 위젯의 읽기 뒤에 한 번 더 읽지 않는다.
    `props.folder`로 연 Log 탭과 Commit panel도 같다. 이미 시작한 읽기는 끝까지 가고, 그 답이 부르는
    읽기(확인 뒤의 목록 읽기, Commit panel 읽기의 마지막 단계인 Stash 목록)도 한다. Branches… 팝업 하나를 위해
    만든 VCS widget은 묻지 않고 읽는다: 주인이 닫힌 뒤 하는 읽기는 제 위젯을 읽지 그 위젯을 읽지 않는다. peek 전에 누른 것이 부른 읽기(커밋을 고른 뒤 Commit details의 파일과
    그 커밋을 담은 브랜치, 그 앞읽기)도 간다: 되풀이하지 않는 한 번이라 미루지 않는다. peek 뒤로 미룬 첫
    읽기에는 6초(`FIRST_LOOK`) 안전망이 다시 걸리지 않는다. 그 안전망은 사본이 막 뜬 틈에 답을 잃는
    읽기를 위한 것이고(아래 "답하지 않는 git 호출"), 미룬 읽기는 사본이 그려진 뒤에 한다. 그래서 peek이
    사본이 뜬 지 6초 안에 닫히면, 그때 시작한 읽기를 안전망이 한 번 더 할 수 있다. peek 밑에서 울린 안전망은
    가는 읽기를 버리지 않고(아직 답할 수 있다) 닫힌 뒤 다시 본다: 그때도 답이 없으면 버리고 한 번 다시
    읽으며, 그 읽기가 미룬 읽기를 맡는다(Commit panel, VCS widget 블록. Log panel의 첫 살핌은 원래 미루고,
    Log panel 도구 줄의 위젯에는 첫 살핌이 없다). 처음 폴더를 맡는
    화면(peek 밑에서 시작한 사본)은 닫힌 것을 본 뒤 머문 0.5초(`DWELL`)를 더 기다려 읽고, 맡을 때 곧바로
    다시 그린다.
    미룬 것이 있는 화면만 1초마다 `focused()`를 보는 타이머 하나를 걸어, 닫히면 곧바로 한 번 읽는다.
    읽을 것이 없는 확인(저장소 밖에 고정된 Log 탭)은 미루지도 타이머를 걸지도 않는다. 닫힌 뒤 타이머가
    울기 전에 다른 읽기가 먼저 오면 그 읽기도 미룬 것에 더해 0 ms 타이머에서 함께 한 번 하고 따로 읽지
    않는다: Stash tab이 목록만 읽으려 해도 Commit panel의 `refresh`가 돌고, 한 `changed`가 Log panel과 그
    위젯에 함께 가도 확인은 한 번이다. 닫힘을 알리는 `render`만 믿지 않는 것은 Git console
    뒤의 Log panel(아래 "Log의 읽기와 필터")과 같은 까닭이다. 미룬 것 없이 닫힌 peek은 아무것도 읽지 않는다.
    가르는 신호는 `focused()`뿐이다. Herdr는 열린 overlay 목록을 mod에 주지 않아, 다른 mod의 dialog나
    git-tools 자신의 dialog 밑에서는 그대로 읽는다(`herdr-app status`의 `overlays`는 peek과 다른
    레이아웃 overlay를 모두 `"layout"`으로 보여 가르지 못하고, 볼 때마다 프로세스를 띄우면 아끼려던 git
    읽기만큼 든다). git-tools의 dialog는 밑 패널의 저장소와 상태로 쓰므로 멈추면 쓰기가 옛 상태를 볼 수도
    있다. 레이아웃 터미널 블록도 `focused()`에 pane 없이 오므로, 레이아웃의 블록이 든 터미널이면 peek이
    아니다. 숨긴 블록과 보이지 않는 stack 자식도 친다: `layout()`은 레이아웃 옵션을 적용하기 전의 트리라,
    옵션이 보이게 한 블록이 거기서는 숨겨져 있을 수 있다. 떠 있는 블록은 치지 않는다: Herdr는 키보드를
    잡은 떠 있는 터미널을 그 pane으로 알린다. 그래서 숨긴 블록이 든 터미널을 peek으로 보면 그 폴더를
    따른다. 한계: 다른 mod가
    레이아웃으로 연 window의 터미널이 키보드를 잡아도 Herdr는 peek과 똑같이 알려, 그동안도 네 화면이
    멈춘다. Herdr가 함께 주는 mod 가운데 그런 window를 여는 것은 없다. 거꾸로 peek 안에서 터미널 찾기
    (Cmd-F)가 키보드를 가져가면 Herdr는 밑의 pane을 알려, dialog가 떠 있어도 그동안은 읽는다(자리는 peek
    전의 그 pane이라 옮기지 않는다).
    Diff tab과 비교 탭은 그대로 둔다: 그려진 뒤에만 다시 읽어(아래 "가려진 탭은 읽지 않는다") peek
    밑에서는 열린 직후의 한 번 남짓만 읽는다. 그 한 번까지 막으려면 그 탭들이 그릴 때마다 `focused()`를
    읽어야 하고, 그러면 포커스가 바뀔 때마다 다시 그려진다(Herdr는 바뀐 값을 읽은 사본만 다시 그린다).
- **떠난 폴더의 화면 기억**: Commit panel, Log panel, VCS widget, Files panel은 다른 폴더로 옮길 때
  떠나는 폴더에서 보이던 것을 기억하고, 다시 오면 그것을 스켈레톤 없이 바로 보인 뒤 이어지는 읽기로
  바로잡는다. 스켈레톤은 처음 가는 폴더(또는 기억에서 밀려난 폴더)에서만 보인다. 규칙:
  - **사본 필드의 Map에 둔다**(`seen`, 키는 그 화면의 `contextKey()`). 모듈 상태로 두면 닫히는 사본의
    `letGo`가 비우지 못한다(5절 "닫히는 화면은 쥔 것을 놓는다"). 옮길 때는 `recent.js` `moveRecent`
    하나로 **돌아온 폴더를 먼저 꺼내고, 그다음 떠난 폴더를 넣는다**(떠나는 화면의 재료는 화면을 비우기
    전에 `remember()`로 잡아 둔다). 넣기를 먼저 하면 Map이 찬 채 가장 오래된 폴더로 돌아올 때 그
    폴더가 막 밀려난 뒤 찾게 되어, 상한보다 하나 많은 폴더를 차례로 돌면 한 번도 꺼내지 못한다.
  - **꺼낼 때 Map에서 지운다.** 화면이 쥔 것과 Map이 같은 데이터를 둘 다 붙잡지 않는다. 꺼내는 키는 옮겨
    간 곳의 `contextKey()`뿐이라, 보이는 것은 늘 그 폴더에서 마지막으로 본 그 폴더의 저장소다. 예외는
    Log panel이 찾기가 답한 저장소의 기억을 그 저장소의 다른 폴더에서 꺼낼 때(`foundRepo`)다: 저장소가
    확인된 뒤라 같은 Log이고, 기억은 그 폴더 몫으로 남겨 두고 복사해 쓴다. 떠난
    폴더의 늦은 읽기도 그 위에 내려앉지 못한다: Log panel은 꺼내기 전에 `setRepo(null)`이 Commit
    list와 Branch tree를 둘 다 새 순번으로 비우므로 앞 폴더의 읽기는 순번 검사에서 버려지고, 기억에
    없는 쪽은 스켈레톤으로 시작한다. VCS widget은 `reads.drop()`, Files panel은 방문마다 새
    `context` 객체로 같은 일을 한다. 루트가 달라졌으면 이어지는 저장소 찾기가 모두 비운다(Log panel의
    `setRepo`, VCS widget은 꺼낸 뒤 첫 읽기에서 저장소를 다시 묻는다).
  - **꺼낸 저장소 기록(`repo`)은 새 객체다**(`{ ...was.repo }`). Log panel과 VCS widget의 감시는 그것을
    시작한 기록(`this.watching`)의 것이고 같은 기록에는 새 감시를 걸지 않으므로, 앞 방문의 기록을 그대로
    되돌리면 감시가 0이 될 수 있다. 꺼내기는 아무것도 읽지 않는다: 감시도 그 폴더를 읽는 첫 `refresh`가
    건다(Log panel은 루트가 같아 `setRepo`를 거치지 않을 때도 `watch`를 부른다). 지나가기만 하는 폴더에는
    감시를 걸지 않기 위해서다(아래 "머문 폴더만 읽는다").
  - **떠난 폴더의 감시는 떠날 때 멈춘다.** `watchSettled`(`folder-watch.js`)가 돌려준 손잡이를 쥐고, 폴더나
    저장소를 떠나면(`unwatch`) `stop()`이 기다리던 `watchFolder` 호출을 그 자리에서 취소한다. 감시는 그 폴더가
    다음에 바뀔 때에야 끝나므로, 취소하지 않으면 조용한 저장소에서는 그 감시와 그것을 기다리는 작업이 앱을 다시
    켤 때까지 남는다(방문할 때마다 하나씩, 5절 "호스트 작업 한도"). Diff tab은 폴더를 떠나지 않는 대신 보이지 않는
    동안 감시하지 않는다: 숨은 탭에 처음 온 깨움이 감시를 멈추고, 다시 그려져 읽을 때 다시 건다. 사본이 닫힐
    때는 Herdr가 기다리던 호출을 취소한다.
  - **머문 폴더만 읽는다**(`later.js` `dwell`, `DWELL` 500 ms). 포커스된 폴더를 따르는 Log panel, Commit
    panel, VCS widget, Files panel은 폴더가 바뀌면 그 폴더의 기억(없으면 스켈레톤)을 곧바로 보이고, 그
    폴더가 500 ms 그대로였을 때 읽는다(저장소 찾기, 상태, 감시, Files의 찾기 목록까지). space와
    탭을 빠르게 지나가면 지나간 폴더는 하나도 읽지 않는다. 기다리는 동안의 새로고침·주기 읽기·`changed`도
    모두 그 끝으로 미뤄지고, 끝을 알리는 타이머는 하나다(더 머물러야 하면 남은 시간으로 다시 건다). 처음
    여는 화면과 `props.folder`로 연 탭은 기다리지 않는다. 기다리는 동안에도 `settled()`는 참이고
    `host.repo`는 옮긴 폴더의 기억한 저장소(없으면 null)라, Commit panel의 단추는 떠난 저장소에 쓰지
    않는다(아래 "옮긴 직후 누른 쓰기"). 그 타이머를 Herdr가 거절하면 `late()`가 참이 되어 다음
    `render`나 주기 읽기가 그 읽기를 한다. 옮기면 앞 폴더의 대기는 사라지고, 울린 타이머도 자기 대기를
    가져간다. 폴더가 없는 곳은 읽을 것이 없어 `hold`를 부르지 않으므로, 대기가 남으면 `late()`가 영영
    참이 되어 `render`마다 아무것도 안 하는 읽기를 건다(Files panel은 그 읽기가 다시 그리기를 불러 끝없이
    돈다). Log panel의 주기 읽기도 읽을 저장소가 없으면 기다리지 않는다.
  - **재료만 기억하고, 그린 행은 꺼낼 때 다시 만든다**(타이머 안: `refresh`는 `render`에서 돌지 않는다).
    Log panel은 Branch tree의 읽은 것과 Commit list의 앞 1,000개(`BATCH`), 그 안에서 고른 커밋의 해시만
    둔다. `refs`, 행, Commit details는 두지 않는다. Commit details는 같은 해시라도 답이 바뀔 수 있고(얕은
    clone을 다 받은 뒤, `.mailmap`), 큰 커밋의 파일 목록은 기억을 크게 만든다. 돌아오면 목록이 아는
    제목·작성자를 곧바로 보이고(`showLater`) 나머지는 머문 뒤의 `retry`가 읽는다. 기억한 목록을 보일
    수 없으면(떠난 저장소의 필터가 아직 걸려 있으면) 고른 해시는 첫 목록 읽기(`keepPicks`)까지 기다리고,
    그동안 도구 줄의 Cherry-Pick은 꺼 둔다. 같은 저장소로 기억한 폴더로 옮기면 목록을 계속
    보이며 읽어 넣고 한 기억을 두 폴더가 꺼낼 수 있으므로, 기억하는 배열과 접힘 Set은 둘 때와 꺼낼 때
    복사한다. VCS widget은 얼굴의
    재료(`git-heads.js` `faceOf`)만 두고 브랜치·태그 목록은 두지 않는다. Commit panel만 예외다(아래).
  - **Commit panel은 그린 행까지 두고, 옮김을 `render`에서 받는다.** 옮김을 타이머로 넘기면 돌아온
    폴더의 첫 그림이 떠난 폴더의 목록과 접힘이라, 거기서 접어 둔 Changes가 한 그림 동안 펼쳐졌다
    접힌다. 그래서 `render`가 그리기 전에 `move`가 떠난 폴더를 기억하고 돌아온 폴더를 꺼낸다. `move`는
    행을 만들지 않고(`remember`가 둔 행을 그대로 쓴다) 아무것도 시작하거나 멈추지 않는다. 떠난 폴더의
    감시 멈춤과 머묾 대기(`stay.moved`), 읽기는 `render`가 건 타이머의 `refresh`가 한다(`parted`).
    Last commit group의 행은 두지 않는다: 다른 저장소로 따라가면 양식이 Amend를 끄고, 같은 저장소면 그
    커밋을 다시 읽어 붙인다. 행은 펼친 묶음 것뿐이라 접은 묶음은 한 행이다. Group by Directory를 바꾸면
    기억한 폴더들의 행도 그 자리(클릭 처리)에서 다시 만든다. `commit-move.test.mjs`가 소스에서 `render`가 그리기 전에
    `move`를 부르는지, `move`·`recall`이 행을 만들거나 무엇을 시작하지 않는지 본다.
  - **꺼낸 그 자리에서 다시 그리기를 요청한다**(`cx.notify()`, Log panel은 `redraw`). 상태만 바꾸고
    읽기가 끝날 때 그리면, 창은 그때까지 떠난 폴더의 그림을 둔다. 폴더를 옮기는 `refresh`는 `render`가 건
    타이머에서 돌므로 그 안에서 요청해도 된다. Commit panel이 `render`에서 꺼낼 때는 그 그림이 곧
    꺼낸 것이라 요청하지 않는다. Log panel은 보이는 저장소 밖으로 옮기면 꺼낸 것이 없어도 요청한다:
    비운 칸을 그리지 않으면 처음 가는 저장소에서 창은 머묾 대기와 저장소 찾기가 끝날 때까지 떠난
    저장소의 커밋을 둔다(`log-wait.test.mjs`가 센다). 보이는 저장소 안의 `cd`는 요청하지 않는다(Log
    panel의 기다림 문단).
  - **옮긴 직후 누른 쓰기는 쓰지 않고 다시 읽는다**(Commit panel). 그래도 포커스가 옮긴 뒤 다음
    그림까지는 떠난 폴더의 양식이 화면에 있다: `render`나 `refresh`가 옮김을 받기 전에는 `host.repo`가
    아직 떠난 저장소이고, `render` 밖의 `refresh`(주기 읽기, 감시)가 받으면 다음 그림 전까지
    `host.repo`는 새 저장소인데 단추는 옛 그림이다. 그래서
    한 번 눌러 바로 쓰는 입구(`commit-form.js` `run`·`rebase`·`operate`(Skip, 그리고 묻기 전의 Abort), `commit-stash-tab.js`
    `unstash`)는 패널이 위치를 따라왔는지(`settled()`)와, 양식이 마지막으로 그려진 저장소(`render`의
    `follow()`가 맞추는 `where`. Stash 탭은 자기 `repo`)가 `host.repo`인지 보고, 아니면 쓰지 않고
    `refresh`만 한다. 그 밖에 대화상자를 거치는 쓰기(Rollback, Restore, Stash…, Push)는 대화상자가 저장소를 보이고 그 root로 쓰므로 그대로다.
    `commit-press.test.mjs`가 소스에서 그 확인이 잠금(`setBusy`)과 git 쓰기보다 먼저인지 본다.
  - **기억한 화면은 그 폴더의 저장소를 다시 찾기 전까지 쓰지 않는다**(Log panel, VCS widget). 기억은 그
    폴더가 그때 속한 저장소인데, 그사이 그 폴더가 독립 저장소(git init, submodule)가 됐을 수 있다. 그래서
    두 화면은 쓰기가 갈 저장소를 `writeRepo()`로 따로 둔다. Log panel은 폴더를 옮긴 뒤 찾기가 답할
    때까지(기억을 꺼냈든 같은 저장소라 그대로 뒀든), 위젯은 기억을 꺼낸 뒤 그 폴더의 읽기 전체(저장소
    찾기와 `git status`가 든 진행 중 작업 읽기)가 답할 때까지 null이다. 위젯은 저장소 찾기가 같은 저장소를
    답해도 기다린다: 그때 보이는 진행 중 작업은 아직 기억한 것이라, 기억한 리베이스의 ≫가 그사이 시작된
    병합을 커밋할 수 있다. Log panel은 포커스가 잠깐 옮겨진 사이 온 찾기의 답을 버리는데, 화면이 옮김을
    받기 전에 포커스가 돌아오면 보이는 저장소가 확인되지 않은 채 남는다. 그래서 주기 읽기(`poll`)는
    확인되지 않은 저장소를 보이고 찾기가 없으면 저장소를 다시 찾는다(확인만). 둘 다 포커스가 옮겨졌는데 화면이 아직 받지 않은 동안(`catchUp`이 타이머에서
    받는다)에도 null이다: `writeRepo()`는 쓰는 때의 `contextKey()`(폴더와 machine)가 마지막으로 받은
    것과 같을 때만 저장소를 준다. 이 `location()` 읽기는 쓰기를 청할 때 한 번이고 그림마다가 아니다.
    쓰기는 `lock.js` `writeTarget(screen, shown)`을 거친다: 쓰기를 청한 때 화면이 보인
    저장소(`shown`: 메뉴·팝업은 연 때의 것, 도구 줄 단추, Branch tree 줄의 별과 우클릭 메뉴, 위젯의 ≫·■은
    그린 때의 것, 명령은 받은 때의 것, ■은 묻기 전의 것)가 `writeRepo()`와 `sameRepo`일 때만 쓰고, 아니면 아무것도 하지 않는다.
    위젯 팝업이 고른 것을 버리는 것과 같은 꼴이다. 메뉴를 연 뒤 포커스가 클릭 없이 다른 저장소로 옮겨진
    고르기도 이렇게 버린다. Branch tree 메뉴는 고른 때 패널이 연 때의 저장소를 보이지 않으면 쓰기가
    아닌 항목도 버린다: Tracked Branch ▸는 메뉴를 다시 열고, 그 메뉴는 그때 보이는 저장소를 잡는다. Branch
    tree 줄은 그린 저장소를 패널이 보이지 않으면 메뉴를 열지 않는다.
    Log panel은 `log-menus.js`의 `write` 항목(`writes`)만 막는다: 읽기, 보기 바꾸기, 저장소를 보이고
    묻는 대화상자(Push…)는 그대로다. 즐겨찾기(`toggleFavorite`)는 `write` 항목이 아니지만 저장소 설정을
    쓰므로 같은 확인을 거친다. 스크립트와 키로 오는 명령(`view-log.js` `command`, `route`)도 그
    명령이 맡는 메뉴 항목(`COMMAND_ITEMS`)이 `write`면 같은 확인을 받은 때와 도는 때(스크립트 허용
    설정을 읽은 뒤) 두 번 거친다. Restore 명령은 지운 기록의 저장소로 가므로 거치지 않는다. VCS
    Operations popup은 연 때 패널의 저장소를 그룹(Patch ▸ 등)까지 넘기고(`how.shown`), 항목은 그
    저장소가 패널의 `writeRepo()`와 같을 때만 쓴다(`view-vcs-ops.js` `repoOf`, Log panel의 Fetch와
    New Branch…는 `run`을 거침). Commit panel이 연 팝업의 Rollback…도 같다. 위젯은 팝업과 브랜치 메뉴의
    고르기, ≫·Skip, Conflicts·New Branch·Push 대화상자 열기를 막고, ■은 묻지도 않는다. ≫·Skip과 ■의 예는
    보인 작업만 다룬다: 보인 작업의 `kind`를 `continueOperation`·`skipOperation`·`abortOperation`에
    넘기고, 그사이 터미널에서 다른 작업이 시작됐으면 조용히 거절된다. 막는 동안은 Log panel이 머무는
    500 ms와 저장소 찾기(git 한 번, 수십 ms)로 약 0.5초, 위젯이 500 ms와 읽기 전체(`git status`가 들어
    3천 파일 저장소에서 약 0.3초, 큰 저장소에선 초 단위)다. 위젯의 ≫·■은 진행 중 작업이 있을 때만
    보인다. 단추와 메뉴는 켜진 그대로 그린다: 끄면 기억한 폴더로 옮길
    때마다 쓰기 단추가 그만큼 꺼졌다 켜진다. 기억하지 않은 폴더로 옮길 때는 저장소가 없어 같은 동안 이미
    쓰지 않았다.
  - **상한**: 지금 보이는 폴더 말고 최근에 떠난 폴더를 Log panel은 4개, 나머지는 8개 둔다. 큰 저장소
    폴더 하나의 Log 기억이 약 2.1 MB라(행까지 두면 4.1 MB) 모든 mod가 함께 쓰는 힙(256 MB)을
    아낀다. 지금 보이는 폴더는 Map이 아니라 화면이 쥔다. 다시 불러오기 뒤 옛 사본의 기억도 함께 남으므로
    최악은 상한만큼 더 묶인다. Files panel은 펼친 폴더(`saved`)는 지금처럼 모든 폴더에 남기고,
    트리의 데이터만 8개로 자른다.
  - Commit list는 기억한 보기(브랜치 제한·필터·그래프 옵션)가 지금 보기와 다르면 꺼내지 않는다. No
    Merges로 첫 묶음보다 더 읽었고 병합이 실제로 빠진 목록도 꺼내지 않는다: 빠진 병합 커밋의 자리를 모르므로 앞 1,000개가
    git 순서의 어디서 끝나는지 알 수 없고, 다음 묶음을 틀린 자리부터 읽게 된다(`firstBatch`).
- **앱 홈의 파일**: 앱 전체의 값은 앱 홈의 `git-tools` 폴더에 둔다(`app-files.js`).
  `console.jsonl`은 Git console의 기록이고, `settings.json`은 JSON 객체 하나다(키
  `updateProject.method`, `pull.branches`, `rewrite.dropDontAsk`,
  `log.options`, `log.detailsOptions`, `branchTree`, `console.softWrap`). 두 파일 모두 `writeTextFile`의 기대값 비교로 쓰고, 그사이 다른
  사본이 썼으면 다시 읽어 합친 뒤 다시 쓴다(세 번까지).
- **저장소의 설정**: 저장소에 매인 값은 그 저장소의 로컬 git 설정에 `gittools.` 키로 둔다:
  `gittools.favorite`(여러 값, 전체 ref 이름), `gittools.unfavorite`(즐겨찾기를 푼 main·master),
  `gittools.smart-stash`(멈춘 Smart operation이 남긴 stash), 그리고 기존의 `gittools.scripted`.
  저장소 설정은 worktree끼리 함께 쓰므로 Smart의 표식 값은 "stash 해시 + 절대 git 폴더"이고 여러
  개일 수 있다. 사용자의 다른 git 설정은 바꾸지 않는다.
- **쓰기 잠금**: 한 저장소에서는 git-tools의 쓰기가 한 번에 하나다. 키는 머신과 루트의 쌍이다.
  잡은 사본은 쓰기가 5초보다 길면 5초마다 살아 있다고 적고, 15초 동안 적지 않은 기록은 죽은
  것으로 본다. 그래서 사본이 `close` 없이 사라져도 15초 뒤에는 다른 화면이 쓸 수 있다. 이
  잠금은 git-tools끼리만 줄을 세운다. 터미널의 `git`이나 git 자신의 `index.lock`은 따로다.
- **사본 사이의 알림**: 한 사본이 다른 사본에 약속(promise)이나 콜백을 넘기지 않는다. 받는
  쪽이 시작한 일은 그 호출을 돌린 사본의 것이어서, 그 사본이 닫히면 끝나지도 실패하지도 않고
  버려진다. 그래서 사건은 공유 값에 쓰고, 각 사본이 자기 `render`에서 새 번호를 보고 자기
  타이머에서 받는다. 8개보다 많이 놓친 사본은 모두 다시 읽으라는 사건을 받는다.
- **창의 쓰기**: 창은 git 쓰기를 직접 하지 않는다. 창을 연 패널 사본(`props.owner`)에 요청하고,
  그 패널이 잠금을 잡고 실행한다. 창은 쓰는 중에도 Esc로 닫히고(창 자체에서는 Herdr의 Esc를 받지
  않는다, 5절 "Esc는 Herdr의 동작이다"), 닫힌 사본의 다음 `await` 뒤는 실행되지 않는다. 닫히는 사본이
  기다리던 답(메뉴의 고른 것, 패널에 한 요청의 답)은 그 사본의 `close`에서 null로 끝난다(`bus.js`
  `stop`): 기다림이 남으면 기다리던 작업과 그 지역값이 남고, 메뉴가 열렸다는 표시가 남아 모든 사본이
  툴팁을 달지 않는다. 요청이 그렇게 끝나면 창의 `done`은 불리지 않는다(`ui.js` `askOwner`: 닫힌
  화면에 실패를 띄우거나 다시 읽지 않는다). 다른 사본의 기다림은 그대로다. 패널이 실행하면 창이 닫혀도 쓰기, 다시 읽기, 실패 표시가
  끝까지 간다. 3초 남짓 안에 패널이 요청을 받았다고 답하지 않으면 창은 요청을 버리고 아무것도
  시작하지 않았다고 알린다. Push, Rollback, Restore, New Branch, Delete Branch, Deleted Branches는
  각 패널의 `serve`가, 그 밖의 요청(충돌 수락·저장·되돌리기, stash, reset, 3-way Restore, Smart,
  히스토리 편집, 태그·이름 변경·원격 추가·편집·제거, pull·업데이트, 병합·리베이스 시작, 패치 파일,
  로컬 변경의 패치(`patch-local`), 패치 적용(`patch-apply`), 새 워크트리)은
  `serve-actions.js`의 `SERVE_ACTIONS` 표가 받는다. 표의 한 줄은 이름, 쓰기 잠금 문구 키, 실행
  함수다. 이 표를 Commit panel, Log panel, VCS widget 블록이 모두 받는다.
- **창 없이 하는 쓰기**는 그 동작을 연 사본의 것이다: 메뉴의 바로 실행(병합, 리베이스, Cherry-Pick,
  커밋 되돌리기 등)은 메뉴를 연 패널, VCS widget의 중단·이어가기·체크아웃·삭제·태그 푸시·리비전
  체크아웃은 위젯을 그린 사본이 잠금을 잡고 한다. 예외 둘: 리비전·브랜치에서 가져오기는 Log
  panel이나 비교 탭이 스스로 잠금을 잡고 실행한다(재시작 뒤 props로 되살아난 탭에는 요청을 받을
  패널 id가 없다). 즐겨찾기 표시는 저장소 설정 한 줄이라 잠금을 잡지 않고 쓴 뒤 `changed`를 알린다.
  쓰기 대상 확인(`writeTarget`)은 거친다.
- **동작이 멈추면** 그 동작을 실행한 사본이 Conflicts dialog를 연다(`openConflictsIfStopped`). 로컬
  변경 때문에 거절되면 같은 사본이 Smart dialog를 연다(`offerSmart`).

### 설치와 레이아웃

Herdr의 내장 `main` 레이아웃은 구조 변경을 받지 않는다. 그래서 `install.mjs`가 `main`을 복제한
`git-tools` 레이아웃을 만들고 네 곳만 바꾼다([ADR 0001](adr/0001-clone-main-layout.md)).

레이아웃을 얻는 길은 둘이다.

- **Herdr 갤러리:** 저장소의 `layouts/git-tools.json`과 `mods/git-tools/`가 앱 홈에 그대로
  복사된다. 이 파일은 공용판이다(`layout.mjs`의 `toPortable`). `toMainGit(main, { button: false })`에서
  `link_handlers`를 빼고 `cloned_from: {name: "main", version}`을 단다. 모든 OS에 같은 파일이 가므로
  Git 버튼과 VCS widget 블록이 없고, VCS widget은 Log panel의 Commit list 툴바에 그려진다
  (`view-log.js`의 `drawsWidget`). 그 파일을 만든 Herdr 버전(`cloned_from.version`)의 `main`
  기준이다. `link_handlers`는 Herdr가 사람마다 가진 mod로 채우는 목록이라 싣지 않는다.
  `cloned_from`은 Herdr의 `layout.clone`이 남기는 것과 같은 꼴로, 어느 버전의 `main`인지 보이려고
  단다. Herdr는 복제본을 업데이트하지 않으므로 이 값으로 파일을 바꾸지 않는다.
- **`node install.mjs`:** 지금 쓰는 Herdr(0.1.19 이상)의 `main`에서 만들고, macOS에서는 탭 바 옆에 Git 버튼과
  VCS widget을 더한다. 갤러리로 받은 파일이 있으면 그 자리에 다시 만든다.
- 공용판은 `node layout.mjs --portable <앱 홈>/layouts/main.json layouts/git-tools.json`으로 다시
  만든다(버전은 `herdr-app --version`에서 읽는다). Herdr는 시작할 때마다 `main`을 그 버전의
  원본으로 다시 쓰므로, `layout.test.mjs`는 앱 홈에 `layouts/main.json`이 있으면 거기서 다시 만든
  공용판이 저장소 파일과 다를 때 실패한다. 없으면(CI) 그 비교만 `skip`으로 넘어간다.
- **설치 이름.** Herdr는 mod를 앱 홈 `mods/` 아래 폴더 이름으로 부른다. 갤러리는 `git-tools`가 이미
  있으면 새 mod를 `git-tools-2`처럼 다른 이름으로 넣고 레이아웃의 `content.mod`도 그 이름으로 바꾼다.
  mod에 그 이름을 알려 주는 API는 없어서([플랫폼](herdr-mod-platform.md)) `mod-name.js`가 불러올 때 한 번
  `Error`의 `stack`에 실린 자기 파일 경로에서 폴더 이름을 읽고, 못 읽으면 `git-tools`로 둔다. 이 이름을
  따르는 것: Herdr에 mod를 대는 곳 전부(`openOverlay`·`tab.new`·`pane.split`의 `mod`, `panes()`·`layout()`에서
  자기 사본·자식을 고르는 견주기, `image()`·`svg()` 경로)와 mod가 제 것으로 두는 것(대화상자 요청·메뉴 답이
  오가는 버스, 언어, 메뉴 상태, 앱 사본 id, 그리고 앱 홈의 `git-tools/installed-as/<이름>/` 폴더). 이름을 글자로
  박아 두면 다른 이름의 사본은 먼저 깔린 `git-tools`의 대화상자와 메뉴를 열고(그 사본을 지운 뒤에는 아무것도
  못 연다), Git panel의 탭 줄은 자기 자식을 찾지 못해 비고, Git Console은 탭 대신 space 탭으로 열렸다. 제 것을
  이름별로 가르는 것은 Herdr가 `localStorage`를 mod 이름별(`data/<mod>/`)로 가르는 것과 같게, 판이 다를 수
  있는 두 설치본이 요청·콘솔 기록·설정을 섞지 않게 하려는 것이다. 폴더를 `git-tools` 아래에 두는 것은 이름이
  앱 홈의 폴더(`layouts` 등)와 겹쳐도 그 폴더에 쓰지 않게 하려는 것이다. 이름을 따르지 않는 것은 저장소를
  보는 것이다: 저장소에 남는 것(`refs/git-tools/*`, 임시 인덱스, `gittools.*` 설정)과 공유 값 셋(`commonKey`).
  쓰기 잠금 `git-tools.lock`은 어느 설치본이든 한 저장소에 하나씩 쓰게 하고, 탭 기록 `git-tools.tabs`는 레이아웃을
  바꿔도 남는 다른 설치본의 탭에 포커스가 있을 때 패널이 그 탭의 저장소를 따르게 하고(따로 두면 space 폴더의
  다른 저장소에 쓴다), 저장소가 바뀌었다는 알림은 `git-tools.bus`로 내고 들어 다른 설치본의 비교 탭도 새 커밋을
  읽게 한다. `install.mjs`는 늘 `git-tools`로 깔고, `keys.json`의 절 이름은 레이아웃 파일에서, 동작의 이름은
  그 레이아웃의 `content.mod`에서 사람이 가져온다(README). 스택의 경로는 링크를 푼 실제 경로라, mod 폴더가 다른
  이름의 폴더로 가는 링크면 그 폴더 이름을 읽는다. 그래서 README는 링크가 가리키는 폴더도 링크와 같은 이름으로
  두라고 안내한다.
  이름이 `git-tools`이면 모든 열쇠와 경로가 전과 바이트 단위로 같아, 쓰던 공유 값과 기록이 그대로 이어진다
  (`mod-name.test.mjs`).

- `main`은 Herdr 0.1.19 이상의 것만 받는다. 작업 영역과 사이드 패널이 둥근 카드 `sheet`(row) 하나에 들고,
  `work-body` = `[sheet-left-margin, sheet, sheet-right-margin]`, 그 아래 `work-bottom`이 시트 둘레의 8px
  여백을 맡는다. 자리를 고른 이유는 [ADR 0001](adr/0001-clone-main-layout.md)에 있다.
- `panel-body`의 `changes` 블록은 id를 그대로 두고 내용만 Commit panel로 바꾼다. 탭 바의
  Changes 버튼이 이 id를 열기 때문이다.
- 같은 이유로 `panel-body`의 `files` 블록도 id를 두고 내용만 Files panel로 바꾼다. Git 버튼과
  달리 모든 OS에서 바꾼다.
- **패널은 레이아웃이 `bare`를 줄 때만 테두리 없이 그린다.** `files`·`changes`는 Herdr의 원래 블록이
  `props.bare: true`일 때만 `bare`를 받고(`main`에서 읽는다), Git panel의 두 자식은 늘 받는다. `bare`인 화면은
  `panelFrame`의 둥근 모서리와 테두리를 빼고 바탕만 칠해, 레이아웃의 카드(시트나 Git panel)가 모서리를
  자른다. 탭(Diff tab 등)은 레이아웃 블록이 아니라 늘 카드로 그린다.
- `work-body`는 크기를 조절할 수 없는 row이므로, `sheet` 자리를 새 column `git-work` = `[sheet, git-log]`
  (gap 8)로 바꾸고 그 아래에 Git panel stack `git-log`(기본 320px, 숨김, 120~900px)를 넣는다. 여백 노드와
  `work-bottom`은 그대로라 Git panel은 시트와 같은 선에 서고, `git-log`는 시트의 `background`와
  `corners`를 옮겨 달아 같은 꼴의 카드가 된다. 패딩은 없다. 루트 `options`(Pane gaps)가 id로 패치하는
  `sheet`, `main`, `panel`은 id와 구조를 그대로 두고, 루트 `preview`는 Git panel이 없는 `main`의 그림이라 뺀다. 자식은 Log panel 블록
  `git-log-panel`과 Git console 블록 `git-console`(props `panel: true`), header는 탭 줄을 그리는 git-tools
  사본(`panel-tabs`, 28px)이다. Herdr의 내장 header(`"content": "tabs"`)는 자식을 "1" "2" 번호로만
  그려 이름을 붙일 수 없다. 두 화면이 각자 같은 줄을 그리는 길보다 사본 하나가 짧다: 화면은 자기가
  stack 안인지 몰라도 되고, 콘솔 탭과 옛 레이아웃에서 줄을 빼는 분기도 없다.
- **stack은 옛 Log panel 블록의 id `git-log`를 그대로 쓴다.** `cmd-shift-g`(`layout.toggle:git-log`), Git
  버튼, Commit panel의 Git Log 버튼이 이 id를 부르고, Herdr가 이 id로 저장한 높이·보임 상태는 노드가
  블록에서 stack으로 바뀌어도 이어진다([플랫폼](herdr-mod-platform.md)). 갤러리로 받은 옛 파일은 Herdr가
  다시 받을 때 덮지 않으므로 블록 그대로 남을 수 있다. 그래서 화면은 두 꼴을 다 읽는다(`git-panel.js`):
  블록이면 탭 줄이 없고, Log panel이 자기 숨기기를 그리고, Git console은 space 탭으로 연다.
- 탭 바 블록 `tabs`를 새 row `git-tabs`로 감싸고 오른쪽에 블록 `git-vcs-widget`(VCS widget,
  레이아웃의 처음 너비 240px)과 68px 블록 `git-log-button`(Git 버튼)을 차례로 둔다. 탭 바의 mod는
  Files와 Changes 버튼을 직접 그리고 다른 버튼을 받지 않기 때문이다. row가 탭 바의 높이를 받고 블록
  사이에는 끌 수 있는 경계가 없다.
- **위젯 블록은 위젯 너비에 맞춘다.** 위젯이 자기 내용의 너비를 재어, 값이 바뀔 때만
  `layout.resize {id: "git-vcs-widget", px}`로 블록을 그 너비(양쪽 여백 2px씩 포함)로 바꾼다
  (`ui-size.js`의 `widgetBlockWidth`). 위젯은 블록 왼쪽, Changes 버튼 바로 옆에 붙고 Git 버튼과의
  사이에 빈칸이 없다. 긴 브랜치 이름은 위젯 360px에서 줄인다. 처음 읽기가 답하기 전에는 재지
  않고(재면 빈 위젯이라 4px로 줄었다가 다시 넓어진다) 레이아웃에 남은 지난 너비를 막대 하나로 채운다. 지난 너비가 4px(지난 폴더가 저장소 아님)이면
  읽는 동안 막대가 보이지 않는다. 막대를 보이려고 넓혔다가 답에 맞춰 다시 바꾸는 대신 블록 폭을 답이
  올 때 한 번만 바꾼다. 두 블록은 창의 오른쪽 위 모서리라서 탭 바의 `window_drag`를 따른다(둘레를 끌면 창이
  움직인다). macOS에서만 넣는다. 다른 OS에서는 탭 바의 오른쪽 끝에 창 버튼(최소화, 최대화,
  닫기)이 있어서 블록이 그 바깥에 놓이기 때문이다. 그런 OS에서는 Log panel이 Commit list 툴바
  왼쪽 끝에 같은 위젯을 그린다.
- **두 블록의 내용은 탭 바의 아래쪽 35px 띠 가운데에 둔다**(`ui-size.js`의 `TAB_BAND`). Herdr의 탭 바
  (`sheet-tabs`)가 탭과 Files·Changes 버튼을 그 띠에 그리기 때문이다. 띠 바탕은 `chrome`이고 아래 줄이 없다.
  Git 버튼은 탭 바의 두 버튼과 같은 치수(`GIT_BUTTON`)이고, 블록 너비 68px는 그 버튼과 탭 바의 오른쪽
  여백 12px를 담는다(`layout.test.mjs`가 `gitButtonWidth`와 견준다).
- 변환은 `layout.mjs`의 순수 함수 `toMainGit`이다. 기대하는 노드(`work`, `tabs`,
  `work-body`, `sheet`, `panel-body`, `changes`, `files`)가 없으면 아무것도 쓰지 않고 없는 노드를 알린다.
  `sheet`가 없으면(0.1.18 이하의 `main`) Herdr를 0.1.19 이상으로 업데이트하라는 말로 끝난다.
  짐작해서 고치지 않는 것은, Herdr 업데이트로 `main`의 구조가 바뀐 것을 알아채야 하기
  때문이다.
- **설치는 node로 돈다**(`node install.mjs`). 쓰는 사람에게 bun을 요구하지 않으려는 것이다. 그래서
  `install.mjs`와 `layout.mjs`는 node 내장 모듈만 쓰고, 그 테스트(`install.test.mjs`, `layout.test.mjs`)는
  bun과 node 둘 다에서 돈다(CI가 node로 한 번 더 돌린다).
- `install.mjs`는 앞의 네 검사(`main.json`이 있는지, 변환 가능, Herdr 실행 중, 설치 자리) 가운데
  하나라도 실패하면 `Nothing was changed.`로 멈춘다. 설치 자리는 앱 홈의 `mods/git-tools`가 링크가
  아니고, 폴더 정체(장치와 inode)로 견줘 저장소의 mod와 같지도, 그것을 품지도, 그 안에 있지도
  않아야 한다. 경로 글자로 견주면 대소문자만 다른 이름이나 같은 곳의 다른 경로(macOS의
  `/System/Volumes/Data/…`)를 놓친다. 복사는 원본에 없는 모듈을 테스트까지 지우므로, 저장소의 mod 위에 복사하면 테스트가
  사라진다. `git-tools.json`과 `keys.json`은 임시 파일에 다
  쓴 뒤 이름을 바꿔 덮는다(`writeWhole`). `keys.json`에는 비어 있는 키만 더한다.
- **mod 폴더는 내용이 다른 파일만 쓴다**(`layout.mjs`의 `copyChanged`). Herdr는 mod 폴더의
  파일이 하나 저장될 때마다 모든 사본을 다시 불러오고, 이 mod는 파일이 2,500개가 넘는다.
  테스트(`*.test.mjs`)는 복사하지 않는다. 쓸 파일은 제자리 옆에 숨은 이름으로 다 쓴 뒤 차례로
  이름을 바꿔 넣는다. Herdr는 숨은 파일에는 다시 불러오지 않으므로 반쯤 쓰인 파일을 읽지 않는다.
  그 뒤 원본에 없는 `.js`·`.mjs`를 하위 폴더까지 지운다. 옮기거나 지운 모듈이 남으면 옛 import가
  여전히 그것을 불러오기 때문이다. 지우기는 모든 이름 바꾸기 뒤에 몰아서 해, 쓰기와 지우기가
  Herdr가 다시 불러오기 한 번으로 묶는 짧은 틈 안에 들게 한다. 쓰기가 실패하면 아무것도 지우지
  않는다. 앱 홈에만 있는 다른 파일(Herdr가 둔 것일 수 있다), 숨은 파일, 숨은 폴더 안은 그대로 둔다.
- **Herdr가 거절한 레이아웃은 설치의 실패다.** 거절된 파일은 적용되지 않는데 `layout.switch`는 성공으로
  답하므로, `install.mjs`는 전환 뒤 `herdr-app status`의 `errors`와 앱 홈의
  `layout.error`에서 `layouts/git-tools.json was not applied: …`를 찾는다(`layoutRefusal`). 다른
  레이아웃의 줄은 전부터 있던 것이라 보지 않는다. 그 꼴과 자리는 Herdr 0.1.4부터 같다([플랫폼](herdr-mod-platform.md)).
  같은 꼴로 적히는 look 문제(사람의 설정이나 테마가 잘못됨)는 레이아웃이 적용된 뒤의 일이라 경고로 보이고
  설치는 키 추가까지 이어 간다(`lookProblem`). 줄의 모든 부분이 Herdr의 look 문제 여섯 꼴 중 하나일 때만 look으로
  보고, 모르는 꼴은 거절로 본다. 반대로 틀리면 적용되지 않은 레이아웃을 됐다고 말하기 때문이다. serde의
  `at line N column M` 꼬리로는 가를 수 없다: 깨진 테마 파일의 줄에도 붙는다. 값은 Rust의 `{:?}`로 인용되어,
  따옴표 안의 `; `는 값의 것이다(`lookParts`, 따옴표가 닫히지 않으면 거절로 본다). look 줄은 같은 전환의 거절을
  덮어쓰므로, 경고는 Git panel이 안 보이면 고친 뒤 다시 돌리라고 말한다. 레이아웃 자신의 look(theme, colors,
  font_size 등)이 사람의 설정보다 앞서고 `git-tools.json`은 설치마다 main에서 다시 만들므로, 경고는
  `layouts/main.json`의 look 설정도 보라고 말한다.
- `git-tools` 레이아웃은 복제본이라 Herdr의 `main` 변경을 따라가지 않는다. Herdr를 업데이트한 뒤에는
  `node install.mjs`를 다시 돌린다.
- `cmd-k`는 mod 명령이 아니다. 숨은 사본은 명령을 받지 못하고, 숨은 부모를 보이며 stack의 자식을
  고르는 앱 명령이 없다. 그래서 키가 1×1 팝업을 열고, 그 사본이 `layout.select`와 `layout.show`를
  부르고 `commit-focus` 사건을 보낸 뒤 스스로 닫는다. mod가 포커스를 받을 수 없어(`focusable` 아님)
  Herdr는 패널에 키를 주지 않으므로, 패널이 그 사건을 자기 타이머에서 받아 목록에 스스로 포커스를
  준다. 팝업은 `init`에서 바로 닫히므로 포커스는 그 뒤 패널의 타이머에서 간다. 사건의 space로 받는 패널을
  그 창의 것으로 좁힌다. 다른 창의 패널이 받으면 그 창 터미널의 키를 가져간다.
- `cmd-shift-v`는 mod 명령 `git-tools.vcs-ops`다. 명령은 보이는 사본 모두에 가므로, 받을 사본은
  `vcs-ops.js`의 `takesVcsOps`가 고른다: Commit panel이 보이면 Commit panel, 아니면 Log panel.
  그 사본이 VCS Operations popup의 주인이 되어 고른 항목을 자기 일로 실행한다. 둘 다 숨어
  있으면(Files panel만 보일 때) 받을 사본이 없어 아무 일도 없다. 콘솔 뒤의 Log panel도 숨은 것이라
  받지 않는다: 콘솔이 앞이고 Commit panel이 없으면 로그 탭을 고르거나 Commit panel을 연 뒤 쓴다.
  `ctrl-v`는 터미널의 붙여넣기와 겹쳐 쓰지 않는다.

## 4. 동작 규칙과 이유

### 커밋

- **체크한 파일만 커밋한다.** git의 스테이징 상태는 보지 않는다. 체크한 파일 가운데 추적하지
  않는 것은 먼저 `add --intent-to-add`로 알리고, `commit --only -m <메시지> -- <경로들>`로
  커밋한다. 체크하지 않은 파일의 스테이징은 커밋 뒤에도 그대로다.
- 메시지는 인자로 넘긴다. `exec`에는 stdin이 없고, 원격 머신에 파일을 쓸 수 없다.
- 메시지를 넣는 커밋은 모두 `--cleanup=whitespace`다(커밋, 메시지 편집, 스쿼시, 진행 중 동작의
  Continue). 사람이 쓴 `#` 줄(이슈 번호 등)이 사용자의 `commit.cleanup` 설정과 상관없이 그대로 남는다.
- 커밋 훅은 그대로 돈다. 훅이 몇 분 걸릴 수 있으므로 커밋의 시간 한도는 플랫폼 최대인
  10분이다. git이 커밋을 거부하면 이번 커밋이 더한 `--intent-to-add`만 되돌린다.
- **Amend**는 마지막 커밋만 고친다. 켜면 빈 입력란에 마지막 메시지를 채우고, 마지막 커밋이
  이미 원격에 있으면 다음 푸시가 강제 푸시가 된다고 알린다. 체크한 파일이 없으면 메시지만
  고친다. 커밋이 없는 저장소에서는 꺼져 있다. 켜진 동안 버튼은 `Amend Commit`과
  `Amend Commit and Push…`이고, 목록 맨 아래에 HEAD 커밋의 파일 묶음(Last commit group)이 붙는다.
  묶음은 `git-show.js`의 `readLastCommit`으로 읽는다. 읽기마다 HEAD의 해시만 묻고, HEAD가
  움직였을 때만 파일을 다시 읽는다. 묶음의 파일에는 체크박스가 없어서 커밋과 Rollback의 대상이
  아니고, Diff는 그 커밋과 첫 부모의 차이다. Amend가 꺼지면(끄기, 커밋 성공, 패널이 다른
  저장소로 옮겨 감) 묶음도 사라진다.
- **충돌 파일이 있는 동안에는 아무것도 커밋하지 않는다.** `commit()`이 커밋 직전에 상태를 다시
  읽고, 충돌 경로가 하나라도 있으면 이유와 함께 돌려준다(Amend 포함). 화면이 버튼을 끄는 것만으로는
  다른 사본이나 스크립트의 길을 막지 못하고, 충돌 표시(`<<<<<<<`)가 든 파일이 그대로 커밋되면
  revert는 그 커밋으로 끝나 버리기 때문이다.
- **진행 중의 커밋은 그 동작을 잇는다.** Operation in progress가 있으면 커밋 버튼은 체크한 다른
  변경을 `add`한 뒤 Continue를 부른다. 동작이 스테이징한 파일(merge가 들여온 파일, 해결한 파일)은
  체크된 채 잠긴다. Amend는 진행 중에 꺼진다. 메시지 칸은 그 동작의 기본 메시지(`MERGE_MSG`의
  주석 줄을 뺀 것)로 채우되 이미 쓴 글은 덮지 않는다.
- **Commit and Push…**는 커밋이 성공했을 때만 Push dialog를 연다.
- **푸시**는 창이 보여 준 계획대로만 나간다. 패널이 `git push` 직전에 계획을 다시 읽고,
  브랜치·원격·대상·맨 위 커밋 중 하나라도 다르면 푸시하지 않고 새 계획을 보여 준다.
- **Force Push**는 언제나 `--force-with-lease=refs/heads/<대상>:<마지막으로 본 해시>`다. 옵션
  없는 `--force`, `-f`, `+refspec`은 `git-push.js` 어디에서도 만들지 않는다. 현재 브랜치나
  대상 브랜치의 이름이 `main`·`master`(Protected branch)면 Force Push는 꺼진다.
- push와 fetch는 `GIT_TERMINAL_PROMPT=0`으로 돈다. 자격 증명을 물을 곳이 없으므로, 묻는
  원격에서는 기다리지 않고 git의 오류로 실패한다.
- 브랜치와 원격의 이름은 `--end-of-options` 뒤나 `refs/heads/…` 전체 이름으로 넘긴다. 이름이
  `-f`인 브랜치가 옵션으로 읽히지 않게 하기 위해서다. 경로는 `--literal-pathspecs`나
  `:(literal)`로 넘겨 `*.ts` 같은 이름이 다른 파일에 맞지 않게 한다.

### Rollback snapshot과 Restore

Rollback은 Rollback dialog의 버튼으로만 실행되고, 쓰기 전에 버릴 파일들을 Rollback snapshot으로
남긴다([ADR 0002](adr/0002-rollback-snapshots-in-a-private-ref.md)).

- **숨은 ref.** 기록은 커밋 객체다. 첫 부모는 그때의 HEAD이고, 트리는 HEAD에 되돌릴 경로들의
  작업 트리 상태를 얹은 것이다. 그래서 기록과 첫 부모의 차이가 곧 버린 변경이다. 기록은
  `refs/git-tools/rollback`의 reflog에 쌓인다. 브랜치나 태그가 아니어서 Commit list, Branch
  tree, push에 나오지 않는다. 목록은 최근 50개를 첫 부모와의 차이로 읽는다
  (`--diff-merges=first-parent`, git 2.31 이상).
- **두 번째 부모는 스테이징이다.** 같은 HEAD 위의 커밋이고, 트리는 HEAD에 되돌릴 경로들의 인덱스
  항목(stage 0)을 얹은 것이다. 스테이징된 삭제는 그 트리에도 없다. 충돌 중이던 경로(stage 1~3)는
  트리에 담을 수 없어 HEAD의 것으로 두고, 기록 메시지 끝에 `Conflict: <경로의 JSON 문자열>` 줄로
  싣는다. 커밋이 없는 저장소의 기록에는 부모가 없고 인덱스도 담지 않는다.
- **`git add -N`으로 알리기만 한 경로(intent-to-add)는 따로 싣는다.** 그 항목은 `ls-files -s`에서
  빈 파일을 스테이징한 것처럼 보인다. 그대로 담으면 Restore가 빈 내용을 실제로 스테이징하고,
  그 뒤 경로 없는 `git commit`이 빈 파일을 커밋한다. 그래서 실제 인덱스의 `diff-files --raw`에서
  상태가 `A`인 경로(git이 실제로 담은 항목은 이 상태가 될 수 없다)를 두 번째 부모 트리에서 빼고,
  충돌 줄 다음에 `Intent: <경로의 JSON 문자열>` 줄로 싣는다. 이 줄을 모르는 읽기는 그 경로를
  스테이징 없이 되살리므로 빈 내용이 스테이징되지 않는다.
- **기록을 만들지 못하면 Rollback하지 않는다.** 되돌릴 것이 없으면 기록도 만들지 않는다.
- **임시 인덱스는 사본마다 따로다.** 기록은 `GIT_INDEX_FILE`을 `<git 폴더>/git-tools-rollback-index-<id>`로
  두고 만들어서 실제 인덱스와 작업 트리를 건드리지 않는다. `<id>`는 Commit panel 사본이
  `localStorage`에 한 번 만들어 두는 16진 20자리다. 비교 탭의 Get과 Commit details의 Get from
  Revision은 앱 하나에 하나인 id(`appCopyId`, 공유 값 `git-tools.copy`)를 쓴다. 탭 화면은 props가 열
  때마다 달라(위 "패널이 따르는 저장소"의 열쇠) `localStorage`의 id도 열 때마다 새로 생기고, id마다 파일이 하나씩
  남기 때문이다. 같은 앱의 사본은 같은 파일을 쓰기 잠금 아래서 번갈아 쓴다. 쓰기 잠금은 한 Herdr 앱 안에서만 줄을
  세우므로, 파일 이름이 하나면 다른 앱의 사본이 단계 사이에 같은 파일을 써서 틀린 트리가
  기록될 수 있다. 식별자가 없거나 16진이 아니면 기록도 Restore도 하지 않는다.
- 임시 인덱스는 끝나면 비운다. git만으로는 파일을 지울 수 없으므로, 그 저장소에서 Rollback이나
  Restore를 한 식별자마다 작은 파일 하나가 남는다.
- 만든 트리는 되돌릴 경로 밖이 HEAD와 같아야 한다. 다르면 기록도 Rollback도 하지 않는다.
- **Restore는 파일과 스테이징을 되살린다.** 수정됐던 파일은 그 내용으로, 삭제됐던 파일은 다시
  없는 상태로, 추가됐던 파일은 다시 있는 상태로 돌아온다. 그다음 되살린 경로의 인덱스 항목을 두
  번째 부모의 것으로 돌린다. 스테이징을 되살리는 것은 Rollback이 파일과 함께 스테이징도 HEAD로
  돌리기 때문이고, 되살린 뒤 `git status`가 Rollback 직전과 같아야 다음 커밋이 사람이 고른 그대로
  나가기 때문이다. 인덱스는 지금 HEAD의 항목(HEAD에 없는 경로는 항목 없음)일 때만, 그리고 기록의
  스테이징이 그때의 HEAD와 다를 때만 쓴다. 그사이 다른 내용을 스테이징했거나 충돌 중이던
  경로는 파일만 되살리고 인덱스를 그대로 둔 채 "스테이징만 못 되살린 경로"로 이유와 함께 알린다.
  `Intent:` 줄의 경로는 `add -N -f`로 다시 알린다(`.gitignore`에 걸린 파일도 `-f`로 알렸을 수
  있다). 인덱스 쓰기는 묶음마다 한 호출이고 한 호출은 전부 쓰거나 아무것도 쓰지 않는다. 인덱스
  읽기나 쓰기가 실패하면 그 묶음과 뒤 묶음의 경로를 "스테이징하기 전에 git이 실패했다"는 이유로
  같은 단락에 적고, 결과는 실패로 git의 글을 마지막 줄에 붙인다(git이 아무 글 없이 실패하면, 예를
  들어 시간 한도로 끊기면, 그 자리에 모듈의 대체 문구를 두고, 다른 모듈 문장처럼 화면의 언어로
  짓는다). 파일은 되살린 그대로다. 결과를
  오류 띠가 아니라 결과 줄로 보이는 것은 무엇이 되살아났는지가 그 결과의 요점이기 때문이다.
  두 번째 부모가 없는 기록(스테이징을 담기 전의 꼴, 커밋 없는 저장소의 기록)은 인덱스를 바꾸지
  않아서, 추가됐던 파일은 추적하지 않는 파일로 돌아온다. 기록은 Restore 뒤에도 남고, Restore는
  새 기록을 만들지 않는다.
- **스테이징만 바뀌었던 파일도 기록의 파일이다.** 작업 파일은 HEAD와 같고 스테이징한 내용만 다른
  파일(스테이징한 뒤 작업 파일을 되돌린 것, 스테이징한 새 파일을 디스크에서 지운 것)은 기록의
  트리가 첫 부모와 같아 첫 부모 대비 목록에 나오지 않는다. 그래서 목록은 두 번째 부모의 변경도
  읽어(두 번째 부모는 같은 HEAD 위의 커밋이라 `git log --no-walk` 한 번이면 된다) 빠진 경로를
  더한다. 그런 파일의 Diff는 기록이 아니라 두 번째 부모의 변경을 보인다. Restore는 그런 경로에
  파일을 쓰지 않고 스테이징만 되살리며, 다른 경로처럼 작업 파일이 그사이 바뀌었으면 건너뛴다.
  HEAD에 없는 경로(지운 새 파일)는 HEAD와의 diff가 추적하지 않는 파일을 보지 못해서, 그 자리에
  무엇이든 생겼으면 추가됐던 파일처럼 자리가 차 있다는 이유로 건너뛴다.
- **그사이 바뀐 것은 덮지 않는다.** 경로마다 처음 맞는 이유로 건너뛰고 그 이유를 알린다: 이
  기록에 없는 경로, `assume-unchanged`나 `skip-worktree` 표시, 지금 HEAD의 내용이 기록의 부모와
  다름, 추가됐던 파일을 git이 지금 추적함, 수정·삭제됐던 파일의 작업 트리가 HEAD와 다름, 추가됐던
  파일 자리에 무언가 있음, git이 쓰다 실패해 파일이 HEAD와도 기록과도 다름. 건너뛴 경로는
  인덱스도 그대로다. 이와 따로, 파일은 되살렸지만 스테이징만 못 되살린 경로(지금 다른 내용이
  스테이징됨, 충돌 중이던 경로)를 결과의 다른 단락에 적는다.
- **되살린 것으로 세는 경우.** 추가됐던 파일 자리에 git이 기록과 같게 기록할 파일이 이미 있으면
  쓰지 않고 되살린 것으로 센다. "Delete local copies of added files"를 끄고 롤백하면 새 파일이
  디스크에 그대로 남기 때문이다.
- 무엇이 같은 자리인지는 디스크가 정한다. 대소문자나 유니코드 형태만 다른 이름을 맞혀 보지
  않고, 있는 것을 덮지 않는 방식(`--force` 없는 `checkout-index`)으로 써서 git이 거부하게 한다.
- 보관은 git의 reflog 정리를 따른다. ref가 더 가리키지 않는 기록은 기본 30일 뒤 gc 때 사라지고,
  가장 최근 기록은 ref가 가리키는 동안 남는다. mod는 기록을 지우지 않는다.

### 지운 브랜치의 Restore

- Delete는 로컬 브랜치만 한다. 다른 로컬 브랜치, 원격 브랜치, 태그, HEAD 어디에도 없는 커밋이
  있으면 그 수를 알리고 확인을 받은 뒤에 지운다.
- **지우기 전에 저장소에 기록한다**([ADR 0003](adr/0003-deleted-branches-in-a-reflog.md)). 숨은 ref
  `refs/git-tools/deleted-branches`를 그 브랜치의 커밋으로 옮겨 reflog에 이름과 추적 정보를 남기고,
  곧바로 HEAD 역사의 뿌리 커밋으로 되돌려 세운다. 지운 커밋은 그 reflog에만 남아서
  `git log --all`, 브랜치 목록, 태그 목록에 나오지 않는다. 기록하지 못하면 지우지 않는다. 기록은
  저장소 안에 있으므로 다른 worktree와 그 저장소를 연 다른 Herdr에서도 같은 목록이 보인다.
- **다른 worktree가 체크아웃한 브랜치는 기록하기 전에 거부한다**(`for-each-ref`의
  `%(worktreepath)`, git 2.23 이상). git이 `branch -D`를 거부할 브랜치를 기록해 두면, 그 브랜치가
  움직였을 때 지운 적 없는 브랜치가 목록에 나오기 때문이다. 오류는 그 worktree의 경로를 말한다.
- **기록이 중간에 실패하면 ref를 세워 둘 커밋으로 되돌린다.** ref가 비켜 선 커밋(부모 없는
  `git-tools: deleted-branches`)에 남으면 `git log --all`에 보이기 때문이다. 그다음 실패를 알리고
  지우지 않는다.
- 되살리는 길은 둘이다. 지운 직후 Log panel 아래 알림 줄의 Restore는 그 Log panel 사본이
  마지막으로 지운 하나를 되살린다. Branch tree 툴바의 Deleted Branches dialog는 reflog를 최신순으로
  50개까지 읽어 여러 개를 골라 되살린다. 같은 이름·같은 해시는 한 줄이고, 같은 이름의 브랜치가
  지금 같은 커밋에 있으면 목록에서 빠지며, 다른 커밋에 있으면 고를 수 없게 이유와 함께 보인다.
  창에서 되살린 브랜치가 알림 줄의 브랜치면 알림 줄도 지운다.
- 되살리기는 `update-ref refs/heads/<이름> <해시> ""`를 쓴다. 빈 옛 값은 "없을 때만"을 뜻하므로
  같은 이름이 생겼으면 덮지 않는다. `git branch`는 `-f` 같은 이름을 거부하므로 쓰지 않는다. 여러
  개를 되살릴 때 하나가 실패해도 나머지는 계속한다.
- 추적 브랜치는 `branch -D` 전에 읽어 두었다가 `branch.<이름>.remote`와 `.merge`로 되돌린다.
  체크아웃은 하지 않는다. 여러 개를 되살릴 때 되살렸는지는 `update-ref`의 결과로 가른다.
  브랜치는 만들었는데 추적 설정만 실패하면 되살린 수에 넣고 "추적 브랜치는 되돌리지 못한 브랜치"
  단락에 git의 글과 함께 적는다. 브랜치가 있는지로 가르면 "같은 이름이 지금 있다"로 잘못
  알리고, 목록에서도 빠져 추적이 빠진 것을 알 길이 없기 때문이다. Deleted Branches dialog는 이
  결과도 오류 띠가 아니라 결과 줄로 보인다.
- 보관은 git의 reflog 정리를 따른다. ref가 더 닿지 않는 커밋이라 `gc.reflogExpireUnreachable`(기본
  30일) 뒤 gc가 돌 때 사라진다. mod는 기록을 지우지 않고 저장소 설정을 바꾸지 않는다.

### git 동작의 공통 바탕

- **동작 모듈 하나**(`git-operation.js`)가 Operation in progress를 읽고, merge·rebase·체크아웃하고
  리베이스·cherry-pick·revert와 Continue·Abort·Skip을 실행한다. 결과는 한 꼴이다(`outcome`):
  `done`(끝남), `stopped`(충돌이나 편집 중단으로 멈춤, 뒤의 진행 중 상태 포함), `empty`(빈
  cherry-pick·revert), `refused`(로컬 변경이 막음, 막는 파일 `blocked`와 다시 돌릴 `request`),
  `failed`(그 밖, git의 글). pull·업데이트(`git-remote.js`)와 다시 쓰기(`git-rewrite.js`)도 같은 꼴로
  돌려준다. 동작별 git의 차이(종료 코드, 상태 파일, 편집기, sequencer)는 모두 이 뒤에 숨는다.
- **git의 문구로 판단하지 않는다.** git의 출력은 사용자의 로캘로 나온다. 끝났는지, 멈췄는지,
  무엇이 막았는지는 종료 코드, 상태 파일, `status --porcelain=v2`, 실행 전후의 HEAD로 가른다(`settle`).
  종료 코드만으로는 알 수 없다: 빈 cherry-pick은 충돌 없는 exit 1이고, `rebase -i`의 edit은 exit 0으로
  멈춘다. git의 글은 보여 주기만 한다.
  예외는 저장소 밖인지와 폴더가 없는지 둘이다. 둘 다 종료 코드로 갈리지 않아(다른 실패도 128) git의 글로만 알 수
  있으므로, 그 읽기(`git-root.js` `repoRoot`, 저장소 밖인지는 Files panel의 `repoOf`도)는 `LC_ALL=C`(`ASK_IN_C`)로
  물어 글이 늘 영어로 오게 한다.
  번역이 있는 git(Homebrew 등)은 한국어 로캘에서 "깃 저장소가 아닙니다"라고 답해, 영어 글만 보면 오류 띠가 뜬다.
- **없는 폴더는 오류가 아니라 안내다.** 지운 worktree처럼 따라가는 폴더가 없으면 Log panel과 Commit panel은
  저장소 밖과 같은 자리에 "<폴더> 폴더가 더 이상 없습니다"를 보인다(Files panel과 같은 말). 없는 폴더에서 띄운
  프로그램은 시작하지도 못하고, 그때 herdr의 `exec`는 "cannot run env"처럼 프로그램 이름만 대서 프로그램이
  없다는 말로 읽힌다([플랫폼](herdr-mod-platform.md)). 그래서 `repoRoot`는 git을 그 폴더에서 띄우지 않고 `-C`로
  폴더를 넘겨, git이 "cannot change to '<폴더>': No such file or directory"로 답하게 한다(`missingFolder`).
  보이던 저장소의 읽기가 실패하면 Commit panel의 읽기와 Log panel의 주기 읽기는 띠를 띄우기 전에 저장소를 한 번
  더 찾는다. 보는 사이 지운 worktree도 띠가 아니라 안내로 바뀐다.
- **상태 파일**은 `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `rebase-merge`, `rebase-apply`,
  `sequencer`를 `rev-parse --absolute-git-dir --git-path …`로 찾고, git 폴더 안에서
  `git grep --no-index`로 읽는다. 그래서 연결된 worktree에서도 맞고 읽기가 `.git` 아래를 고치지
  않는다. `ORIG_HEAD`와 `AUTO_MERGE`는 지난 동작이 남긴 것일 수 있어 보지 않는다. stash 적용이
  충돌한 상태는 git이 진행 중 표시를 남기지 않으므로 "진행 중 없음 + 충돌 파일"로 읽는다.
- **편집기를 띄우지 않는다.** 이어가기와 다시 쌓기는 모두 `GIT_EDITOR=true`로 돈다.
  `merge --continue`와 `rebase --continue`는 비대화식에서도 편집기를 띄우기 때문이다. 메시지는
  mod가 인자나 변수로 넘긴다. merge의 Continue는 경로 없는 `commit -m`, cherry-pick·revert는 커밋 뒤
  sequencer가 있으면 `--continue`, rebase는 `--continue`다. 해결 결과가 비면 `--skip`으로 정리한다.
- **rebase의 Continue에서 메시지를 바꿨으면** 멈춘 자리에 따라 넘긴다. 충돌로 멈춘 pick은 그
  메시지로 커밋한 뒤 `--continue`하고, 원래 작성자와 작성 시각을 남긴다(`git commit`은
  `author-script`를 읽지 않아 `GIT_AUTHOR_*`로 넘긴다). edit으로 멈춘 커밋은 그 커밋을 amend한다
  (스테이징한 것도 함께). 멈춘 뒤 그 위에 커밋을 더 만들었으면 git의 기본 Continue로 가고 메시지는
  쓰이지 않는다. squash·fixup 멈춤과 `--apply` 방식의 멈춤은 git이 여는 편집기에 메시지를 넣는다.
- **빈 cherry-pick은 진행 중 상태를 남기지 않는다.** `--skip`으로 정리하고 알림으로 알린다.
- **원격과 주고받는 동작**(fetch, pull, 업데이트, 여기까지 푸시, 태그 푸시, 원격 편집 뒤 fetch)은 모두
  `GIT_TERMINAL_PROMPT=0`으로 돈다. 비밀번호를 칠 곳이 없으므로 묻는 원격은 기다리지 않고
  "credential helper나 SSH agent를 설정한다"는 안내, 그다음 git의 글로 실패한다. 안내가 앞에 있어야
  오류 칸·띠·알림에서 스크롤 없이 보이고, 창의 답이 글 앞부분만 남겨도 살아남는다. 선택 항목
  업데이트는 원격마다 한 번만 가져온다. 가져오기에 실패한 원격을 추적하는 다음 브랜치는 다시 fetch하지
  않고 같은 실패로 돌리며, 알림은 안내를 맨 앞에 한 번만 둔다. 시간 한도는 fetch가 5분,
  merge·rebase 단계와 푸시처럼 훅을 돌릴 수 있는 단계가 10분이다.
- **사용자의 git 설정은 그대로 둔다.** `pull.rebase`, `rebase.updateRefs`, `commit.gpgSign`, 훅은 git이
  따르는 대로 따른다. 옵션 없는 pull의 방식은 아래처럼 정해 넘긴다. 그 밖의 예외 둘: merge, rebase, pull, 프로젝트 업데이트는 `--no-autostash`로 돌아서
  사용자의 `merge.autoStash`·`rebase.autoStash`가 따로 stash하지 않는다(로컬 변경은 거절로 드러나
  Smart operation이 맡는다). 커밋 메시지의 정리는 위 "커밋"의 `--cleanup=whitespace`다.
- **옵션 없는 pull의 방식**은 `branch.<브랜치>.rebase`, 없으면 `pull.rebase`로 정한다(false가 아닌
  값은 리베이스). 둘 다 없으면 `--no-rebase`로 병합한다. git은 방식을 듣지 못하면 갈라진 브랜치를
  "어떻게 합칠지 지정하라"며 거절하는데, Pull 창에서 고르는 다른 원격 브랜치는 거의 늘 갈라져 있다.
  `pull.ff`는 그대로 따른다. 로컬 변경 거절의 판정과 Smart 제안이 이 방식을 따른다. 병합에만 뜻이
  있는 옵션(`--no-ff`, `--squash`, `--no-commit`)을 고른 pull은 설정과 관계없이 병합한다: git은
  설정대로 리베이스하고 그 옵션을 조용히 버리기 때문이다.
- **보이는 자리.** 진행 중 상태는 VCS widget("⚠ main 병합 중", 초록 ≫, 빨간 ■), Commit panel의 진행
  중 줄과 "충돌 병합" 노드, Log panel HEAD 줄의 "⚠ 분리된 HEAD"(rebase 중)에 같은 이름으로 보인다.
  이름은 현재 브랜치이고, 병합 대상은 `MERGE_MSG` 첫 줄의 이름(로컬 브랜치 우선)이다. ■은 확인
  창을 거친다. 터미널에서 시작한 동작도 같은 읽기로 보이고 화면의 Continue·Abort·Skip이 그대로
  쓰인다.

### 충돌 해결

- **판단과 쓰기를 나눈다.** 병합 덩어리 계산은 순수 모듈 `merge-chunks.js`, 두 창이 보일 것과 켜질
  것은 `conflicts-model.js`와 `merge-revisions-model.js`, 파일 쓰기는 `git-conflict.js`다. 창에는
  자동 테스트가 없기 때문이다.
- **"내 변경 내용"은 git의 ours(stage 2)다.** 단 rebase에서는 git의 theirs, 곧 다시 쌓는 커밋이다.
  rebase에서 ours는 다시 쌓을 바탕이라, 사람이 "내 것"이라고 여기는 쪽과 반대이기 때문이다.
- **한쪽 수락**은 그 판을 작업 파일과 인덱스에 쓴다(삭제된 쪽이면 지운다). 사람이 git이 남긴 뒤
  파일을 고쳤으면 덮어쓰기 확인을 거친다. "이미 고친 파일"은 충돌 블록마다 한쪽을 취한 글이 그
  쪽으로 취한 병합 결과와 양쪽 다 같지 않은 파일이다. 판정이 git이 아니라 `merge-chunks.js`와
  견주므로, 둘이 덩어리를 다르게 자르는 파일에서는 고치지 않았어도 한 번 더 물을 수 있다.
- **해결 되돌리기**는 git이 남긴 해결 기록을 쓴다(`update-index --unresolve` 뒤 `checkout -m`).
  충돌한 적 없는 경로에서는 git이 조용히 성공하므로 다시 읽어 거절한다.
- **모든 간단한 충돌 해결**은 간단한 덩어리(양쪽이 서로 다른 줄만 바꿈)만 있는 파일만 저장한다.
  한쪽 삭제, 이진, 진짜 충돌이 남은 파일은 그대로 둔다. 손으로 고친 파일(위 "이미 고친 파일")도
  건너뛰고, 창 아래에 "직접 수정한 파일 N개는 그대로 두었습니다"를 보인다. 한 번에 여러 파일을
  쓰는 동작이라 파일마다 묻지 않고 사람의 글을 지키는 쪽을 고른다.
- **Merge Revisions dialog의 덮어쓰기 확인.** 왼쪽·오른쪽 수락은 git이 남긴 뒤 고친 파일이면 확인을
  거친다. 변경 내용 적용, 저장 후 닫기, 그리고 ×·Esc로 닫으며 결과를 남기기는 창이 읽은 뒤 디스크의
  작업 파일이 바뀌었으면(줄 끝만 바뀐 것 포함) 확인을 거친다. 창은 열린 동안 다시 읽지 않으므로,
  그사이 터미널이나 편집기에서 고친 내용을 말없이 덮지 않으려는 것이다. 1 MiB보다 큰 파일은 읽은
  1 MiB만 견준다.
- **Merge Revisions dialog를 ×·Esc로 닫으면 결과를 작업 파일에 남긴다.** 남은 결정은 묻지 않는다. 결과가
  열 때와 다르면 패널이 그 글을 작업 파일에 쓰되 충돌은 미해결로, staging은 그대로 둔다(`conflicts-keep`).
  창이 읽은 뒤 디스크의 작업 파일이 바뀌었으면 저장과 같은 "덮어쓰기" 확인을 먼저 보이고, 덮어쓰기를
  고르면 남기고 닫으며, 취소하면 창을 그대로 둔다.
  다시 열 때 작업 파일에 충돌 표시(`<<<<<<<`·`>>>>>>>` 줄)가 없으면 그것을 결과로 삼아 이어 가고,
  있으면 세 버전에서 처음처럼 계산한다. 결과 편집이 곧 작업 파일 편집인 흐름과 같게, 닫아도 한 일이
  사라지지 않게 하려는 것이다. 바꾸지 않았으면 아무것도 쓰지 않는다.
- **확인은 창 위의 작은 카드다.** 두 충돌 창의 확인(덮어쓰기, 처리되지 않은 변경 사항)은 뒤의 창을
  그대로 그린 채 어두운 막 위에 460px 너비, 내용 높이의 카드로 그린다. 두 번째 창으로 열면 큰 창과
  같은 크기로 열리기 때문이다.
- **"승인하고 끝내기"는 창만 닫는다.** 동작을 잇는 것은 Commit panel의 커밋 버튼과 VCS widget의 ≫다.
  동작마다 이어가기 전에 할 일(메시지, 남은 커밋)이 달라서 한 길로 모은다.
- **Merge Revisions dialog의 가운데 칸은 그림이다.** Herdr 편집기는 줄 색을 칠하지 못하므로 덩어리
  색과 버튼을 직접 그린다. "결과 직접 편집"이 가운데를 색 없는 편집기로 바꾸고, 다시 누르면 고친
  글에서 그대로 남은 "같음" 덩어리를 닻으로 덩어리를 다시 나눈다. 글이 바뀐 덩어리는 해결된
  것으로 센다. 적용하면 경로순으로 다음 충돌 파일을 열고, 남은 파일이 없으면 닫는다.
- **이진으로 다루는 파일**: NUL 바이트, UTF-8이 아닌 글(`exec` 출력에 U+FFFD가 생기면 되쓸 때 바이트가
  바뀐다), `.gitattributes`에서 diff가 꺼진 파일, 링크, 서브모듈. 세 칸을 그리지 않고 수락 버튼 둘만
  보인다. 줄 끝(LF·CRLF)과 마지막 줄의 개행 유무는 결과에 보존한다.
- **결과 글을 쓰는 길.** 이 컴퓨터는 `writeTextFile`에 지금 내용을 기대값으로 넘긴다. 다른 머신은
  `exec`에 stdin이 없고 원격에 파일을 쓰는 API가 없으므로, 첫 조각은 `cp -p`로 만든 사본 위에 쓰고
  나머지를 96 KiB 조각으로 이어 쓴 뒤 `mv`로 바꾼다(Linux의 한 인자 한도는 128 KiB). 실패하면 임시
  파일을 지운다.
- 창은 2초마다 다시 읽고(터미널·편집기에서 고친 것), git-tools의 쓰기는 `changed`를 받는 즉시 다시
  읽는다. Merge Revisions dialog는 열린 동안 다시 읽지 않는다. 고른 결정을 잃기 때문이다.

### Smart operation

- **거절 판정은 mod가 한다.** 동작이 실패했고, 진행 중 상태가 생기지 않았고, HEAD가 그대로이고,
  그 동작이 건드릴 파일에 로컬 변경이 있으면 "거절"이다. git의 글을 읽지 않으려고 막는 파일을 직접
  계산한다(`git-blocked.js`).
  - merge, pull(merge 방식), cherry-pick, revert: 로컬 변경 ∩ 그 동작이 바꿀 파일. 스테이징된
    변경이 하나라도 있으면 그 파일들도 더한다(git은 무관한 스테이징에도 거절한다).
  - rebase, pull(rebase 방식), 체크아웃하고 리베이스, 다시 쌓는 히스토리 편집 6종(옛 커밋의 메시지
    편집, 커밋 삭제, 커밋 스쿼시, 대화식 리베이스, 파일 단위 추출·삭제): 추적 파일의 로컬 변경 전부.
    히스토리 편집의 stash 메시지는 `Uncommitted changes before Rebase at …`이다.
  - 픽스업·다음으로 스쿼시는 Smart 대상이 아니다. 체크한 로컬 변경을 커밋하는 동작이라 Smart가 그
    변경까지 치워 버리기 때문이다.
  - 체크아웃: 로컬 변경 ∩ 두 커밋 사이에서 다른 파일.
  - 추적하지 않는 파일은 세지 않는다. stash가 그 파일을 치우지 않기 때문이다.
- **Smart 실행**은 추적 파일의 작업 트리와 스테이징을 stash에 넣고(메시지
  `Uncommitted changes before <동작> at <YYYY-MM-DD HH:MM>`), 동작하고, `stash apply --index` 뒤 drop으로
  되돌린다. `--index`가 거절되면 `--index` 없이 다시 적용한다(스테이징은 잃고 변경은 남는다). 그때는
  결과에 `unstaged`가 붙고, 화면(Smart 실행, 멈춘 Smart의 정리, 프로젝트 업데이트)이 "스테이징은
  되돌리지 못했습니다" 경고 알림을 띄운다. 말없이 스테이징이 빠지면 다음 커밋이 달라지기 때문이다.
  `--autostash`는 쓰지 않는다. 적용이 충돌하면 git이 exit 0으로 끝나고 stash를 남기기 때문이다.
  stash에 넣기가 실패하면 동작하지 않는다.
- **동작이 멈추면** stash를 그대로 두고 표식(`gittools.smart-stash`)을 남긴다. 그 동작이 어디서든
  끝나거나 중단되면 Commit panel의 다음 새로고침이 "진행 중 없음 + 표식"을 보고 되돌린다. 표식은
  `config --fixed-value --unset`으로 먼저 지운 사본만 되돌려서 같은 stash를 두 번 적용하지 않는다.
  되돌리기가 충돌하면 stash는 목록에 남고 충돌은 Unstash 충돌로 Conflicts dialog에 보인다.
- **강제 체크아웃은 먼저 추적 변경 전부를 기록한다**(동작 이름 `Checkout`). `checkout --force`는 막지
  않는 파일과 스테이징한 새 파일까지 지우므로, 막는 파일만 기록하면 그 변경을 잃는다. 기록하지
  못하면 체크아웃하지 않는다.
- **목표 트리와 겹치는 추적하지 않는 파일이 있으면 강제 체크아웃을 거절한다.** 목표에 파일이 있고
  인덱스에는 없는 경로(그 경로의 폴더 자리, 그 경로 아래 포함)에 추적하지 않는 파일이 있으면
  `checkout --force`가 말없이 덮는데, 기록은 추적 파일만 담아 되살릴 수 없다. 그래서 그 경로들을
  보이고 아무것도 기록하거나 옮기지 않는다. 무시된 파일은 세지 않는다. git이 보통 체크아웃에서도 덮는
  파일이기 때문이다.

### Stash

- **실패한 파일 읽기는 다시 읽는다.** Stash 탭은 stash마다 파일 목록을 한 번 읽어 두고 쓴다. 읽기가
  실패한 stash는 다시 고르거나 목록을 새로 읽을 때 다시 읽고, 그 답이 올 때까지 앞의 오류를 보인다.
- **삭제와 팝은 번호로만 된다**(`drop <해시>`는 git이 거절한다). 그사이 번호가 바뀌었을 수 있으므로
  실행 직전에 목록을 다시 읽어 그 해시의 지금 `stash@{n}`을 찾고, 없으면 아무것도 하지 않고 이유를
  돌려준다. 적용은 해시로 바로 한다.
- **넣을 변경이 없으면** git이 exit 0으로 아무것도 만들지 않으므로, 목록이 늘었는지로 판단해
  "저장할 변경 사항이 없습니다"를 보인다.
- **줄의 브랜치는 stash 줄 글에서 읽는다.** `git stash list`의 `%gs`(`On <브랜치>: …`,
  `WIP on <브랜치>: …`)는 한국어 로캘에서도 영어다.
- `-u` stash의 추적 안 함 파일은 부모 없는 세 번째 부모 커밋에 있어, 그 커밋으로 Diff tab을 연다.
  새 브랜치로 적용은 `git stash branch`라 색인 복구와 팝이 따라온다.
- 적용·팝이 충돌하면 stash는 남고 Conflicts dialog(Unstash)가 뜬다. stash 목록은 worktree끼리
  공유되므로 Stash tab은 다른 루트의 `changed`와 10초 새로고침에서도 다시 읽는다.

### Merge, Rebase, Pull, 업데이트

- **브랜치 메뉴의 바로 실행**(병합, 리베이스, 체크아웃하고 리베이스, 체크아웃 후 업데이트, 업데이트,
  원격 브랜치의 풀 처리)은 창 없이 돈다. 병합…·리베이스…·풀… 창은 옵션을 고를 때 쓴다. 대상은
  `--end-of-options` 뒤에, 새 베이스는 `--onto=<값>`으로 넘긴다.
- 리베이스… 창에는 `--interactive`와 `--autosquash`가 없다. 편집기 없이 돌면 그냥 일반 리베이스가
  되기 때문이다. 대화식 리베이스는 커밋 리베이스 창이 한다. `--update-refs`는 git 2.38부터 있어 그보다
  오래된 git에서는 git의 오류로 실패한다(하한은 그대로 2.37).
- 원격 브랜치에서 체크아웃하고 리베이스는 로컬이 없으면 추적 브랜치를 만든 뒤 돈다. 추적 파일에
  변경이 있으면 브랜치를 만들지 않고 거절한다.
- **pull은 fetch를 먼저 따로 한다**(`fetch <원격>` 5분 뒤 `pull [옵션] --end-of-options <원격>
  refs/heads/<브랜치>` 10분). fetch 실패(자격 증명 안내 대상)를 merge 단계 실패와 git의 글 없이
  가르기 위해서다. 대가로 네트워크 왕복이 한 번 는다. 실패해도 fetch가 원격 브랜치를 옮겼을 수
  있으므로 `changed`를 알린다. 풀 창은 고른 원격 브랜치를 머신·루트·브랜치마다 기억한다.
- **현재 아닌 브랜치 업데이트**는 `fetch . <추적 ref>:refs/heads/<브랜치>`다. git이 빨리 감기가 아닌
  갱신과 어느 worktree에든 체크아웃된 브랜치를 거절한다. 체크아웃 후 업데이트는 갈라졌으면
  체크아웃도 하지 않는다. 여러 브랜치를 한 번에 업데이트할 때 현재 브랜치는 프로젝트 업데이트와
  같은 길로 가고, 충돌로 멈추면 그때처럼 Conflicts dialog를 연다.
- **프로젝트 업데이트**는 추적 브랜치의 원격 하나만 `fetch --prune`한 뒤 현재 브랜치에 추적
  브랜치를 고른 방법(병합·리베이스)으로 반영하고, 로컬 변경은 Smart operation으로 치워 둔다. 추적하지
  않는 원격은 가져오지 않는다. 꺼진 컴퓨터를 가리키는 원격처럼 닿지 않는 원격이 하나 있어도 업데이트가
  접속 시간 제한만큼 기다리다 실패하지 않게 하기 위해서다. 로컬 브랜치를 추적하면 fetch하지 않는다.
  창은 매번 열리고 고른 방법만 기억한다. 병합 방식은 추적 브랜치의 짧은 이름(`origin/main`)을 넘겨
  git이 짓는 메시지(`Merge remote-tracking branch 'origin/main'`, 현재 브랜치가 main·master가 아니면
  ` into <브랜치>`)를 쓴다. 같은 이름의 로컬 브랜치나 태그가 그 이름을 가리면 전체 ref를 넘기고,
  그때는 메시지도 전체 ref다. 풀의 병합 메시지는 git 기본 그대로다.
  "원격 브랜치로 재설정"은 확인 뒤 같은 원격만 가져오고, 하드 전 기록을 남긴 다음 추적 브랜치로 하드
  reset한다. 추적 브랜치가 없거나 HEAD가 분리됐으면 반영하지 않고 이유를 알린다.
- **Update Info tab**은 업데이트 전후 사이의 커밋을 `log --cherry-pick --right-only <전>...<후>`로
  보이고 파일 수는 `diff --name-only`로 센다. Smart로 다시 돈 pull은 이 탭을 열지 않는다.

### Cherry-Pick과 Revert Commit

- 고른 커밋은 Commit list 순서(새 것부터)로 받는다. cherry-pick은 순서를 뒤집어 오래된 것부터, revert는
  그대로 새 것부터 넘긴다. git은 날짜로 정렬하지 않고 넘긴 순서대로 적용한다. `-x`는 붙이지 않고
  커밋마다 바로 커밋한다. 이미 적용된 커밋은 건너뛰고 알린다. 무엇을 알릴지는 순수 모듈
  `pick-notes.js`가 정해서, 바로 실행과 Smart dialog를 거친 실행이 같은 알림을 보인다.
- merge 커밋과 현재 브랜치에 이미 있는 커밋에서는 꺼진다. 진행 중 동작이 있으면 거절한다.
- **파일 단위**(`git-changes.js`)는 고른 파일만 바꾸는 커밋을 임시 인덱스
  `<git 폴더>/git-tools-changes-index`(쓴 뒤 비운다)로 만들고 `cherry-pick --no-commit`으로 3-way
  적용한다. 되돌리기도 "거꾸로 만든 커밋"을 cherry-pick한다. `revert -n`은 충돌하면 `REVERT_HEAD`를
  남겨 진행 중으로 보이기 때문이다. 되돌리기는 바뀐 파일만 `commit --only`로 커밋하고, 체리픽은
  커밋하지 않고 스테이징된 채 둔다(변경 목록이 없으므로 창 없이 로컬 변경으로).
- 선택한 변경 내용 되돌리기는 고른 파일에 스테이징된 변경이 있으면 시작하지 않고 그 파일 이름과 함께
  거절한다. git이 인덱스 위에 적용해서 그 스테이징이 되돌리기 커밋에 섞이기 때문이다. Smart dialog로
  이어지지 않는다.

### Reset과 하드 전 기록

- reset은 `git-reset.js`가 한다: 소프트, 혼합, 하드, 유지. 유지가 거절되면 아무것도 바뀌지 않고 git의
  글을 보인다.
- **로컬 변경을 지우는 쓰기 앞에는 기록을 남긴다**: 하드 reset(`Reset: N files`), 강제 체크아웃
  (`Checkout: N files`), 원격 브랜치로 재설정. 경로는 로컬 변경 전부(`diff HEAD`와 `diff --cached HEAD`의
  합)다. 하드 reset과 원격 브랜치로 재설정은 대상 커밋이 가진 경로와 겹치는 추적 안 함 파일(무시된
  파일 제외)도 넣는다. 하드 reset이 그 파일을 덮어쓰기 때문이다. 다른 추적 안 함 파일은 그 쓰기들이
  건드리지 않아 넣지 않는다. 기록하지 못하면 그 쓰기를 하지 않는다. 그 파일은 HEAD를 원래 자리로
  되돌린 뒤 Restore로 돌아온다.
- 기록의 첫 부모가 지금 HEAD와 다르면 Restore는 기록 전체를 `stash apply --index <기록>`으로 한 번에
  3-way 적용한다. 그런 기록은 Restore dialog에서 경로를 고를 수 없다. 꼴과 이유는
  [ADR 0002](adr/0002-rollback-snapshots-in-a-private-ref.md)에 있다.
- 그때의 HEAD에 있었고 지금 HEAD에는 없는 파일을 기록이 바꿨으면, 3-way로는 "삭제/수정" 충돌이 된다.
  그런 파일은 사본의 임시 인덱스로 그 변경을 뺀 기록을 만들어 적용하고, 기록의 작업 트리 내용을
  따로 쓴다(그때 staged였으면 그때의 인덱스대로 stage, 아니면 추적하지 않는 파일). git은
  `stash apply --index`가 충돌하면 인덱스를 되돌리지 않으므로, 충돌을 남긴 뒤 고치지 않고 처음부터
  빼고 적용한다. 그 자리에 이미 무언가 있으면 아무것도 적용하지 않는다.

### 히스토리 다시 쓰기

- 메시지 편집, 커밋 삭제, 커밋 스쿼시, 픽스업·다음으로 스쿼시, 파일 단위 추출·삭제, 대화식 리베이스는
  모두 한 길로 다시 쌓는다: `rebase-plan.js`가 동작 목록을 할 일 목록으로 바꾸고 `git-rewrite.js`가
  `git rebase -i`에 넣는다. 메시지와 경로는 `exec` 줄이 변수로 받는다. 이유와 대안은
  [ADR 0004](adr/0004-rewrite-through-one-rebase-plan.md)에 있다. HEAD 하나의 메시지 편집은
  `commit --amend --only -m`, 커밋 실행 취소는 `reset --soft`라 다시 쌓지 않는다.
- **변수는 rebase의 상태 폴더에 둔다.** 할 일 목록을 쓰는 순서 편집기가 변수들을 셸 대입문으로
  `rebase-merge/gittools-vars`에도 쓰고, 변수를 읽는 `exec` 줄은 그 파일을 먼저 불러온다. rebase를
  시작한 git의 환경에만 두면, 편집 중단이나 충돌로 멈춘 뒤의 Continue는 그 환경 없이 뜬 다른
  git이라 변수가 비어 메시지 없는 커밋으로 실패한다. 파일은 rebase가 끝나거나 중단되면 git이 폴더와
  함께 지운다.
- **삭제는 합치기 묶음을 끊지 않는다.** 남긴 커밋과 그 뒤 스쿼시·픽스업 사이에 삭제한 커밋이 있어도
  뒤의 것은 앞의 남긴 커밋에 합쳐진다. 대화식 리베이스 창에서 행을 선택·편집 중단·삭제로 바꾸면 그
  행에 써 둔 새 메시지는 버린다(새 메시지는 수정 동작에만 실린다).
- **메시지 칸은 그려진 뒤에 키보드를 받는다.** 커밋 메시지 편집, 커밋 스쿼시, 변경 추출 창과 대화식
  리베이스의 수정 칸은 창이 열린 뒤(300 ms), 이미 열린 창에서는 칸이 생긴 뒤(150 ms)에 포커스를
  받는다. 바로 주면 아직 그려지지 않은 칸이라 잃고, 창을 연 패널이 메뉴가 닫히며 키보드를 되가져간다.
  대화식 리베이스 창도 같은 이유로 열린 뒤 한 번 더 키보드를 가져와, 클릭 없이 키가 듣는다.
- **편집 판정은 순수 모듈이다**(`rebase-plan.js`의 `editCheck`, 사실은 `git-rewrite.js`의
  `readEditFacts`가 읽는다). 커밋과 파일의 우클릭 메뉴는 항목이 정해진 채로 열려야 한다. 열 때마다
  꺼졌다 켜지는 항목은 매번 눈에 걸린다. 그래서 Log panel이 읽은 사실을 고른 커밋별로, 지금 ref 상태의 것만
  기억하고(`facts-cache.js`: ref·HEAD가 움직이면 옛 상태에서 읽은 것을 모두 버리고, 움직이기 전에 시작한 읽기가
  뒤에 끝나도 넣지 않는다. 큰 저장소의 ref 상태 문자열은 수백 KB다), 선택이 500 ms(`DWELL`, 옮길 때마다 다시 잼) 머물면 한 번에 하나씩 미리 읽는다. 기억이 있으면
  메뉴를 바로 그 사실로 열고, 없으면 250 ms(`QUICK_WAIT`)까지 사실을 기다렸다 연다. 그래도 답이 없으면
  사실이 필요한 항목을 꺼 둔 채 열고, 답이 오면 켜거나 사유와 함께 꺼 둔다(`openMenu`의 `live`). 가장
  느린 `git status`가 정하는 픽스업·다음으로 스쿼시만 마지막까지 기다린다. 3초(`FACTS_WAIT`) 안에 답이
  없으면 켜고 고를 때 판정한다. 열 때마다 뒤에서 다시 읽어 달라진 항목만 바꾼다. ref 상태가 보이지 않는
  변화(진행 중 동작, 로컬 변경)는 git-tools의 쓰기가 알리는 `changed`에 기억을 비워 맞춘다. 꺼지는 경우:
  merge 커밋, 현재 브랜치 밖, 진행 중 동작, 보호 브랜치에 푸시됨(현재 브랜치의 추적 원격 브랜치가 Protected
  branch이고 그 커밋이 거기서 닿음, HEAD 커밋 포함), 다시 쌓는 범위에 merge 커밋, 실행 취소는 마지막
  커밋에서만(첫 커밋은 막음), 픽스업·다음으로 스쿼시는 로컬 변경이 없을 때(추적 안 함 파일도
  변경으로 센다, Commit panel이 그 파일도 커밋하므로), 커밋 스쿼시는 둘 이상 고를 때만, 파일 단위
  추출·삭제는 커밋의 파일을 모두 고르면. 첫 커밋 편집은 막지 않고 확인을 거친다.
- **픽스업·다음으로 스쿼시**는 Commit panel을 그 커밋을 대상으로 하는 상태로 바꾼다. 버튼이 체크한
  파일을 `fixup! <제목>`(`squash!`) 커밋으로 만든 뒤 mod의 할 일 목록으로 대상 바로 뒤에 합친다.
  멈춘 뒤 Abort하면 그 커밋이 남고, git의 `--autosquash`가 알아보는 꼴이다.
- **파일 단위 추출**은 추출한 커밋을 원래 커밋 뒤에 두고 원래 작성자를 쓴다. 경로는 `GITTOOLS_PATHS_n`
  변수에 한 줄에 하나씩 넣고 `GIT_LITERAL_PATHSPECS=1 git restore --pathspec-from-file=-`로 쓴다.
- 스쿼시 결과는 가장 오래된 커밋 자리에 두고 그 작성자를 쓴다. 이미 원격에 있는 커밋을 고치면 다음
  푸시가 강제 푸시가 된다고 창에 알린다.
- 대화식 리베이스의 시작은 넘긴 목록이 고른 커밋부터 HEAD까지와 같은지 확인하고, 그사이 바뀌었으면
  거절한다. 모두 삭제하면 할 일 없음 확인 뒤 고른 커밋의 부모로 간다. 편집 중단(edit)에서 멈추면 rebase
  진행 중이 되고, VCS widget과 Commit panel에서 잇거나 중단한다.
- 다시 쌓기는 추적 파일에 로컬 변경이 있으면 시작하지 않고 막는 파일과 함께 거절한다(ADR 0004).
  그러면 그 동작을 연 사본이 Smart dialog를 연다. 요청한 창은 닫히고 Smart dialog가 이어받아, 변경을
  stash로 치워 두고 다시 쌓은 뒤 되돌린다. 픽스업·다음으로 스쿼시는 체크한 변경을 커밋하는 동작이라
  여기서 빠진다.

### 태그, 브랜치 이름 변경, 여기까지 푸시, 원격

- 새 태그는 가벼운 태그(`tag --end-of-options <이름> <해시>`), 이름 변경은 `branch -m`이다. 같은 이름이나
  틀린 이름은 git의 거절을 보인다. 추적 설정은 git이 함께 옮긴다.
- **여기까지 푸시**는 Push dialog를 그 커밋까지로 연다(`push … <해시>:refs/heads/<대상>`). 해시를
  소스로 푸시하면 `--set-upstream`이 추적을 설정하지 않으므로, 추적이 없던 브랜치는 성공 뒤
  `branch --set-upstream-to`를 따로 부른다. 푸시 직전 다시 읽기와 Force Push 규칙은 보통 푸시와 같다.
- 원격 편집은 `remote rename`·`set-url` 뒤 "원격으로 가져오기"가 켜져 있으면 그 원격만
  `fetch --prune`한다. 원격 추가는 `remote add --end-of-options <이름> <URL>` 뒤 같은 체크로 그 원격을
  가져온다. 원격 정의는 됐는데 가져오기만 실패하면 원격 정의 창은 닫히고 원격은 남으며, "원격
  {name}을(를) 정의했지만 가져오지 못했습니다" 알림에 git의 글을 싣는다(`defineRemote`의
  `fetchFailed`). 다시 물어도 이름이 이미 있어 실패할 뿐이기 때문이다.
  빈 이름·URL은 git을 부르기 전에 거절하고, 이미 있는 이름은 git의 글로 실패한다. 원격
  제거는 그 원격 추적 브랜치도 git이 지운다. 태그 푸시는 `push <원격> refs/tags/T:refs/tags/T`다.
- **Git Remotes dialog**(VCS Operations popup의 원격 관리…)는 원격을 이름 │ URL 표로 읽는다. 툴바의 추가는
  빈 원격 정의 창(추가 모드), 편집과 더블클릭은 그 원격의 원격 정의 창, 제거는 제거 확인을 연다. 쓰기는
  모두 창을 연 패널이 하고(`remote-add` 등), 끝나면 표를 다시 읽는다. 표의 URL은 읽을 때 한 번 콘솔처럼
  자격 증명을 가려 두고(`shown`) 그것을 그린다. 원격 정의 창은 URL을 따로 읽어 칸에 원문으로 둔다: 칸의 값이
  그대로 다시 쓰이기 때문이다.
- Branch tree의 추적된 브랜치와 태그 푸시의 하위 메뉴는 두 번째 메뉴로 연다. mod가 그리는 팝업
  메뉴(`view-menu.js`)에 하위 메뉴가 없기 때문이다.
- **VCS widget 팝업의 브랜치 메뉴는 팝업이 그린다.** 브랜치 줄(›)을 누르거나 우클릭, Enter, →로 팝업을
  닫지 않고 그 줄 옆에 메뉴를 연다(gpui-base `Popup`). ←나 Esc로 닫힌다. "추적된 브랜치"를 고르면 같은
  자리가 그 원격 브랜치의 메뉴로 바뀐다. 두 번째 오버레이로는 그 자리에 놓을 수 없다: 팝업 안의 누른
  자리는 Herdr가 오버레이를 놓는 좌표가 아니다. 메뉴는 macOS 블록에서는 팝업 왼쪽(팝업이 창 오른쪽
  끝에 있으므로), 다른 OS(Commit list 툴바의 위젯)에서는 오른쪽에 열린다. 메뉴 항목은 손을 뗄 때가
  아니라 누를 때 고른다.
- **VCS widget 팝업의 자리.** 누른 위젯 요소의 2px 아래에 열고, macOS 블록에서는 블록 오른쪽 끝을 넘지
  않게 왼쪽으로 민다(`ui-size.js`의 `belowSpot`).
- VCS widget 팝업의 브랜치 메뉴 항목은 Branch tree와 같은 표(`log-menus.js`)에서 나오고, 처리는
  `POPUP_ACTIONS`에 따로 있다. `log-menus.test.mjs`가 Branch tree의 브랜치·태그 메뉴 항목마다 두 처리
  표에 모두 있는지 본다(원격 폴더 메뉴와 툴바는 팝업에 없어서 빼고, 태그 푸시는 팝업에만 있다).

### 비교와 보기 탭

- **같은 종류의 탭은 하나다.** `space-tabs.js`의 `openSpaceTab`이 보이는 space에서 탭 이름 틀로 찾아,
  있으면 새 탭을 먼저 열고 옛 탭을 닫는다. space의 마지막 탭을 닫으면 space가 닫히기 때문이다. 그래서
  새 탭은 옛 자리에 오지 않는다. 탭 정보에 props가 없어 이름으로 찾으므로, 사용자가 이름을 바꾼 탭은
  다른 탭이 된다.
- 작업 트리 비교는 git이 추적하는 파일만 본다(`git diff <ref>`). 브랜치 비교는 현재 브랜치를 먼저 둔다.
  작업 트리 비교의 머리말은 읽을 때마다 지금의 현재 브랜치(분리된 HEAD면 해시)로 다시 적는다: 탭을
  둔 채 체크아웃하면 비교하는 작업 트리가 다른 브랜치의 것이 된다. 분리된 HEAD에서 연 브랜치 비교는
  `HEAD`가 아니라 그 커밋의 해시로 비교해, 뒤의 체크아웃이 탭 이름의 해시와 다른 커밋을 비교하게
  하지 않는다.
- **가져오기**(리비전에서, 브랜치에서)는 그 판의 파일로 작업 트리와 인덱스를 바꾸고, 판에 없는 파일은
  `git rm`으로 지운다. 로컬 변경이 있는 경로만 먼저 Rollback snapshot으로 남기고, 남기지 못하면 아무것도
  바꾸지 않는다.
- **패치**는 `git diff --output`으로 space의 머신에 쓴다(`--binary -M --no-ext-diff --no-textconv`).
  첫 커밋은 빈 트리와 비교한다. 베이스 경로가 저장소 루트면 그대로, 저장소를 담은 폴더면 그 사이
  폴더가 경로 앞에 붙고, 저장소 안 폴더면 `--relative`, 그 밖이면 거절한다. 떨어진 여러 커밋의 패치는
  가장 오래된 커밋의 부모부터 가장 새 커밋까지라 사이의 고르지 않은 커밋도 들어간다.
- **로컬 변경의 패치**(VCS Operations popup의 패치 ▸ 패치 생성…이 여는 Create Patch dialog)는 체크한 파일로 HEAD 위에 ref 없는
  커밋을 만든 뒤(`git-patch.js`의 `changesCommit`) 그 커밋으로 위의 패치 파일 설정 창을 연다. 커밋은
  git 폴더의 임시 인덱스 `git-tools-patch-index`에서 쓰기 잠금 아래 만들어 실제 인덱스와 작업 트리를
  건드리지 않는다. 처음 체크와 메시지는 Commit panel이 주인이면 그 체크와 메시지 초안, Log panel이
  주인이면 모든 파일이다. 제안 이름은 `<브랜치>__<메시지 첫 줄>.patch`이고 메시지는 패치 글에
  들어가지 않는다(`git diff` 꼴). 빈 메시지는 `Local changes`로 둔다(`commit-tree -m ""`는 표준 입력을
  기다린다).
- **패치 적용**(Apply Patch dialog, 파일에서와 클립보드에서)은 먼저 글을 읽어(`readPatchFiles`, 순수 함수) 파일과 상태를
  보이고, 체크한 파일만 `--include`(글자 그대로 이스케이프한 경로)로 적용한다. 창이 보인 파일을 모두
  체크해도 늘 이름으로 넘겨, 목록이 놓친 파일은 들어가지 않는다. 순서는 `apply --check`,
  작업 트리에만 적용, 실패하면 `apply --3way`(인덱스도 쓴다)다. 충돌은 git의 글이 아니라
  `ls-files -u`로 가르고, 충돌이 남으면 패널이 Conflicts dialog를 연다. 충돌 없는 3-way는 "스테이징
  되었습니다" 알림을 띄운다. 3-way도 거절되면, 패치가 아닌 글이면, 없는 파일이면 아무것도 바꾸지
  않는다. 단, 체크한 파일이 1000개를 넘거나 경로마다 `길이×6+11`로 어림한 합이 60,000을 넘으면
  명령 줄 한도 때문에 여러 번에 나눠 `git apply`하고(`git-port.js`의 `chunks`), 그때 뒤 부분이 거절되면
  앞 부분은 적용된 채 남는다. 클립보드의 글은 그 머신의 임시 파일 `git-tools-result.XXXXXXXX`로 넘기고 패널이 적용한 뒤
  지운다. 파일에서 읽는 패치는 `readTextFile`의 한도인 1 MiB까지이고, 한도는 UTF-8 바이트로 잰다.
  경로의 `~`와 `~/…`는 패치가 있는 머신의 홈 폴더로 푼다(이 컴퓨터는 `home()`, 원격은
  `printenv HOME`). git과 읽기가 셸 없이 돌아 따로 풀어 줄 곳이 없기 때문이다. `~이름` 꼴은 입력한
  그대로 둔다.
- **상위 항목에 대한 변경 내용 표시**는 고른 커밋의 그 파일을 부모와 비교하는 compare Diff 탭을 연다.
  병합 커밋이면 부모마다 연다. 이름 변경 전 이름은 첫 부모와의 Diff에만 쓴다(`git-compare.js`의
  `parentDiffs`).
- 하위 커밋은 Log가 보이는 범위(`--branches --remotes --tags HEAD`, 브랜치를 골랐으면 그 브랜치)에서
  찾고, 여럿이면 고르는 팝업을 연다.
- 소스 편집은 File tab(`view-file.js`)으로 연다. Files panel에서 여는 편집 화면과 같은 화면이라, 저장과
  충돌 처리가 한 길이다. 저장소 버전 열기도 같은 화면을 읽기 전용으로 연다.

### Branch tree의 순서와 즐겨찾기

- 순서는 현재 → Favorite branch → 이름순이고 원격도 같다(`branch-order.js`). 폴더로 묶은 Branch tree는
  단계(묶음, 폴더, 원격)마다 현재 → Favorite branch → 폴더(이름순) → 나머지 이름순이다(`orderTreeRows`). VCS widget 팝업의 로컬·원격
  묶음만 Favorite branch → 현재 → 이름순이다. 팝업은 읽기만 하는 설계라 팝업의 별은 보이기만 한다.
- main·master는 처음부터 Favorite branch다. 사용자가 풀면 `gittools.unfavorite`에 남는다.
- 내 브랜치 표시는 `user.email`의 커밋을 하나라도 담은 브랜치만 보인다(`for-each-ref --contains`).
  `user.email`이 없으면 설정하라는 안내만 보인다.
- 패널 설정(한 번 클릭, 디렉터리별 그룹화, 태그 표시, 내 브랜치, 숨김)은 앱 설정 `branchTree`에 둔다.
  숨기면 툴바 폭(30px)만 남는다.

### Commit list의 그래프와 표시 옵션

- 값은 앱 설정 `log.options` 하나다. 잘못된 값은 항목마다 기본값으로 돌아간다. 저장한 뒤 버스 사건
  `log-options`로 다른 Log panel이 다시 읽는다.
- Commit details 툴바의 옵션 표시는 "그룹화 기준: 디렉터리"(기본 켜짐) 하나이고 앱 설정
  `log.detailsOptions`에 둔다. 끄면 파일 옆에 폴더를 흐리게 보이는 평면 목록이다. 저장한 뒤 다른 Log
  panel도 다시 읽는다.
- 정렬과 첫 번째 상위 항목은 `git log` 인자다. 병합 없음은 git의 `--no-merges`가 부모를 다시 쓰지
  않으므로, 병합을 JS에서 빼고 그 첫 부모로 선을 잇는다.
- 선형 브랜치 접기는 부모 하나·자식 하나·Ref label 없는 커밋을 숨기고 숨긴 구간을 점선으로 그린다.
  고른 커밋 가운데 접혀 행이 없어진 것은 고른 것에서 빠진다: Commit details와 툴바가 같은 커밋들을
  가리켜야 한다.
  긴 엣지를 끄면 30행 넘는 선은 양 끝 한 행만 그리고 끊긴 자리에 화살표를 둔다. Cherry-Pick된 커밋이
  아님은 다른 브랜치로 한정했을 때만 `git cherry HEAD <브랜치>`로 가른다.

### Git console

- 기록은 실행기(`makeGit`의 `record`)가 한 곳에서 남긴다. `READ` 명령과 주기 읽기는 남기지 않는다.
  시각, 저장소, 머신, 명령 줄, 종료 코드, 출력(4,000자가 넘으면 앞과 끝만, 아래)을 앱 홈
  `git-tools/console.jsonl`에 한 줄씩 쌓고, 512 KiB를 넘으면 오래된 것부터 버린다. 한 사본의 순서를
  지키려고 기록은 명령마다 기다린다.
- 4,000자가 넘는 출력은 앞과 끝을 약 2,000자씩 남기고 가운데를 버린다(`git-console.js` `keepEnds`).
  git은 무엇이 잘못됐는지를 마지막에 말하므로(길게 출력한 pre-push 훅 뒤의 `error: failed to push some
  refs`), 앞만 남기면 가장 필요한 줄이 빠진다. 각 쪽은 틈에 가까운 절반 안에 줄바꿈이 있으면 거기서
  끊어 줄을 통째로 두고, 없으면 줄 안에서 자른다. 긴 한 줄을 통째로 버리면 남는 것이 거의 없기
  때문이다. UTF-16 두 반쪽으로 된 글자(이모지)는 가르지 않는다. 결합 문자(악센트, 한글 자모)는 앞 글자와
  갈릴 수 있다. 화면에 떠 있는 악센트나 자모 한 글자가 보일 뿐이라 따로 막지 않는다. 4,000은 문자열
  길이(UTF-16 단위)로 재지만, 생략 표시의 글자 수는 사람이 세듯 코드 포인트로 센다(이모지 하나가 한 글자).
  세기는 네이티브 정규식으로 한다(높은 반쪽이 있는지 먼저 찾는다). 앱의 엔진은 JIT가 없어, 글자마다 도는 JS
  반복은 몇 MB 출력에서 수백 ms가 걸린다. 틈은 65,536단위씩(반쪽 사이에서 끊지 않고) 세고, 이어진 반쪽 쌍을
  한 번에 지운 길이로 센다. 일치마다 배열 칸을 만들면 이모지 몇 MB에서 칸 수백만 개가 한꺼번에 생기는데, 모든
  mod가 힙 하나를 함께 쓰기 때문이다.
- 기록은 생략 표시의 말을 담지 않는다. `output`은 앞과 끝을 줄바꿈 하나로 이은 글이고,
  `omitted: { after, chars }`(틈 앞의 줄 수, 버린 글자 수)가 틈의 자리를 말한다. 콘솔은 그 자리에
  그릴 때의 언어로 `… 1,234자 생략 …` 줄을 넣는다(`consoleRows`의 `omitted` 행). `omitted`를 모르는
  읽기도 `output`만으로 git의 마지막 줄을 본다. 이전 버전이 쓴 기록(끝을 `…`로 자르고 `omitted`가
  없는 것)은 담긴 그대로 그리고, 출력에 맞지 않는 `omitted`는 무시한다. 남기는 글자 수는 4,000
  그대로라 기록 크기와 mod 힙이 늘지 않는다. 명령 줄은 앞(명령과 첫 경로)이 뜻을 담으므로 4,000자에서
  앞만 남기고 `…`를 붙인다. 긴 인자(커밋 메시지)는 첫 줄의 앞 60자로 보이고, 가리기도 그 줄의 앞
  4,000자에만 한다. 인자는 몇 MB일 수 있다.
- 대화상자로 가는 답(`serveRequest`)과 다른 Commit panel에 가는 push 실패 글(`push-failed`)도 같은
  꼴이다(`shared-text.js`, `git-console.js` `cutMiddle`). 이 글은 이미 패널의 언어로 쓴 문장이라 생략
  표시도 그 언어의 한 줄로 넣고, 표시까지 4,000자 안에 둔다. 공유 값에 실려 사용자 상태와 함께
  저장되고 모든 사본에 가기 때문이다. 같은 이유로 URL의 자격 증명을 콘솔처럼 가린다(짧은 글도). 한도 안의
  글은 가린 뒤 그대로 두고, 긴 글은 먼저 자르고 남긴 앞과 끝만 가린다(`git-console.js` `hideEnds`).
  한도 안의 글이 가려서 넘치면 긴 글처럼 원문에서 자른다(아래 생략 수). 가리는 값은 글 길이를 따라 늘고(자격 증명이 줄마다 있으면 앱의 엔진에서
  1 MB에 약 350 ms), 받는 작업 한 단계는 약 0.5초에 끊기므로(`herdr-mod-platform.md`) 몇 MB를 통째 가리면
  끊긴다. 자른 자리가 URL 안이면 잘린 조각은 더는 URL로 보이지 않아 따로 가린다: 앞 조각이 `://` 뒤 사용자
  부분으로 끝나면 `://***`로, 끝 조각이 `@` 앞 사용자 부분으로 시작하면 `***@`로(자른 자리가 `://` 뒤 공백, `/`,
  `"`, `?`, `#`보다 뒤면 사용자 부분이 아니라 그 `@`는 쿼리의 이메일 같은 것이다. 다만 `:`가 `?`·`#`보다 앞에
  있고 `@`가 없으면 비밀번호 안에서 잘린 것으로 보아 끝 조각의 첫 `@`까지 가린다. 가린 부분에 `?`·`#`이 들었으면
  그 뒤는 쿼리 값의 나머지로 읽는다). 끝 조각이 스킴 가운데서
  시작하면(`foossh://…`가 `ssh://…`로 잘림) 그 스킴이 URL의 것인지 모른다: ssh로 읽으면 사용자를 남기므로,
  자른 자리 바로 앞이 스킴 글자면 사용자 부분 전체를 가린다. 자격 증명이 없는 URL이
  그 자리에서 잘리면 호스트까지 가려지는데, 덜 가리는 것보다 낫다. 쿼리의 비밀은 앞 조각에서는 잘린 자리까지
  값으로 읽혀 그대로 가려진다. 끝 조각이 사용자 부분 뒤(호스트, 경로, 쿼리)에서 시작하면 같은 줄에서 자른 자리
  앞의 URL을 끝내는 마지막 글자 뒤 첫 `://`부터 자른 자리까지를 앞에 붙여 가린 뒤 떼어 내, URL이 온전할 때와
  같이 가린다. 쿼리 안 URL에서 잘렸으면 바깥 URL부터 붙어, 그 뒤로 이어지는 바깥 쿼리도 읽힌다. 거꾸로는
  4,096단위까지만 보고, 그 안에 URL을 끝내는 글자가 없고 그 앞에 `://`가 있으면 비밀 값 안에서 잘린 것으로 보아
  첫 매개변수를 가린다. 줄바꿈에서 잘렸으면 줄이 온전해 그대로
  가린다. 가려서 길어진 조각(`***`보다 짧은 사용자 부분)은 잘린 끝에서 덜어 한도 안에 둔다. 가린 사용자
  부분은 통째로 덜고, 생략 수는 두 조각이 원문에서 끝나는 자리 사이의 글자를 센다. 가려서 밀려난 글자 수를
  더하면 `***`로 늘어난 몫까지 세어진다(`https://x@h/y` 1,000개에서 실제 10,501자를 10,571자로).
- 답의 `msg`도 git의 글을 담을 수 있다(Reset의 `reset.notRecorded`, Rollback이 건너뛴 파일 목록). 대화상자는
  `msg`가 있으면 그것으로 다시 쓰므로(`sentence`), `msg`의 문자열도 가리고 `err`와 합쳐 4,000자 안에
  둔다(`shareAnswer`). 대화상자가 `msg.key`로 보일 꼴을 정하므로 키는 남기고 문자열만 자른다: 문자열의
  합이 2,000자를 넘으면 긴 것들을 같은 길이로 잘라 합을 2,000자 안에 두고(짧은 목록은 그대로), `err`는
  받은 글 그대로를 남은 자리에 맞춰 한 번 자른다. 자른 `msg`로 다시 써서 또 자르면 생략 줄이 원문에서 빠진
  수가 아니라 다시 쓴 글에서 빠진 수를 센다. 몫이 생략 표시 줄보다 작으면 앞과 끝을 `…` 하나로 잇는다
  (`cutMiddle`). 패널 자신의 띠(`writeFailed`)는 공유 값이 아니라 git의 글 전체를 받아, 받을 때 보일 값을
  한 번 만든다(아래 "받을 때 준비"). 대화상자를 대신 실행한 패널은 답을 먼저 보내고 띠의 값을 만든다. 값을
  만들다 한 단계 한도를 넘어 끊겨도 대화상자는 답을 받는다.
- 기록이 늘면 버스로 `console`만 알린다. 기록 자체는 공유 값에 넣지 않는다.
- URL의 자격 증명은 명령과 출력 모두 `***`로 가린다(`git-console.js` `hideCredentials`). ssh 계열(스킴에 `ssh`가 든 것:
  `ssh`, `git+ssh`)은 비밀번호만 가린다(사용자는 로그인 이름이라 `ssh://git@…`의 사용자는 남는다). 다른 스킴은
  사용자 부분 전체를 가린다(`https://tok@…`, `git+https://tok@…`처럼 토큰을 사용자 자리에 두는 일이 많다).
  사용자 부분은 공백, `/`, `"`, 그리고 쿼리나 조각을 여는 `?`·`#` 앞의 마지막 `@`까지다(그 뒤의 `@`는
  `?email=me@example.org` 같은 매개변수의 것이다). 다만 사용자 부분에서 `:`가 `?`·`#`보다 앞에 있고, 그 앞에 `@`가
  없고 뒤에 `@`가 있으면 `?`·`#`도 비밀번호의 글자로 보아 공백, `/`, `"` 앞의 마지막 `@`까지 가린다
  (`https://user:pa?ss@host`). 그래서 포트 뒤 쿼리에 `@`가 든 URL(`https://h:8443?email=a@b`)은 호스트까지
  사용자 부분으로 가려진다. 이때 쿼리는 가린 부분 안에서 시작했을 수 있어, 그 뒤의 비밀(`&access_token=…`)은
  호스트부터 쿼리로 읽어 가린다. 훅이 찍는 비밀번호에 `'`, `@`, `?`, `#`이 있을 수 있고, 조금 더 가리는 편이 나머지를
  남기는 것보다 낫다. 쿼리에서는 이름에 비밀을 뜻하는 낱말(`token`, `secret`, `passw`,
  `pwd`, `key`, `signature`, `credential`, `auth`, 또는 이름 전체가 `sig`, `pass`, `pw`. `bypass`나 `swipe`는
  아니다)이 든 매개변수의 값을 대소문자 없이 가린다(`private_token`, `access_token`, `X-Amz-Security-Token`,
  `client_secret`, `api_key`). 이름의 `%XX`는 판정할 때만 풀어 본다(`%74oken`, `private%5Ftoken`). 글에는
  받은 그대로 남는다. 값을 모두 가리지
  않고 이 목록으로 고르는 것은 원격이 찍는 링크(merge request를 만드는 `…/new?merge_request%5Bsource_branch%5D=…`)가
  그대로 열리게 두기 위해서다. 목록에 없는 이름의 비밀(`?t=…`)은 남고, 낱말이 든 다른 이름(`author`, `keyword`)은
  더 가려진다. 쿼리는 사용자 부분 뒤 첫 `?`에서 URL 끝(공백, 제어 문자, `"`, `<`, `>`, git의 인용을 닫는 `'`)이나
  다음 `://`까지다. `'`는 그 뒤가 글 끝, 공백, 제어 문자, 따옴표, `<`, `>`, `:`, `,`, `.`, `;`, `)`, `]`, `}`일 때만 URL을
  끝낸다: 경로의 `O'Brien`은 이어지고, git 문장의 `'…/': …`는 끝난다. 쿼리 안 URL(`?redirect=https://…`)의 글이
  바깥 URL이 끝날 자리까지 이어지면 바깥 쿼리도 그 안으로 이어져, 안쪽 URL의 호스트부터 매개변수
  (`&access_token=…`)를 읽는다. 안쪽 URL의 `?`는 바깥 쿼리 뒤쪽 값의 것(`&next=/p?q=1`)일 수 있어 거기서부터 읽지 않는다. 매개변수는 `&`, `;`, `?`, `#`로 나누어 조각(`#` 뒤)과 쿼리 안 URL의 것도 읽는다.
  비밀 값은 다음 `&`나 `#`, 또는 매개변수(이름과 `=`)를 여는 `;`·`?`까지다: 비밀번호에 `?`나 `;`가 있을 수 있다.
  그래서 git이 인용한 URL 끝에 붙이는 `/`도 함께 가린다(`'…?private_token=***'`). 원격의 URL처럼 URL 하나를
  통째로 받는 자리(Git Remotes)는 `'`를 URL의 글자로만 읽는다(`hideUrl`, `shownUrl`). 스킴은 글자가 아닌 것 뒤에서 시작한다: `://` 바로 앞에 스킴
  글자(영문자, 숫자, `+`, `.`, `-`)가 이어진 구간에서, 앞이 글자가 아닌 첫 영문자부터다. 단어 경계(`\b`)는 밑줄(`_https://…_`), 숫자, 숫자로 끝나는 터미널
  코드(`ESC 7`), 8비트 색 코드(`0x9B` `31m`) 바로 뒤의 URL을 놓친다. 글자로 끝나는 색 코드(`ESC[31m`)는
  스킴에 붙어(`mhttps`) 함께 잡히고 글은 그대로 남는다. 그래서 색 코드 바로 뒤의 ssh URL은 사용자도
  가린다(`mssh`는 ssh 계열이 아니다). URL은 정규식이 아니라 `://`를 네이티브로 찾는다. `@`는 그 URL의 사용자
  부분(공백, `/`, `"` 앞까지) 안에서만 보고, 다음 `@`와 `?`는 한 번 찾아 두었다가 그 앞의 URL들이 지나는 동안
  쓴다. 스킴은 `://`에서 거꾸로 한 번 읽는다. 그래서 글의 각 부분을 대략 한 번 읽는다. 스킴 자리마다
  시도하는 정규식(`(?<![A-Za-z])[A-Za-z][A-Za-z0-9+.-]*:\/\/…`)은 숫자 뒤 영문자마다 다시 시작해, 긴 16진수
  낱말(해시, 키)이 든 줄에서 길이의 제곱으로 든다: 앱의 엔진에서 그런 줄 8,000자에 313 ms, 16,000자는
  끊겼다. URL마다 앞의 `@`를 거꾸로 찾아도(`lastIndexOf`) 자격 증명 없는 URL이 많고 뒤에 `@`가 있는 줄에서
  같은 제곱이 된다: `a://b `를 되풀이한 줄 20,000자에 198 ms, 40,000자는 끊겼다. 지금은 그런 줄 100,000자에
  12 ms, 16진수 줄 100만 자에 11 ms다. 테스트는 결과를 그 정규식과 견주고, 네이티브 찾기와 정규식이 읽은 글자가 글
  길이의 6배 안인지 본다. 다만
  한 줄에 URL이 16자마다 있으면 URL마다 JS로 도는 값이 커서 정규식의 약 2배다(96만 자 한 줄에 약 0.3초).
  가리는 글은 한도(100,000단위) 안으로 먼저 잘리므로 그런 줄도 약 30 ms다. 찾기는 `://` 뒤 같은 줄에 `@`나 `?`가
  있는 줄에만 한다(URL은 줄을 넘지 않고, 사용자 부분의 자격 증명에는 `@`, 쿼리에는 `?`가 있다). 앱의 엔진은 JIT가 없어, 몇 MB
  출력(첫 커밋의 `create mode` 줄, 줄마다 링크를 찍는 훅)을 통째로 훑으면 수백 ms가 걸린다. 다만 그런 줄이
  줄마다 있으면 줄마다 따로 부르는 값이 통째 한 번보다 크다. 그래서 64줄을 넘고 그 줄들이 평균 128단위
  안쪽으로 붙어 있으면, 거기서 마지막 `@`나 `?`의 줄까지는 한 번에 훑는다. 가릴 것이 없으면 받은 글을 그대로
  돌려준다. 쿼리는 URL마다 정규식 하나(`SECRET_PARAM`)가 비밀을 뜻하는 이름의 매개변수만 찾는다. 앱의 엔진에서는
  정규식을 한 번 부르는 값이 그것이 읽는 몇 글자보다 커서, 매개변수마다 나누고 이름을 따로 보면 URL마다 여섯 번쯤
  부르게 된다. 이름에 `%`가 든 매개변수도 같은 정규식이 찾아 내고, 그 이름만 풀어 본다. `%`는 이름의 첫 `%`부터 찾아
  `%`가 이어진 이름도 한 번 읽는다. 이 정규식은 앞보기로 이름 끝의 `=`와 값의 첫 글자부터 확인한다: 없으면
  비밀 낱말이 이어지고 뒤에 값이 없는 긴 이름(원격이 찍는 `?keykeykey…` 한 줄, `=`가 없거나, `=` 뒤가 비었거나
  `&`나 매개변수가 곧바로 오는 것)을 낱말마다 이름 끝까지 다시 읽어 길이의 제곱이 든다(bun에서 200,000자에 약
  7.7~15초, 앱의 엔진에서는 8,000~12,000자에서 끊긴다). 비밀 값 안의 `;`·`?` 뒤를
  보는 앞보기는 다음 구분자까지만 읽는다. URL의 글과 비밀 값의 정규식은 한 글자 묶음이 이어진 구간과 그 사이의
  `:`·`'`(값은 `;`·`?`)로 펼쳐 쓴다: 글자마다 고르는 꼴은 앱의 엔진에서 `?keykey…` 100,000자 한 줄에 약 65 ms,
  펼친 꼴은 약 8 ms다. URL의 글은 다음 `://`에서 멈춘다: 이어 읽으면 쉼표로 이은 URL 줄에서
  URL마다 뒤의 URL들을 다시 읽어 글 길이의 약 1,000배를 읽는다. 테스트는 정규식이 되돌아가며 읽는 몫까지 보려고,
  이런 줄 200,000자 열두 가지(이름, `%` 이름, 값, 작은따옴표, `:`, `@`, `=` 뒤가 비었거나 `&`·`;`·`?`가 곧바로 오는
  이름, `%`만 든 `=` 이름, `%`가 이어진 이름)가 bun에서 1초 안인지 본다.
  쿼리 URL이 줄마다 있는 100,000단위 글은 느린 컴퓨터의 앱에서 약 10~40 ms다(큰 쪽은 쓰레기 수거가
  낀 때).
- 화면도 같이 가린다. 띠와 대화상자의 글은 모두 `ui.js` `scrollText`·`errorStrip`을 거치고, 가운데 놓이는
  글(`ui.js` `notice`, 읽기 실패를 보이는 곳이 있다)도 같다. 알림은 `ui.js` `notify(n, tr)`가 제목과 본문을
  가린다(`shownNote`, 린트가 다른 파일의 Herdr `notify` import를 막는다). 받을 때 준비한 실패(`failure`)를
  본문으로 받으면 그 `shown`을 그대로 쓴다(VCS widget의 `writeFailed`): 다시 가리면 같은 단계에서 같은 값을 한 번
  더 치러, 쿼리 토큰이 줄마다 있는 긴 출력에서 그 단계가 느린 컴퓨터의 앱에서 100 ms를 넘는다. 생략 줄은 알림을 만든 쪽의 `tr`로
  쓴다: `await` 뒤에는 화면의 `speakAs`가 끝나 있어 `words()`가 영어다. `scrollText` 밖에서 git의 글을
  그리는 몇 곳(Push dialog의 파일 읽기 실패, Log panel 필터의 읽기 실패, Restore·Deleted Branches 목록의
  읽기 실패)은 받을 때 준비한 값의 `shown`을 그린다. Push dialog는 계획의 원격(추적 브랜치의 원격은 이름 대신
  URL일 수 있다)과 계획 오류(git의 글일 수 있다)를 계획을 받을 때 한 번 가려 두고(`planShown`), 대상 줄, 계획
  오류, Push·▾ 툴팁, 아래 안내 줄에 그것을 그린다. 계획 자체는 git이 준 그대로 두어 Push 직전에 다시 읽은
  계획과 견준다. Git Remotes도 원격의 URL을 읽을 때 한 번 가려 두고 그린다(원격 정의 창의 URL 칸은 원문). URL을
  통째로 받으므로 그 안의 `'`는 URL의 글자로 읽는다(`shownUrl`).
  가린 글을 다시 가려도 같으므로, 공유 값으로 온 글은 온 그대로 보인다.
- **받을 때 준비**: 실패의 글은 받는 자리에서 한 번, 보일 값으로 만든다(`ui.js` `failure`·`failureOf`,
  `shared-text.js` `prepared`: `{ text, shown, inConsole }`). 받는 자리는 실행기의 답을 받은 작업,
  `askOwner`의 답, `push-failed`, 대화상자를 대신 실행한 패널의 `writeFailed`다. `shown`은 가리고
  `SHOWN_CHARS`(100,000단위) 안으로 자른 글이고, `inConsole`은 원문으로 정한 링크 여부다(아래). 그 값은 띠를
  가진 화면의 상태(`error`, `writeError`)에 있어 화면이나 띠가 닫히면 함께 놓이고, 그리기는 준비된 값만
  읽는다. 띠는 열린 동안 다시 그릴 때마다 그려지고 패널 자신의 띠는 git의 글 전체(훅이 길게 찍으면 몇 MB)를
  받으므로, 그릴 때 가리면 그리기마다 그 값을 치르고 그리기 한도(약 50 ms)를 넘는다. 받는 작업도 한 단계가
  약 0.5초에 끊기고, 자격 증명이 줄마다 있는 글을 통째 가리면 2 MB에서 끊긴다. 그래서 100,000단위를 넘는
  글은 공유 글처럼 먼저 자르고 앞과 끝만 가린다(`hideEnds`). 띠에는 앞과 끝, 그 사이 생략 줄이 남는다. 콘솔도
  출력의 앞과 끝 4,000단위만 남기므로(위), 가운데는 어디에도 남지 않는다. 그 값은 글 길이를 따라 늘어, 5 MB를
  받는 한 단계(띠의 값과 대화상자로 갈 답)가 느린 컴퓨터에서 약 0.17초다. 생략 수를 세려면 버린 가운데까지
  읽어야 하므로, 한 실패를 여러 자리로 자를 때(대화상자의 답과 `push-failed`의 글은 4,000단위, 띠는
  100,000단위) 처음 자르기는 어느 자르기처럼 버린 가운데만 세고, 같은 글을 다시 자르면 두 자르기의 경계
  사이만 더 읽는다(`git-console.js` `gapChars`). 띠의 글 앞에 저장소 이름이 붙어도(`fromRepo`, 화면이 그사이
  다른 저장소로 옮김) 같은 글로 본다. 센 값은 그것을 센 코드의 실행이 끝나면(마이크로태스크) 놓아, 긴 글이 그
  단계 뒤에 mod 힙에 남지 않는다. 그래서 자르기는 한 실행 안에서 잇달아 한다: `serveRequest`가 답을 보낸 바로
  뒤에 띠를 자르고, `await` 앞에서 자르면 다시 센다. `push-failed`의 글은 다시 자르지 않고 보낸 답의 `err`와
  `inConsole`을 그대로 쓴다(Push의 `failed`, `remoteFailure`가 `msg`를 비우므로 같은 글을 같은 언어로 같게
  자른 것이다): 긴 한 줄은 자를 때마다 줄의 처음까지 거꾸로 훑는다. 읽기 실패와 Restore·Deleted
  Branches의 일부만 된 결과도 받을 때 한 번 같은 값으로 만들고 링크는 없다(`ui.js` `readFailure`,
  `shownOnce`: 콘솔은 읽기를 기록하지 않고, 일부만 된 결과는 실패가 아니다). 문자열로 남는 것은 화면의 자기
  문장뿐이고, 짧아서 그릴 때 `shownText`로 가린다. 탭과 패널은 연 뒤 시스템의 언어로 바뀔 수 있어(아래
  "언어"), 화면이 지은 읽기 실패(`msg`나 키로 지은 글)는 언어가 바뀔 때 다시 짓는다(`ui.js` `reworded`, 각
  화면의 `spoke`). git의 글만인 실패는 언어와 상관없어 받은 값 그대로 둔다.
- 준비된 값은 객체라 `.child()`에 그대로 넘기면 render가 예외로 끝나 창이 마지막 그림에 멈추고, 문자열
  자리(툴팁, 문자열 잇기, `t(…)`의 인자)에 넣으면 `[object Object]`가 된다. `ui.js`는 herdr를 import해
  모든 화면을 그려 볼 수는 없으므로, `failure-fields.test.mjs`가 화면 소스를 훑는다: 준비된 값을 받는 필드와
  지역 변수, 그것을 넘겨받는 메서드 인자가 참·거짓 판단(`if`, `!`, `?:`의 조건, `&&`의 왼쪽, 비교),
  `shown`·`inConsole`, 그리고 `errorStrip`·`scrollText`·`notice`의 인자로만 쓰이는지 본다. `||`·`??`·`?:`로
  넘어가는 값도 그 값을 받는 호출이 그 셋이어야 하고, 템플릿의 `${…}`나 `+` 옆에는 올 수 없다. 같은
  테스트가 `ui.js` `notify`의 호출이 모두 두 번째 인자로 `t`를 넘기는지(여러 줄, 끝 쉼표도), 탭과 패널이
  `readFailure`로 채운 필드를 `reworded`로 다시 짓는지도 본다. 필드가 아닌 곳(Stash 탭의 Map 항목)에 둔
  글은 그 클래스의 `spoke`가 무언가를 `reworded`로 다시 짓는지만 본다. 보지 못하는 것: 준비 함수를 한 번도
  거치지 않는 필드(통째로 문자열인 화면), 패널이 부분(Log panel 필터, Stash 탭)의 `spoke`를 부르는지.
- 시각 칸은 시:분:초만이고, 날이 바뀌는 자리(첫 기록 앞 포함)에 날짜 줄 하나를 둔다: 오늘, 어제, 그 밖은
  날짜. 날짜 줄은 다른 줄과 높이가 같은 한 줄이라 창 목록(WindowedList)의 고정 줄 높이와 끝으로 가기가
  그대로다. 시각 앞에 날짜를 붙이면 시각 칸 너비가 줄마다 달라져 저장소·명령 칸이 어긋나고, 같은 날짜가
  줄마다 되풀이된다. 행(`consoleRows`)은 날짜 줄의 시각만 갖고, "오늘"은 그릴 때의 로컬 날짜로 화면이
  정한다(`formatDay`).
- 실패 띠의 "콘솔에서 보기"는 콘솔에 그 실패가 있을 때만 있다: 띠의 글에, 기록기가 받은 최근 실패
  20개 가운데 하나의 stderr 첫 줄이나 stdout 첫 줄이 들어 있을 때(`git.js` `inConsole`, 이 기억은 3절
  "사본과 상태"의 예외다). 둘을 보는 것은 실행기의 `err`가 stderr이고, stderr가 비면 stdout이어서다.
  줄 맞추기는 git을 실행한 사본이 실패를 받을 때 한 번, 실행기가 준 글 그대로에만 쓴다(위 "받을 때 준비").
  대화상자로 가는 답과 다른 Commit panel에 가는 push 실패 글은 가리고 잘려(위) 맞출 줄이 빠지거나(가린 URL,
  가운데로 빠진 stderr 첫 줄) 다른 실패와 같은 줄만 남을 수 있다. git의 여러 오류가 같은 안내(`'git <command> [<revision>...] -- [<file>...]'`)로
  끝나고, 생략 표시는 잘렸다는 것만 말할 뿐 어느 명령의 글인지 말하지 않는다. 그래서 실행한 사본이 자르기
  전의 글로 판정해 답과 `push-failed`에 `inConsole`(참·거짓)을 싣고, 받는 화면은 그 값을 띠에 그대로 둔다
  (`ui.js` `failureOf`: 대화상자는 `askOwner`의 답에서, Commit panel은 `push-failed`에서). 그 띠는 줄을
  다시 맞추지 않으므로, 가린 뒤 같아지는 두 실패(URL의 사용자만 다른, 기록된 쓰기와 기록되지 않은 읽기)도
  띠마다 보낸 쪽의 답을 따른다. 패널 자신의 띠는 git의 글 전체(몇 MB)를 받을 수 있다. 기억한 줄 최대
  40개를 몇 MB에서 찾으면 앱의 엔진에서 1 MB에 약 150 ms라 받는 작업의 한도를 누른다. 그래서 8,000단위를
  넘는 글은 앞과 끝 4,000단위에서만 찾는다. 실행기의 `err`는 기억한 첫 줄로 시작하고, 더 깊은 곳의
  줄은 링크가 빠질 뿐 틀린 링크를 얻지 않는다. 10자보다 짧은 줄(`error`, `FAILED`, 훅의
  `lint:`)은 거의 모든 띠에 맞으므로 기억하지 않는다. 콘솔은 `READ` 읽기를 기록하지 않으므로 그런 읽기의
  실패, git을 부르기 전 검사의 문장, Files panel의 자체 오류에는 링크가 없다. 링크가 있으면 콘솔이 다른
  저장소의 지난 실패 같은 엉뚱한 끝을 보인다. 화면마다 띠의 출처를 표시하는 대신 글로 맞추는 이유는,
  한 띠(Log panel의 띠 등)가 읽기·쓰기·검사 문장을 함께 받아 출처가 자리마다 갈리기 때문이다. `READ`
  읽기의 실패를 기록하지 않는 이유는, 종료 코드가 답인 읽기(`rev-parse --verify`, `merge-base --is-ancestor`,
  `config --get` 등)가 많고 주기 읽기가 같은 실패로 기록 파일을 거듭 다시 쓰기 때문이다.
- **두 자리.** git-tools 레이아웃에서는 Git panel의 Console 탭(블록), 다른 레이아웃에서는 space마다 하나인
  탭이다. Git Console과 "콘솔에서 보기"는 `ui.js` `showConsole` 하나로 간다: `git-panel.js` `showSteps`가
  자리가 있다고 하면 콘솔 자식을 고르고(`layout.select`) stack을 보인 뒤(`layout.show`) `console-end`를
  보내고, 없으면 탭을 고르거나 연다. 고르기를 먼저 하는 것은 숨은 부모를 보이며 자식을 고르는 앱 명령이
  하나로 없어서다(Commit panel을 여는 `cmd-k`와 같다). Herdr의 `select`는 stack의 `active`만 옮기므로,
  고른 자식이 스스로 숨어 있으면 그 자식도 보인다(`pickSteps`). 탭 줄도 같은 함수로 고른다.
- **Log panel이 연 대화상자는 묻기 전에 Log panel을 앞에 낸다** (`ui.js` `askOwner`). 사본은 그릴 때 요청을
  받는데(`main.js` render의 `pump`), 콘솔 뒤의 Log panel은 그려지지 않는다. 대화상자의 "콘솔에서 보기"가
  콘솔을 앞에 낸 뒤 다시 누르면 요청이 3초 뒤 만료됐다. 그래서 Git panel의 Log panel 사본은 버스 id가
  `log-panel-`로 시작하고(`subscribe`), 그 사본이 연 대화상자는 Log panel이 앞이 아니면 `showSteps(…, "log")`를
  먼저 부른다. 이어서 올리는 요청이 공유 값을 바꿔 창 전체를 다시 그리므로, 앞에 온 사본이 그때 요청을 받는다.
- **모두 지우기는 화면에서만.** 기록 파일은 모든 콘솔이 함께 보므로 지우지 않는다. 누른 사본은 그때 읽은
  마지막 기록의 id를 기억하고, 파일에서 그 뒤에 쌓인 기록만 보인다(`git-console.js` `afterClear`). 시각으로
  가르지 않는 것은 기록의 시각이 명령을 시작한 때여서다: 다른 저장소에서 먼저 시작해 나중에 끝난 push는
  더 이른 시각으로 뒤에 쌓인다. 그 id가 오래되어 파일 앞에서 잘려 나갔으면 남은 기록이 다 그 뒤다.
  사본이 새로 시작하거나(레이아웃 전환, 앱 재시작) Git Console·"콘솔에서 보기"가 그 콘솔을 앞에 내면
  다시 다 보인다: git-tools 레이아웃의 콘솔은 창에 하나라, 지운 채로 두면 띠의 실패를 볼 길이 없다.
  `console-end`는 앞에 낸 콘솔만 가리킨다(`git-panel.js` `consoleEndFor`): 보낸 창의 Git panel 콘솔, 또는 고른
  space 탭의 콘솔(탭 화면은 main.js가 찾은 자기 pane으로 탭을 안다). 다른 콘솔은 보던 자리 그대로다.
  사건은 모든 창의 사본에 가므로, Git panel 콘솔은 사건에 실린 창의 활성 space가 자기 창의 것일 때만 받는다
  (`commit-focus`와 같다). 자기 탭을 아직 모르는 콘솔은 고른 탭인지 알 수 없다: 탭의 `console-end`를 받으면
  끝으로만 가고(`"end"`) 모두 지우기는 풀지 않는다. 풀면 다른 콘솔의 모두 지우기까지 풀린다. 그래서 Git
  panel이 없는 레이아웃의 콘솔 탭도 `newTab`으로 열어 claim을 단다: Herdr가 pane을 주지 않아도 재시작 뒤 그
  claim으로 자기 pane, 곧 자기 탭을 찾는다. 예전 판이 claim 없이 연 탭은 재시작 뒤 자기 pane을 모를 수 있어,
  그런 콘솔은 모두 지우기를 끄고 툴팁으로 탭을 닫고 Git 콘솔로 다시 열라고 한다(`clearable`, `tabPane`으로
  본다): 지우면 "콘솔에서 보기"가 실패를 다시 보일 길이 없다.
- **소프트 랩은 행을 잘라서 한다.** 목록(`WindowedList`)은 모든 행을 한 높이로 그리므로 글자가 스스로
  감싸게 둘 수 없다. 켜면 긴 줄을 목록 너비에 맞는 행 여러 개로 자른다(`console-wrap.js`). 너비는 재지
  않고 고정폭 글꼴의 칸으로 센다: 12px 글꼴의 0.6 em(기본 글꼴과 대부분의 고정폭 글꼴)이 한 칸, 넓은 글자(CJK,
  전각, 그림으로 그리는 이모지)는 두 칸, 행 끝에 한 칸을 비운다. U+10000 아래의 그림 이모지(✅ ☕ ⭐ 같은 East
  Asian Width W)도 두 칸으로 센다: 커밋 제목의 gitmoji가 흔히 이것이다. 기본이 글자인 이모지(❤ ✔ ☺)는 그림
  선택자(VS16)가 없으면 한 칸이다: 글꼴이 그림으로 그리면 한 칸씩 모자라고, 행 끝에 비운 한 칸이 하나까지만
  받아 준다(README 알려진 한계). 한글·한자는 대체 글꼴이 두 칸보다
  좁게 그리므로 행이 조금 일찍 끝날 뿐이다. macOS 이모지 글꼴은 이모지를 약 2.2칸(12px에서 두 칸 14.4 px를
  16 px로) 그려, 이모지가 많은 행은 끝이 가려질 수 있다(README 알려진 한계, 세는 방식은 그대로). 0.6 em보다
  넓은 터미널 글꼴이면 행 끝이 가려질 수 있다. 맞는 마지막 공백 뒤에서 자르고, 없으면 칸이 다한 곳에서 자른다. 명령의 다음 행은 시각과
  저장소 자리를 보이지 않게 그려 글이 명령 글 아래에서 시작한다: 글꼴이 그 둘을 몇 px로 그리든 맞는다. 시각과
  자리가 남기는 칸이 8칸보다 적으면(좁은 목록의 긴 저장소 이름과 머신) 그 둘이 한 행을 따로 쓰고, 글은 그
  아래 출력 들여쓰기에서 출력 칸으로 자른다(`commandColumns`가 null, 행의 `alone`).
- 그린 글자 하나 안에서는 자르지 않는다(`starts`): 서로게이트 쌍, 앞 글자에 붙는 부호(유니코드 범주 M 전부:
  결합 부호, 가나의 탁점, 인도계 문자의 모음 기호, 이체 선택자. QuickJS의 정규식은 `\p{M}`을 안다), 음절에서
  떨어져 쓴 한글 중성·종성(NFD, macOS가 파일 이름을 이렇게 쓸 수 있다),
  ZWJ와 그 뒤 글자, 피부색, 태그 문자, 국기의 두 번째 지역 표시자(앞의 지역 표시자 수가 짝수면 새 국기).
  grapheme 규칙 전체는 QuickJS에 없는 `Intl.Segmenter`가 있어야 해서 이 목록만 본다. 결합 부호와 이은
  이모지는 그리지 않는 칸도 한 칸으로 세어, 틀려도 넓은 쪽으로 틀린다.
- 켜고 끄기는 앱 설정 `console.softWrap` 하나라 모든 콘솔이 같다(처음엔 꺼짐). 너비가 바뀌거나 켜고 끄거나
  기록을 다시 읽을 때 맨 위에 있던 글자가 든 조각이 맨 위에 남고(`pieceAt`), 끝을 보고 있었으면 끝이 남는다.
  맨 위 행은 배열 자리가 아니라 기록 id, 기록 안의 행, 글자 위치로 찾는다(`recordAt`·`rowAtRecord`): 가득
  찬 기록은 다시 읽을 때 맨 앞 기록을 잃어 배열 자리가 밀린다. 그 기록마저 빠졌으면 첫 행으로 간다. 자르기가
  끝나기 전에는 자르지 않은 행이나 옛 너비의 조각을 그려 맨 위 조각이 그 글자에서 시작하지 않으므로, 마지막으로
  남긴 글자를 그 행이나 조각이 아직 담는 동안 기억해 둔다(`top`). 자른 행은 행이나
  너비가 바뀔 때만 다시 만들고, 끄면 버린다. 첫 읽기 전에는 자르지 않는다: 레이아웃 전환으로 다시 시작한
  사본은 크기를 기록보다 먼저 받는데, 그때 빈 행을 자르면 읽은 뒤에도 그 빈 자르기를 그릴 수 있다.
- **저장은 한 번에 하나만 한다** (`turnWrap`). 버튼은 누르는 즉시 화면을 바꾸고, 저장 중에 다시 누르면 그
  저장이 끝난 뒤 마지막으로 누른 값을 다시 저장한다. 그래서 빨리 여러 번 눌러도 설정은 버튼이 보이는 대로
  끝난다. 저장 중에는 다른 콘솔의 `console-wrap`을 받아도 설정을 다시 읽지 않는다: 아직 옛 값이 적힌
  파일을 읽어 방금 누른 값을 되돌릴 수 있다. 같은 까닭으로 누르기 전에 시작한 읽기가 저장 뒤에 끝나면 그 값을
  버린다: 읽기와 누름마다 순번(`wrapAsks`)을 올리고, 끝난 읽기는 자기 순번이 마지막일 때만 쓴다.
- **자르기는 타이머 차례마다 나눠 한다** (`wrapJob`·`wrapTurn`). 가득 찬 기록(512 KiB)을 한 번에 자르면
  느린 컴퓨터의 앱에서 94~169 ms 동안 화면이 멈췄다. 사건과 타이머의 한도(500 ms)에는 닿지 않지만 그동안
  아무것도 그리지 못한다. 한 차례는 8 ms(`TURN`)가 지날 때까지 조각(part)을 자른다. 한 조각은 자른 글자 수에
  보이는 행마다 16(`ROW_COST`)을 더해 약 16,000(`SLICE`)에서 멈춘다: 좁은 목록에서는 행을 만드는 일이
  글자 세기보다 커서 행도 센다. 첫 차례는 바꾼 자리에서 바로 자르므로 짧은 기록은 곧바로 바뀐다. 다 자를
  때까지 목록은 너비가 바뀌었으면 옛 너비로 자른 행을, 켤 때와 새로 읽은 행은 자르지 않은 행을 그린다(`view`):
  다른 읽기의 자르기는 다른 줄을 보이기 때문이다.
- **다시 읽은 기록은 전에 자른 조각을 물려받는다** (`carry`). 기록은 끝에서만 자라거나, 최대 512 KiB를
  넘으면 맨 앞의 오래된 기록을 통째로 잃는다. 그래서 새 행의 첫 기록을 옛 자르기에서 id로 찾고, 옛 자르기가
  자른 행이 옮긴 자리에서 모두 같은지 행마다 본다: 손으로 고친 기록(지운 토큰)은 id가 그대로라, 끝 행만 보면
  옛 글의 조각이 계속 보인다. 가득 찬 기록의 다시 읽기 한 번이 JIT 없는 node에서 0.5~1.4 ms다. 맞으면 그
  조각을 그대로 가져오고 새 행만 자른다. 조각마다 `from`은
  두고 `shift`만 늘려, 배열을 고치지 않고 통째로 복사한다(`rowOf` = `from - shift`): 하나씩 고치면 좁은
  목록에서 16 ms가 들었다. 그래서 새 명령은 읽기와 같은 차례에 잘려 나온다. 모두 지우기 뒤 다시 전부 보일
  때는 옛 자르기에 없던 기록으로 시작하므로 물려받지 않는다. 진행 중인 자르기를 먼저 보고, 맞지 않을 때만
  마지막으로 끝난 자르기를 본다: 기록이 이어 올 때 끝난 짧은 자르기부터 물려받으면 같은 구간을 다시 자른다.
  저장소마다 센 명령 칸(`byPlace`)은 물려받지 않는다: 물려받은 조각은 다시 세지 않고, 사라진 저장소의 칸만
  쌓인다.
- `console-wrap.test.mjs`가 조각마다 읽은 글자와 만든 행이 예산을 넘지 않는지(마지막 행 하나만큼까지) 4,000과
  기본 예산(`SLICE`)으로 세어 보고, 가득 찬 기록이 기본 예산으로 30조각보다 많이 나뉘는지 본다. 시간은
  `node --jitless`로 2,000,000번 도는 빈 반복과 견줘 잰다. 목표는 중앙값 조각이 그 1/20(앱에서 약 5 ms)이지만,
  빈 반복과 작은 문자열·객체를 많이 만드는 자르기의 비가 컴퓨터마다 달라(1/20의 0.4~1.0배) 검사는 1/10까지
  둔다. 다섯 바퀴가 각각 빈 반복과 조각을 재고, 가장 빠른 빈 반복과 폭마다 가장 빠른 중앙값 조각을 견준다:
  다른 일은 아무 바퀴나 늦추고, 한 덩어리인 빈 반복을 더 자주 늦춘다. 가장 긴 조각은 같은 이유로 보지
  않는다. 조각의 크기는 세어 본 예산이 막고, 시간 검사는 몇 배 느려진 조각(예산이 없으면 39~106배)을 잡는다.
- 넓은 글자는 `replace`로 지우고 줄어든 길이로 센다. QuickJS(wasm)에서 넓은 글자가 섞인 줄 약 12만 자의
  칸 세기가 글자를 하나씩 볼 때 12 ms, `replace`로 2 ms였다. 전역 `match`는 맞은 글자마다 문자열을 만들어
  더 느리다. 자를 자리는 넘친 칸의 반씩 줄여 찾는다. 공백은 그 조각 범위 안에서만 뒤로 찾는다(`lastSpace`):
  `lastIndexOf`만 쓰면 공백 없는 긴 줄의 조각마다 줄 처음까지 다시 읽는다.

### VCS widget과 VCS Operations popup

- 위젯은 시작할 때, 따라가는 폴더가 바뀔 때, 그 저장소의 `changed`, git 폴더에서 ref·HEAD·진행 중
  동작의 상태 파일·index가 바뀔 때(이 컴퓨터만, `git-log.js`의 `stateChanged`), 보이는 동안 10초마다 읽는다.
  터미널의 `git merge`·`checkout`은 파일을 여럿 쓰는데 감시는 첫 파일에 깨어나고, 다음 감시를 걸기 전에
  쓰인 나머지는 놓칠 수 있다. 그래서 감시로 깬 화면(Commit panel, Log panel, 위젯)은 곧바로 읽고 1초 뒤에
  한 번 더 읽는다(`folder-watch.js`의 `watchSettled`). Commit panel의 작업 트리 감시는 그 사이에 또 깨면
  1초가 지나기를 기다려 한 번에 읽는다(`gap`): dev 서버 캐시나 로그처럼 계속 바뀌는 폴더가 바뀔 때마다 git 다섯
  번을 부르지 않게 하고, 변경이 보이는 것은 많아야 1초 늦어진다. 그 패널의 읽기는 마지막 그림과 같은 것을 읽으면
  다시 그리기를 청하지 않는다(`commit-shown.js`)
  (`git-heads.js`의 `widgetFace`가 무엇을 보일지 정한다). 최근 브랜치는 HEAD reflog의
  `checkout: moving from X to Y`에서 최대 5개, 지금 있는 로컬 브랜치만이다. 팝업은 380×520 고정이고
  거르면 항목만 준다.
- **앱을 켤 때의 "폴더 없음"은 답이 아니다.** 앱을 켠 직후에는 Herdr가 이 컴퓨터의 레이아웃을 다 읽을
  때까지 `spaces()`가 비어 따를 폴더가 없다([플랫폼](herdr-mod-platform.md)). 위젯 블록이 그것을 "폴더
  없음"의 답으로 받으면 빈 위젯을 그려 블록이 4px로 접히고, 폴더가 온 뒤의 스켈레톤 막대는 그 4px에 그려져
  안 보이다가 첫 답에서야 넓어진다. 탭 줄이 한 번 밀렸다 돌아오는 것이다. 그래서 `location()`이 폴더가
  없을 때 Herdr가 아직 읽는 중인지(`loading`, `focus-repo.js`의 `layoutLoading`)를 함께 주고, 위젯은
  그동안 `read`를 켜지 않아 스켈레톤 막대가 레이아웃이 기억한 폭을 지킨다. 읽는 중인지는 `machines()`의
  `layout`으로 가른다: 활성 space가 있으면 그 머신이 `loading`일 때, 없으면 어느 머신이든 `loading`이거나
  목록이 비었을 때다. Herdr가 첫 읽기가 끝나면(실패해도) `loading`을 거두므로 막대가 남지 않는다. 다 읽은
  뒤에도 폴더가 없으면 접힌다. 읽기가 끝나는 것은 다음 `render`의 `catchUp`이 보고, 다시 그려지지
  않으면 10초 주기 읽기가 본다. 그 답은 그 자리에서 `cx.notify()`로 그린다: 폴더가 오지 않아 맥락이 그대로라
  다른 무엇도 스켈레톤 막대를 다시 그리지 않는다. 시간 상한은 두지 않았다: 짧으면 느린 시작에 접힘이 돌아오고, 길면
  Herdr의 신호와 같아진다. Log panel 안의 위젯은 `read`로 그리지 않아(첫 답 전에는 아무것도 없음) 보이는
  차이가 없고, Commit panel과 Log panel은 폴더가 없으면 아무것도 결론 내지 않고 스켈레톤에 남는다.
- VCS Operations popup의 항목 표는 `vcs-ops.js`의 `VCS_OPS`, 처리는 `view-vcs-ops.js`의 `VCS_ACTIONS`다.
  처리가 없는 항목은 보이지 않는다. 지금은 모든 항목에 처리가 있고, `vcs-ops.test.mjs`가 처리 없는
  항목이 없는지 본다. 보이는 앞 10개에 1~9·0이 붙고, 꺼진 항목의 번호는 아무것도 고르지
  않는다. 팝업은 고른 것을 주인 패널에 버스로 답하고 그 패널이 실행한다(메뉴와 같은 방식). 롤백은
  Commit panel만 처리하므로 Log panel이 주인이면 빠진다. 브랜치…는 VCS widget 팝업을 연다. 변경 내용
  스태시 취소…는 가장 최근 stash로 연다.
- 메뉴 막대 API가 없어 Git 메뉴 대신 이 팝업이 같은 항목을 모은다.

### Log의 읽기와 필터

- 커밋은 1,000개씩 읽고 끝에 가까워지면 다음 1,000개를 읽는다. 그래프는 앞 묶음의 레인 상태를
  이어받고, 그래프 부분은 Commit list 폭의 절반까지 넓어진 뒤 가로로 스크롤된다.
- **같은 보기의 다시 읽기는 보이는 곳까지만 읽는다**(`reread.js` `readsShort`·`rereadCount`·`misses`, `log-list.js` `depth`).
  짧게 읽어도 되는지는 순수 함수 `readsShort`가 가르고, 화면(`LogList.fetch`)은 보기·옵션을 읽기를 시작할 때,
  Collapse와 살아 있는 Go to Hash 검색은 판정할 때마다 읽어 넘기고 git을 부르기만 한다.
  refs가 바뀌어 같은 보기를 다시 읽을 때, No Merges와 Collapse Linear Branches가 꺼져 있으면(git이 준 수가
  곧 행 수다) 처음부터 읽되 그리는 행(맞는 행과 아래에 일부만 보이는 행 하나)과 그 아래 60행(다음 묶음을
  읽기 시작하는 거리), 고른 커밋, Shift 범위의 기준점(anchor, 고름에서 빠졌어도)까지를 1,000개 단위로
  읽고 그 아래 행은 놓는다. 이 보기에서 읽었던 가장 깊은 수(`deepest`)를 넘지 않고, 지킬 깊이가 지금 든 행보다
  깊어도 `deepest` 안이면 그 깊이까지 한 번에 읽는다(3,000개를 읽었다가 1,000개로 줄어든 목록에서 950~980행을
  그리면 2,000개).
  이 개수와 다음 묶음의 시작은 한 식(`WindowedList` `want`, `nearEnd`는 그보다 적게 들 때 참)에서 나와,
  다시 읽은 직후 스크롤 없이 다음 묶음을 읽지 않는다. 내려가면 다음 묶음으로 다시 읽는다. 위쪽만 새로
  읽어 옛 행에 잇지 않는 것은, 같은 초에 찍힌 커밋이 있으면 위에 커밋 하나만 더해도 `--date-order`가 아래
  수천 개의 순서를 바꿔 이을 경계가 없기 때문이다. 1만 개까지 내려 본 뒤 맨 위에서 태그가 바뀌면 다시
  읽는 git 출력이 2,203 KB에서 219 KB로 준다.
  **다시 읽기는 많아야 두 번이고, 두 번째는 이 보기에서 읽었던 가장 깊은 수(`deepest`)다.** 다음 묶음의
  `--skip`은 지금 든 수(`seen`)를 쓰고, 짧게 다시 읽어 `seen`이 줄어도 `deepest`는 남는다. 그래서 3,000개를
  읽고 999번 커밋을 고른 뒤 위에 커밋이 하나씩 두 번 생겨도, 두 번째 다시 읽기는 1,000개를 읽고 고른 커밋이
  없으면 3,000개를 다시 읽는다. 저장소를 잊으면(`forget`) 지운다. 보기가 바뀌면 새 보기의 첫 읽기도 옛 보기의
  `deepest`까지 읽고, 새 보기의 행이 놓일 때(전체 읽기나 미리보기) `deepest`를 그 보기의 `seen`으로 다시 잡는다.
  main으로 한정해 3,000개를 읽고 짧게 다시 읽어 1,000개가 된 뒤 한정을 풀어도 3,000개를 읽어, 다른 브랜치의
  커밋에 밀려 1,000번째 아래로 간 고른 커밋을 지킨다. 첫 답이 꽉 찼는데 고른 커밋, anchor,
  그리던 행 가운데 답에 없는 해시가 있거나(위에 생긴 커밋이 밀어냈거나 `--topo-order`에서 한 브랜치의
  커밋 하나가 다른 브랜치를 뒤로 보냈거나 amend로 사라졌다), git이 답하는 동안 더 내려가거나 더 아래를
  고르거나 Collapse를 켜서 필요한 깊이가 첫 개수를 넘으면, 첫 답을 놓고 맨 위부터 그 깊이까지 한 번 더 읽는다.
  그래도 없는 고른 커밋은 놓는다(7절). 두 번 모두 읽기를 시작할 때 정한 브랜치 한정·필터·그래프 옵션을 쓴다.
  답에 없는 해시는 순수 함수 `misses`가 지킬 해시의 Set에서 답을 훑으며 지워 찾고, 다 지우면 그 자리에서 멈춘다.
  화면(`LogList.kept`)은 지금 든 행 가운데 고른 커밋, anchor, 그리는 행의 해시를 모아 넘기기만 한다. 답 크기의
  배열이나 Set을 만들지 않아, 옛 행과 새 답이 함께 든 힙에 임시로 더 드는 것은 지킬 해시 수만큼이다.
  Go to Hash가 커밋을 찾아 묶음을 읽는 동안(`seeking`에 든 검색 중 `live()`가 참인 것이 있을 때)에는 짧게 읽지
  않고 `deepest`까지 읽는다. 다른 커밋을 클릭하거나 새 검색이 넘겨받은 검색은 git 답을 기다리는 중이어도 깊이를
  지키지 않는다. 찾는 동안은
  화면을 내리지 않으니 화면 기준으로 자르면 찾아 읽은 묶음을 버리고, ref가 자주 바뀌면 같은 구간을 되풀이하다
  찾지 못한다.
  화면의 행이 어느 보기의 것인지(`rowsView`)를 마지막으로 요청한 보기(`view`)와 따로 들어, 다른 보기를
  요청한 읽기가 아직 오지 않았을 때 그 보기를 다시 읽으면 옛 보기의 행으로 깊이를 재지 않는다.
  No Merges, Collapse Linear Branches, 다른 보기는 목록을 읽었던 깊이까지 읽는다.
  **다음 묶음이 다른 이력을 만나면 잇지 않고 맨 위부터 다시 읽는다.** ref는 10초 확인과 폴더 감시만 보므로,
  읽은 뒤 그 확인 전에 위에 커밋이 생기면 다음 묶음의 `--skip`(`seen`, 옛 이력으로 센 수)이 든 행 안쪽에서
  시작해 경계의 커밋이 두 번 나온다(1,000개로 줄어든 목록에서 커밋 하나가 생긴 뒤 내려가면 2,000행에 해시
  1,999개). 그래서 다음 묶음의 답에 이미 든 커밋(`loaded`)이 하나라도 있으면, 그 묶음까지 닿았을 깊이(`seen`에
  한 묶음을 더해 1,000개 단위로 올림)를 맨 위부터 한 번에 다시 읽어 행을 갈아 끼운다. 스크롤 자리는 다시
  읽기처럼 행 번호 그대로이고, 고른 커밋은 다시 읽기처럼 `keepPicks`로 맞춘다. 이 경우 git log는 두 번(1,000개,
  2,000개)이다. Go to Hash가 찾는 중이면 다시 읽은 행에서 이어 찾는다. 위에서 빠진 커밋은 이렇게 알아채지
  못한다(7절).
- **ref 상태는 태그를 짧은 해시로만 든다**(`git-log.js`의 `readRefsState`). 10초 확인과 감시가 깨운
  확인은 이 상태가 지난번과 다를 때만 목록을 다시 읽는다. 브랜치·원격 브랜치·그 밖의 ref는 해시와
  이름을 모두 읽고, 태그는 `%(objectname:short=4)`(그 객체만의 가장 짧은 해시)만 이름 순서로 읽는다.
  ref 32,090개(태그 30,315) 저장소에서 확인 한 번의 출력이 2,193 KB에서 336 KB로 줄고, 패널이 쥐는 상태도
  앱의 엔진에서 2.15 MB에서 0.33 MB다. 서로 다른 객체는 짧은 해시가 같지 않아 태그의 추가·삭제·이동은
  그대로 보인다. 이름만 바뀐 태그는 놓칠 수 있다(7절). 대신 git이 짧은 해시를 고르느라 그 확인이 약 25 ms
  더 걸린다. 메뉴의 편집 사실(`readEditFacts`)은 HEAD·브랜치·원격 브랜치만 보고 태그를 보지 않아, 이
  상태를 열쇠로 쓰는 기억이 약해지지 않는다. Branch 필터의 이름 목록은 `refs/heads`와 `refs/remotes`만
  읽는다.
- 저장소, 브랜치 한정, 필터가 바뀐 첫 화면은 두 번 읽는다. 태그를 뺀 읽기를 먼저 보이고 전체
  읽기로 바꾼다. 태그가 아주 많은 저장소에서 전체 읽기는 느리기 때문이다. 다음 묶음은 전체 읽기
  뒤에만 이어 읽는다.
- **브랜치 한정의 짧은 이름은 브랜치다.** 화면은 한정할 브랜치를 짧은 이름(`main`, `origin/main`)으로
  들고 있고, git은 짧은 이름을 같은 이름의 태그로 먼저 읽는다. 그래서 읽기 직전에 그 이름의 로컬
  브랜치, 없으면 원격 브랜치의 전체 ref 이름으로 바꿔 넘긴다. 태그는 처음부터 전체 이름으로 든다.
- 여러 커밋을 고른 Commit details의 파일 목록에서 범위 안에서 이름이 바뀐 파일은 마지막 이름으로
  한 번만 나오고, 범위 앞의 이름에서 바뀐 것으로 적힌다. Show Diff와 파일 메뉴는 그 파일을 고친
  가장 새 커밋 하나에 대한 것이라, 행의 상태와 옛 이름이 아니라 그 커밋 자신의 변경을 쓴다.
- 필터는 화면에서 거르지 않고 `git log` 인자로 만든다(`git-log-filter.js`의 `filterArgs`). 아직
  읽지 않은 커밋까지 걸러진다. 검색과 User는 git의 확장 정규식이고, 그냥 친 글자는 이스케이프한다.
  Date의 시작은 `--since-as-filter`여서 git 2.37 이상이 필요하다.
- **User 필터의 일치 규칙.** 목록에서 고른 이름은 `--author=^<이름> <`이어서 그 이름과 정확히
  같은 작성자만 건다. 직접 친 글자는 이름과 이메일의 일부로 찾는다. 여러 명을 고르면 그 가운데
  누구의 커밋이든 남는다.
- **대소문자.** git에는 `--grep`과 `--author`가 함께 쓰는 대소문자 스위치가 하나뿐이다. 고른
  이름만 있으면 스위치를 꺼서 대소문자까지 같은 이름만 건다. Match Case를 끈 검색이나 직접 친
  글자가 함께 걸리면 스위치가 켜져 고른 이름도 대소문자를 가리지 않는다.
- **`.mailmap` 이름.** 작성자 목록은 `log --use-mailmap --format=%aN%x00%aE`로 읽고, 필터에도
  `--use-mailmap`을 붙인다. git의 `--author`는 매핑된 이름에 맞추기 때문이다. Commit list,
  Commit details, Push dialog도 매핑된 이름(`%aN`)을 보여 주어 목록과 화면의 이름이 같다.
- 작성자 목록은 팝업을 열 때 읽고, 저장소마다 마지막 목록을 8개 저장소까지 Log panel 사본의
  인스턴스에 둔다.
- **Git console 뒤의 Log panel은 Git panel을 숨겼을 때와 똑같이 동작한다.** stack의 뒤 자식도 사본이
  살아 있고 타이머가 돈다. 그래서 `shown()`은 stack이 보이고 앞의 자식이 Log panel일 때만 참이다
  (`git-panel.js` `logInFront`). 그동안 10초 읽기·감시·다른 화면의 `changed`는 밀렸다는 표시만 남기고,
  폴더를 옮긴 읽기와 도구 줄 VCS widget은 숨었을 때처럼 돈다. 콘솔 뒤만의 약속은 두지 않는다: 숨은 Log
  panel과 다르게 굴면 그 차이마다 새 경계가 생기기 때문이다. 밀린 것이 있으면 타이머
  하나가 1초마다 `layout()`을 보아, 앞으로 돌아오면 곧바로 한 번 읽는다(`lookForFront`). 쓰기 잠금과 보임은
  따로 본다: 콘솔 뒤에서 잠금을 만난 10초 확인도 이 타이머를 건다. 잠금이 그사이 풀리고 `changed`가 오지
  않아도 돌아오면 따라잡는다. 10초 읽기만으로도
  밀림 표시가 생기므로 이 타이머는 숨었거나 콘솔 뒤인 동안 내내 돈다: 1초에 한 번 `layout()` 트리(파일로 약 6 KB)를
  받는 값이고, git 읽기와 다시 그리기는 없다. 돌아온 첫 그림의 `catchUp`만으로는 다음 10초 읽기까지
  기다리는 것을 보았기 때문이다([플랫폼](herdr-mod-platform.md)). 숨김에서 보임으로 올 때 render의 `catchUp`이
  도는지는 확인하지 않아 숨은 동안의 간격도 늘리지 않았다.
  사본은 그대로라 돌아와도 스켈레톤 없이 보던 자리다. 판단은 쓸 때마다 `layout()`을 읽는다: 레이아웃
  파일을 다시 쓴 직후 시작한 사본의 `init`은 바로 전 트리를 받을 수 있다.

### Diff tab

- **여는 흐름.** 파일을 더블클릭하거나 Enter, Show Diff(메뉴와 버튼)를 누르면 `openDiff`(비교 탭과
  Commit details의 비교는 `openFileDiff`)가 창 위에 Diff popup을 연다. 창의 0.8×0.8 dialog이고 modal이
  아니라 바깥 클릭과 Esc에 닫힌다(`diff-popup.js` `popupOverlay`). 누를 때마다 탭이 쌓이지 않고, 대화
  옆에 두고 볼 diff만 pane이나 탭으로 옮기게 하려는 것이다. 머리줄의 Keep Beside는 기준 창 오른쪽에
  `pane.split`으로 같은 화면을 열고, Open in New Tab은 지금까지의 Diff tab을 연 뒤 팝업을 닫는다.
  - **옆에 둔 창의 이름**은 Diff tab처럼 파일 이름이다(위 "창의 이름").
  - **나가는 길은 한 번만.** 팝업 하나는 나가는 길 한 벌(`popupExits`)을 열려 있는 동안 쓰고, 옮기기나
    닫기가 한 번 되면 Keep Beside, Open in New Tab, ×가 모두 더는 아무것도 하지 않는다. 더블클릭으로
    팝업을 연 손은 버튼도 더블클릭하기 쉽고, 팝업은 두 번째 클릭이 올 때 아직 떠 있어 탭이 둘 열리기
    때문이다. 실패해서 팝업이 남은 Keep Beside(기준 창이 닫힘, Herdr의 거절)는 다시 누를 수 있다.
  - **기준 창**은 팝업을 열 때 포커스가 있던 창(패널이 따르던 창, 보통 터미널)이다(`anchorPane`). 누를
    때는 포커스가 팝업이나 다른 곳에 있을 수 있어 열 때 잡는다. 레이아웃 블록의 터미널처럼 포커스된
    창이 없으면 Keep Beside를 그리지 않는다. 누를 때 기준 창이 `panes()`에 없거나 Herdr가 나누기를
    거절하면 알림을 띄우고 팝업은 남긴다. 원격 창은 `panes()`가 주는 머신 접두사 그대로 쓴다: 팝업의
    props는 저장되지 않는다.
  - 팝업만의 props(overlay id, 기준 창 `anchor`, 언어 `lang`)는 옮기는 pane·탭에 넘기지 않는다
    (`movedProps`). 저장되는 props에 언어가 남으면 시스템 언어를 바꾼 뒤에도 그대로이기 때문이다.
  - 대화상자(Restore dialog, Interactive Rebase dialog)에서 연 Diff, Commit details와 Stash 탭의 "새 탭에
    Diff 표시", 병합 커밋의 "상위 항목 변경"(부모마다 하나)은 곧바로 탭으로 연다(`openDiff`의 `tab`).
    dialog 위에 dialog가 뜨는지는 확인하지 않았고, 팝업 여럿이 겹쳐 뜨면 앞의 것을 볼 수 없다.
  - 팝업과 옮긴 pane·탭은 다른 사본이다. 옮긴 쪽은 diff를 다시 읽는다. 옮기는 누름은 같은 mod의 팝업
    사본을 닫으면서 새 사본을 연다. [플랫폼](herdr-mod-platform.md)에는 한 누름이 옛 팝업을 닫고 새
    팝업을 열 때와, 한 명령이 같은 mod의 탭을 닫고 새 탭을 열 때 새 사본이 `init`에서 곧바로 띄운 첫
    읽기가 답을 받지 못한 경우가 있다. 옮기기에서도 그런지는 확인하지 않았지만 같은 꼴이라 같은 틈이
    있을 수 있다고 보고, Diff 화면은 첫 읽기를 타이머(`cx.timer.after(0)`)에서 시작하고 6초
    (`FIRST_LOOK`) 뒤에도 읽은 것이 없으면 한 번 더 읽는다.
  - 팝업 사본은 탭 기록을 하지 않고(`props.overlay`), 닫히면 다른 사본처럼 폴더 감시를 멈추고(`close`)
    쥔 데이터를 놓는다(`main.js` `close`의 `letGo`).
    `letGo`는 한 번뿐이라, 닫힌 사본은 새로 읽지 않고 닫힌 뒤 도착한 읽기 결과도 버린다: `load`의
    맨 앞과 `await` 바로 뒤의 `closed` 확인. `load`를 덮어쓴 `FileDiff`(compare-diff)도 같고,
    `diff-popup.test.mjs`가 두 `load`의 소스로 확인한다. 팝업은 열리자마자 키보드를 받아 ↑ ↓, PageUp
    PageDown, Home End가 탭에서처럼 움직인다.
- **이름이 바뀐 파일.** Commit details는 이름 변경을 감지해(`diff-tree -M`) 옛 경로를 Diff tab에
  넘긴다. Diff tab은 경로로 묻지 않고 두 파일 자체를 비교한다
  (`git diff <부모>:<옛 경로> <커밋>:<경로>`). git이 둘을 다시 짝짓는지에 기대지 않으려는
  것이다. 부모에 그 경로가 없으면 보통의 커밋 파일처럼 읽는다. 이름만 바뀐 파일은 줄이 없다.
- **작업 파일은 파일을 따라간다.** 다시 읽는 때는 넷이다: 저장소 루트의 폴더 감시가 이 diff를
  바꿀 수 있는 변경을 알릴 때(이 컴퓨터만), 10초마다, 다른 사본이 git 쓰기를 알릴 때, Refresh.
  커밋의 diff는 바뀌지 않으므로 한 번만 읽는다.
- **어떤 변경이 이 diff를 바꾸는가**는 `git-diff.js`의 `touchesDiff`가 정한다. 그 파일, 그 위의
  폴더, 그 이름 아래의 경로(폴더가 그 자리를 차지함), 루트의 `.git` 아래(`objects` 제외. HEAD나
  브랜치가 움직였다)다. 루트 아래로 볼 수 없는 경로는 변경으로 친다. 감시가 "모두 다시 읽으라"는
  뜻으로 루트를 보내고, 다르게 적힌 경로는 판단할 수 없기 때문이다.
- **가려진 탭은 읽지 않는다.** 사본은 다른 탭 뒤에서도 살아 있고 타이머와 감시도 계속 돈다.
  그래서 감시와 타이머는 "마지막으로 읽은 뒤 그려진 탭"만 다시 읽는다. 읽기는 언제나 다시
  그리기로 끝나므로 화면에 있는 탭은 다음에도 읽고, 가려진 탭은 표시만 해 두었다가 다시 보일
  때 한 번 읽는다.
- **구문 색은 이 mod가 직접 칠한다** (`diff-syntax.js`). Herdr 편집기는 줄 배경을 칠할 수 없어
  Diff 화면이 쓰지 않으므로, 편집기의 구문 색도 쓸 수 없다. 언어는 File tab의 편집기처럼
  `editorLanguage`로 고르고, 주석 기호·블록 주석·문자열 구분자·키워드 집합 같은 언어 가족 표
  하나로 여러 언어를 덮는다. 편집기 문법을 빌려 쓰지만 낱말이나 주석이 다른 언어(Swift, Protocol
  Buffers, Zig, PowerShell, Julia, HCL, TOML)는 확장자로 제 가족을 고른다. 빌려 준 언어의 변수
  이름이 키워드색이 되지 않게 하려는 것이다. HTML 계열(`.html`, `.vue`, `.svelte`, `.astro`)의
  `<script>`·`<style>` 본문은 태그의 `lang`·`type`에 따라 JS·JSON·CSS 가족으로 읽고, 그 가족과
  상태를 쪽 상태에 함께 담아 줄을 넘긴다. SVG도 같다. XML(`.xml` 등)에서는 `<script>`·`<style>`도
  여느 요소다(Android `styles.xml`의 `<style name="…">`). 표에 없는 언어는 단색이다. 색 이름은 File tab의 편집기와 같다(키워드
  `ansi5`, 문자열 `ansi2`, 주석 `dim`, 함수 `ansi4`, 타입 `ansi3`, 숫자 `ansi1`, 상수 `ansi6`).
  정규식 대신 글자를 하나씩 읽고 낱말은 집합에서 찾는다. 앱 엔진은 캡처가 255개를 넘는
  정규식을 거부하고, 긴 대안 정규식은 느리다.
- **옛 쪽과 새 쪽을 따로 읽는다.** 여러 줄 주석과 문자열은 hunk 안에서 옛 쪽(문맥과 삭제 줄)과
  새 쪽(문맥과 추가 줄)에 따로 이어진다. 삭제한 `/*`가 추가한 줄을 주석으로 칠하지 않게 하려는
  것이다. 두 쪽이 다르게 열려 있으면 문맥 줄은 새 쪽 색으로 그린다. hunk마다 처음부터 다시 읽고,
  git의 `\ No newline` 줄은 건너뛴다. 4,000자가 넘는 줄은 단색이고 그 쪽의 상태를 바꾸지 않는다.
- **색은 render 밖에서 나눠 칠한다.** render는 50 ms쯤에서 끊기므로, 읽은 뒤 타이머 차례마다
  8,000자쯤씩 칠한다(`paintSome`, `later.js` `oneTimer`). 앱 엔진에서 가장 큰 diff(5,000줄,
  40만 자)는 다 칠하는 데 70~200 ms, 한 차례가 보통 1~3 ms다. 아직 칠하지 않은 줄은 단색으로
  그리고, 보이는 줄이 칠해지면 다시 그린다. 다시 읽은 줄이 그대로면 색도 그대로 둔다(작업 파일은
  10초마다 읽는다). `diff-syntax.test.mjs`가 조각마다 읽은 글자가 예산 안인지(마지막 줄 하나만큼까지,
  두 쪽이 다르게 읽는 문맥 줄은 읽은 횟수만큼) 5,000과 기본 예산(`SLICE`)으로 세어 보고, 가장 큰 diff가 30조각보다 많이 나뉘는지 본다. 가장 큰
  diff는 테스트가 만든 코드(`codeSample`)로 짜서 다른 파일을 고쳐도 바뀌지 않는다. 여러 줄 doc 주석과
  템플릿 문자열이 있어 두 쪽이 다르게 읽는 문맥 줄이 많고, 테스트는 그런 줄이 열에 하나보다 많은지도 본다:
  적으면 그 줄을 덜 세는 예산 계산이 걸리지 않는다. 시간은
  `node --jitless`로 콘솔의 소프트 랩과 같이 잰다: 다섯 바퀴의 가장 빠른 빈 반복과 가장 빠른 중앙값 조각을
  견주고, 목표 1/20 대신 1/10까지 둔다.
- **한 줄은 색 종류마다 텍스트 하나로 겹쳐 그린다** (`diff-syntax.js` `layers`). gpui-kit에는 한
  텍스트 안에서 글자 범위마다 색을 주는 방법이 없다(TextView의 `highlight_range`는 Markdown의
  배경뿐). 색 조각마다 텍스트 요소를 나란히 두면 조각 경계마다 약 0.65 px씩
  오른쪽으로 밀린다(조각 60개 줄은 끝에서 4~5칸, [플랫폼](herdr-mod-platform.md)). 요소 너비가
  픽셀 단위로 올림되는 것으로 보이나 소스로 확인하지 않았다. 그래서 보이는 칸(`left`부터
  `columns + 8`)을 그 줄에 나온 색 종류마다 텍스트 하나로 만들고, 다른 종류의 글자는 공백으로
  바꿔 모두 같은 자리에서 겹친다(첫 층만 흐름 안, 나머지는 `absolute`). 층마다 단색 줄처럼 한
  run이라 글자가 단색 줄과 같은 칸에 오고, 요소는 조각 수(수십)가 아니라 종류 수(최대 8)다.
  합자(`===`, `=>`)는 한 종류 안이라 그대로 이어진다. 앱 엔진에서 보이는 45행(240칸)을 만드는
  데 조각 5~7개 줄은 1~2 ms로 조각을 나란히 둘 때와 같고, 조각 65개 줄은 4~5 ms다(나란히 9~12 ms).
- **공백과 너비가 같다고 아는 글자는 출력 가능한 ASCII뿐이다.** 한글·한자·이모지는 더 넓고 결합
  문자는 너비가 없어서, 공백으로 바꾸면 그 뒤 칸이 틀어진다. 보이는 칸에서 그런 글자가 처음 나오는
  조각이 보이는 마지막 조각이면(줄 끝의 한글 주석이나 문자열, 한 줄 전체가 주석인 줄) 층으로
  그린다. 다른 층은 그 글자 앞에서 끝나기 때문이다. 뒤에 다른 색 조각이 오면(`t("저장");`의
  `);`) 조각을 나란히 그린다. 그런 글자가 가로 스크롤로 보이는 칸 밖에 있으면 층으로 그린다.
  그런 글자는 정규식 하나로 찾는다. `layers`는 그릴 때마다 보이는 행마다 돌고, 앱 엔진에서
  정규식이 글자마다 도는 반복보다 몇 배 빠르다.
- **색은 조각마다 숫자 하나(시작 칸과 종류)인 평범한 배열이다.** 조각 앞의 공백은 뒤 조각에 붙여,
  공백으로 끝나는 조각은 줄 끝에만 있다. 닫힐 때 `letGo`가 비운다(typed array는 비우지 않는다).

### Files panel

- **폴더는 펼칠 때 읽는다.** 뿌리와 펼친 폴더만 `sh`(Windows의 이 컴퓨터는 PowerShell)로 읽고,
  폴더당 500개, 전체 5,000개까지 둔다. 아주 큰 폴더도 한도에서 읽기를 멈추므로, 잘릴 때 남는
  항목은 정렬 전 읽은 순서다. 폴더를 닫으면 그 아래 읽은 것을 버려 전체 한도의 자리를 돌려준다.
  `.git`은 보이지 않는다.
- **펼쳤지만 아직 읽지 못한 폴더 아래에는 "로드 중" 줄이 있다.** 판단은 순수 모듈
  (`visibleRows`)이 한다: 열렸고 항목이 아직 없고 읽기에 실패하지 않은 폴더. 키보드는 그 줄을
  건너뛴다. 읽기에 실패하거나 사라진 폴더는 아래가 비고 오류는 오류 띠에 보인다. 실패한 폴더에
  "로드 중"이 남으면 끝나지 않는 읽기처럼 보이기 때문이다.
- **권한이 없어 읽을 수 없는 폴더는 오류다.** `sh`의 목록은 권한이 없어도 항목 0개로 성공하므로,
  읽기 전에 읽기(`-r`)와 들어가기(`-x`) 권한을 보고 아니면 따로 알린다. 뿌리면 안내 자리에,
  펼친 폴더면 오류 띠에 "<폴더> 폴더를 읽을 권한이 없습니다"가 보인다. 문구는 그릴 때 짓는다
  (데이터 모듈은 언어를 모른다). PowerShell 쪽은 따로 가리지 않고 그 오류 글을 보인다.
- **닫은 폴더 읽기 오류는 그 오류가 이어지는 동안 다시 띄우지 않는다.** 새로고침은 실패한 폴더를
  모두 모으고, 순수 모듈(`stripFailure`)이 손으로 닫지 않은 첫 실패를 고른다. 같은 폴더의 같은
  오류만 닫힌 채로 남고, 다른 폴더나 바뀐 오류, 한 번 사라졌다 돌아온 오류는 다시 뜬다. 권한 없는
  폴더를 펼쳐 둔 채 띠를 닫아도 10초마다 다시 뜨지 않게 하려는 것이다. 폴더를 눌러 펼칠 때의 오류는
  닫은 적이 있어도 보이고(누른 사람이 물은 것이다), 그 오류는 닫힌 목록에서 빠져(`pressFailure`)
  다시 닫을 때까지 다음 새로고침에도 남는다.
- **새로고침은 그동안 펼친 폴더의 읽기를 덮지 않는다.** 화면은 폴더별 읽기 결과 하나를 들고,
  새로고침은 마지막 기다림 뒤 곧바로 자기 결과에 그사이 펼쳐 읽은 폴더를 합쳐 갈아 끼운다
  (`keepPressed`). 새로고침이 git 표시를 기다리는 사이 끝난 펼침이 덮이면 펼친 폴더가 다음
  새로고침까지 빈 채로 보이기 때문이다. 잘림 표시도 폴더별 결과에서 다시 만든다. 단, 위의 폴더
  하나라도 읽기가 실패(권한, 사라짐)한 폴더의 결과는 옛 것이든 그사이 펼친 것이든 남기지 않는다.
  갈아 끼운 뒤에 끝난 펼침도 쓰기 전에 위의 폴더가 모두 읽혀 있는지 보고 아니면 버린다(`pressLands`).
  보이지 않는 폴더가 잘림 안내를 남기거나 다른 폴더의 몫을 줄이지 않게 하려는 것이다.
- **git 표시는 한 번의 `status`로 읽는다**(`--ignored=matching --untracked-files=normal`). 무시된
  폴더와 추적하지 않는 폴더가 한 줄로 와서 출력이 바뀐 파일 수 정도로 작다. 그 아래 경로의 표시는
  `files-tree.js`의 `markLookup`이 가장 가까운 조상 폴더로 정한다. 폴더의 점은 아래에 바뀐
  파일(삭제 포함, 무시 제외)이 있다는 뜻이다. 뿌리가 추적하지 않는 폴더나 무시된 폴더 안이면
  git은 그 폴더 한 줄만 내므로, 그 표시를 뿌리 자체의 표시(키 `""`)로 두고 안의 모든 경로가
  마지막 기본값으로 받는다. 더 가까운 표시가 있으면 그것이 이긴다.
- **git 읽기 실패는 보이지 않는다.** 지난 표시를 그대로 둔다. git의 오류는 Commit panel이
  보이고, git이 없는 머신에서 10초마다 오류가 뜨지 않게 하기 위해서다. 폴더 읽기 실패만 보인다.
- **읽기는 `.git` 아래를 고치지 않는다**(`READ`). 감시가 자기 읽기에 다시 깨지 않게 하기
  위해서다. 감시(이 컴퓨터만)와 10초 타이머로 다시 읽고, 패널이 가려진 동안에도 읽는다. peek 밑에서만
  미뤘다가 닫힌 뒤 한 번 읽는다(위 "패널이 따르는 저장소").
- **찾기 목록은 찾기를 시작할 때 읽는다**(찾는 중 폴더가 바뀌면 다시). 찾는 동안 새로고침(감시,
  10초 타이머)이 오면 마지막 목록이 들어온 지 10초가 지났을 때만 다시 읽고, 새 목록이 올 때까지
  옛 결과를 그대로 보인다. 다시 읽기가 실패하면 옛 목록을 둔다. 저장소 밖의 20,000개 훑기를 감시
  이벤트마다 돌리지 않고, 결과가 "로드 중"으로 깜박이지 않게 하려는 것이다.
- 저장소 안은 추적 파일(`ls-files --cached`)과 새 파일(`ls-files --others --exclude-standard`)을
  따로 읽어 이어 붙이고, 디스크에서 지운 것과 서브모듈을 뺀다. 서브모듈은 `.gitmodules`가 이름한
  경로만 `ls-files --stage`로 찾아 모드 `160000`인 것이다. 색인 전체의 모드를 읽으면 경로마다 약
  50바이트가 더 붙어 큰 저장소에서 출력 한도에 일찍 닿기 때문이다. `.gitmodules`가 이름하지 않은
  gitlink(`.gitmodules` 없이 더한 중첩 저장소, 깨졌거나 작업 트리에서 지워진 `.gitmodules`)는
  걸러지지 않고 파일처럼 나온다.
  저장소 밖은 폴더를 직접 훑는다(`.git` 제외, 폴더 링크를 따라가지 않음). 어느 쪽이든 20,000개에서
  자르고 잘렸다고 알린다. 저장소 안에서는 추적 파일(경로순)이 먼저 남고 새 파일은 그 뒤다.
  `.gitignore`에 빠진 생성 폴더가 새 파일 수만 개를 내도 추적 파일이 밀려나지 않게 하려는 것이다
  (`--cached --others`를 한 번에 읽으면 git이 새 파일을 먼저 낸다). 순위는 경로의
  일부를 대소문자 없이 찾고, 파일 이름에 든 것이 먼저, 각각 경로순, 200개까지다.
- **파일을 누르면 패널 밖에서 연다.** 누름은 File popup, Cmd 누름은 포커스된 pane 옆의 File tab이고
  (`files-tree.js` `pressOf`), 트리는 그대로 남는다. 패널 안에 편집기를 두지 않아 패널이 사는 동안 쥔
  편집기가 없다. 옆에 여는 키는 macOS가 Cmd(`modifiers.platform`), Windows·Linux가 Ctrl(`control`)이다:
  그곳의 `platform`은 Windows 키·Super 키라 누름에 쓰지 않는다. 저장 키도 같은 규칙이다(`cmd-s`,
  `ctrl-s`: `file-edit.js` `saveKey`). 두 번 누름의 두 번째 누름(`click_count` 2)은 이 패널의 팝업이
  열려 있을 때만 버린다: 첫 누름이 연 팝업을 다시 열거나 바깥 누름으로 닫지 않게 하려는 것이다. 첫 누름이
  팝업을 닫기만 했으면 두 번째 누름이 연다. 팝업이 닫혔는지는 팝업이 `close`에서 공유 값
  `git-tools.file-popup-closed`(overlay id, Esc로 닫혔는지, 시각)로 알리고, 패널은 연 팝업의 id(`openOverlay`의
  답)와 맞춰 본다. mod에는 열린 overlay를 묻는 API가 없다. 버스가 아니라 따로 둔 값인 것은 팝업이 파일을
  볼 때마다 닫혀서, 버스가 화면마다 남기는 마지막 몇 개를 밀어내지 않게 하려는 것이다. 공유 값이 바뀌면 모든
  mod가 다시 그려지므로([문서]) 패널은 render에서 보고 타이머에서 받으며, 누름 때에도 한 번 더 본다. 찾기 칸의
  Enter로 연 팝업을 Esc로 닫으면(`takeEscape`) 찾기 칸이 키보드를 다시 받는다. 찾기 칸의 Enter는 칸의 submit과 패널의 키로 두 번
  올 수 있어, 같은 파일을 400 ms 안에 다시 열지 않는다(`TWICE`). 포커스된 pane이 없으면 Cmd 누름은
  File popup을 열고, 그 팝업에는 옆에 두기가 없다(Diff popup과 같은 규칙). 메뉴의 옆에 열기도 그때는 없다.
- **File tab 편집기의 구문 색은 파일 이름으로 고른다** (`editor-language.js`의 `editorLanguage`). Herdr 편집기는
  syntect 기본 문법 묶음만 갖고 있고, 언어 이름을 그 문법들의 확장자로 찾는다. 묶음에 없는 흔한
  형식은 가장 가까운 문법을 빌린다: HCL(`.tf`, `.hcl`)·Elixir·Julia·CoffeeScript는 Ruby,
  `.env`·Dockerfile·ignore 파일·CMake·PowerShell·GraphQL·`.conf`는 셸, INI·`.gitconfig`·
  `.editorconfig`는 Java Properties, TOML은 YAML, Kotlin은 Scala, Swift·Protocol Buffers는 Go,
  Dart는 Java, Zig는 Rust, F#은 OCaml, Elm은 Haskell, 셰이더는 C, SCSS·LESS는 CSS, 템플릿
  (Astro, Handlebars, Jinja 등)은 HTML, Starlark(Bazel)는 Python. 빌린 문법은 주석·문자열·숫자를
  맞게 칠하고, 키워드는 두 언어가 같은 것만 칠한다. 이름으로 정하는 파일(`Makefile`,
  `Gemfile`, `Dockerfile`, `.bashrc`, `BUILD.bazel` 등)은 확장자보다 먼저 본다.
- **Show Diff**는 git 표시가 있는 파일에만 있고(메뉴와 File popup 머리줄), Commit panel의 작업
  파일과 같은 Diff tab(HEAD → 작업 트리)을 연다(`files-tree.js` `diffTarget`, 표시의 글자는 `LETTER` 한
  곳). File popup은 파일을 다시 읽을 때마다 그 파일의 표시도 `git status -- <path>`로 다시 읽어(`files-data.js`
  `readMark`) Show Diff를 붙이고 뗀다. 폴더 감시는 저장소의 `.git` 아래 변경에도 깬다(커밋은 작업 파일을
  건드리지 않는다). Reveal in Finder는 macOS 창이고 space가 이 컴퓨터일 때만 있다(`open -R`).
- 키보드는 줄이나 찾기 칸을 누른 뒤에 받는다. mod가 `focusable`이 아니어서 Herdr가 키보드를
  넘겨주지 않기 때문이다.

### File popup과 File tab

- **File popup은 편집기를 쓰지 않는다.** 파일을 누를 때마다 열고 닫는 화면이라, `EditorState`를
  쓰면 놓은 편집기가 쥐던 메모리가 모든 mod가 함께 쓰는 힙(256 MB)으로 돌아오지 않을 수 있다
  ([플랫폼](herdr-mod-platform.md)). 그래서 Diff 화면처럼 줄을 요소로 그린다(`code-rows.js`: 줄 번호,
  `diff-syntax.js`의 구문 색을 타이머 차례마다 조금씩, `WindowedList`로 보이는 줄만). 줄 하나가 객체
  하나라 20,000줄과 400,000자에서 자르고 띠로 알린다(1 MiB 안에도 빈 줄 백만 개가 들어간다).
  글을 고를 수 없는 것은 그 값이다.
- **편집기는 옮긴 자리에만, 사본마다 하나다.** File tab이 파일을 읽으면 `EditorState` 하나를 만들고,
  디스크의 변경은 같은 편집기에 넣는다. 닫을 때(`close`) 놓는다.
- **디스크의 변경은 바뀐 토막만 바꿔 넣는다**(`file-edit.js` `reloadEdit`). `set_value`는 커서를 처음에, 보기를 맨
  위로 돌린다([소스]). 그래서 앞뒤로 같은 곳을 뺀 토막을 `set_selected_range`로 고르고 `replace`로 바꾼 뒤,
  커서를 변경에 맞춰 옮긴 자리에 둔다. 고르기는 그 시작이 보일 만큼만 보기를 움직이므로, 처음 다른 곳이 커서
  뒤면 토막을 커서에서 시작한다. 토막의 끝은 줄 경계라 `\r\n`이나 글자의 가운데에 걸리지 않고, 편집기가 고르기를
  글자 단위로 넓혀 결과가 다르면 `set_value`로 넣는다. 커서가 보기 안에 있으면 보기도 그대로다. 커서가 보기
  밖이면(휠로만 내려간 경우) 커서까지 스크롤된다: 편집기에는 보기 자리를 읽거나 정하는 API가 없다. 바꿔 넣기는
  편집처럼 되돌리기 한 번이 된다.
- **커서는 줄 단위 diff로 제 줄을 따라간다**(`file-edit.js` `carried`). 포매터나 checkout은 커서 위아래를 한 번에
  바꾼다. 커서 줄의 글이 남아 있으면 그 글의 같은 칸에, 그 줄이 바뀌었으면 바뀐 줄의 같은 칸에, 없어졌으면 다음 줄
  처음에 둔다. 앞뒤로 같은 글자만 보면 줄을 가르지 못한다: 커서 줄 아래에 더한 줄이 커서 줄과 같은 글자로 끝나면 같은
  곳이 그 줄까지 이어져 보인다. diff는 Myers로, 바뀐 첫 줄과 끝 줄 사이만 읽고 그 안에서도 위아래로 같은 줄은 뺀다.
  읽고 비교한 줄이 80,000을 넘으면 멈추고 글자 규칙(바뀐 토막 안의 같은 줄 번호와 칸)으로 간다. 앱 엔진에서 한
  번에 약 0.5 µs라 멈추기까지 약 40 ms다. 흔한 변경(맨 위 한 줄과 아래 한 줄)은 368,000자 글에서 약 5 ms였다.
- **토막은 하나로 바꾼다.** `replace`는 부를 때마다 되돌리기 한 번이고 묶는 API가 없다. 맨 위에서 바뀌어 토막이
  보기 위에서 시작해도, 같은 프레임에 커서를 보기 안 자리에 두면 보기는 그대로였다([관측: 화면]). 그래서 여러 토막으로
  나눌 까닭이 없다. 편집할 수 없는 글로
  바뀔 때(이진, 너무 긴 글)만 편집기를 놓고 다시 만든다.
- **잘린 글은 어떤 길로도 저장하지 않는다.** File tab은 통째로 읽은 글(1 MiB 이하), NUL이 없고 U+FFFD가
  없으며 400,000자(`EDIT_CHARS`) 이하인 글만 편집한다(`file-edit.js` `readOf`). U+FFFD는 UTF-8이 아닌
  바이트가 그 표시로 읽힌 것과 파일에 원래 든 표시를 가를 수 없어 둘 다 읽기 전용이다. 400,000자를 넘는
  글은 File popup의 줄로 보인다.
- **저장은 읽은 글 위에만 쓴다.** 저장은 편집을 시작한 디스크의 글(`base`)을 기대값으로 넘긴다. 이
  컴퓨터는 `writeTextFile(path, text, expected)`가 비교와 쓰기를 한 번에 하고, 다르면 거절한다. 거절이면
  다시 읽어 디스크가 정말 바뀌었는지(충돌), 그대로인데 못 쓴 것인지(권한 등 실패)를 가린다
  (`file-write.js` `writeFile`). 충돌이면 쓰지 않고 덮어쓰기(지금 디스크의 글을 기대값으로 다시 저장)와
  디스크에서 다시 읽기(편집을 버림) 가운데 고르게 한다. 편집이 없을 때 디스크가 바뀌면 그냥 불러온다.
  자동 저장은 없다: cmd+S와 저장 단추뿐이다.
- **Herdr의 쓰기는 파일을 바꿔 놓는다**([소스 0.1.20]): 옆에 임시 파일을 만들어 대상의 권한을 입히고 쓴 뒤
  이름을 바꿔 덮는다. 그래서 파일의 쓰기 권한은 막지 못하고(444 파일도 바뀐다), inode·하드 링크·소유자·확장
  속성이 이어지지 않으며, 쓸 수 없는 폴더에서는 임시 파일 만들기가 `Permission denied`로 실패한다. 이
  컴퓨터의 저장도 먼저 `sh`의 `test -w`로 보고 쓸 수 없으면 권한 실패로 멈춘다(`sh`를 못 띄우면 Herdr에
  맡긴다). 실패는 모두 doc의 `failure`로 가서 머리줄 바로 아래 띠로 보인다: pane 맨 아래의 띠는 높은 pane에서
  눈에 띄지 않는다. 좁은 pane에서는 머리줄의 표시가 줄어들어 저장 단추가 남는다.
- **저장은 파일의 줄 끝을 지킨다.** 편집기는 받은 `\r\n`, 홀로 선 `\r`, 마지막 줄 끝, BOM을 그대로
  둔다([실험], [플랫폼](herdr-mod-platform.md)). 다만 `\r\n` 파일에서 Enter가 무엇을 넣는지는 보지
  못했으므로, 저장 때 파일의 줄 끝으로 맞춘다(`keepLineEnds`): 모두 `\r\n`인 파일은 `\r\n`, 모두
  `\n`인 파일은 `\n`, 섞인 파일과 한 줄 파일은 편집한 그대로. 저장한 글과 편집기의 글이 줄 끝만 다를
  수 있어 doc은 둘을 함께 든다(`base`, `raw`): 저장 뒤 편집기 글이 그대로면 저장 안 됨 표시가 없다.
- **다른 머신의 저장은 `hc file write --on`으로 한다.** `writeTextFile`에는 `on`이 없다. 그래서 그곳에서
  다시 읽어 비교하고, 쓸 수 없는 파일이면 먼저 멈추고(`hc`는 쓸 수 없는 파일도 바꿔 놓는다), 글을 앱 홈
  `git-tools/remote-saves/`(700)의 사본으로 쓴 뒤 `sh -c '… "$hc" file write --on "$1" "$2" < "$3"; … rm -f "$3"'`로
  넘긴다. `exec`에는 stdin이 없고 그만큼 긴 인자는 거절되기 때문이다. 사본은 `hc`를 돌린 그 `sh`가 지우므로,
  `sh`가 시작한 뒤에는 탭을 닫아도 쓰기와 지우기가 끝난다(닫힌 사본은 다음 await 뒤를 돌지 않는다). 그 전에
  닫혀 남은 것과 멈춰서 남은 것은 다음 원격 저장이 10분 뒤에 지운다. 쓰기를 패널에 맡기지 않는 것은, 버스
  값은 작아야 하고(공유 상태와 함께 저장된다) 글은 400,000자까지이며, Files panel은 요청을 받지 않고 숨으면
  그려지지 않기 때문이다. 원격 읽기는 어떤 실패든 null로 답한다([소스 0.1.20]: `test -f`가 아니면 null).
  그래서 그곳의 상태는 `sh` 한 번(`file-write.js` `STATE`: 없음·읽을 수 없음·쓸 수 없음)으로 따로 본다.
  기대값이 null(지워진 파일의 다시 저장)이어도 파일이 정말 없을 때만 쓰고, 있는데 못 읽으면 읽을 수 없음
  실패로 멈춘다. 읽고 쓰는 사이에 그곳에서 바뀐 것은 보지 못한다.
  Windows 창에서는 넘길 `sh`가 없고, `sh`가 없는 머신(Windows)은 읽기도 쓰기도 못하므로 읽기 전용이다
  (`saveLock`).
- **줄을 이어 연다.** File popup의 옮김은 맨 위에 보이던 줄을 `line`으로 넘기고, File tab은 그 줄 처음에
  커서를 두고(`lineStart`, 글 끝을 넘지 않게: 넘으면 편집기가 던진다) 편집기에 키보드를 준다. 편집기에는
  스크롤 API가 없어 커서로 대신한다. 편집기는 커서가 보일 만큼만 스크롤하므로, 처음에는 커서를 글 끝에 두고
  첫 그림 50 ms 뒤(`AIM`) 그 줄로 올린다: 그러면 그 줄이 편집기 맨 위에 온다([미확인]). 키보드는 방금 연
  사본만, 처음 만든 본문만 받는다(`at`이 10초 안, `file-edit.js` `keyboardOf`): Herdr가 다시 시작하며
  다시 만든 탭이 키보드를 빼앗지 않게 하려는 것이다. 나중에 다시 만든 본문(400,000자를 넘게 된 글, 알림이
  사라짐)은 그 전 본문이 키보드를 쥐었을 때만 받는다.
- **다시 읽기가 실패하면 옛 글을 두지 않는다**(`file-edit.js` `readStep`). 편집이 없으면 알림(1 MiB 넘음,
  읽을 수 없음)이 본문을 대신하고, 편집이 있으면 편집을 두고 머리줄에 디스크를 읽을 수 없다고 적는다. 첫
  읽기가 파일 없음이면 바로 `This file is no longer available`이다. 머리줄 표시는 디스크에서 삭제됨, 읽을 수
  없음, 저장 안 됨을 함께 보인다(`headerMarks`).
- **닫으면 큰 값을 비운다.** `letGo`는 닫힌 화면의 필드를 한 단계만 비우므로, File tab은 `close`에서 doc(충돌의
  디스크 글이 그 안에 있다)과 보인 글을 직접 비운다. File popup의 줄(`CodeRows`)은 화면을 `host`로 가져 함께
  비워진다.
- **첫 읽기는 타이머에서 하고 6초 뒤 한 번 더 본다**(`FIRST_LOOK`). File tab은 팝업이 닫히는 그 누름에
  열리는 일이 많고, 그런 사본이 첫 순간에 시작한 읽기는 답을 잃은 적이 있다([플랫폼](herdr-mod-platform.md)).
- **닫기를 막을 수 없다.** Herdr의 mod에는 탭이나 pane이 닫히는 것을 묻거나 막을 길이 없다([문서]). 저장
  안 된 편집은 탭을 닫거나 레이아웃을 바꾸면 사라진다(README의 알려진 한계).

### Icon theme

- 출처는 Atom Material Icons(`AtomMaterialUI/iconGenerator`, MIT)의 커밋
  `90e051eecb393c6380be18a1941c3096170c15d6`이다. 라이선스 전문과 출처는
  `mods/git-tools/icons/theme/` 폴더의 `LICENSE`와 `NOTICE.md`에 있다.
- **고르는 규칙.** 이름 **전체**에 맞는 규칙 가운데 우선순위 숫자가 가장 큰 것이 이기고, 같으면
  원본에서 먼저 나온 규칙이 이긴다. `/`가 든 규칙은 저장소 기준 경로에 맞춘다. `ANGULAR` 묶음은
  뺀다. 맞는 규칙이 없으면 기본 `file`·`folder` 아이콘이다. 예: `package.json`은 JSON(1)보다
  NPM(100).
- **생성물.** `tools/gen-icon-theme.mjs`가 고정 커밋의 압축을 푼 폴더를 받아 `icons/theme/`과
  `icon-theme-data.js`를 만든다. 내려받지 않고, 규칙 파일 둘의 SHA-256이 다르면 거부하며, 같은
  입력에는 같은 바이트를 쓴다. 생성물은 커밋하고 손으로 고치지 않는다. 잘못 그려지는 아이콘은
  `icon-theme.js`의 `DEFAULT_EXCLUDE`에 그 규칙의 이름을 넣어 기본 아이콘으로 돌린다. 지금은
  `Zeit Now Ignore` 하나다. 거의 검은 아이콘인데 어두운 배경용 변형이 없다.
- **원본 패턴 고침.** 원본에는 규칙이 스스로 적은 이름(`fileNames`, `folderNames`)을 놓치는 패턴이
  있다. 패턴이 틀린 것(빠진 `?`·`.`·`|`, 대소문자, 확장자, 오타)은 `tools/icon-pattern-fixes.mjs`의
  `PATTERN_FIXES`에 원본 패턴, 고친 패턴, 놓친 이름, 이유를 한 항목으로 두고 생성기가 바꿔 쓴다. 지금
  파일 규칙 34개와 폴더 규칙 8개다. 고친 패턴은 원본이 잡던 이름을 모두 잡고 놓친 이름을 더한다.
  이름 쪽이 틀린 것(오타, 그 도구가 읽지 않는 이름, 다른 규칙이 맡는 이름, 다른 파일과 가를 수 없는
  이름)은 놓친 채로 두고, 그런 이름만 놓친 규칙은 원본 패턴 그대로다.
  예를 들어 ESLint Config가 적은 `eslint.config.json`은 ESLint가 읽지 않는 이름이라 JSON 아이콘이다.
  다른 규칙이 맡는 이름은 고친 패턴도 비켜 간다. OpenOffice는 `fodt`만 더하고 `odt`는 Word 규칙에,
  Automator는 `_workflows`를 Tasks 규칙에 남긴다. 그 이름의 규칙이 원본에 꼭 하나가 아니거나, 원본
  패턴이 표에 적은 것과 다르거나, 항목의 kind가 `file`·`folder`가 아니거나, 고친 규칙이 빠지면(아이콘
  없음 등) 생성기가 멈춘다. 바꾼 규칙은 `NOTICE.md`에 두 패턴과 이유로 적힌다.
  `gen-icon-theme.test.mjs`는 항목마다 고친 패턴이 놓친 이름을 모두 잡고 원본은 하나도 못 잡는지
  늘 보고, 원본 폴더가 있으면 원본 규칙들이 적은 이름 전부에서 고친 패턴이 넓히기만 하는지 본다.
  두 검사 모두 패턴마다 mod가 주는 입력을 쓴다: `/`가 든 패턴에는 `/`로 시작하는 경로, 나머지에는
  파일 이름이다.
  - Svelte: 원본 `.*\.svelte(-kit)(\.[cm]?[jt]s)?`는 `-kit`을 요구해 `.svelte`를 잡지 못한다. 고친
    패턴의 `(-kit)?`로 `x.svelte.ts`, `x.svelte.js`도 Svelte 아이콘이다. 테스트 폴더의
    `.svelte.ts`·`.svelte.js`도 Svelte(100)가 Test 폴더 규칙(50·51)보다 앞선다.
  - Test Java·Test Kotlin·Tmux의 원본 패턴은 앞에 `.*`가 없어, 이름 전체에 맞추면 `test.java`·`tmux.conf`
    같은 짧은 이름만 잡는다. Tmux는 앞에 `.*`를 붙인다. Test Java는 `(.*Test|[tT]est)\.java$`(Test Kotlin도
    같은 꼴)로 `Test`로 끝나는 이름만 더해 `MyTest.java`·`myTest.java`를 잡는다. 규칙이 적은 소문자
    `mytest.java`는 `Latest.java`·`Contest.java` 같은 평범한 클래스와 가를 수 없어 놓친 채로 둔다.
    테스트 폴더의 `FooTest.java`도 Test Java(100)가 Test Java Folder(50)보다 앞선다.
  - RSpec Files: 원본 `rspec/.*\.rbs?$`는 `/`가 있어 `/`로 시작하는 경로에 맞추는데, `rspec/` 앞에
    `.*/`가 없어 어떤 경로에도 맞지 않는다. 고친 `.*/rspec/.*\.rbs?$`로 `rspec` 폴더 안의 `.rb`·`.rbs`가
    RSpec Files(50) 아이콘이고, 그 안의 `*_spec.rb`는 Test Ruby(100)다.
- **조회 힌트.** 생성기가 규칙의 패턴을 읽어 규칙마다 `names`(맞을 수 있는 이름 전부),
  `exts`(끝 확장자), `sure`, `needles`, `path`, `rank`를 싣는다. mod는 패턴을 해석하지 않고
  규칙을 이름과 확장자 아래에 순위대로 꽂아 둘 뿐이다. 조회는 그 이름과 끝 확장자 아래의 규칙과
  힌트 없는 규칙만, 순위대로, 필요할 때 만든 정규식으로 시험한다. 결과는 이름마다 기억한다.
- **변형.** 열린 폴더는 `foldersOpen/`의 아이콘이다(`plastic`은 닫힌 것뿐이다). `_dark` 변형이
  있는 파일 아이콘은 행이 칠해진 배경색이 어두울 때 쓴다. 배경의 상대 휘도가 약 0.179 아래면
  어둡다고 본다. Herdr의 밝음·어두움 설정은 그 색을 읽지 못할 때만 쓴다. 설정과 실제 배경색이
  다를 수 있기 때문이다.
- 변경 파일 트리, Files panel의 트리와 찾기 결과, Diff tab의 머리줄에 쓴다. 버튼, 메뉴, Branch tree의
  행과 폴더는 아래 UI icon이다.

### UI icon

- 출처는 같은 저자의 `AtomMaterialUI/a-file-icon-idea` 커밋
  `12c2ce7a0dd4c00f92437034417d44dfbc8f7976`(210.0.2), MIT다. 파일은 원본 바이트 그대로이고 원본의
  `common/src/main/resources/` 아래 경로를 그대로 쓴다. 라이선스와 출처는 `mods/git-tools/icons/ui/` 폴더의
  `LICENSE`와 `NOTICE.md`에 있다.
- 이름 → 파일, 컬러인지 글자색인지는 데이터다(`ui-icons.js`). `ui-icons.test.mjs`가 모든 파일이 있는지
  본다. 화면은 `uiGlyph`·`iconButton`으로만 그린다. `svg(icon(…))`는 spinner, 커밋 창 체크박스
  표시(`ui.js` `checkbox`), 메뉴 체크(`view-menu.js`, `log-filters.js`)에만 쓰고, 테스트가 다른
  자리를 막는다.
- **메뉴 체크**: 켜고 끌 수 있는 항목이 있는 메뉴(항목에 `checked`가 true나 false)는 그 항목들의 라벨
  앞에 체크박스 상자와 같은 14px 칸을 두고, 켜진 항목에만 커밋 창 체크박스의 틱(`checkbox-all`,
  11px, 상자 없이)을 그 행의 글자색으로 그린다. 그래서 라벨은 체크 여부와 관계없이 같은 자리에서
  시작한다. `checked`가 없는 행(그룹 이름)과 체크할 항목이 없는 메뉴에는 칸이 없다. 칸 폭과 그 뒤
  간격은 `ui-size.js`의 상수 하나를 화면과 `menuWidth`가 함께 쓴다. Log 필터 팝업(Branch, User,
  Date)의 행도 같은 14px 칸(`MENU_CHECK`)과 틱을 쓴다. 그 행의 간격은 8px로 메뉴와 다르다.
- **컬러**: 툴바·메뉴의 동작 아이콘과 브랜치 행(현재 브랜치, 브랜치, 태그, 별)은 파일의 색 그대로
  `image()`로 그린다. **글자색**: 트리 화살표, 폴더, 검색 칸 돋보기, Conflicts dialog의 해결 표시
  (`check`), 메뉴 체크의 틱은 같은 모양을 `svg()`로 글자색에 칠한다. Diff popup 머리줄의 Keep Beside는
  git-tools 자체의 선 아이콘(`mods/git-tools/icons/beside.svg`)이고, 역시 글자색이다. 출처 묶음에 Keep
  Beside(포커스가 있던 pane 오른쪽에 둔다)에 맞는 모양이 없어 자체 그림을 쓴다. 가장 가까운
  `splitVertically.svg`는 세로 선 둘과 좌우 화살표다. 옆의 Open in New Tab은 묶음의 `openNewTab.svg`를
  제 색으로 그린다.
- **꺼진 버튼**은 같은 모양을 `t.dim`에 opacity 0.5로 칠한다. mod에는 회색 필터가 없다. 컬러 아이콘은
  hover에 밝아지지 않는다.
- **크기**는 16px이고 버튼 칸은 24px다. 트리 화살표 자리도 16px라 폴더 행과 파일 행의 줄이 맞는다.
- 어두운 변형(`_dark`)이 있는 8개는 버튼 바탕(`t.background`)의 휘도로 고른다.
- 아이콘이 없는 동작은 가장 가까운 모양을 쓴다: Restore는 시계, 필터 지우기는 깔때기, pull은 들어오는
  업데이트, Unstash는 꺼내기, 가져오기는 업데이트. 받아 둔 묶음에 맞는 모양이 없는 자리(Merge Revisions
  dialog의 화살표와 덩어리 버튼, 커밋 리베이스 창의 위·아래·되돌리기)는 글자 버튼이다.

### 언어

- **판정.** 창이 있는 컴퓨터의 첫 번째 선호 언어가 `ko`로 시작하면 한국어, 그 밖은 영어다
  (`i18n.js`의 `pickLang`). macOS는 `defaults read -g AppleLanguages`, Linux는 `LC_ALL`,
  `LC_MESSAGES`, `LANG` 가운데 처음 설정된 값을 읽는다. Windows는
  `powershell -NoProfile -Command "(Get-UICulture).Name"`의 출력(표시 언어, `ko-KR` 꼴)을 읽고,
  빈 출력은 모름(null)이다. space가 다른 머신이어도 창의 컴퓨터를 읽는다. 플랫폼에 언어를 알려
  주는 API가 없어서 명령으로 읽는다. Windows의 판정은 실제 기기에서 확인하지 못했다.
- **모르는 것은 영어가 아니다.** 앱이 막 시작해 창 정보가 아직 없거나 명령이 실패하면
  `i18n.js`의 `systemLang`은 null을 돌려준다. 그때 사본은 쓰던 언어를 그대로 두고 1초, 3초,
  10초 뒤에 다시 묻는다. 이것을 영어로 확정하면 한국어 컴퓨터에서 앱을 켠 직후의 화면이
  영어로 굳는다.
- **처음 그리는 언어.** 사본은 `props.lang`이 있으면 그것으로 고정한다. 없으면 공유 값
  `git-tools.lang`으로 시작하고(처음이면 영어), 시스템 언어를 다시 읽어 다르면 바꿔 다시 그린다.
  한 사본이 읽어 공유 값이 바뀌면 고정되지 않은 다른 사본도 다음 `render`에서 그 언어로
  따라간다. 창과 팝업 메뉴는 연 쪽의 언어를 `props.lang`으로 받아 첫 프레임부터 그 언어다.
  탭은 props가 저장되므로 언어를 넣지 않고 스스로 읽는다. 언어가 바뀌기 전에 미리 지은 글(받을 때 준비한
  읽기 실패 등)은 화면의 `spoke`에서 다시 짓는다.
- **문구 표.** 화면의 글자는 모두 `t(key, args)`에서 나온다. 표는 영역별 `messages-<영역>.js`이고,
  각 파일이 `en`과 `ko`를 같은 키와 같은 자리표시자로 내보낸다. 없는 키는 키 자체를 보여 준다.
- **git 모듈의 `msg`.** git 모듈이 스스로 짓는 문장은 영어 `err`(건너뛴 경로는 `reason`)에
  `msg: { key, args }`를 함께 돌려준다. 화면은 `msg`가 있으면 자기 언어로 짓고, 없으면 받은 글을
  그대로 보인다. git 자신의 출력은 번역하지 않는다.
- 브랜치 이름, 경로, 해시, 커밋 메시지, 작성자 이름, 그리고 `HEAD`, `Diff`, `Git`은 번역하지
  않는다. 저장되거나 props로 오가는 값(날짜 프리셋 `"Last 24 hours"` 등)은 언어와 관계없이
  영어다. 쓰기 잠금은 도는 일을 메시지 키로 실어서 각 사본이 자기 언어로 짓는다.

## 5. 플랫폼의 제약이 설계에 준 것

Herdr는 mod를 QuickJS로 돌린다. JIT가 없고, 한 호출이 너무 오래 걸리면 Herdr가 끊는다
(`git-tools did not load: interrupted`). 플랫폼의 사실은 [docs/herdr-mod-platform.md](herdr-mod-platform.md)
파일에 있다.

- **한 호출의 시간 한도.** 큰 일을 한 호출에 몰지 않는다. 점검 화면은 조회 속도를 잴 때
  `cx.timer.after(0, …)`로 단계를 나누고, 한 단계는 조회 16번까지, 4 ms가 지나면 다음 조회를
  시작하지 않는다. 아이콘 규칙을 꽂는 일은 `main.js`의 `init`에서 한 번 하고(`warmIcons`), 화면은
  보이는 행의 이름만 조회한다.
- **정규식.** QuickJS의 정규식은 캡처 그룹 255개를 넘으면 거부하고, 긴 선택지를 느리게 돈다.
  그래서 규칙을 하나의 큰 정규식으로 합치지 않고 규칙마다 자기 정규식을 필요할 때 만든다.
- **조회 표를 생성할 때 만드는 이유.** mod가 시작할 때 규칙의 패턴을 읽어 이름과 확장자를 뽑는
  일은 QuickJS에서 느려서, 느린 컴퓨터에서는 `init` 한 호출의 한도를 넘는다. 그래서 그 일은
  node에서 도는 생성기가 하고, mod는 결과를 받아 꽂기만 한다.
- **다시 불러오기의 비용.** mod 폴더의 파일을 저장하면 모든 사본이 다시 불려 오고, 그때마다 mod들이
  함께 쓰는 힙(256 MB)에서 약 23 MB가 앱을 다시 시작할 때까지 묶인다([플랫폼](herdr-mod-platform.md)).
  열 번쯤 쌓이면 모든 mod의 화면에 `Null"null"` 띠가 뜬다. 그래서 설치는 내용이 다른 파일만
  한꺼번에 쓴다(한꺼번에 쓴 파일들은 다시 불러오기 한 번이다).
- **순환을 쓰레기로 남기지 않는다.** Herdr의 JS 엔진은 순환 참조를 거두지 않아, 버려진 순환과 그것이
  붙잡은 것이 앱을 다시 시작할 때까지 남는다. 그래서 되풀이해 도는 코드는 순환을 만들지 않는다.
  재귀는 자기 자신을 부르는 지역 클로저가 아니라 필요한 것을 인자로 받는 모듈 함수로 쓴다
  (`tree.js`의 `walkRows`, `branch-order.js`의 `levelRows`, `files-tree.js`의 `walkOpen`,
  `view-vcs-ops.js`의 `openGroup`): 자기를 부르는 클로저는 자기가 만든 행 전체를 붙잡은 채 남는다.
  실행기는 자기를 붙잡는 `read`를 갖지 않고, 시계는 답을 쥐지 않는다(`git.js`).
- **닫히는 화면은 쥔 것을 놓는다**(`let-go.js`). 화면 객체는 앱에 건넨 핸들러와 서로 가리키므로 닫힌
  뒤에도 남는다. 그래서 닫히는 사본은 화면과 그 부품이 쥔 데이터를 같은 꼴의 빈 값으로 바꾼다
  (`main.js`의 `close`). 꼴을 남기는 것은 닫힌 직후 잠깐 더 도는 일이 기대한 꼴을 찾게 하려는 것이다.
  큰 저장소의 Log 탭 하나를 닫으면 그 탭이 쓰던 11 MB 가운데 7 MB쯤이 돌아오고, 화면의 껍데기와
  클로저가 붙잡은 것은 남는다. `letGo`는 평범한 객체를 한 단계만 비우고 클래스의 객체는 그대로 두므로,
  클로저 안이나 그보다 깊이 큰 값을 쥐는 화면은 자기 `close`에서 놓고 닫힌 뒤 답한 읽기를 버린다:
  Log panel의 편집 사실 기억과 Branch tree 행, VCS popup의 `made.heads`(큰 저장소의 태그로 닫을 때마다
  1.6 MB), Merge Revisions의 `file.state`(20,000줄 파일이면 3.7 MB), 두 패치 창의 `CheckedFiles`(9,000파일이면
  3.7 MB). 사본의 `props`도 닫을 때 놓는다(`main.js`). 모듈의 아이콘 기억
  (`icon-theme.js`)은 모듈이 사는 동안 남으므로 경로와 폴더 이름을 `ICON_MEMO_MAX`(2,048)개까지 쥐고 가장
  오래 찾지 않은 것부터 버린다. 테스트가 도는 bun과 node의 엔진은 순환을 거두므로 이 두 규칙은
  테스트로 지킬 수 없고 QuickJS에서 잰다.
- **호스트 작업 한도.** Herdr는 끝나지 않은 호스트 작업을 runtime 하나(모든 mod 공용)에 1,024개까지 받고,
  넘으면 `cx.sleep`, `cx.timer.after`, `exec`, `cx.spawn`이 곧바로 던진다([플랫폼](herdr-mod-platform.md)).
  기다리는 `watchFolder` 호출과 그것을 기다리는 작업도 하나씩이다. 그래서 쥐는 작업의 수는 사본마다 상수로 둔다:
  - git 호출의 시계는 사본마다 타이머 하나다(3절 "시계는 사본마다 타이머 하나다").
  - 폴더 감시는 그 폴더를 보일 때만 걸고, 떠나면 취소한다(3절 "떠난 폴더의 감시는 떠날 때 멈춘다").
  - 지나가기만 하는 폴더는 읽지 않는다(3절 "머문 폴더만 읽는다").
  그래도 다른 mod가 한도를 채울 수 있으므로, 거절이 화면을 영영 굳히지 않게 한다: 타이머나 작업을 위해 켠
  표시(`render`가 타이머에 넘긴 "옮김 처리 중", `loading`, 쓰기 잠금, 메뉴가 열림)는 거절되면 되돌린다.
  `render`가 타이머에 넘기는 일은 `later.js`의 `oneTimer`가 한 번에 하나씩 걸고, 거절된 타이머는 아무것도
  걸리지 않은 것으로 남겨 다음 `render`가 다시 건다(`render` 안에서 던지지도 않는다). 표시를 켠 뒤 띄우는 작업은
  `spawnOrUndo`로 띄워, 거절되면 표시를 되돌린 뒤 그 거절을 그대로 던진다. 버스의 `pump`도 거절된 타이머를
  걸린 것으로 치지 않는다: 치면 그 사본은 다시는 사건을 받지 못한다. `main.js`의 명령·사건 고리는 사건 하나가
  던져도 끝나지 않는다(요청이면 처리하지 못했다고 답한다). 감시 고리는 깨움의 읽기가 던지거나 두 번째 보기의
  타이머가 거절되어도 이어 간다. 화면의 `watch`는 감시를 띄울 작업이 거절되어도 던지지 않는다: 감시만
  빠지고, 같은 `refresh`에서 그 뒤에 오는 읽기(Log panel의 목록, Commit panel의 Stash 탭)는 그대로 하며,
  다음 읽기가 감시를 다시 건다. 잇달아 하는 읽기도 마찬가지다: Log panel의 부품들(Branch tree, Commit list,
  Commit details)과 My Commits의 이메일, Files panel의 찾기 목록과 폴더, 읽기가 끝난 뒤의 다시 읽기와
  다시 그리기는 `later.js`의 `each`로 부른다. 하나가 거절되면 그것만 빠지고 나머지는 하며, 그 거절은 위로 던지지
  않는다(다음 읽기나 주기 읽기가 다시 묻는다). 거절이 아닌 오류는 나머지를 다 부른 뒤 던진다. `later.test.mjs`가 소스에서 표시를 켜거나 쓰기 잠금을 잡은 바로 뒤에 맨
  `cx.timer.after`·`cx.spawn`이 오는 자리를 찾는다.
- **`render` 안에서 하지 않는 일.** `render`는 Herdr 데이터가 바뀔 때마다 창 전체로 다시 돈다.
  그 안에서 `cx.notify()`는 예외를 던지고 `cx.spawn`은 첫 부분을 그 자리에서 돈다. 그래서 읽기
  시작, 저장소 이동 처리, 입력 상자를 다시 만드는 일은 `cx.timer.after`로 미룬다. Commit panel은
  이동 가운데 화면 바꾸기만 `render`에서 한다(3절 "떠난 폴더의 화면 기억": 행을 만들지 않는다). 파싱, 트리,
  그래프, 라벨 맞추기는 데이터가 올 때 한 번 계산해 둔다.
- **Log panel의 첫 답은 패널 자신의 타이머로도 그린다.** 다시 불러온 직후, 읽기 작업 안의 `cx.notify()`가
  창을 다시 그리지 않아 Log panel이 로딩 스켈레톤에 남은 적이 있다([플랫폼](herdr-mod-platform.md)). `init`에서
  건 타이머 안의 notify는 그렸다. 그래서 스켈레톤을 끝내는 읽기(저장소 찾기, Branch tree, Commit list와 그
  미리보기)는 답이 왔다고 표시만 하고(`view-log.js` `redraw`), `init`에서 건 100 ms 타이머(`drawLanded`)가 그
  답을 그린다. 이 타이머는 첫 읽기가 다 그려지거나 `FIRST_LOOK`이 지나면 멈춘다.
- **`render` 한 번의 시간 한도.** Herdr는 50 ms 남짓 걸린 `render`를 끊고 마지막으로 그린 화면 위에
  "This view could not be re-rendered … interrupted" 띠를 보인다([플랫폼](herdr-mod-platform.md)).
  QuickJS에서는 작은 객체 3만 개를 만드는 데만 그만큼 걸린다. 그래서 `render`가 하는 일은 저장소
  크기와 상관없이 보이는 행 수만큼이어야 한다. Log panel의 `frame`은 패널의 상태만 읽고 패널이
  어디인지(`location()`, 모든 space·탭·pane을 읽는다)는 묻지 않는다: 부품이 그림 한 번에 수십 번
  묻기 때문이다(`log-wait.test.mjs`가 한 그림의 `location()`을 센다). Branch tree의 행은 읽기, 거르기, 접기, 즐겨찾기,
  설정이 바뀔 때 만들고(`branch-order.js`의 `treeRows`), 태그 행은 그려질 때만 하나씩 만든다.
  `readTags`는 이름만 읽어 git의 출력을 한 번 나눈다. VCS widget 팝업은 행을 답, 찾기 글자, 접기,
  언어가 바뀔 때만 다시 만들고, 접힌 묶음은 개수만 센다. ref 32,056개(태그 30,300, 원격 브랜치
  1,557) 저장소에서 잰 값(QuickJS): 태그까지 모든 행을 객체로 만들면 155–183 ms, 태그 행을 빼면
  25–44 ms, 보이는 행 30개를 꺼내는 데는 1 ms 아래. 태그를 이름과 해시의 객체로 읽으면 105 ms,
  이름만 나누면 2–4 ms.
- **목록.** 가상 리스트는 행 안에 핸들러를 달 수 없어서, 체크박스·펼침·선택이 있는 목록은
  `WindowedList`가 보이는 행만 직접 그리고 휠과 스크롤 막대를 처리한다. 줄 높이가 그려 봐야
  아는 커밋 메시지만 `gpui-kit`의 `list`를 쓴다.
- **`exec`.** stdin과 env 옵션이 없다. 경로와 메시지는 인자로 넘기고, 변수는 `env VAR=… git …`로
  넘긴다. Rollback은 경로를 한 호출에 1,000개, 60,000바이트까지로 나눈다. 기본 시간 한도는
  30초이고, 커밋·푸시·merge·rebase·pull 단계는 10분, fetch와 stash는 5분까지 기다린다. 할 일 목록과
  커밋 메시지도 같은 이유로 환경 변수로 건넨다([ADR 0004](adr/0004-rewrite-through-one-rebase-plan.md)).
- **팝업의 높이.** `kind: "popup"` 오버레이는 mod가 그린 내용의 높이를 따르고, 그 안의 `size_full()`·
  `flex_1()`은 0이 된다. 그래서 목록이 든 팝업(VCS widget 팝업, VCS Operations popup)은 칸마다 높이를
  px로 준다.
- **알림의 버튼은 하나다.** `notify`는 동작 하나만 받는다. 그래서 편집 중단·충돌 알림에 "계속 · 중단"
  두 버튼을 달지 못하고, 어디서 잇는지를 문장으로 알린다.
- **전역 키가 먼저 받는다.** Herdr 전역 키(F2의 탭 이름 바꾸기 등)는 mod의 `on_key_down`보다 먼저
  가져간다. 그래서 Branch tree의 이름 변경은 메뉴로만 한다.
- **Esc는 Herdr의 동작이다.** 오버레이 위의 Esc는 Herdr의 `overlay.close` 동작이고, `on_key_down`보다
  먼저 와서 맨 위의 창이나 팝업을 통째로 닫는다. 키 처리기의 `stop_propagation`으로는 막지 못하고,
  키보드를 가진 요소(또는 그 바깥 요소)가 `on_action("overlay.close", …)`로 받아야 남는다. 그래서
  창·팝업 안에 그린 안쪽 부분(VCS widget 팝업의 브랜치 메뉴, 충돌 창과 Merge Revisions dialog의 질문
  카드, 커밋 리베이스 창의 질문과 메시지 고치기)이 열린 동안만 `ui.js`의 `takeEscape`로 그 동작을
  받아 안쪽만 닫는다. 키보드가 그 요소 안에 있어야 동작이 거기를 지나므로, 화면 바탕(focus handle을
  단 요소)에 달고, 마우스로 열 때도 키보드가 창 밖으로 가지 않게 한다. 창 자체의 Esc는 받지 않아
  지금처럼 닫힌다. 다만 닫기에 할 일이 있는 두 창은 바탕에서도 받는다: Merge Revisions dialog는
  편집 칸 밖의 Esc가 ×처럼 `leave()`(바뀐 결과를 남김)를 타고, 커밋 리베이스 창은 메시지를 고치는 중이
  아니면 Esc가 `shut()`(계획을 바꿨으면 리베이스 취소를 물음)을 탄다. `openMenu`의 메뉴는 따로 뜬
  팝업이라 Esc가 그 팝업만 닫는다.
  `ui-ids.test.mjs`가 질문 카드(`-question` id)나 `Popup`을 그리는 화면이 `takeEscape`를 쓰는지 본다.
- **메뉴 막대.** mod가 메뉴 막대에 항목을 넣는 API를 찾지 못했다. 그래서 git 메뉴는 VCS Operations
  popup이다. Herdr에는 메뉴 부품이 없고 mod가 그리는 팝업 메뉴(`view-menu.js`)는 하위 메뉴를 그리지
  않아서, 하위 메뉴는 두 번째 메뉴로 연다. VCS widget 팝업만 자기 안에 하위 메뉴를 그린다(4절).
- **메뉴의 너비.** 팝업 오버레이의 너비는 열 때 정해지고 내용을 따라 늘지 않는다. 그래서 `openMenu`의
  width는 최소값이고, 가장 긴 라벨의 추정 너비에 맞춰 560px까지 넓혀 연다(`ui-size.js`의
  `menuWidth`). 글자 너비는 실제 글꼴로 재지 않고 넉넉하게 추정한다. Log 도구 줄에서 필터 단추를
  접을지도 같은 추정으로 정한다(`chipWidth`, 옆의 VCS widget은 `widgetWidth`): `render`가 단추
  이름과 값 몇 개의 폭을 더할 뿐이고, 그려 본 폭을 재서 다시 그리지 않는다. ⋯ 팝업의 최대 폭은
  `render`에서 `window.viewport_size()`로 창 폭을 읽어 정한다.
- **창의 테두리.** 모든 창은 Herdr 테두리 없이(`frame: "none"`) 열고 `dialogFrame`이 둥근 모서리,
  선, 그림자를 그린다. `openDialog`의 height는 상한이다. 양식 창은 내용 높이만큼 그려 가운데에
  놓이고, 목록을 채우는 창(충돌, 삭제된 브랜치, 커밋 리베이스, Merge Revisions, Restore, Push,
  Rollback, Smart, Create Patch, Apply Patch, Git Remotes)만 연 높이를 채운다(`ui-size.js`의 `dialogFills`).
  Herdr 테두리 안에서는 양식 아래에 빈 공간이 남기 때문이다. 오버레이는 연 뒤에 자라지 않으므로,
  양식 창은 준 높이에 git의 오류 글 자리 80px를 더해 연다(`ui-size.js`의 `dialogRoom`). 오류 글은
  60px까지 보이고 넘치면 스크롤한다. 카드는 내용 높이라 오류가 없을 때 그 자리는 보이지 않고,
  오류가 떠도 위의 줄이나 아래 단추를 가리지 않는다.
- **툴팁.** Herdr에는 떠 있는 툴팁을 숨기는 호출이 없다. 메뉴를 연 요소 위에 포인터가 머물러 있으면
  그 툴팁이 메뉴의 첫 항목을 가린다. 그래서 화면은 툴팁을 `ui.js`의 `tip()`으로만 달고
  (`ui-ids.test.mjs`가 직접 다는 자리를 막는다), 메뉴가 열려 있는 동안 `tip()`은 툴팁을 달지 않는다.
  공유 값 `git-tools.menus`가 바뀌면 모든 사본이 다시 그려져 툴팁이 빠지고, 메뉴가 닫히면 돌아온다.
  Herdr는 툴팁을 포인터가 멈춘 때 한 번 만들고 요소가 같은 동안 그대로 둔다. 그래서 포인터가 머문 채
  글이 바뀌면(Amend 커밋 뒤 버튼 이름, Push 창의 브랜치) 옛 글이 남는다. 글이 바뀔 수 있는 자리는
  `tip(el, text, id)`에 요소의 id를 넘기고, `tip()`은 id 뒤에 글에서 만든 짧은 값을 붙인다. 글이
  바뀌면 다른 요소가 되어 떠 있던 툴팁이 빠지고, 포인터가 다시 멈추면 새 글로 뜬다.
- **명령.** `git-tools.<명령>`은 보이는 모든 사본에 한꺼번에 가고 어느 사본을 뜻하는지 말할 수
  없다. 그래서 저장소를 바꾸는 명령은 `props.folder`로 연 사본이나
  `git config --local gittools.scripted true`인 저장소에서만 듣는다. Rollback을 실행하는 명령은
  없다.

## 6. 테스트

- **진짜 임시 저장소로 보는 git 모듈.** 테스트가 `mkdtemp`로 저장소를 만들고 함수를 부른 뒤,
  저장소의 상태(커밋에 든 파일, 인덱스, 작업 트리, ref, 원격)를 git으로 다시 읽어 확인한다.
  어떤 git 명령을 불렀는지는 보지 않는다. 예외는 "옵션 없는 `--force`를 만들지 않는다"는
  규칙으로, 실행 인자를 기록해 확인한다. 푸시는 로컬 bare 저장소를 원격으로 쓴다.
  잡는 실패: 엉뚱한 파일이 커밋됨, 스테이징이 망가짐, Protected branch에 강제 푸시가 나감, 롤백이
  다른 파일을 건드림, 기록에 틀린 내용이 들어가거나 브랜치·태그에 섞임, Restore가 그사이 고친
  파일이나 스테이징을 덮음, Restore 뒤 `git status`가 Rollback 직전과 다름, 지운 브랜치가 다른
  커밋이나 추적으로 돌아옴, 지운 브랜치가 기록되지 않았는데 지워짐, 지운 커밋이 `git log --all`에
  보임, 필터가 틀린 커밋을 돌려줌, 지난 커밋 묶음의 파일이 틀림, Files panel의 git 표시·폴더
  읽기·찾기 목록이 틀리거나 읽기가 `.git` 아래를 고침.
  지운 브랜치의 보관은 `GIT_COMMITTER_DATE`를 넣어 29일·31일 전 기록을 만들고 git의 기본 정리를
  돌려 본다. Files panel의 폴더 읽기와 찾기 훑기는 테스트가 도는 컴퓨터의 `sh` 길만 테스트한다.
- **git 동작의 테스트.** 같은 방식으로 저장소 상태(작업 트리, 인덱스, ref, reflog, stash, 상태 파일)를
  다시 읽는다. 테스트 파일은 맨 위에서 `GIT_CONFIG_GLOBAL=/dev/null`과 `GIT_CONFIG_NOSYSTEM=1`을 걸어
  사용자 설정을 받지 않고, `rebase.updateRefs`·`pull.rebase` 같은 경우는 저장소 설정으로 따로 켠다.
  "편집기를 띄우지 않는다"는 `core.editor`와 `GIT_EDITOR`를 실패하는 명령으로 둔 저장소에서 결과로
  본다. 동작 모듈과 충돌 모듈 테스트는 한국어 로캘과 `C` 로캘에서 같게 통과한다. 원격 쓰기 길은 이
  컴퓨터의 `sh`로 300 KB 글을 같은 바이트로 쓰는지 본다.
  잡는 실패: 진행 중 상태를 잘못 읽음, 끝났는데 멈춘 것으로 봄(또는 반대), 편집기를 기다리다 멈춤,
  로컬 변경 거절을 잘못 가름, 충돌 표시가 커밋됨, Abort가 시작 전으로 안 돌아감, Smart가 변경이나
  스테이징을 잃음, stash를 엉뚱한 번호로 지움, reset 모드가 틀림, 하드 전 기록 없이 지움, 3-way 적용이
  변경을 잃음, 다시 쌓기가 틀린 히스토리나 메시지를 냄(따옴표·줄바꿈·`$`가 든 메시지 포함), pull과
  업데이트가 틀린 위치로 감, 묻는 원격에서 기다림, 비교·패치·가져오기의 파일이 틀림, 새 워크트리가
  쓰이는 브랜치를 받음, 콘솔 기록이 빠지거나 섞임.
- **File tab의 저장**(`file-write.test.mjs`). 진짜 파일과 `sh`, PATH 맨 앞의 대역 `hc`로 이 컴퓨터의 저장과
  다른 머신의 저장(이 컴퓨터를 그 머신으로 친다)을 돌린다. HOME도 임시 폴더라 진짜 `hc`는 돌지 않는다.
  잡는 실패: 바뀌었거나 지워진 파일을 덮어씀, 쓸 수 없는 파일에 씀(이 컴퓨터의 444 파일 포함: inode가 그대로인지
  본다), 그곳에 있는데 읽을 수 없는 파일을 없는 것으로 보고 씀, 원격으로 가는 글이 바이트 그대로가 아님
  (따옴표·`$`·백틱·`\r\n`), 사본이 남거나 남이 읽을 수 있음(쓰기를 돌린 `sh`가 지우는지 포함), 실패의 이유가 사라짐.
- **순수 계산.** 그래프 레인, 트리와 3상태 체크, 버스와 잠금 값, 레이아웃 변환, 아이콘 조회, 언어
  판정과 문구, Files panel의 보이는 줄·무시와 점 판정·찾기 순위·키 이동·누름·메뉴(`files-tree.test.mjs`),
  File tab의 읽기 전용 판정·자르기·줄 끝·충돌과 저장 결과·다시 읽기의 단계·머리줄 표시·키보드·저장 키(`file-edit.test.mjs`), Diff popup과 File popup의
  나가는 길(`diff-popup.test.mjs`), 병합
  덩어리와 두 충돌 창의 판단, 리베이스 계획과 편집 판정, Log panel의 메뉴 표와 여러 커밋 고르기, 그래프·
  표시 옵션의 기본값, 브랜치 순서, VCS Operations popup의 항목, 콘솔 기록의 꼴과 자르기(앞과 끝, 줄과 글자
  경계, 옛 기록), UI icon 대응
  (`ui-icons.test.mjs`는 모든 파일이 있는지와 `svg(icon(…))`를 쓰는 자리도 본다). `i18n.test.mjs`는 문구 표를 모두 찾아 두 언어의 키·자리표시자·빈 값을 대조하고,
  소스의 글자 그대로의 키가 표에 있는지 본다. `icon-theme.test.mjs`는 mod 안의 생성물을 읽는다.
  잡는 실패: 레인이 끊기거나 엉킴, 폴더 체크가 자식과 어긋남, 구조가 다른 `main`을 조용히 통과함,
  틀린 아이콘이나 없는 아이콘 파일, 두 언어의 키가 어긋남, 덩어리와 결과 글이 틀리거나 줄 끝이 바뀜,
  긴 출력의 기록이나 대화상자 글에서 git의 마지막 오류 줄이 빠짐,
  편집 판정이 켜지면 안 될 때 켜짐, 할 일 목록이 틀림, 정렬·선택이 틀림.
- **호스트 작업 한도.** 가짜 호스트의 타이머·감시·작업을 세어 본다. `clock.test.mjs`는 git 호출 수와 상관없이
  사본의 시계가 타이머를 많아야 하나 쥐고 답이 다 오면 0인지, 답 없는 읽기·쓰기가 여전히 35초·605초에 포기되는지,
  거절된 타이머와 닫힌 사본에서 어떻게 되는지 본다. `folder-watch.test.mjs`는 멈춘 감시가 기다리던 호출을 곧바로
  취소하는지, 50개 폴더를 지나도 감시가 하나인지, 깨움과 두 번째 보기를 보고, 소스에서 `watchFolder`를 직접
  부르거나 감시 손잡이를 버리는 화면, 폴더를 옮기는 코드(따라가지 않는 화면은 `close`)가 `unwatch`에 닿지
  않거나 `unwatch`가 `stop()`을 부르지 않는 화면을 찾는다. `later.test.mjs`는 `oneTimer`·`dwell`·`spawnOrUndo`가
  거절 뒤 아무것도 걸린 채 남기지 않는지, 옮기거나 타이머가 울린 뒤 `late()`가 남지 않는지, `grace`가 첫
  시작부터 세어 다시 시작해도 끝이 밀리지 않고 끝난 기다림의 타이머가 아무것도 부르지 않는지 보고, 소스의
  표시·잠금 뒤 맨 호출과 `main.js` 고리의 `try`를 본다.
  `bus.test.mjs`는 거절된 `pump` 뒤에도 사건이 오는지 본다.
  잡는 실패: git 호출마다 타이머가 남음, 떠난 폴더의 감시가 남음, 한 번의 거절로 패널이 폴더를 따라가지 않거나
  쓰기 잠금·"로드 중"이 풀리지 않음, 사본이 사건을 다시 받지 못함, 폴더가 없는 곳에서 `late()`가 굳어 헛
  읽기가 되풀이됨.
  화면 전체(main.js로 만든 Log·Commit·VCS widget·Files 사본)를 빠르게 옮기며 남은 작업을 세는 테스트는 없다.
  화면 모듈은 `gpui-kit`을 import해서 그대로는 bun이나 node가 불러오지 못하기 때문이다(아래 Log panel
  테스트의 가짜 모듈은 타이머와 작업을 돌리지 않는다).
  다만 `vcs-widget-start.test.mjs`는 VCS widget 모듈의 글을 그 import를 인자로 받는 함수로 바꿔 돌린다:
  불러올 수 있는 모듈은 진짜로, 나머지(`herdr`, `gpui-*`, `ui.js`, 대화상자)는 부르면 던지는 대역으로 준다.
  앱을 켤 때 폴더 없이 레이아웃 읽기가 끝나면 다음 `render`의 `catchUp`이 타이머에서 결론 내고 주기 읽기
  없이 다시 그리기를 청하는지 본다.
- **가짜 Herdr 모듈로 그려 보는 Log panel.** `log-wait.test.mjs`는 bun의 모듈 플러그인으로
  `gpui-kit`·`gpui-base`·`herdr` 자리에 어떤 호출이든 받는 가짜를 넣고 진짜 Log panel을 만들어, 첫
  찾기의 답이 오기 전, git에 닿지 못한 찾기 뒤, 저장소가 아닌 폴더에서 그린다(Log tab도). 가짜 요소는
  받은 id·폭·처리기와 자식으로 붙은 요소를 적고, 검사는 `render`가 돌려준 요소에서 닿는 것만 읽는다.
  그 id로 세 칸과 스켈레톤, 흐린 필터 줄이 있는지, 기다리는 동안 두 필터 입력칸이 Input으로 그려지지
  않는지, Fetch 둘·Go to Hash·검색칸 토글이 클릭을 받지 않고 두 필터 줄이 누름을 막는 덮개 아래
  있는지(찾은 뒤에는 그 단추들이 클릭을 받는지) 본다. 옮길 때마다 저장소가 비는지와 `refresh`가 다시
  그리기를 요청하는지 센다: 다른 저장소, 이름이 앞만 같은 폴더, 다른 machine, 기억한 폴더, 커밋을 골라
  둔 `cd`는 요청하고, 고른 것 없이 보이는 저장소 안으로 가는 `cd`(Windows 경로 포함)는 요청하지
  않는다. 떠난 폴더의 기억이 그 폴더의 키로만 남는지, zoom 1.5에서 패널 폭이 나눈 값인지, 안쪽 600px
  칸에서 위젯의 최대 폭(`max_w`), 필터 줄의 최소 폭(`min_w`)과 단추 폭의 합이 칸에 들고 필터 줄의 최소
  폭이 검색칸의 최소 폭 이상인지(찾은 뒤에는 긴 브랜치 이름의 위젯과 함께), 좁은 칸에서 필터 단추가
  끝에서부터 ⋯ 뒤로 접히고 접힌 것이 ⋯ 팝업에 있는지(영어와 한국어 폭), 다 접은 뒤 검색칸의 입력 칸이
  40px을 지키며 토글과 모두 지우기가 차례로 ⋯ 팝업으로 가는지(300·280·260px), 접힌 단추의 팝업이 열린
  동안 ⋯ 팝업이 바깥 누름으로 닫히지 않고, 두 팝업이 함께 알린 누름에만 둘 다 닫히고 한쪽만 알린 누름은
  안쪽 팝업만 닫거나 아무것도 닫지 않는지, 값을 고르면 둘 다 닫히는지(가짜 `Popover`가 받은 열림
  상태, `overlay_closable`, 바깥 누름 처리기로), ⋯가 열린 채 사라졌다 돌아오면 닫혀 있는지, ⋯
  팝업이 창 폭(zoom 포함)을 넘지 않는지, VCS widget이 `main`이면 그 위젯 최대 폭이 아니라 글자 폭만
  빼고 접는지, 기다리는 동안 누른
  Collapse All이 그사이의 설정 변경을 지나 첫 트리에 남고 브랜치 폴더까지 접는지, 한 그림이
  `location()`을 패널과 위젯 몫으로 두 번 넘게 읽지 않는지(가짜 `spaces()`를 센다), Commit details가 커밋을
  고른 뒤 `GRACE` 안에는 앞 파일 줄을 클릭 없이 두거나(앞 내용이 없으면 트리를 비우고) 그 뒤 스켈레톤을
  그리는지, 이어 고른 커밋으로 다시 세지 않는지도 본다. 타이머와
  작업은 받기만 하고 돌리지 않아 git을 부르지 않는다. 한 장면만 임시 저장소에서 git을 돌린다: 위젯이 다른
  machine의 같은 경로를 따르는 Log panel에서 Branches…를 열고, 병합 충돌로 멈춘 저장소에서 위젯의 읽기를
  붙잡아 둔 채 팝업이 보인 Abort를 고르면 그 병합의 확인 창이 뜨는지, 그 고름을 위해 만든 위젯이 읽은 뒤
  감시를 걸지 않는지 본다. 쓰기가 가는 저장소도 본다(쓰기 잠금을 청한 root와 연 대화상자로): 위젯의
  브랜치 메뉴를 연 뒤 위젯이 다른 저장소를 따르면 고른 것이 아무 일도 하지 않는지, 기억한 /repo/sub로
  돌아온 Log panel(다른 저장소에서 오며 꺼냄, /repo에서 오며 그대로 둠)에서 찾기가 답하기 전의 메뉴
  checkout, Fetch, VCS Operations popup의 항목, 쓰는 명령이 쓰거나 열지 않는지, 찾기가 /repo를 찾으면 쓰고
  /repo/sub를 따로 찾으면 그 전에 연 메뉴의 고르기가 쓰지 않는지. 포커스가 옮겨졌는데 화면이 아직 받지
  않은 동안 Fetch·명령·위젯의 ≫·Skip·■가 쓰지 않는지, /repo에서 그린 도구 줄 단추와 별을 /repo/sub를
  따로 찾은 뒤 눌러도 쓰지 않는지, VCS Operations popup을 /a에서 열고 /b를 찾은 뒤 고른 Fetch와 Patch ▸
  Apply Patch…가 아무 일도 하지 않는지, 기억한 화면에서 받은 명령이 스크립트 허용 설정을 읽는 사이
  같은 저장소를 다시 찾아도 쓰지 않는지, /a에서 연 Branch tree 메뉴의 Tracked Branch ▸를 /b를 찾은 뒤
  고르면 메뉴가 열리지 않는지, /repo에서 그린 Branch tree 줄의 우클릭과 별, /a에서 그린 위젯의 ≫·■,
  /a에서 연 팝업의 Rollback…이 옮긴 뒤 아무 일도 하지 않는지, 포커스가 잠깐 옮겨진 사이 버린 찾기의
  답 뒤 주기 읽기가 저장소를 다시 찾아 Fetch가 도는지. 위젯은 임시 저장소에서 읽는다: 기억을 꺼낸
  위젯의 ≫·Skip이 읽기 전에는 쓰지 않고 ■은 묻지 않는지, git이 바깥 저장소를 다시 답해도 읽기의 나머지
  전에는 그대로인지, 병합이 진행 중인데 팝업이 보인 리베이스의 ■에 예를 하거나 충돌을 푼 뒤 ≫·Skip을
  누르면 병합이 남는지, ■이 묻는 동안 그 폴더가 독립 저장소가
  되면 뒤늦은 예가 쓰지 않는지. peek 장면은 Commit panel, Files panel, VCS widget 블록도 만든다: 가짜
  `focused()`가 레이아웃 밖 터미널을 알리는 동안 네 화면이 그 터미널의 폴더로 옮기지 않고, 10초 읽기와
  `changed`(Commit panel은 다른 worktree의 것까지)가 작업을 하나도 시작하지 않으며 1초 타이머를 하나만
  거는지, 닫힌 뒤 그 타이머가 멈추고 읽기를 시작하는지 본다. Stash tab이 목록만 따로 읽으려 해도 peek
  밑에서는 시작하지 않고, 닫힌 뒤 타이머보다 먼저 오면 0 ms 타이머에서 Commit panel의 `refresh`가 도는지,
  저장소를 찾는 중인 Log panel이 peek 밑의 `changed`로 찾기를 시작하지 않다가 닫힌 뒤 찾는지, 위젯을 그리는
  Log panel에 닫힌 직후 온 `changed`가 확인을 한 번만(위젯 읽기와 함께) 하는지, 그때 누른 Refresh가 찾기와
  위젯 읽기를 하는지, 미룬 첫 살핌이 닫힐 때 패널이 가려졌으면 읽지 않는지, 함께 미룬 첫 살핌과 확인이
  목록을 한 번만 읽고(저장소를 잃었으면 확인이 다시 찾고) 찾기와 함께 미룬 확인의 위젯 읽기가 빠지지
  않는지, Commit list의 다음 묶음과 다른 화면의 옵션에 따른 목록 읽기가 peek 밑에서 시작하지 않는지, 진행
  중인 Commit panel 읽기의 Stash 단계와 Branches… 팝업용 위젯은 peek 밑에서도 읽는지, peek 밑에 온 다른
  화면의 옵션을 곧바로 받고 닫힌 뒤 목록을 읽는지(함께 미룬 첫 살핌과는 목록을 한 번, 찾기와는 확인만 하지
  않는 찾기 뒤 한 번, 닫힌 뒤 누른 옵션은 받은 옵션 위에, 타이머가 모두 거절돼도 마지막 옵션으로, 목록
  읽기가 거절돼도 나머지는), peek 밑의 첫 살핌이 가는 읽기를 버리지 않고 닫힌 뒤에도 답이 없으면 한 번 다시
  읽는지(Commit panel, 위젯 블록), 닫힌 뒤 읽는 위젯에 온 `changed`를 주인이 맡는지, 타이머가 모두 거절된
  고정 Log 탭이 확인에서 미룬 찾기를 하는지, Files panel이 닫힌 뒤 맡은 폴더를 곧바로 그리는지, 저장소 밖에 고정된 Log
  탭이 타이머를 걸지 않는지, 기억한 자리가 없는 space에서 peek 밑에 시작한 Files panel이 폴더 없이
  기다리다 닫힌 뒤 1초 타이머로 space 폴더를 맡아 읽는지도 본다. 모양과 색은 보지 않는다.
  잡는 실패: 저장소 없이 그리다 던짐, 부품이 저장소 없이 빈 요소를 돌려 칸이 나중에 생김, 만든 요소를
  트리에 붙이지 않음, 옮긴 폴더에 떠난 저장소의 커밋이 남음, 옮긴 뒤 찾기 전에 저장소가 남아 쓰기가
  떠난 저장소로 감, 흐린 필터가 키나 누름을 받음, 기다리는 동안 저장소에 기대는 단추가 클릭을 받음,
  좁은 칸에서 단추가 밀려 잘림(위젯 때문에도), 좁은 칸에서 위젯이 검색칸 자리까지 가져감, 좁은 칸에서
  필터 단추가 잘려 보이지도 눌리지도 않음, 좁은 칸에서 검색칸 입력 칸이 0이 되거나 토글이 ⋯ 위로
  넘침, ⋯ 팝업이 안쪽 팝업을 누르는 순간 닫히거나 ⋯ 안의 `x`를 누르는 순간 함께 닫힘, ⋯가 누르지
  않았는데 열린 채 돌아옴, 좁은 창에서 ⋯ 팝업 끝이 잘림, 위젯 옆에서 들어가는 단추가 접힘, 기다리는
  동안 접은 것이 설정 변경이나 첫 트리에서 풀림, zoom에서 패널 폭이 틀림, `frame`이 `location()`을
  읽어 큰 창에서 `render`가 끊김, Branches… 팝업의 Abort·Continue·Skip이 위젯이 읽기 전이라 아무 일 없이
  닫힘, Branches…를 열 때마다 멈추지 않는 감시가 쌓임, 기억한 화면이나 메뉴를 연 뒤 옮긴 화면의 쓰기가
  다른 저장소로 감, peek 밑에서 화면이 그 터미널의 폴더로 옮기거나 읽음, peek이 닫힌 뒤 미룬 읽기를 하지 않음,
  닫힌 뒤 먼저 온 부분 읽기가 패널의 미룬 읽기를 지움, 닫힌 직후 한 이벤트가 확인을 두 번 함, 미룬 확인을
  찾기로 합치며 위젯 읽기를 빠뜨림, peek 밑에서 다시 시작한 사본이 peek의 폴더를 따름.
- **가짜 Herdr 모듈로 그려 보는 Push dialog.** `push-shown.test.mjs`는 Log panel 테스트처럼 가짜 모듈을
  넣되 `exec`는 진짜로 두어, 추적 브랜치의 원격이 비밀번호 든 URL이나 쿼리에 토큰 든 URL(`?private_token=`)인
  임시 저장소에서 Push dialog가 계획을
  읽게 하고(영어·한국어) 그린다. git의 글이 URL을 담은 계획 오류도 넣어 본다. Push할 수 있는 계획(원격이
  그 URL)도 그 저장소의 커밋으로 만들어 넣고, 추적하지 않는 브랜치로, git push가 도는 동안으로도 그린다. 그린
  요소의 글과 툴팁 어디에도 비밀번호가 없고 호스트는 보이는지, ▾ 메뉴의 Force Push 툴팁이 될 글도 그런지,
  켜진 Push 툴팁(`pushTo`)과 아래 안내(`willTrack`, `pushingTo`)가 가린 URL로 그려지는지, 계획은 URL을 받은
  그대로 두는지 본다. 끝으로 pre-push 훅이 토큰 URL로 시작하는 100만 자 한 줄을 찍고 거절하는 Push를 Commit
  panel 쪽(`servePush`)으로 돌려, 답·`push-failed` 이벤트·띠가 토큰을 가리는지, 이벤트의 글이 답의 글 그대로인지,
  그사이 다른 저장소로 옮긴 패널의 띠에 저장소 이름이 붙는지, 그 단계가 읽는 양이 줄의 6배 아래인지 본다.
  git은 호출자의 git 설정을 빼고 돌린다. 잡는 실패: 대상 줄·계획 오류·버튼 툴팁·안내 줄 가운데 한 곳이 원문을
  그림, 가리려고 계획 값을 바꿔 Push 직전의 견주기가 어긋남, 이벤트나 이름 붙은 띠가 긴 글을 다시 자르거나 셈.
- **가짜 Herdr 모듈로 그려 보는 Git Remotes.** `remotes-shown.test.mjs`는 같은 방식으로, 원격 넷(사용자 부분에
  비밀번호 든 https, 비밀번호 든 ssh, 쿼리에 토큰 든 https, 경로에 작은따옴표가 들고 쿼리에 토큰 든 https)을 둔 임시 저장소에서 Git Remotes를 읽고(영어·한국어)
  그린다. 그린 글 어디에도 비밀이 없고 각 URL이 콘솔처럼 가린 꼴(ssh는 로그인 이름이 남음)로 한 번씩 보이는지,
  원격마다 연 원격 정의 창의 URL 칸이 원문인지 본다. 잡는 실패: 표가 원문을 그림, URL 안의 작은따옴표를 git 인용의
  끝으로 읽어 그 뒤 토큰을 남김, 가리려고 칸의 값까지 바꿔 편집이 가린 URL을 다시 씀.
- **앱에서 눈으로만 볼 수 있는 것.** 그려진 모양과 색, 클릭·키·창의 동작, 창과 패널 사이의 요청,
  원격 space, 큰 저장소의 체감 속도, 한국어 문장이 자연스러운지. 이것들에는 자동 테스트가 없어서
  바꿀 때마다 사람이 다시 본다. 확인 절차는 RECIPE의 "Done when"에 있다.

**훅 안에서 돌려도 자기 저장소에만:** 프로그램을 띄우는 테스트(`node:child_process`를 import하거나 `Bun.spawn`을
부르는 것)는 모두 다른 무엇보다 먼저 `tools/test-env.mjs`를 import한다. 이 파일은 git 훅이 건 채 도는 변수 가운데
테스트 자신의 저장소에서 git이 하는 일을 바꾸는 것을 테스트 프로세스의 환경에서 지운다:
- 저장소를 가리키는 것: `git rev-parse --local-env-vars`가 꼽는 변수(`GIT_DIR`, `GIT_INDEX_FILE`,
  `GIT_WORK_TREE`, `GIT_OBJECT_DIRECTORY` 등)와 `GIT_QUARANTINE_PATH`. 물려받은 테스트는 임시 저장소 대신 훅의
  저장소와 인덱스를 읽고 쓴다. `GIT_QUARANTINE_PATH`는 수신 훅(pre-receive)이 받은 객체를 격리해 둔 채 도는
  동안 걸리고, 걸려 있으면 git이 어느 저장소의 ref 갱신도 거절한다(git-receive-pack의 QUARANTINE ENVIRONMENT).
- 커밋에 남는 것: `GIT_AUTHOR_NAME`·`GIT_AUTHOR_EMAIL`·`GIT_AUTHOR_DATE`(git commit이 자기 훅에 건다),
  `GIT_COMMITTER_*` 셋, `GIT_REFLOG_ACTION`(git pull이 건다). 물려받은 테스트의 커밋은 훅의 작성자와 날짜로
  만들어져, 작성자를 보는 테스트가 실패한다.
- 편집기: `GIT_EDITOR`(git commit, pull, rebase가 `:`나 `true`로 건다), `GIT_SEQUENCE_EDITOR`(rebase가 건다).
  물려받으면 테스트가 기대한 편집기가 아무 일도 하지 않는다.
테스트가 git을 부르는 길(env 없는 `execFile`, `process.env`를 복사한 env, mod의 git 실행기)이 여럿이라 부르는
자리마다 env를 넘기지 않고 테스트 자신의 환경에서 뺀다. 테스트가 import 뒤에 스스로 거는 값(임시
`GIT_INDEX_FILE`, 고정한 `GIT_COMMITTER_DATE`, `GIT_EDITOR=false`)은 그대로 걸린다. 받는 쪽 훅만 보는
`GIT_PUSH_OPTION_*`, 같은 git을 가리키는 `GIT_EXEC_PATH`는 테스트의 git을 바꾸지 않아 남긴다.
`tools/test-env.test.mjs`는 커밋하는 작은 테스트를 이 import와 함께, 없이 세 환경에서 돌린다: 미끼 저장소를
`GIT_DIR`·`GIT_INDEX_FILE`·`GIT_WORK_TREE`로 건 환경(없으면 미끼에 커밋), 수신 훅의 격리 환경(없으면 커밋이
거절됨), 고정한 날짜로 커밋하는 진짜 pre-commit 훅(없으면 훅의 작성자와 날짜). 함께면 셋 다 테스트 자신의
저장소에 자기 작성자와 날짜로 커밋한다. 그리고 프로그램을 띄우는 `*.test.mjs`마다 첫 import가 이 파일인지
본다(작은따옴표 import, `import("child_process")`, `Bun.spawn`도 센다).

**전체 오프라인 검사:** `bun tools/check.mjs`가 한 번에 돌린다. 저장소의 `*.test.mjs`(루트의
`layout.test.mjs`·`install.test.mjs`, `mods/git-tools`의 것 각각, `tools/`의 `gen-icon-theme.test.mjs`·
`docs.test.mjs`·`test-env.test.mjs`)를 이 스크립트를 돌린 런타임으로 하나씩 돌려 모두 exit 0이고, `herdr-app check
mods/git-tools`가 통과한다(그 명령이 없으면 skip으로 적는다). `bun run check`는 그 앞에 린트
(`bun run lint`)를 돌린다. 테스트는 node 내장 모듈(`node:assert/strict` 등)만 쓰므로 bun과 node 어느
쪽으로도 돈다. `log-wait.test.mjs`, `console-view.test.mjs`, `push-shown.test.mjs`, `remotes-shown.test.mjs`, `ui-menus.test.mjs`만 bun의 모듈 플러그인을 써서 node에서는 `skip: …`을 찍고 건너뛴다. CI는 린트와 전체 검사를 bun으로 돌린 뒤, 설치 쪽 테스트(`layout.test.mjs`,
`install.test.mjs`)를 node로 한 번 더 돌린다. 사용자는 bun 없이 node로 설치하기 때문이다.

**느린 엔진의 예산:** `icon-theme.test.mjs`가 테스트를 돌린 런타임과 상관없이 JIT를 끈 node
(`node --jitless`)로 규칙을 꽂는 시간을 재서, 규칙을 힌트 아래에 꽂기만 하는 단순한 순회의 8배
안인지 본다. bun은 `--jitless`를 받고도 JIT를 끄지 않기 때문이다. node가 PATH에 없거나 PATH의
`node`가 bun이면(node 없는 컴퓨터에서 `bun run`이 그렇게 놓는다) 이 측정만 `skip: …`을 찍고
건너뛴다. 시작할 때 규칙마다 하는 계산이 다시 늘어나면 여기서 걸린다. 처음 보는 이름 하나가
돌리는 정규식의 수(평균 4, 최대 16 이하)도 같은 파일이 센다.

**생성물 재현 검사:** `ICON_THEME_SOURCE=<폴더> bun tools/gen-icon-theme.test.mjs`가 임시 폴더에
테마를 다시 만들어 커밋된 생성물과 바이트 단위로 비교한다. 변수가 없으면 `skip: …`과 `ok`만
찍는다.

## 7. 알려진 한계

- Commit list의 다시 읽기가 보이는 곳까지만 읽는 것은 같은 보기에서 No Merges와 Collapse Linear Branches가
  꺼져 있을 때뿐이다. 그 밖(No Merges, Collapse, 다른 브랜치 한정·필터·옵션으로 바꾼 직후)에는 목록을 읽었던
  깊이까지 읽는다. 고른 커밋, anchor, 그리던 행이 꽉 찬 첫 답에 없으면 그 깊이까지 한 번 더 읽어, 첫 답만큼
  더 읽는다. 이력에서 사라진 커밋(amend, 브랜치 삭제)도 아래로 밀린 것과 가리지 못해 그렇다(4절 "Log의 읽기와
  필터").
- 다시 읽은 뒤 놓은 행은 내려가면 다음 묶음으로 다시 읽는다. 그래서 End 키는 다시 읽은 만큼의 끝으로 가고,
  아래 묶음을 다시 볼 때마다 git log 한 번씩이 든다.
- 다음 묶음은 읽기 사이에 위에 생긴 커밋을 답이 든 행과 겹치는 것으로 알아채지만, 위에서 빠진 커밋(amend,
  브랜치 삭제, reset)은 겹침 없이 묶음이 커밋 하나를 건너뛰게 해 알아채지 못한다. 묶음 하나만 읽는 한 이 둘을
  가를 경계가 답에 없다. 그 틈은 다음 10초 확인이나 폴더 감시가 ref 상태가 달라진 것을 보고 목록을 맨 위부터
  다시 읽을 때(`view-log.js` `poll`, 목록 자신의 읽기는 그 상태를 바꾸지 않는다) 사라진다.
- Diff popup을 옆에 두거나 새 탭으로 옮기면 새 사본이라 diff를 다시 읽고 스크롤과 가로 위치가 처음으로
  돌아간다. File popup은 맨 위 줄을 커서로 넘기지만 가로 위치는 넘기지 않는다.
- File tab을 닫거나 레이아웃을 바꾸거나 Herdr를 끝내면 저장 안 된 편집이 묻지 않고 사라진다. Herdr에 닫기를
  막는 API가 없다. 다른 머신으로 저장하는 중에 닫으면, 사본을 쓴 뒤 `hc`를 돌릴 `sh`가 시작하기 전의 짧은
  틈에는 저장되지 않는다(사본은 10분 뒤의 저장이 지운다).
- 저장은 파일을 같은 권한의 새 파일로 바꾼다(Herdr의 쓰기). 하드 링크는 옛 글로 남고 소유자·확장 속성은
  이어지지 않는다. 다른 머신에서 읽을 수 없는 파일은 지워진 것으로 보인다(Herdr의 원격 읽기).
- 다른 머신의 File tab 저장은 그곳에서 다시 읽어 비교한 뒤 `hc`로 쓴다. 그 사이에 바뀐 것은 덮어쓴다.
  Windows 창에서 연 다른 머신의 파일과 `sh`가 없는 머신의 파일은 읽기 전용이다. Restore dialog와 Interactive Rebase dialog의 Diff는 dialog 위 dialog가 뜨는지 확인하지 않아
  팝업이 아니라 탭으로 열린다.

- 답하지 않는 git 호출의 상한은 시계를 실행기에 건네는 곳에만 있다. 모든 화면과 Commit panel이 대신
  돌리는 작업은 시계를 건네고, Files panel의 읽기(`files-data.js`, 화면 밖 모듈 함수)만 건네지 않아 그런
  호출을 끝없이 기다린다. 답이 왜 사라지는지(약속이 안 풀리는지, 기다리던 작업이 버려지는지)는 가르지 않았다.
  다른 레이아웃에서 돌아온 사본이 첫 그리기 전에 부른 호출은 시계도 울리지 않아 이 상한이 닿지 않는다
  ([플랫폼](herdr-mod-platform.md)). 그래서 열리자마자 읽는 패널(Log panel, Commit panel, VCS widget 블록,
  Files panel)은 첫 읽기를 타이머(`cx.timer.after(0)`)에서 시작해 그 틈을 피한다. Log panel, Commit panel,
  VCS widget 블록은 6초(`FIRST_LOOK`) 뒤에도 끝나지 않은 첫 읽기를
  한 번 다시 하는 안전망을 두어, 타이머에서 시작한 읽기마저 답을 잃는 다른 계기가 있으면 그때 6초쯤 빈다.
  시계도 `FIRST_LOOK`도 없는 Files panel은 그런 계기에 답이 올 때까지 스켈레톤이다. Log panel과 VCS widget
  블록은 `init`의 첫 읽기 타이머와 `render`의 `catchUp`이 둘 다 0 ms 타이머를 걸고, 같은 지연의 두 타이머가
  어느 순서로 울릴지는 정해져 있지 않다. 그래서 둘 다 울릴 때 폴더를 이미 맡았는지 다시 보아, 어느 쪽이 먼저
  울려도 두 번 읽지 않는다. Commit panel의 `render`는 첫 이동에서 읽지 않는다. Files panel은 `init`에서 폴더를
  맡아, 첫 그리기 전에 포커스가 옮겨 가지 않았으면 `render`가 타이머를 걸지 않는다. 옮겨 갔으면 첫 읽기 타이머가
  그 이동을 먼저 맡을 수 있고 그때 `render`의 타이머는 할 일이 없으므로, 첫 읽기 타이머가 다시 그린다.
  `first-reads.test.mjs`가 소스에서 `init`에서 읽는(`refresh`나 `this.load`를 부르는) 패널이 타이머의 콜백
  안에서만 읽고 그중 하나가 0 ms인지 본다(타이머 호출의 인자 자리에서 부른 읽기는 곧바로 읽는 것으로 친다).
  peek이 닫힌 뒤 도는 `peekHold`의 콜백(둘째 인자)도 나중에 도는 것으로 친다. 다른
  이름의 읽기와 부품이 자기 `init`에서 띄우는 읽기는 보지 않는다. 한 누름이 다른 팝업을
  닫으며 VCS widget 팝업을 여는 경우도 같은 틈이라, 이 팝업은 첫 읽기를 타이머(`cx.timer.after(0)`)에서
  시작하고 6초 뒤에도 한 번도 읽지 못했으면 한 번 다시 읽는다. 자기 팝업이 열린 채 위젯을 누르면 팝업을
  닫기만 하고 새로 열지 않는다(`popup-press.js`). 팝업의 답이 그 누름보다 먼저 위젯에 닿을 수 있어, 답이
  온 뒤 200ms(`SAME_PRESS`) 안의 누름도 닫는 누름으로 본다.
- `openSpaceTab`으로 여는 탭(Compare tab들, 리비전의 저장소, History, Update Info tab)은 같은 종류의 옛 탭을
  닫으며 열려, `init`이 곧바로 띄운 첫 읽기가 같은 틈에 걸린다([플랫폼](herdr-mod-platform.md)). 그래서 이
  화면들은 첫 읽기를 타이머(`cx.timer.after(0)`)에서 시작하고, 6초 뒤에도 한 번도 읽지 못했으면 한 번 다시
  읽는다(`FIRST_LOOK`). 읽는 중 표시는 `readTurns`라 답 없는 읽기가 새로고침을 막지 않고, 늦게 온 옛 답은
  먼저 보인 새 답을 덮지 않는다. 새로고침이 없는 리비전의 저장소 탭은 트리를 한 번 보이면 뒤에 온 답을
  버려, 사람이 연 폴더를 다시 접지 않는다. `first-reads.test.mjs`가 소스에서 `init`의 `this.load(`가 모두
  타이머 안에 있는지, `cx.timer.after(0)`과 `FIRST_LOOK` 타이머가 읽는지, `readTurns`로 읽기 순번을 받는지
  본다. 동작 자체는 node로 잡을
  이음매가 없어 실제 창에서 확인한다. 타이머에서 시작한 첫 읽기마저 답을 잃는 다른 계기가 있으면 그 탭은
  6초쯤 스켈레톤이다.
- 다시 불러온 직후 읽기 작업 안의 `cx.notify()`가 그리지 않는 일은 Log panel에서만 보았고 Log panel만
  자기 타이머로 첫 답을 그린다(5절). Commit panel, VCS widget, 탭과 팝업은 아직 작업 안에서만 notify하므로,
  같은 일이 나면 다른 일로 창이 다시 그려질 때까지 스켈레톤에 남을 수 있다.
- 호스트 작업 한도(5절)에 닿아 읽기 차례(`readTurns`)를 연 뒤의 작업이 거절되면, 그 읽기는 `STUCK`(80초,
  Conflicts dialog는 6초)이 지날 때까지 "읽는 중"으로 남고 그동안의 새로고침은 그 끝을 기다린다. Log panel의
  저장소 찾기와 주기 읽기, Commit panel, VCS widget, Stash tab, 비교·기록·리비전·Update Info 탭, Push dialog가
  그렇다. 표시를 되돌리지 않고 남긴 것은 그 시간이 지나면 풀리기 때문이다. 대화상자는 거절된 요청을 "결과는
  패널에 보인다"로 끝낸다(`askOwner`): 패널이 그 요청을 받았는지는 대화상자가 알 수 없다.
- 지운 worktree에서 연 탭(Diff tab, Compare tab, History, Update Info tab, 리비전의 저장소)과 대화상자는 그 뒤의
  읽기가 실패하면 herdr의 글을 그대로 보인다: "`herdr.exec`: cannot run git: No such file or directory (os error 2)".
  폴더가 아니라 git이 없다는 말처럼 읽힌다. 없는 폴더를 안내로 바꾸는 것은 따라가는 폴더를 읽는 Log panel,
  Commit panel, Files panel뿐이다.
- 숨은 패널(Log panel, 다른 쪽이 보이는 Commit panel·Files panel)은 보이던 폴더의 감시를 그대로 쥔다. 사본마다
  하나라 늘지 않아서다. 폴더를 떠날 때만 멈춘다.
- 머문 지 500 ms가 지난 폴더에서 시작한 읽기는 그 폴더를 떠나도 끝까지 돈다. 실행기의 줄에서 아직 시작하지 않은
  읽기도 버리지 않는다: 실행기는 쓰기와 함께 쓰이고(쓰기는 떠나도 해야 한다) 꺼낸 기억이 같은 실행기를 다시 쓰므로,
  버리려면 줄에 읽기·쓰기를 가르고 버린 답을 모든 부품이 실패가 아닌 "지난 것"으로 받아야 한다.
- 폴더를 옮긴 뒤 500 ms 동안은 기억한 화면(또는 스켈레톤)만 보이고 새로고침도 그 끝까지 미뤄진다. 기억한
  화면의 Commit panel에서 그사이 누른 커밋은 기억한 목록과 Included로 그 폴더의 저장소에 쓴다(옮긴 직후의
  읽기가 끝나기 전에 누를 때와 같다). Log panel과 VCS widget은 그동안과 저장소 찾기가 답할 때까지(합쳐 약
  0.5초) 쓰기 단추·메뉴·명령이 켜진 채 아무 일도 하지 않는다(알림 없이). 찾기가 git에 닿지 못하면(원격
  machine이 끊김 등) 기억한 화면이 그대로 보이고, 쓰기는 다음 찾기가 답할 때까지 아무 일도 하지 않는다.
  git이 아예 답하지 않으면 그 읽기를 놓는 `STUCK`(80초)까지 Refresh 단추만 돈다.
- Log panel은 폴더를 옮긴 첫 그림을 떠난 저장소로 그린다. 옮김은 그 그림의 `render`가 건 0 ms 타이머의
  `refresh`가 받기 때문이다(떠난 폴더의 감시와 읽기를 멈추는 일이라 `render`에서 못 한다). 그 타이머는 그
  그림을 그린 차례에 걸려, 사람이 그 그림을 보고 누를 때는 이미 저장소를 비웠다. 보이는 저장소 안의
  `cd`는 고른 커밋이 없으면 다시 그리지 않아, 창은 찾기가 답할 때까지 그 저장소의 마지막 그림을
  둔다(그사이 다른 일로 그려지면 칸별 스켈레톤). submodule로 `cd`해도 그때는 찾기가 답할 때까지 보이는
  것이 바깥 저장소의 행이다. 커밋을 골라 두었으면 기억한 화면이 없는 어느 `cd`든 고른 커밋을 풀며 곧바로
  칸별 스켈레톤이 된다. 그 그림 위의 Log panel 쓰기 단추와 메뉴는 저장소가 없을 때처럼 아무것도 쓰지
  않는다.

- Log panel은 태그의 이름이 바뀐 것을 다음 ref 변화나 Refresh까지 보지 못할 수 있다. ref 상태의 태그는
  이름 순서의 짧은 해시뿐이라(Log의 읽기와 필터), 두 읽기 사이에 태그 하나를 같은 커밋에 다른 이름으로
  다시 만들고 옛 이름을 지워 이웃 태그 사이 자리가 그대로면 상태가 같다. 태그 하나를 지우고 다른 태그를
  같은 자리에 같은 커밋으로 만들 때도 같다. 감시가 있는 이 컴퓨터도 감시는 확인을 깨울 뿐이라 같다
  (`git-log.test.mjs`가 이 경우를 드러낸다). 추가·삭제·이동은 놓치지 않는다.

- 다시 불러오기와 닫힌 화면의 껍데기는 힙을 돌려주지 않는다(5절). 다시 불러올 때는 옛 사본의 `close`가
  불리지 않아 비울 기회가 없다. 그래서 오래 켜 둔 앱은 설치를 거듭하거나 큰
  저장소의 탭을 여닫을수록 힙이 줄고, 풀려면 앱을 다시 시작해야 한다.

- Restore는 그사이 다른 내용을 스테이징한 경로와 충돌 중이던 경로의 스테이징을 되살리지 않는다
  (파일은 되살리고 결과에 알린다). 스테이징을 담기 전의 기록과 커밋 없는 저장소의 기록은 파일만
  되살린다.
- `Intent:` 줄을 싣기 전의 꼴인 기록은 `git add -N`으로 알리기만 한 파일을 빈 파일의 스테이징으로
  담고 있어 가를 수 없다. 그런 기록에서는 Restore 뒤 빈 내용이 스테이징된 파일(`AM`)로 돌아오고,
  경로 없는 `git commit`이 빈 파일을 커밋한다. Rollback 때 디스크에 없는 intent-to-add 파일도
  `diff-files`가 삭제로 보여 가르지 못한다.
- submodule(gitlink) 경로를 Rollback하면 인덱스만 HEAD로 돌아가고 submodule의 체크아웃은
  그대로다. 그래서 Restore는 그 경로를 "롤백한 뒤에 변경되었습니다"로 건너뛰고, 스테이징했던
  gitlink는 되살아나지 않는다. 그 이유 문장도 실제와 맞지 않는다.
- Restore의 인덱스 쓰기가 중간에 실패하면 앞 묶음에서 쓴 스테이징은 남는다. 결과는 쓰지 못한
  경로와 git의 글을 알린다. 남은 `index.lock`은 파일을 쓰기 전에 Restore 전체를 멈추므로, 이
  결과는 파일을 쓴 뒤 다른 git이 인덱스를 잡은 경우에만 생긴다.
- Restore의 "그사이 바뀐 것"은 시작할 때의 디스크다. 확인과 쓰기 사이(파일 몇 개면 수십~100 ms)에
  다른 프로그램이 같은 파일을 고치면 그 내용이 덮일 수 있다. 확인과 쓰기를 한 번에 하는 git
  호출이 없다. Rollback의 확인과 쓰기 사이에도 같은 종류의 틈이 있다.
- Herdr 앱 홈을 다른 컴퓨터로 복사하거나 동기화하면 두 앱의 사본 식별자가 같아질 수 있다. 그런
  두 앱이 같은 순간에 같은 저장소를 롤백하면 기록이 섞일 수 있다.
- 가장 최근 Rollback snapshot과 그 두 번째 부모는 `git log --all`처럼 모든 ref를 보는 명령에
  커밋으로 보인다. `git log --all --decorate`에는 HEAD 역사의 뿌리 커밋에
  `refs/git-tools/deleted-branches` 장식이 붙는다(새 커밋이 보이지는 않는다).
- 지운 브랜치는 약 30일(git의 reflog 정리 기본값) 동안만 남고 mod가 늘리지 않는다. 목록은 최근
  50개까지다. 기록은 그 저장소(그 머신의 그 클론)에만 있다: `push --all`과 clone은 옮기지 않고,
  `push --mirror`는 ref만 옮기고 reflog는 옮기지 않는다.
- 지운 브랜치의 reflog가 가리키는 커밋 객체가 사라진 저장소(손상)에서는 목록 전체가 git의 오류가
  될 수 있다.
- 이 사본의 worktree를 포함해 어느 worktree든 분리된 HEAD에서 그 브랜치를 rebase·bisect하는
  중이면 그 브랜치는 현재 브랜치도 아니고(HEAD가 분리됨) `%(worktreepath)`도 비어 체크아웃으로
  보이지 않는다. 그 브랜치는 기록된 뒤 git이 지우기를 거부하고 기록은 남는다.
  목록에서는 같은 이름·같은 해시로 빠지지만, 그 브랜치가 움직이면 "같은 이름의 브랜치가 지금 다른
  커밋에 있습니다"로 지운 적 없는 브랜치가 보인다.
- 기록이 중간에 실패하고 ref를 되돌리기도 실패하면 ref는 비켜 선 커밋에 남아, 다음 Delete가 ref를
  다시 옮길 때까지 `git log --all`에 보인다. `deleted …` 항목을 쓴 뒤 되돌아오는 이동만 실패하면
  지우지 않은 브랜치의 항목이 reflog에 남아 위와 같이 보일 수 있다.
- 여러 개 되살리기에서 `.remote`는 썼는데 `.merge`만 실패하면 `branch.<이름>.remote`만 남는다(한 개
  되살리기도 같다).
- 언어를 mod 안에서 바꾸는 방법이 없다.
- Windows에서는 실제 기기로 확인하지 못했다. 언어 판정(PowerShell을 PATH로 찾는지, 출력의 꼴과
  인코딩, 5초 안에 답하는지, 표시 언어와 지역 형식이 다른 기기에서 어느 쪽을 바라는지), Files
  panel의 폴더 읽기와 찾기 훑기(PowerShell, 폴더 링크를 따라가는지), 권한 없는 폴더의 오류, Copy
  Path의 구분자가 모두 미확인이다.
- Files panel의 찾기 목록을 다시 읽는 주기는 마지막 목록이 들어온 때부터 잰다. 10초 타이머와
  겹치면 실제 간격은 10~20초가 될 수 있다.
- 저장소 안의 찾기 목록은 git이 추적 파일 전체와 새 파일 전체를 각각 한 번에 내고 그 뒤
  20,000개에서 자른다. 한 출력은 경로마다 경로 길이에 1바이트를 더한 크기라, 경로가 평균 60바이트면
  추적 파일(또는 새 파일)이 약 14만 개를 넘을 때 `exec`의 출력 한도(8 MiB)를 넘는다. 그때나 한
  호출의 시간 한도를 넘을 때 목록을 읽지 못할 수 있다(한도를 넘은 `exec`의 동작은 확인하지 않았다).
  저장소 밖 큰 폴더를 훑는 시간은 재 보지 않았다.
- 새로고침이 읽은 폴더는 새로고침의 결과가 이긴다. 새로고침이 도는 사이 같은 폴더를 닫았다 다시
  펼쳐 더 새로 읽었으면 다음 새로고침까지 한 번 옛 항목이 보인다.
- Git 버튼과 VCS widget 블록은 macOS에만 있다. 다른 OS에서는 `cmd-shift-g`와 Commit panel의 Git Log
  버튼으로 Log panel을 열고, VCS widget은 Commit list 툴바 왼쪽 끝에 있다. 버튼은 탭 바 밖의 블록이어서 Changes 버튼과의 사이에 탭 바의 오른쪽 여백 12px와 VCS widget 블록이 끼어, 탭 바 안의
  두 버튼처럼 붙어 있지 않다.
- Log tab에서 Commit list가 약 280px보다 좁으면 필터 단추와 검색칸 토글, 모두 지우기를 다 ⋯ 뒤로 접어도
  검색칸의 입력 칸이 40px보다 좁아진다. 도구 단추는 접지 않는다.
- User 필터에서 고른 이름은 대소문자까지 같은 작성자만 건다. 다만 Match Case를 끈 검색이나 직접
  친 글자가 함께 걸린 동안에는 대소문자만 다른 작성자(`bob`과 `Bob`)도 걸린다.
- 영어 시스템과 Windows·Linux에서는 화면을 확인하지 못했다. 한국어 macOS에서만 확인했다.
- 원격 space에서 Last commit group은 화면으로 확인하지 못했다.
- Commit은 체크한 경로를 한 호출로 넘기므로, 아주 많은 파일을 체크하면 시스템의 인자 길이 한도에
  걸릴 수 있다.
- 비밀번호, passphrase, GPG PIN 입력 창이 없다. `exec`에 입력을 넘길 길이 없고, 받으려면 비밀번호가
  디스크 파일을 거치는 도우미가 필요하기 때문이다. 입력을 요구하는 원격에서는 푸시, fetch, pull,
  업데이트, 태그 푸시가 기다리지 않고 바로 실패하고 credential helper나 SSH agent를 설정하라는 안내를
  git 글 앞에 붙인다. 판정은 `git-remote.js`의 `cannotReach` 한 곳이다: push는 종료 코드 128(원격에
  닿거나 읽지 못함)만, fetch는 실패 전부. 원격이나 훅이 거절한 push(종료 코드 1)는 git 글만 보인다.
- 메뉴 막대가 없다. git 메뉴는 VCS Operations popup(`cmd-shift-v`)이다. `cmd-shift-v`는 Commit
  panel이나 Log panel이 보일 때만 열린다.
- 알림에는 버튼을 하나만 달 수 있다. 리베이스가 편집 중단에서 멈춘 알림에는 "계속 · 중단" 버튼이
  없고, VCS widget이나 Commit panel에서 잇거나 중단한다.
- Branch tree의 F2는 Herdr 전역 키(탭 이름 바꾸기)가 먼저 가져가므로 쓰지 않는다. 브랜치 이름은
  우클릭 메뉴의 "이름 변경…"으로 바꾼다.
- Branch tree와 Commit list의 팝업 메뉴에는 하위 메뉴가 없다. 현재 브랜치의 추적된 브랜치와 VCS
  widget 팝업의 태그 푸시는 두 번째 메뉴로 열린다.
- VCS widget 팝업의 별은 보이기만 한다. 즐겨찾기는 Branch tree에서 바꾼다. 위젯은 360px에서 긴 브랜치
  이름을 줄인다. 위젯 블록이 내용 너비를 따르는 `layout.resize`와 팝업 안 하위 메뉴(오버레이 밖까지
  그려지는지, 그 위의 클릭이 팝업 밖 클릭으로 닫히지 않는지)는 Herdr 동작에 기댄다.
- squash·fixup에서 멈춘 뒤 메시지를 고치고 바로 뒤에 squash가 또 있으면, 마지막 메시지가 그 뒤 커밋의
  메시지까지 대신한다.
- edit으로 멈춘 뒤 그 위에 커밋을 더 만들고 Continue에서 메시지를 고치면, 고친 메시지는 적용되지 않는다.
- 아주 많은 파일을 나눠 적용하는 패치는 뒤 부분이 거절되면 앞 부분이 적용된 채 남는다.
- Apply Patch dialog에는 파일을 고르는 창이 없다(플랫폼에 파일 선택 API가 없고 폴더 선택만 있다). 경로를
  입력하거나 📁로 폴더를 고르고, 📁는 이 컴퓨터의 space에서만 보인다. 1 MiB보다 큰 패치 파일은
  "패치가 1 MiB보다 큽니다"로 거절한다.
- Create Patch dialog와 Apply Patch dialog에는 변경 목록 칸, Diff 칸, "클립보드에서 즉시 패치 분석 및 적용"이 없다.
- 패치 파일 설정 창의 "응답 없음" 문구는 주인을 늘 Log panel이라고 부른다(Commit panel이 주인일 때도).
- git-tools 탭이 자기 창을 기록하지 못하면(Herdr가 창 id를 주지 않고, 탭이 열릴 때 포커스가 그 탭에
  없을 때) 그 탭에 포커스가 있어도 패널은 space 폴더를 따른다. 포커스를 다시 주면 그때 기록한다.
- Merge Revisions dialog의 가운데 칸은 줄 색이 있는 편집기가 아니다. 결과를 직접 고치려면 "결과
  직접 편집"으로 색 없는 편집기 모드로 바꾸고, 다시 눌러 그림으로 돌아온다. 열린 동안 다른 쓰기를
  받아 다시 읽지 않는다.
- Conflicts dialog의 덮어쓰기 확인은 고치지 않은 파일에서도 한 번 더 뜰 수 있다(잃는 쪽은 없다).
- 멈춘 Smart operation이 남긴 stash는 Commit panel의 새로고침이 되돌린다. Commit panel이 닫혀 있으면
  그때까지 미뤄진다.
- 픽스업·다음으로 스쿼시의 커밋은 됐는데 다시 쌓기가 그 뒤에 실패하면 `fixup!` 커밋이 남는다.
  Commit panel이 다른 저장소를 보고 있으면 대상 커밋을 받지 않고 아무 일도 일어나지 않는다.
- 리베이스… 창에는 `--interactive`가 없다(커밋 리베이스 창을 쓴다). `--update-refs`는 git 2.38부터라
  하한(2.37)의 git에서는 git의 오류로 실패한다.
- 여러 커밋을 고른 Commit details에서 파일의 Diff는 그 파일을 고친 가장 새 커밋의 변경이다.
- Stash tab의 Diff 표시는 stash 전체가 아니라 파일 하나의 Diff tab이다.
- 작업 트리 비교는 추적하는 파일만 본다. 추적하지 않는 새 파일은 목록에 없다. 교체된 비교 탭은
  옛 자리가 아니라 새 자리에 열린다.
- 떨어진 여러 커밋의 패치는 사이의 고르지 않은 커밋도 담는다.
- 새 워크트리의 위치는 전체 경로만 받는다(`~`와 상대 경로는 거절). 새 space가 열리지 않아도 따로
  알리지 않는다.
- Git console은 쓰기 흐름 안에서 `READ` 없이 부르는 읽기도 기록한다. 쓰기 명령마다 기록 파일(최대
  512 KiB)을 다시 쓰고 창을 다시 그리므로, 명령이 많은 동작(Rollback 등)은 한 번에 십수 번 다시 그린다.
- "콘솔에서 보기"는 글로 맞춘다. 띠가 git의 오류를 담지 않은 우리 문장만 보이면 콘솔에 기록이 있어도
  링크가 없고, 읽기의 실패라도 최근 실패 20개에서 기억한 첫 줄을 담으면(같은 exec 실패, 같은 진행 문구 등)
  링크가 있다. 모듈 코드를 사본들이 함께 쓰지 않는 Herdr 빌드에서는 대화상자와 다른 Commit panel이 받은
  띠에서 링크가 빠진다(3절 "사본과 상태"). 콘솔은 그 기록이 아니라 끝을 보인다. 날짜 줄의 "오늘"은 다시 그릴 때 바뀌므로, 자정을 넘긴 뒤
  아무것도 다시 그리지 않으면 잠시 어제 날짜를 "오늘"로 보인다.
- 커밋 리베이스 창의 F2(수정)는 Herdr 전역 키가 먼저 가져갈 수 있다(확인하지 않았다). 셀 더블클릭으로도
  고친다.
- 히스토리 편집의 Smart dialog는 리베이스의 이름("Git 리베이스 문제", "스마트 리베이스")을 쓴다.
- Windows와 Linux에서는 git 동작의 화면(VCS widget의 Log panel 자리, 원격 쓰기 길 포함)을 확인하지
  않았다.
- diff는 통합 보기뿐이다. Commit panel은 이름 변경을 감지하지 않아서, 이름이 바뀐 작업 파일은
  삭제된 파일과 추가된 파일로 따로 보이고 추가된 쪽의 diff는 파일 전체다.
- Diff 화면의 구문 색은 hunk 첫머리부터 읽으므로, hunk가 여러 줄 주석이나 문자열 한가운데서
  시작하면 그 hunk의 앞 줄은 코드로 잘못 칠해진다. HTML 계열(`.vue`, `.svelte` 등)의 `<script>`·
  `<style>` 본문 안에서 시작하는 hunk는 여는 태그를 보지 못해 HTML 글로 읽으므로 거의 단색이다.
  CSS 계열만은 깊이 0에서 `;`로 끝나는 선언 줄(`color: red;`)을 만나면 규칙 안에서 시작한 것으로
  고쳐 읽는다. SCSS 맵 항목(`xs: 0,`)과 `$`·`@` 변수는 이 추정에 들지 않는다.
- Diff 화면은 JSX·TSX 태그 사이 글을 코드로 읽는다. 그래서 글 속 아포스트로피(`<b>don't</b>`)는
  문자열을 열어 그 줄 끝까지, `:`·`,`·`(` 같은 글자 뒤의 `/`(`<p>Price: /month</p>`)는 정규식을
  열어 같은 줄의 다음 `/`까지 문자열색이 된다. `}`와 태그의 `>` 뒤 `/`는 정규식으로 보지 않는다.
  태그 사이 글과 코드를 가르려면 JSX 문법을 따로 읽어야 한다. `<`나 `}` 바로 뒤의 정규식
  (`a < /x/.test(s)`)은 색이 없다.
- Diff 화면은 `.h`를 C++로 읽어, C 코드의 `new`·`class` 같은 이름이 키워드색이 될 수 있다.
  `<script>`·`<style>` 본문이 Sass·Stylus·템플릿처럼 JS·JSON·CSS가 아닌 언어면 단색이다.
- Diff 화면에서 보이는 칸에 ASCII가 아닌 글자(한글, 한자, 이모지 등)가 있고 그 뒤에 다른 색 조각이
  오는 줄(`t("저장");`)은 색 조각을 나란히 그려서, 조각 경계마다 약 0.65 px씩 오른쪽으로 밀린다
  (조각 11개쯤에 한 칸).
- File tab의 편집기는 편집기 문법 묶음에 없는 언어를 가까운 문법으로 칠하므로, 그 언어에만 있는
  키워드는 색이 없다. 가까운 문법이 없는 형식(Vim script, Nix, Pug, Stylus, AsciiDoc, CSV,
  `yarn.lock` 등)은 색 없이 보인다. Sass 들여쓰기 문법(`.sass`)은 편집기 스스로 Haml 문법으로
  칠한다. CSS 문법은 중괄호 없는 이 문법에 색을 하나도 내지 않아서 빌리지 않는다.
- 원격 space는 폴더 감시가 안 되어 10초 타이머로만 새로 읽는다. 저장소는 한 번에 하나다.
- 다른 worktree의 git 폴더는 저장소 루트 밖에 있어 감시되지 않는다. 그런 worktree에서 터미널로
  커밋하면 작업 파일의 Diff tab은 다음 10초 읽기에 따라온다.
