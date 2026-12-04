# herdr-git

**English** | [한국어](README.ko.md)

Git tools for the [Herdr](https://herdr.dev) desktop app. Commit, push, browse history and
branches, stash, merge, rebase, resolve conflicts and fix older commits without leaving the
window.

![git-tools](preview.png)

**Contents:** [Install](#install) · [Screens](#screens) · [Git operations](#git-operations) ·
[What it runs and writes](#what-it-runs-and-writes) · [Known limits](#known-limits) ·
[Icons and size](#icons-and-size) · [How it's built](#how-its-built) ·
[Contributing](#contributing) · [License](#license)

## Install

You need Herdr 0.1.19 or later running, `node`, and `git` 2.37 or later on every machine
your spaces run on. Then:

```sh
git clone https://github.com/ukkiee/herdr-git
cd herdr-git && node install.mjs
```

`install.mjs`:

- copies the mod, writing only the files that differ from what is installed and removing
  the mod's scripts this repository no longer has;
- builds the `git-tools` layout from your current `main` layout and switches to it;
- adds the [keys](#keys);
- on macOS, also puts a Git button and the VCS widget beside the tab bar.

If your `main` layout isn't shaped the way it expects, it says which part is missing and
changes nothing; with the `main` of a Herdr older than 0.1.19, it asks you to update
Herdr. It also stops, changing nothing, when the app home's `mods/git-tools` is a link or
this clone's own mod folder (with `HERDR_APP_HOME` set to the clone, say): a copy there
would delete the clone's tests.

Everything lives in that `git-tools` layout, a copy of Herdr's `main`. Herdr's own layout
and its Changes and Files panels are left as they are. What the mod runs and writes is
listed under [What it runs and writes](#what-it-runs-and-writes).

### From Herdr's gallery

Adding it from Herdr's layout gallery copies this repository's `layouts/git-tools.json`
and `mods/git-tools/` into the app home. `install.mjs` doesn't run, so:

- **The layout is the same on every OS.** It is built from the `main` layout of the Herdr
  version named in its `cloned_from`.
- **There is no Git button.** The VCS widget sits in the Log panel's toolbar, and
  `cmd-shift-g` or the Commit panel's toolbar shows the Git panel.
- **The keys aren't added.** Add the `layout:git-tools` section of this repository's
  `keys.json` to yours. If Herdr added the layout or the mod under another name (next
  point), the section's name comes from the layout's file (`layouts/git-tools-2.json` →
  `layout:git-tools-2`), and the name in `mod.open:git-tools` and `git-tools.vcs-ops` from
  the `content.mod` in that file (`mod.open:git-tools-2`, `git-tools-2.vcs-ops`). The two
  may differ: if you had the mod but not the layout, the section stays `layout:git-tools`.
- **Adding it again doesn't replace what you have.** Herdr keeps your `git-tools` layout
  and mod and puts the new ones beside them under other names, such as `git-tools-2`. The
  new mod works under its new name, with its own Git console and settings; the two take
  turns writing to a repository and read each other's changes. Their panels follow each
  other's tabs only when both are this version or later: an older `git-tools` panel writes
  to the space's folder even while a `git-tools-2` tab has the focus. So bring the
  `git-tools` you had to the same version, or remove it: run `node install.mjs`, or replace
  your `layouts/git-tools.json` and `mods/git-tools/` with this repository's. A copy from
  before the Git panel also keeps the Log panel alone, with the Git console as a space tab.
- **A linked mod folder needs the same name as its link.** The mod reads its name from
  where its files really are, so a `mods/git-tools` that links to a folder of another name
  (`~/dotfiles/herdr-git`) breaks its dialogs, menus and Git panel. Name the folder it links
  to as the link.

Running `node install.mjs` later rebuilds the layout from your own `main`.

### Keys

| key | does |
|---|---|
| `cmd-k` | opens the Commit panel, with the keys going to its list |
| `cmd-shift-g` | shows or hides the Git panel |
| `cmd-shift-v` | opens the VCS Operations popup (while the Commit panel or the Log panel shows) |

All three work only in the `git-tools` layout. A key you already use for something else is
left alone; `install.mjs` says so, and you can bind the action to another key in
`keys.json`.

### After a Herdr update

**Run `node install.mjs` again after every Herdr update** (and after `git pull` here).

The `git-tools` layout is a copy, so it doesn't pick up changes Herdr makes to `main`; the
install rebuilds it from your current `main`. Changes you made by hand to
`git-tools.json` are lost then, except its `link_handlers` (the mods that take
Ctrl/Cmd-clicks on terminal links), which stay as they were.

### Back to `main`

Press `cmd-shift-l` (Herdr's layout switch) until `main` shows: each press moves to the
next layout. Herdr's own Changes panel is there unchanged.

To come back, press it until the `git-tools` layout shows, or run `node install.mjs`.

### Remove it

1. Switch to `main`.
2. In the app home, delete `mods/git-tools/`, `git-tools/` and `layouts/git-tools.json`.
3. Delete the `layout:git-tools` section of `keys.json`.
4. Herdr may also have left `layouts/.state/git-tools.json` and the `git-tools.bus`,
   `git-tools.lock`, `git-tools.lang`, `git-tools.menu-rows`, `git-tools.menus` and
   `git-tools.tabs` keys in `shared.json`; all are safe to delete.

Rollback and deleted-branch records stay in each repository until git expires them. Run
these there to drop them at once (they can't be restored after that):

```sh
git update-ref -d refs/git-tools/rollback
git update-ref -d refs/git-tools/deleted-branches
```

`git config --remove-section gittools` drops the favorites (and `gittools.scripted`).

## Screens

- **Commit panel** (Changes button, `cmd-k`)
  - Changed and unversioned files as a checkbox tree. Only the checked files are
    committed, whatever git has staged.
  - Amend, Commit and Push…, Rollback…, Restore Rolled-Back Changes…, Show Diff. With
    Amend on, the files of the last commit show at the bottom.
  - A **Stash** tab beside **Commit** lists your stashes while there are any.
  - During a merge, rebase, cherry-pick or revert it shows what is in progress and the
    conflicted files with **Resolve**, and the commit button goes on with the operation.
- **Files panel** (Files button)
  - The focused pane's folder as a tree. Names are colored by their git status, with a
    dot beside folders with changes inside.
  - A search box finds files by part of their path. Press a file to open it in a **File
    popup**; Cmd-click it (Ctrl-click on Windows and Linux) to open it beside the focused
    pane, to edit (a **File tab**).
  - Right-click a row for Open Beside, Open in New Tab, Copy Path and Copy Relative Path,
    plus Show Diff on a changed file and Reveal in Finder on macOS for a space on this
    computer.
- **Git panel** (under the work area; the Git button beside Changes, `cmd-shift-g`): a
  **Log** tab and a **Console** tab, and Hide. The tab behind keeps its place, and while Console
  is in front the Log tab stops its checks, as when the panel is hidden.
- **Under a peek** (a sub-agent clicked in the sidebar opens it over the window): the
  Commit panel, the Files panel, the Log panel and the VCS widget keep the repository they
  showed and start no read while its terminal has the keyboard, then catch up within 1 s
  of it closing.
- **Log panel** (the Git panel's Log tab)
  - Branch tree: current branch, then favorites, then by name. Checkout, new branch,
    merge, rebase, update, rename, compare, delete, deleted branches, fetch, favorites,
    My Branches.
  - Every commit with a graph. Search by text or hash, Branch / User / Date / Path
    filters, graph and view options, Go to Hash/Branch/Tag. In a narrow Log panel the
    filters that don't fit are behind ⋯ after the filter buttons.
  - The selected commit's files and message.
  - Shift- and Cmd-click pick several commits. Right-click a commit or a file for the
    operations below.
- **VCS widget** (left of the Git button on macOS, left end of the Log panel's toolbar
  elsewhere)
  - The current branch with the commits to pull (↓) and to push (↑), or the operation in
    progress with continue ≫ and abort ■. On macOS its block is as wide as the branch
    name.
  - Click it for a popup right below it: Update Project, Commit, Push, New Branch, New
    Worktree, Checkout Tag or Revision, and every recent, local and remote branch
    (favorites first) and tag. Each branch's menu opens beside its row inside the popup.
- **VCS Operations popup** (`cmd-shift-v`)
  - The Git menu in one popup: Commit, Push, Update Project, Pull, Fetch, Merge, Rebase,
    Branches, New Branch, New Tag, Reset HEAD, New Worktree, Show Git Log, Patch (Create
    Patch, Apply Patch, Apply Patch from Clipboard), Uncommitted Changes (Stash Changes,
    Unstash Changes, and Rollback while the Commit panel shows), Manage Remotes and Git
    Console.
  - The first 10 rows, Commit to New Tag, are numbered 1 to 9 and 0: press a number to
    run that row.
- **Progress bar**: while git-tools runs a git write (a commit, a pull, a push, a
  fetch…) the bottom of the Commit panel and the Log panel names it over a sliding bar.
- **Diff popup**: opens a file's diff over the window. Double-click a file, or press Enter
  or Show Diff on it, in the Commit panel, Commit details, the Stash tab or a compare,
  History or Update Info tab; in the Files panel, press Show Diff in a row's menu or the
  File popup's header.
  - **Keep Beside** (only when a pane had the focus as the popup opened) moves it to a
    pane right of that pane, **Open in New Tab** to a Diff tab; ×, Esc or a click outside
    closes it.
  - While a diff kept beside has the focus, the panels show its repository.
- **Diff tab**: one file's unified diff with line numbers, the same screen as the Diff
  popup and a diff kept beside. A language it has rules for shows in its syntax colors,
  and a working file's diff follows the file as it changes.
  - These open a Diff tab directly: a double-click in the Restore Rolled-Back Changes and
    Rebasing Commits dialogs, Show Diff in a New Tab in Commit details, Show Diff in New
    Tab in the Stash tab, and Show Changes to Parents on a merge commit (a tab per
    parent).
- **File popup**: a file from the Files panel over the window, read only, with line
  numbers and syntax colors. It follows the file and its git status as they change.
  - Show Diff (a changed file; it comes and goes with the change) opens its Diff popup instead; **Keep Beside** and **Open in
    New Tab** move it to a File tab, at the line you were looking at; ×, Esc or a click
    outside closes it.
- **File tab**: the file to edit, in a tab or a pane beside. Edit Source in Commit details
  opens one too; Open Repository Version opens a commit's file read only.
  - Saved only with `cmd-s` (`ctrl-s` on Windows and Linux) or Save. The header says when
    there are unsaved edits, and when the file on disk was deleted or can't be read.
  - When the file changed on disk since you started editing, saving writes nothing and
    asks: Overwrite, or Reload from Disk and drop your edits. Without edits a change on
    disk just loads, with the cursor and the view where they were (Cmd+Z takes it back).
  - A save keeps the file's line ends (`\r\n` or `\n`). A deleted file, or one you can't
    write, keeps your edits and says why.

### User filter

Type a few letters: the repository's authors narrow as you type. Check several people
by clicking or with ↑ ↓ and Enter; the list keeps the commits of any of them. Enter with
no row selected adds what you typed as a part of a name or email to match.

### File icons

Files and folders in the changed-file trees, the Files panel and a diff's header
show the [Atom Material Icons](https://github.com/AtomMaterialUI/iconGenerator) icons
(the light or dark variant with Herdr's look). See [Icons and size](#icons-and-size) for
their license.

### Language

The screens are Korean when your computer's first preferred language is Korean, and
English otherwise. There is no switch in the mod.

- macOS reads the system's preferred languages.
- Linux reads the `LC_ALL`, `LC_MESSAGES` and `LANG` variables.
- Windows reads its display language (not yet checked on a real Windows machine).

A space on another machine still follows the computer the window is on. After changing
the system language, restart Herdr. git's own messages are shown as git writes them.

## Git operations

- **Stash** with a message, keeping the index or including untracked files. From the
  Stash tab: apply, pop (restoring the index, or onto a new branch), drop and clear.
- **Merge, Rebase, Pull, Update Project**: straight from a branch's menu, or from a
  dialog with options.
  - Update Project fetches and merges or rebases your branch (or resets it to the remote
    branch), then an **Update Info** tab lists what came in.
  - Update brings a branch you aren't on up to its remote branch without checking it out.
- **Cherry-Pick** and **Revert Commit** for one commit or several, or for some files of a
  commit (Cherry-Pick Selected Changes, Revert Selected Changes).
- **Reset Current Branch to Here…** (soft, mixed, hard, keep) and **Reset HEAD…**. A hard
  reset records your local changes first; Restore brings them back, staging included,
  even onto another commit.
- **Fix older commits**: Undo Commit, Edit Commit Message, Fixup, Squash Into, Drop
  Commits, Squash Commits, extract or drop some files of a commit, and Interactively
  Rebase from Here (reorder, pick, edit, reword, squash, fixup, drop in one dialog).
  Commits already pushed to `main` or `master` can't be edited.
- **Conflicts**: when an operation stops on conflicts, the Conflicts dialog opens. Accept
  yours or theirs per file, resolve every simple conflict at once, or open the
  three-pane Merge Revisions dialog and pick chunk by chunk.
- **Smart operation**: when local changes are in the way of a checkout, merge, pull,
  rebase, cherry-pick, revert or a history edit, see the files and let git-tools stash
  them, run it, and put them back. Fixup and Squash Into are the exception: they commit
  your checked changes. Force Checkout records your changes before it throws them away.
- **New Tag, Rename branch, Push All up to Here, Push Tag.**
- **Remotes**: Manage Remotes lists every remote with its URL (a password or token in it
  hidden); add, edit or remove one
  there (or edit and remove from a remote's folder in the Branch tree).
- **Patches**
  - Create Patch from commits (Log panel) or from the local changes you check (VCS
    Operations popup), to a file or the clipboard.
  - Apply Patch from a file or the clipboard, picking which of its files to apply. A
    patch that doesn't fit is applied with a 3-way merge, and conflicts open the
    Conflicts dialog.
- **Compare and browse** in space tabs: two branches' own commits, the working tree
  against a branch or a commit, two commits, a file against its commit's parents, the
  repository at a revision, history up to a commit, Get from Revision or Branch. While
  one of these tabs has the focus, the panels show the repository it was opened on.
- **New Worktree** from a branch, opened as a new space.
- **Git console**: the Git panel's Console tab (a space tab in other layouts) with every
  git command git-tools ran that may change the repository and its output (the start and
  the end of a long one), under a row for each day, with passwords and tokens in URLs
  shown as `***`. An error strip has View in Console when the console has that failure.
  Clear All empties that console only: the log stays for the others, and Git Console or
  View in Console shows all of it again on the console they bring forward. In a Console
  tab an older version opened, Clear All may stay off after a restart: close the tab and
  open Git Console again. Soft-Wrap cuts
  long lines to the width, in every console at once.

### Undo a rollback or a branch delete

**Rollback** records the files it is about to throw away inside the repository first.

- **Right after it**, a row under the Commit panel says `Rolled back N files.` with
  **Restore…**.
- **Any time later**, the toolbar's **Restore Rolled-Back Changes…** lists the last 50
  rollbacks. Pick one, check the files (double-click one to see its diff), press Restore.
- **A file you changed again** since the rollback is never overwritten: it is skipped
  and the dialog says why.
- **A new file still on disk** as it was recorded (rolled back with
  `Delete local copies of added files` off) counts as restored.
- **What was staged comes back too**, so `git status` reads as it did before the
  rollback. A file you staged something else for since keeps that staging, and the
  dialog says so.

**Deleting a branch** records it in the repository first.

- **Right after it**, a row under the Log panel says `Deleted branch 'x' (1a2b3c4).` with
  **Restore**: the branch comes back at the same commit, tracking the same remote branch,
  without checking it out.
- **Any time later**, the Branch tree's **Deleted Branches…** button lists the branches
  deleted in this repository, newest first; check several and press Restore. git keeps
  them for about 30 days.
- **A branch of that name made meanwhile** is left alone.
- **A branch checked out in another worktree** isn't deleted, and the error names that
  worktree.

### Force push

- **Force Push** sits under the ▾ next to Push in the Push dialog. It is **always
  `--force-with-lease`**: git refuses if someone pushed to the remote branch since your
  last fetch. A plain `--force` is never used.
- **It is disabled on `main` and `master`**, including a branch that pushes to a remote
  `main` or `master`.
- **There is no place to type a password**, passphrase or GPG PIN. A remote that asks
  for one doesn't hang: the push fails and the dialog shows a hint to set up a credential
  helper or SSH agent, then git's error. Your commit is already made; set it up and
  press Push again. A push the remote or a hook refused shows git's error alone.

## What it runs and writes

- **Programs**
  - `git`, in the repository of the focused pane (on the space's machine when the space
    is on another one), and `env` to pass `GIT_TERMINAL_PROMPT=0` to git.
  - The Files panel lists folders with `sh` (PowerShell for a folder on a Windows
    computer) where the space runs. Reveal in Finder runs `open -R`.
  - To pick the language, on your own computer: `defaults read -g AppleLanguages`
    (macOS), `sh -c 'printf …'` printing `LC_ALL`, `LC_MESSAGES` and `LANG` (Linux), or
    `powershell -NoProfile -Command "(Get-UICulture).Name"` (Windows).
  - Saving a merge result and applying a patch from the clipboard run `sh` where the
    space runs (`mkdir -p`, `mktemp`, `printf`, `cp -p`, `mv`, `rm`); saving a merge
    result also reads it with `cat` there.
  - Apply Patch with a `~` path in a space on another machine runs `printenv HOME` there.
  - Saving a File tab runs `sh` where the space runs (`test`, to stop at a file you
    can't write or read). In a space on another machine it then runs, on your own
    computer, `sh` with `hc file write --on` taking the text on its input and `rm` for
    the copy it read.
- **Network**: nothing goes out but these.
  - `git fetch` when you press Fetch, Pull, Update Project, Update or Checkout and
    Update, or save a remote with Fetch from the remote on.
  - `git pull` for Pull and the branch menus' Pull into.
  - `git push` when you press Push, Force Push or Push Tag.
- **Your repositories**
  - git-tools writes only when you press a button or pick a menu item (commit, rollback,
    checkout, branches, stash, merge, rebase, pull, cherry-pick, revert, reset, history
    edits, tags, remotes, fetch, push and the rest above).
  - It never runs a bare `--force`.
  - It runs `reset --hard` only for Reset with Hard picked and Update Project's Reset to
    Remote Branch, and a forced checkout only for Force Checkout. Each records your local
    changes first (Restore Rolled-Back Changes… lists them as Reset or Checkout) and
    doesn't run if it can't.
  - History edits run `git rebase -i` with a todo list git-tools writes, and never touch
    commits already pushed to `main` or `master`.
  - One write runs at a time per repository: while one runs, the buttons for the others
    are off on every git-tools screen showing that repository.
  - Your git config is left as it is, except for git-tools' own keys in the repository's
    local config: `gittools.favorite` and `gittools.unfavorite` (favorite branches) and
    `gittools.smart-stash` (a Smart operation's stash while its operation is stopped).
- **Rollback records**
  - Each Rollback adds a commit object under the private ref `refs/git-tools/rollback`
    (with its reflog). It isn't a branch or tag and is never pushed, but **the newest
    record shows as one commit in `git log --all`** and in tools that draw every ref
    (like `git stash`).
  - A record also holds what was staged, as a second commit that `git log --all` shows
    beside the newest record.
  - A record the ref no longer points at goes 30 days later, when git's reflog expiry
    runs at `gc` (the default); the newest record stays as long as the ref points at it.
    git-tools deletes none itself.
  - It also leaves an emptied file `git-tools-rollback-index-<id>` in the git folder, one
    for each Commit panel id that rolled back or restored there: 65 bytes in a SHA-1
    repository, 89 in a SHA-256 one. `<id>` is kept in the copy's storage, so copies
    opened with the same props share one; a copy that can't keep it leaves one more file
    each run.
- **Deleted-branch records**
  - Before each Delete, the branch is recorded in the reflog of the private ref
    `refs/git-tools/deleted-branches`. That ref rests on the first commit of HEAD's
    history, so `git log --all` shows no new commit (only that ref's name on the first
    commit).
  - git drops a record about 30 days later, when its reflog expiry runs at `gc`;
    git-tools deletes none itself and changes no git config for it.
  - Records stay in that clone: `push --all` and clone don't carry them.
  - Restoring a deleted branch also writes back its `branch.<name>.remote` and `.merge`
    config.
- **Files in Herdr's app home** (`~/.config/herdr-app`, or `$HERDR_APP_HOME`)
  - `install.mjs` writes `mods/git-tools/` and `layouts/git-tools.json`, and adds three
    keys to `keys.json`.
  - The mod keeps six small values in `shared.json`:
    - `git-tools.bus`: how its screens tell each other the repository changed;
    - `git-tools.lock`: which repository a git-tools write is running on;
    - `git-tools.lang`: the system language last read, `"en"` or `"ko"`;
    - `git-tools.menu-rows`: the items of an open menu that settled after it opened;
    - `git-tools.menus`: how many of its menus are open, so no tooltip covers them;
    - `git-tools.tabs`: its open tabs and the repository each was opened on.
  - Added from the gallery under another name (`git-tools-2`), the mod puts that name in
    place of `git-tools` in these keys but `git-tools.lock` and `git-tools.tabs`, which
    every installed copy shares; it also tells repository changes on `git-tools.bus`. Its
    files go in `git-tools/installed-as/git-tools-2/` instead of the folder below.
  - In a `git-tools` folder there it keeps `console.jsonl` (the Git console, at most
    512 KiB) and `settings.json` (Update Project's method, the Pull dialog's branches,
    graph and view options, Branch tree settings, the console's Soft-Wrap, "don't ask
    again").
  - In the same folder it briefly keeps a `git-tools-result.*` file while a merge result
    is saved or a patch from the clipboard is applied (for a space on another machine, in
    that machine's temporary folder instead).
  - In the same folder a File tab saving to another machine keeps a copy of the text in
    `remote-saves/` (readable by you alone) until `hc` has written it; one left behind
    (a crash, a tab closed before `hc` started) goes at a later save after 10 minutes.
  - It writes to the clipboard only for Copy Revision Number, Copy Path, Copy Relative
    Path and Create Patch to the clipboard, and reads it only for Apply Patch from
    Clipboard.
- **Your files**: a File tab writes its file only when you save it.

## Known limits

### Screens

- **One repository at a time**, the focused pane's. **Submodules** aren't shown on their
  own.
- **A git-tools tab's repository** is followed by the panels only once that tab has
  recorded itself (when it opens, or when it gets the focus); until then they follow the
  space's folder.
- **Right after you come back to a folder**, the Log panel and the VCS widget show what they
  showed there at once but **write nothing until they have found its repository again**
  (usually within 1 second, a few seconds in a large repository): a Fetch, Continue or other
  write pressed meanwhile does nothing, so press it again.
- **No menu bar menu**: the Git menu is the VCS Operations popup (`cmd-shift-v`), and it
  **opens only while the Commit panel or the Log panel shows**. With Console in front of
  the Git panel and no Commit panel, pick the Log tab or open the Commit panel first.
- **At most one button per notification**, so a rebase stopped to edit says where to go
  on (the VCS widget or the Commit panel) instead of offering Continue and Abort.
- **F2 belongs to Herdr** (renaming a tab) before the Branch tree sees it: rename a
  branch from its right-click menu.
- **No submenus in the Branch tree's and the Commit list's menus**: a current branch's
  Tracked Branch opens a second menu. In the VCS widget popup a branch's menu opens beside
  its row, and a tag's Push Tag opens a second menu of remotes. **The Branch tree's tags
  have no menu.**
- **The VCS widget popup's stars** only show favorites; mark them in the Branch tree.
- **The VCS widget cuts a long branch name** that would make it wider than 360px.
- **Commit details hides** when the Log panel is narrower than about 930px, and **names at
  most 12 branches** that contain the commit, then `and N more`.
- **With a `.mailmap`**, the User filter, the Commit list, Commit details and the Push
  dialog show the mapped names. Checking `bob` matches `bob` alone while only names are
  checked. While a text is searched with Match Case off, or letters typed in the User
  popup are in force (and no text is searched with Match Case on), it also matches
  `Bob`: git has one case setting for the text and the authors.
- **Diffs are unified only**: no side-by-side view.
- **Diff syntax colors have gaps.** A line over 4,000 characters stays one color. On a
  line with a character outside ASCII (an accented letter, Hangul, CJK, emoji…), text of
  another color after it can sit a little right of its column. A hunk that starts inside
  a block comment or a long string is colored as code until that ends: the lines above
  the hunk aren't in the diff.
- **A renamed file in the Commit panel** lists as a deleted file and an added file, and
  the added file's diff is the whole file.
- **The Merge Revisions dialog's middle pane is drawn**, not an editor with colored
  lines: to type in the result, switch to Edit Result Directly (a plain editor without
  colors) and switch back.
- **The File tab's syntax colors** come from the Herdr editor's syntax set. Formats
  it lacks (TypeScript, TOML, Terraform, Kotlin, Swift and others) borrow the closest
  syntax, so keywords only that language has stay uncolored; formats with no close
  syntax (Vim script, Nix, Pug, Stylus, AsciiDoc, CSV and others) show without colors.
  The File popup colors lines as a diff does, with the same gaps.
- **Closing a File tab drops its unsaved edits without asking**, and so do closing its
  pane, switching the layout and quitting Herdr: Herdr gives a mod no way to stop a tab
  from closing. A save to another machine already handed to `hc` still finishes; a tab
  closed in the moment before that writes nothing.
- **On another machine, a file you can't read shows as deleted**: Herdr reads it as no
  file. Saving over it is refused.
- **A save replaces the file with a new one** holding the same permissions: a hard link to
  it then keeps the old text, and the file's owner and extended attributes aren't kept.
- **Some files open read only in a File tab**: one with characters that aren't UTF-8 (or
  that holds U+FFFD), one over 400,000 characters, and one in a space on another machine
  when the window is on Windows or that machine has no `sh` (Windows). A file over 1 MiB
  doesn't open. The File popup shows at most 20,000 lines.
- **Text selection in the File popup**: none; Keep Beside or Open in New Tab to copy.
- **The Files panel's search and tree**: the search reads its list again at most every
  10 s while you search, so a file made meanwhile shows within about 20 s. Inside or
  outside a repository it searches the first 20,000 files, and submodules aren't in the
  results. The tree shows at most 500 entries per folder and 5,000 in all.
- **The console's Soft-Wrap counts columns, it doesn't measure**: a monospace font's 0.6
  em each, a CJK character or emoji two. The macOS emoji font draws an emoji a little wider
  than two (about 2.2), so a cut row with many emoji can lose its end. So can one holding
  several emoji that are text by default (`❤`, `✔`, `☺` without the picture selector),
  which count one but may be drawn as pictures, and one in a terminal font wider than 0.6 em.

### Git operations

- **No place to type a password**, passphrase or GPG PIN. A remote that asks for one
  fails at once (push, fetch, pull, update, push tag) with a hint to set up a credential
  helper or SSH agent, then git's words.
- **Commit amends only the last commit** and **commits whole files**, not lines.
- **Editing the message at a stopped squash or fixup**: when another squash follows right
  after it, the message you wrote also stands in for that next commit's message.
- **At a rebase stopped for editing**, when you made more commits on top and then edit
  the message and Continue, git's own Continue runs and the message you wrote isn't used.
- **The Rebase dialog has no `--interactive`** (use Interactively Rebase from Here), and
  **its `--update-refs` needs git 2.38 or later**.
- **A Smart operation's stash** left by a stopped operation is put back by the Commit
  panel's next refresh after the operation ends; with the Commit panel closed it waits.
- **Compare with the working tree** lists tracked files only.
- **A patch of commits that aren't next to each other** also holds the commits between
  them.
- **Apply Patch has no file picker** (Herdr offers a folder picker only): type the
  patch's path, or pick its folder with 📁 in a space on this computer.
- **A patch file over 1 MiB is refused.**
- **Create Patch and Apply Patch have no diff pane.**
- **Apply Patch applies a long file list in parts**: over 1,000 files, or paths that add
  up past 60,000 when each counts as 6 times its length plus 11 (with English names,
  about 10,000 characters of names). When git refuses a later part, the parts before it
  stay applied.

### Rollback and deleted branches

- **Restore doesn't bring back the staging** of a file you staged something else for
  since the rollback, or of a file that was in a conflict; the file itself comes back.
- **Rolling back a submodule** takes back only its staged commit, not its checkout, so
  Restore skips it as changed since the rollback.
- **Restore can overwrite a file edited while it runs.** It checks for changes when it
  starts; a file another program edits in the moment between that check and the write
  (tens of ms to about 100 ms for a few files) is overwritten. git's own checkout has the
  same gap.
- **A copied or synced app home can mix up rollback records.** If Herdr's app home is
  copied to another computer or kept in sync between two, both apps can hold the same
  Commit panel id; if they roll back the same repository at the same moment, their
  records can get mixed up.
- **Deleted branches are kept for about 30 days** (git's default reflog expiry), **the
  Deleted Branches list shows the newest 50**, and **the records stay in that clone**.

### Platforms and languages

- **In a space on another machine nothing watches the files**: a working file's diff,
  a File popup and a File tab read again every 10 seconds while on screen. A file changed
  there in the moment between a File tab's check and its write is overwritten.
- **The Git button is on macOS only.** On Windows and Linux, show the Git panel with
  `cmd-shift-g` or the Commit panel's Git Log button; the VCS widget is at the left end of
  its toolbar.
- **English and Korean only**, picked from the system with no switch.
- **Not checked on a real machine**: Windows (picking the language, the Files panel's
  folder lists and search there, and the git operations' screens), Linux, and an English
  macOS.

## Icons and size

- **File and folder icons**: **Atom Material Icons** by Elior "Mallowigi" Boukhobza, MIT
  License.
  - Taken from
    [`AtomMaterialUI/iconGenerator`](https://github.com/AtomMaterialUI/iconGenerator) at
    commit `90e051eecb393c6380be18a1941c3096170c15d6` (the rules and icons of Atom
    Material Icons 210.0.2): 1,797 file icons and 351 folder icons, closed and open.
  - The license and the source are in
    [`mods/git-tools/icons/theme/LICENSE`](mods/git-tools/icons/theme/LICENSE) and
    [`NOTICE.md`](mods/git-tools/icons/theme/NOTICE.md). Icons that depict a product's
    logo or mark stay that owner's.
  - They add **2,502 files, about 5.6 MB**, to the repository and to the installed mod
    folder.
- **Button and menu icons**: Atom Material Icons too, by the same author, MIT License.
  - Taken unchanged from
    [`AtomMaterialUI/a-file-icon-idea`](https://github.com/AtomMaterialUI/a-file-icon-idea)
    at commit `12c2ce7a0dd4c00f92437034417d44dfbc8f7976` (plugin 210.0.2): 62 files,
    about 24 KB.
  - The license and the source are in
    [`mods/git-tools/icons/ui/LICENSE`](mods/git-tools/icons/ui/LICENSE) and
    [`NOTICE.md`](mods/git-tools/icons/ui/NOTICE.md).
  - Toolbar and menu actions and the branch rows (branch, current branch, tag, star) are
    drawn in the icons' own colors; tree arrows, folders and the search box's magnifier
    in the text color. A disabled button draws the same shape in one dim gray.
  - They are drawn at 16px in 24px buttons; the 8 with a dark variant switch with the
    button's background.
- **A menu's check mark** is not one of these icons: it is the Commit panel checkbox's
  tick, git-tools' own drawing, in the text color.
- **The Diff popup's Keep Beside icon** is not from these sets either: it is git-tools' own
  drawing, in the text color.
- **To make them again**, run `node tools/gen-icon-theme.mjs <unpacked iconGenerator folder>`;
  the script's header says how to get that folder.

## How it's built

[RECIPE.md](RECIPE.md) walks through the build screen by screen, with what to watch for.

## Contributing

Bug reports, ideas and pull requests are welcome, in English or Korean.
[CONTRIBUTING.md](CONTRIBUTING.md) says how to set up, test and send a change. Report a
security problem privately as [SECURITY.md](SECURITY.md) says, not in a public issue.
Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

The repository is under the [MIT License](LICENSE). The icons in
`mods/git-tools/icons/theme/` and `mods/git-tools/icons/ui/` follow the `LICENSE` and
`NOTICE.md` in their folder (see [Icons and size](#icons-and-size)); icons that depict a
product's logo or mark stay that owner's.
