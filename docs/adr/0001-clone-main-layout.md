---
status: accepted
---

# `main` 레이아웃을 복제해 패널 자리를 만든다

Commit panel을 우상단 Changes 버튼으로, Files panel을 Files 버튼으로 열고 Git panel을 창 하단에 고정하려면 레이아웃 구조를 바꿔야 한다. Herdr의 내장 `main` 레이아웃은 구조 변경을 받지 않으므로, 설치 스크립트가 `main`을 `git-tools` 레이아웃으로 복제해 `changes`와 `files` 자리의 mod를 바꾸고 하단 패널을 넣는다. 탭 바 mod(`sheet-tabs`)는 복제하지 않는다. Git panel을 여닫는 Git 버튼은 탭 바 안에 넣지 않고, 탭 바 블록을 row로 감싸 그 오른쪽에 mod의 블록으로 둔다.

## `main`의 구조와 Git panel의 자리

Herdr 0.1.19 이상의 `main`은 작업 영역과 사이드 패널을 둥근 카드 `sheet`(row) 하나에 담는다. `work` = `[tabs, work-body, work-bottom]`, `work-body` = `[sheet-left-margin, sheet, sheet-right-margin]`이고, 시트 둘레의 8px 여백은 이 여백 노드들이 맡는다. 상태 줄은 없다. git-tools는 이 `main`만 지원한다. `sheet`가 없는 `main`(Herdr 0.1.18 이하)이면 변환이 멈추고, 설치는 아무것도 쓰기 전에 Herdr를 0.1.19 이상으로 업데이트하라고 알린다.

Git panel은 시트 아래의 별도 카드다. `work-body`에서 `sheet`의 자리를 column `git-work` = `[sheet, git-log]`(gap 8)로 바꾸고, Git panel stack `git-log`에 `sheet`의 `background`와 `corners`를 옮겨 단다. 패널 안의 화면은 `bare`로 테두리 없이 그리고, 둥근 모서리는 카드가 자른다.

- **여백 노드를 따라간다.** 좌우 여백은 `sheet-left-margin`과 `sheet-right-margin`, 아래 여백은 `work-bottom`이 그대로 주므로 Git panel이 시트와 같은 선에 선다. 사이드바를 숨기면 탭 바가 왼쪽 여백 노드를 id로 보이는데, 그 노드도 제자리에 있다.
- **옵션 `set`을 건드리지 않는다.** Pane gaps(`options.pane_gaps.set`)는 노드 id `sheet`, `main`, `panel`을 패치하고, 레이아웃 리더는 모르는 id나 구조 변경을 거절한다. 세 노드를 id와 구조 그대로 두고 새 노드는 그 밖에 두므로 옵션 선언을 고칠 일이 없다. Pane gaps를 켜면 시트의 모서리가 꺼지고 `main`과 `panel`이 각자 둥글어지며, Git panel은 자기 모서리를 가진 카드로 남는다.
- **경계를 끌 수 있다.** `work-body`는 크기를 조절할 수 없는 row라서, Git panel은 자기 column 안에 있어야 높이를 끌어 바꿀 수 있다. `gap`은 row·column의 속성이고 크기 조절(`resizable`)과 따로 정해진다. Herdr의 Pane gaps도 `sheet`에 gap을 주면서 `panel`의 폭 조절은 그대로 둔다.

## Considered Options

- **`mod.json`의 `"place": "bottom"` / `"right"` 자동 도킹.** 빈 mod 두 개로 실험했다. 실행 중에도, Herdr 재시작 뒤에도 내장 `main`에 붙지 않았다(화면, `layouts/.state/main.json`, `seen.json` 모두 변화 없음).
- **복제 없이 pane·탭으로 열기.** 업데이트 단절이 없지만 우상단 버튼과 하단 고정 패널을 만들 수 없다.
- **`tabs`까지 복제해 버튼을 추가.** 버튼 라벨을 바꾸고 Git 버튼을 Changes 버튼과 같은 간격으로 놓을 수 있지만 탭 바도 Herdr 업데이트를 받지 못한다.

## Consequences

- `git-tools` 레이아웃은 이후 Herdr의 `main` 변경을 받지 못한다. 설치 스크립트를 다시 실행하면 현재 `main`에서 다시 만든다. 그래서 변환은 `main`의 구조가 바뀌어도 실패를 알리도록, 기대하는 노드(`work`, `tabs`, `work-body`, `sheet`, `panel-body`, `changes`, `files`)가 없으면 멈춘다.
- Git panel의 모양은 `sheet`에서 옮겨 단 값으로 굳는다. Pane gaps가 시트에 주는 gap(4·8·12)과 달리 시트와 Git panel 사이는 늘 8px이다.
- 그림(루트 `preview`)은 빼므로 Settings는 `git-tools` 레이아웃을 그림 없는 틀로 보인다. Herdr의 그림은 Git panel이 없는 `main`의 것이다.
- 다시 만들 때 옛 파일에서는 `cloned_from`과 `link_handlers`만 옮긴다. Herdr는 링크를 처리하는 mod를 레이아웃의 `link_handlers`에 한 번만 넣으므로, 다시 만들며 잃은 목록은 돌아오지 않는다.
- Changes와 Files 버튼의 라벨은 그대로 남는다. 버튼은 mod가 아니라 레이아웃 노드 id `changes`와 `files`를 열기 때문에 두 블록은 id를 유지하고 내용만 바뀐다. Files panel은 Git 버튼과 달리 모든 OS에서 바꾼다.
- Git 버튼은 탭 바 밖의 블록이다. Changes 버튼과의 사이에 탭 바의 오른쪽 여백이 끼어 간격이 탭 바 안의 버튼 사이보다 넓다. 탭 바의 오른쪽 끝에 창 버튼이 있는 OS에서는 블록이 그 바깥에 놓이므로 macOS에서만 넣는다.
- VCS widget(현재 브랜치, 받을·보낼 커밋 수, 진행 중 동작)도 같은 row의 블록으로 Git 버튼 왼쪽에 둔다(`git-vcs-widget`). 블록은 240px로 만들어지고, 위젯이 그려지면 `layout.resize`로 위젯 내용 너비에 맞춰진다. 위젯은 360px까지 넓어지고 그보다 긴 브랜치 이름은 줄여 보인다. Git 버튼과 같은 이유로 macOS에서만 넣고, 다른 OS에서는 포커스를 따르는 Log panel의 Commit list 툴바 왼쪽 끝에 같은 위젯을 그린다. 위젯이 생기기 전에 만든 `git-tools` 레이아웃에 다시 설치하면 그 자리에 더해진다.
- `main` 레이아웃으로 돌아가면 Herdr의 원래 Changes와 Files가 그대로 있다.
- 저장소는 Herdr 갤러리용으로 `toMainGit(main, { button: false })`로 만든 공용판 스냅숏 `layouts/git-tools.json`을 함께 싣는다. 만든 Herdr 버전의 `main`에 묶이므로, 앱 홈의 `main`에서 다시 만든 것과 다르면 `layout.test.mjs`가 실패한다.
