# git-tools

Git tools inside the Herdr desktop app, in a layout called `git-tools`: a Commit panel
and a Files panel in the side panel, a Git panel under the work area with two tabs, a Log
panel with the branches and a colored commit graph and the Git console, a VCS widget that
shows the branch, and dialogs, popup menus and tabs for the rest of git.

![git-tools](preview.png)

There are two ways to add it. From Herdr's gallery, `layouts/git-tools.json` and
`mods/git-tools/` are copied into the app home as they are. That layout file is one build
for every OS, made from `main` of the Herdr version in its `cloned_from`: it has no Git
button, and the VCS widget sits in the Log panel's Commit list toolbar. Or run
`node install.mjs` while Herdr runs: it copies `mods/git-tools/`, builds the `git-tools`
layout as a clone of the running Herdr's `main` with the screens' blocks added (on macOS
also the Git button and the VCS widget beside the tab bar), switches to it and adds the
keys, which belong to that layout. Copying the mod folder alone shows nothing: the panels
are blocks of that layout, and every other screen opens from them.

The tab bar's Changes button opens a **Commit panel**: the changed files as a checkbox
tree, a message box, Commit and Commit and Push…, and while Amend is on the files of the
last commit. The Files button opens a **Files panel**: the focused folder as a tree with
git marks and a search box; a file pressed opens in a **File popup** over the window, read
only, and from there in a **File tab** or a pane beside, to edit. Under the work area a **Git panel** has
two tabs: the **Log panel** shows the branches, every commit with a colored graph, and the
selected commit's files and message, and the **Git console** the git commands git-tools
ran that may write; a **Git button** beside the Changes button shows and hides the panel
(without one, a button in the Commit panel's toolbar does). Diffs open
as tabs; Push, Rollback, Restore, New Branch and Deleted Branches are dialogs;
right-click opens small popup menus. A rollback is recorded first and can be restored,
staging included; a deleted branch is recorded first and can be restored from a notice
under the Log panel or, later, from the Deleted Branches dialog. A **VCS widget** left of
the Git button (without one, at the left of the Log panel's toolbar) shows the branch and any operation in progress and opens a branch popup;
`cmd-shift-v` opens the **VCS Operations popup**. Stash, merge, rebase, pull, update,
cherry-pick, revert, reset, history edits, tags, remotes and worktrees run from the
menus, toolbars and dialogs; conflicts open the Conflicts and Merge Revisions dialogs,
and local changes in the way open the Smart dialog. Comparisons, the repository at a
revision, history and Update Info open as space tabs, and so does the Git console in a
layout without the Git panel. Files and folders
show Atom Material Icons, and buttons and menus their UI icons. The words are Korean
when the computer's first preferred language is Korean, English otherwise. Spaces on
another machine run git there.

## What you see

Colors are the theme's names (`t.ansi4` is written `ansi4`). Text is 13px unless said.
Rows are 24px. Icons are 15px in 24px square buttons (5px corners) unless said.

**Loading** (the skeleton): while something is read, only the place its data goes waits.
Toolbars, search boxes, filter rows, column frames, headers and buttons are drawn from
the start, and a screen split into columns waits in each column on its own. The waiting
place shows faint rows in `muted`, the whole list pulsing between 22% and 45% opacity
every 1.2 s: bars 8px tall with round ends where text goes, 14px squares (3px corners)
where checkboxes and icons go, small dots where a commit's dot goes. A bar that takes the
rest of a row stops 24px short of what follows it. The list measures its column and draws
just the rows that column shows, plus one for the part-row at the bottom (720px' worth
until it is measured). Lists draw them in their real rows' shape, given with each screen
below (the Compare branches, History and Update Info tabs: commit rows and, in the
340px details column, file rows; Merge Revisions: a line number and a line in each of
the three panes, under its toolbar and pane titles); the rest (Git console, Diff tab,
Compare files tab, Files panel, File popup, File tab, Commit details, Stash files, file previews) draw a plain
shape: 24px rows, 12px in, one name bar each. A form as tall
as its fields (Pull, Edit Remote) draws its boxes and a bar in each where the value goes.
Pull's two pickers are laid out as once read, each as wide as its value, with a bar of a
usual name's width (40px for the remote, 64px for the branch) and ⌄ right after it, so ⌄
moves only by how much the real name differs.
A spinner stays only in short places: a filter menu's item, `Show more`, an unfolded
folder's row, and buttons. Commit details shows its skeleton only once a pick's read has
taken 300 ms (below).

The words quoted here are the English ones. On a computer whose first preferred language
is Korean every word the mod writes is Korean instead (see "Language" under How it
behaves; every sentence in both languages is in "Words" under Built from). Branch names,
paths, hashes, commit messages, author names and git's own output are never translated,
nor are `HEAD`, `Diff` and `Git`.

**File and folder icons** (the Icon theme): every file row and folder row of a changed-file
tree (Commit panel, Commit details, Push, Rollback and Restore dialogs), of the Files
panel's tree and search results, and the Diff tab's header draws the Atom Material Icons icon its name picks, in the icon's own colors (an
`image`, not tinted). A file's icon is picked from its path, a folder's from its name (a
compact row `src/app` by `app`); an unfolded folder shows the open icon. 48 file icons
have a dark variant (`_dark`), used while Herdr's look is dark. A name no rule matches
gets the theme's plain `file` or `folder` icon. The status color stays on the name's
text. The Branch tree's folders, toolbars and buttons draw UI icons instead (see **Art.**
under Mod).

### Commit panel

The right side panel, in place of Herdr's own Changes. A card: 10px corners, 1px
`border`, `background`. Where the layout gives the block `bare` (the `git-tools` layout,
wherever Herdr's `main` has its own panel bare), no corners and no border: the layout's
card around it has both. Top to bottom:

- **Toolbar**, 34px, line under it. Icon buttons, left to right: Refresh (`refresh`,
  spins while a read runs), Rollback… (`rollback`), Restore Rolled-Back Changes…
  (`restore`, a bent arrow pointing right; off only outside a repository), Show Diff
  (`diff`, only with a file selected), View Options (`eye`, lit while grouped by directory), Expand All
  (`expand-all`), Collapse All (`collapse-all`); then on the right Git Log
  (`panel-bottom`, lit while the Git panel shows; absent in a layout without the Git panel,
  and where the tab bar's Git button stands, which does the same).
  Disabled buttons are `dim` at half opacity; a lit one has the `selected` background.
- **File list**, the rest of the height. Two groups, **Changes** and **Unversioned
  Files**, each a row with the name in semibold and `N files` at 12px `dim`, and while
  Amend is on a third, the **Last commit group** (below). A group
  with no files is left out. Unversioned Files starts folded. Each row: a 14px fold
  arrow (`chevron-right` / `chevron-down`, `muted`; an empty 14px place on file rows so
  checkboxes line up), a 14px checkbox, then:
  - flat view: the file's Icon theme icon (14px), the file name in its status color (at
    most 70% of the row), then its folder at 12px `dim`.
  - grouped view: folders (the folder's Icon theme icon, 14px, open while unfolded) with
    `N files` at 12px `dim`; a
    folder whose only child is a folder is one row (`src/app`). Folders before files,
    both by name, case-insensitive first. Files show only their name.
  - Indent: 8px, plus 16px per level.
  - Status colors: modified `ansi4`, added `ansi2`, deleted `muted` struck through,
    unversioned `ansi1`, conflict `ansi9` (`ansi1` if the theme lacks it) in semibold.
  - The selected row has the `selected` background; others get `hover` under the
    pointer.
  - Checkbox: 14px, 3px corners. Off: 1px `input` border. On: `accent` fill with a
    `check` (all) or `minus` (some) at 11px in `accent_foreground`.
  - **Last commit group**, only while Amend is on and the repository has a commit, last
    in the list and unfolded when it appears. Its row: the fold arrow, a 14px commit
    glyph drawn in the checkbox's place (an 8px `muted` ring on a 1px line), the commit's
    subject in semibold (the 8-character hash when the message is empty), then `N files`
    at 12px `dim`. The count always shows whole: a long subject is cut with `…` instead. Tooltip: the full hash. Its folder and file rows have an empty
    14px place where the checkbox would be, and are drawn like the other groups' (flat or
    grouped, Icon theme icons, status colors); a renamed file is `ansi4`, with the
    tooltip `<path> (renamed from <old>)`.
- **Commit form**, line above it, 8px padding, 6px gaps:
  - An **Amend** checkbox and the word `Amend` (`dim` and with a tooltip when it can't
    be used: `No commits to amend yet`, or why no write can start, as below).
  - Only while Amend is on and the last commit is on a remote: the line
    `The last commit is already pushed: after amending it, the next push needs Force Push.`
    at 12px `ansi3`, under the checkbox (not beside it).
  - Only while HEAD is detached: the line
    `HEAD is detached: a commit made here is on no branch. Create a branch to keep it.`
    at 12px `ansi3`, above the message box.
  - The message box: 4 rows, placeholder `Commit Message`, 6px corners, `input` border
    (`accent` while typing), `background`.
  - Two 28px buttons, 12.5px text, 6px corners: **Commit** (primary: `solid` fill,
    `solid_foreground` text) and **Commit and Push…** (plain: `raised` fill, `input`
    border). With Amend on the labels are `Amend Commit` and `Amend Commit and Push…`;
    when the two don't fit side by side, the second goes to a line under the first. Disabled,
    both are `raised` with `dim` text and the tooltip says why: `Select files to commit`,
    `Specify a commit message`, or why no write can start (the panel's own running
    write's label, or `Another git operation is running: <label>`). Enabled, the
    tooltips are `Commit (⌘Enter)` and `Commit, then review and push` (with Amend on,
    `Amend Commit (⌘Enter)` and `Amend the last commit, then review and push`). The
    button that started a commit shows a 12px spinner.
  - At the panel's bottom, while a write runs on this repository (any screen's), the
    Progress bar: the write's label (`Committing…`, `Amending…`, `Pushing…`, `Force
    Pushing…`, `Rolling back…`, `Restoring…`, `Checking out…`, `Creating branch…`,
    `Deleting…`, `Fetching…`, `Updating…` …) over a bar sliding back and forth, a line
    above it; its tooltip is the whole sentence (`Another git operation is running:
    Committing…`). This panel's own write on another repository reads `Committing…
    (another repository)`, with no spinner on the buttons.
- **Rollback notice**, right after a rollback this panel ran, under the form and above
  the error strips: one row, line above it, `raised`, 10px by 5px padding, 12.5px text in
  `foreground` (not an error color): `Rolled back N files.` (`Rolled back 1 file.`), a
  plain **Restore…** button, and a 20px `x` (Dismiss).
- **Error strips**, when git fails: a commit's output right under the form; then the
  output of a write a dialog asked this panel to run (Push, Rollback); a read's output
  at the bottom. Each: line above, `raised`, 12px `ansi1` text, at most 120px tall and
  scrolling, an `x` (Dismiss) on the right. A write that ends after the panel has moved
  to another repository puts that repository's folder name in front:
  `slowhook: <git's output>`.
- **States** in place of the list: the skeleton (first read of a folder) in the rows'
  shape (8px plus 16px per level: a group's fold arrow place, checkbox, name and count;
  folders and files one and two levels in, with their icon), with the form under it at
  half opacity taking no presses until the repository is found; centered in `dim`,
  `No changes`, `<folder> is not in a git repository.` or, for a folder that isn't there
  (a worktree removed), `<folder> no longer exists.` (then there is no form).

### Files panel

The right side panel under the Files button, in place of Herdr's own Files, on every
OS. The same card as the Commit panel. Top to bottom:

- **Header**, 34px, line under it, 10px side padding, 8px gaps: `Files` in semibold; on
  the right at 12px `dim` the folder's name (cut from the end).
- **Search box**, 30px, line under it, 10px side padding: the `search` icon (13px,
  `dim`, `accent` while typing) and an input at 12.5px, placeholder `Search files`. Not
  shown in place of the states below.
- **Tree**, the rest of the height. 24px rows, indent 8px plus 16px per level. Folders
  before files, each by name, case-insensitive first; `.git` isn't listed. A folder: a
  12px fold arrow (`chevron-right` / `chevron-down`, `muted`), its Icon theme folder icon
  (14px, open while unfolded), its name (at most 85% of the row) and, when a changed file
  sits anywhere below it (deleted ones too, ignored ones not), a 6px `ansi4` dot right
  after the name (tooltip `Changed files inside`). A file: an empty 12px place, its
  Icon theme icon (14px), its name in its status color, and on the right its letter at
  11px in the same color: modified `M` `ansi4`, added (untracked too) `A` `ansi2`,
  deleted `D` `muted`, conflict `U` `ansi9` (`ansi1` if the theme lacks it) with the
  name in semibold; the letter's tooltip is `Modified`, `Added`, `Deleted` or
  `Conflict`. Ignored files and folders, and everything under an ignored folder: the
  name `dim`, the icon at half opacity, no letter. The selected row has the `selected`
  background. Under a folder unfolded but not read yet, one row one level deeper: a
  12px spinner and `Loading…` in `dim`.
- **Search results**, in the tree's place while the box holds text: one 24px row per
  file, its Icon theme icon, its name in its status color (at most 70% of the row), then
  its folder at 11px `dim`. The chosen result has the `selected` background.
- **Notes** under the tree or the results, each a line above it, 10px by 5px padding,
  11px `dim`: `File list limited to 500 entries per folder and 5,000 total` (the tree);
  `Searched only the first 20,000 files in this folder` and
  `Showing the first 200 matches` (the results).
- **Error strip** at the bottom: a folder below the top one that
  can't be read, with the command's words, or `<folder> can't be read: no permission.`;
  Reveal in Finder failing, `Finder could not show this file.` or `open`'s words. A
  folder's read failure closed with its `x` (Dismiss) stays closed in later refreshes while the same
  folder keeps failing the same way; another folder's failure, a changed one, or one that
  cleared and came back shows again, and so does unfolding the folder by hand, which
  also takes it off the closed ones, so later refreshes keep it until it is closed again.
- **States** in place of the tree, centered in `dim`: `No folder`,
  `<folder> no longer exists.`, `<folder> can't be read: no permission.`, the words of a
  top folder that can't be read otherwise, the skeleton, `No files`. In place of the
  results: the skeleton,
  `No matching files`, or the words of a file list that can't be read.

### File popup and File tab

The **File popup** is a dialog over the window as the Diff popup is (centered, 0.8 of the
window's width and height, the window dimmed behind it, Herdr's frame), `background`:

- Header, 34px, line under it, 10px side padding, 8px gaps: the file's Icon theme icon
  (14px), its name semibold (up to 360px), its folder from the panel's folder in `dim`,
  `Read only` at 12px `muted`, then on the right 24px icon buttons: Show Diff (`diff`,
  tooltip `Show Diff`; only for a file with a git mark other than ignored), Keep Beside
  (only when a pane had the focus when it opened) and Open in New Tab, as the Diff popup
  draws them, and `×` (tooltip `Close`).
- When cut short, a band under the header: `raised`, 12px `ansi3`,
  `Showing the first 20,000 lines of this file` (or `400,000 characters`).
- Lines, 20px rows, 12px in the terminal font, as the Diff tab draws them: a line-number
  column (right-aligned, `dim`), the text with tabs as 4 spaces in the file's language
  colors (the Diff tab's). No editor: nothing can be selected.
- States: the skeleton, `This file is no longer available`, `Binary file · no text to
  show`, `This file is over 1 MiB and can't be opened`, `This file can't be read`.

The **File tab** is a tab, or a pane right of another pane (titled with the file's name as
a Diff kept beside is), `background`:

- Header, 34px, line under it, 10px side padding, 8px gaps: the file's icon, its name
  semibold (up to 360px), its folder in `dim`, then at 12px what holds, in this order:
  `Deleted on disk` in `ansi3` (not during a conflict, whose band says it); `Can't read the
  file on disk` (or `The file on disk is over 1 MiB`) in `ansi3` while a read again fails
  with edits kept; `● Unsaved` in `accent` while it has edits not on disk; for a file it
  can't edit, `muted`, `Read only · not UTF-8 text`, `Read only · over 400,000
  characters`, `Read only · another machine's files can't be saved from a Windows
  window` or `Read only · this machine's files can't be saved`; for a commit's file its
  short hash (`muted`). The name, the folder and these marks shrink and cut with `…`, so
  Save stays in a narrow pane. On the right `Save` (a text button, primary while there are
  edits, off without them or during a conflict, a spinner while it saves; tooltip
  `Save (⌘S)` on macOS, `Save (Ctrl+S)` on Windows and Linux), not on a file it can't
  edit.
- A conflict, a band under the header (`raised`, 12.5px, the words in `ansi3`): `The file
  changed on disk. Overwrite it with your edits, or reload it from disk and drop them.`
  with `Overwrite` and `Reload from Disk`, or `The file was deleted on disk. Your edits
  are kept.` with `Save Again`. The words wrap; in a pane too narrow for 200px of them
  beside the buttons they take a line of their own, and the buttons wrap under each other.
- The file in an editor at 12px in the terminal font, with line numbers and the syntax
  colors of the lines (keywords `ansi5`, strings `ansi2`, comments `dim`, functions
  `ansi4`, types `ansi3`, numbers `ansi1`, constants `ansi6`); read only for a file it
  can't edit. A text over 400,000 characters is drawn as the File popup's rows instead,
  with its band.
- A save that failed, an error strip under the header (and the conflict band): `Not saved:
  no permission to write this file. Your edits are kept.` (or `the file there can't be
  read`, `over 1 MiB`, `this machine's files can't be saved`, `the machine is out of
  reach`, or `Not saved. Your edits are kept.` with the system's words under it), closed
  with its `x`. As tall as its words however narrow the pane (no 120px cap, nothing to
  scroll).
- States: those of the File popup.

### Git button

On macOS only. A 68px block right of the tab bar, in the tab bar's row and as tall as
it, drawn as a continuation of it: `chrome` background, no line under it or between the
two. In it, 12px from the right edge (the tab bar's own right padding), in the middle of
the row's bottom 35px where the tab bar puts its tabs and buttons, one button drawn like
the tab bar's own Files and Changes buttons: 28px tall, 9px side padding, 7px corners,
the `branch-item` icon at 14px, a 6px gap, `Git` at 12.5px. `muted` on `chrome`;
`foreground` on `selected` while the Git panel shows; `hover` under the pointer. Tooltip
`Git Log`. Between the Changes button and it are the tab bar's 12px right padding and the
VCS widget's block. Dragging the block around the button moves the window, as dragging
the tab bar does.

### Git panel

A card of its own under the sheet (Herdr's card around the work area and the side
panel), 8px below it, in line with it between Herdr's 8px margins left, right and below,
with the sheet's background and corners. Two tabs: the Log panel, in front at first, and
the Git console, each drawn `bare` from edge to edge of the card. 320px tall at first,
hidden at first. The Git button shows and hides it whole, with the tab in front as it was.
Its header, 28px, is the tab line at the card's top, a 1px `border` line under it: `Git`
semibold, then `Log` and `Console` at 12.5px with 10px side padding (the tab in front
`foreground`, semibold, a 2px `accent` line under it; the other `muted`, `foreground`
under the pointer), and at the right Hide (`x`, 22px, tooltip `Hide`), which hides the
panel. A press on a tab brings it to the front at once: the screen behind stays as it was
(the Log panel's columns and place in its list, the console's scroll).

In a `git-tools` layout written before the Git panel (see Layout below) the Log panel is
the block itself: no tab line, its own Hide, and the Git console opens as a space tab.

**Git console** (the `Console` tab, or a space tab `Console`): the same card as the
Commit panel. On its left a vertical toolbar like the Branch tree's (30px, line on its
right): Soft-Wrap (`soft-wrap`, drawn selected while on), Scroll to End (`scroll-end`,
off at the end or with no lines) and Clear All (`clear`, off with no lines, and in a space tab
`Console` that doesn't know its tab: one an older version opened, after a restart in which
Herdr didn't give its pane; its tooltip then says `Clear All: close this tab and open Git
Console again to use it`, since such a console can't tell View in Console picked it). Soft-Wrap
is one setting for every console (the app setting `console.softWrap`, off at first;
turning it tells the others with `{ type: "console-wrap" }`): on, a line longer than the
list goes on in more rows of the same height, cut after the last space that fits, else
where the columns run out (`console-wrap.js`). Columns are counted, not measured: 0.6 em
of the 12px font each, a wide character (CJK, fullwidth, emoji) two, one left free at the
end (the macOS emoji font draws an emoji about 2.2 wide: a row with many loses its end). A command's later rows start under its text (its time and place drawn unseen), an
output's at its 26px indent. When the width changes, it is turned or the log is read again, the row at the top
stays at the top (the piece holding the character that was there, the row found by its
record when the oldest records went, the character kept until the cut lands), or the end
stays in view. A command whose time and place leave fewer than 8 columns (a long repository name in a
narrow list) puts them on a row of their own, its text under them at the output indent. A
cut never falls inside a drawn character: a surrogate pair, a mark on its letter, a
variation selector, a joined emoji, a skin tone, a flag. The rows are cut over timer turns
of about 8 ms each: until a cut lands, a width change keeps the rows cut for the width
before, and turning it on shows the lines uncut. A log read again gives the pieces already
cut of the rows it still has to the new cut (it only grew at its end, or lost its oldest
records whole), from the cut under way first, each row given compared with the one read (a
log edited by hand, a token taken out, keeps its ids), so new records land with the read. Pressed
several times during a save, the setting ends as the button shows, and a read of it that
ends after a press is dropped. Clear All hides the lines read so far on that console
only, by the log's order (the records added after the last one read show, whenever their
command started): the log file stays, so other consoles still show them, and so does this
console once it starts again (a layout switch, Herdr restarted) or once Git Console or View
in Console brings it forward, which shows the whole log at its end. Cleared, it says `Cleared. Commands run from now on
show here.` until a command is recorded. Its rows are described under Space tabs below.

### Log panel

The Git panel's first tab. The same card as the Commit panel. Three columns with 5px drag handles between them
(a 1px `border` line, `accent` while dragged, `hover` under the pointer):

| column | width | min |
|---|---|---|
| Branch tree | 220px | 120px |
| Commit list | the rest | 360px |
| Commit details | 340px | 160px |

When the panel is too narrow Commit details goes first (below 930px with the default
widths), then the Branch tree (below 585px). Outside a repository, or on a folder that
isn't there, the card holds a toolbar (`Git` semibold, `Log` 12px `muted`, Refresh, Hide;
in the Git panel only Refresh, its tab line having the rest) and the notice: `<folder> is not in a git repository.` or `<folder> no longer exists.`

While the panel looks for the folder's repository (from its first frame, and after a move
until the search answers or a remembered view comes back) the three columns stand as they
will once it is found: the Branch tree's and the Commit list's skeletons, `Select commit
to view changes` in Commit details, both filter rows at half opacity, taking no presses or
typing and showing no tooltips, hand or hover look, and Fetch and Go to Hash off. The
filter row shows no values then (its buttons their names, the search box its
placeholder); the Branch tree's filter keeps its own text, without a caret. Refresh, Hide,
Graph Options, Display Options and the Branch tree's Hide Git Branches, Show My Branches,
settings, Expand All and Collapse All work: what they fold holds on the first tree, a
settings change meanwhile included, and Collapse All folds that tree's branch folders too.
When that search can't reach git the columns stay empty under the error strip.
A move to a folder outside the repository shown, or on another machine, shows this at
once, with none of the folder left's commits. A move to a folder the panel remembers in
the repository shown (another tab's terminal there, or the space's folder a `Console` tab
follows) keeps what is shown: the same rows, the commits picked, Commit details and the
branch limit. The search after it asks git only whether anything changed, and reads again
only then; the Refresh button reads everything again. A `cd` inside the repository shown (its root or a folder below it) to a
folder the panel doesn't remember leaves the panel without a repository, so the panel
writes nothing until the search answers (a submodule may be there): the window keeps its
last frame, and a frame drawn before the answer has the columns' skeletons. Into a
submodule's folder that last frame is the outer repository's, until the search finds the
submodule. With a commit picked the move lets go of it and the columns' skeletons show at
once. When the search finds a repository the panel remembers from another of its folders,
that view shows at once, with the commits picked there; Expand All or Collapse All pressed
while the panel looked stays over the folding remembered. On
Windows, `\` and `/` are the same there and case doesn't count. After a move to a
remembered folder, whether it keeps what is shown or brings back the folder's view, the
panel writes nothing there until the search answers: a write item of a menu or a toolbar
(Checkout, Fetch, Cherry-Pick…) and a command that writes (from a script or a key) do
nothing, while reads and dialogs that show their repository and ask (Push…) work. The
folder may hold a repository of its own by now (git init, a submodule). The same holds
while the focus has moved and the panel hasn't taken the move up yet. A menu's pick acts
only on the repository the menu was opened on, a toolbar button's click, and a Branch tree
row's star or right-click menu, only on the one it was drawn on: once the panel shows
another, nothing (the menu doesn't open, nor does Tracked Branch ▸). A search that answers
while the focus is away for a moment is dropped; when the focus comes back before the panel
takes the move up, the next poll looks for the repository again (a check only), and writes
work from then on. The VCS
widget in the toolbar finds and remembers a repository of its own, and its writes go to
the one it has found.

**Branch tree** (12.5px text):

- A vertical toolbar on the left, 30px wide, line on its right. Top to bottom, each
  button's tooltip its name: Hide Git Branches (`hide-branches`, pressed while the tree
  is hidden, when it is the only button left), New Branch… (`plus`), Update Selected
  (`update`, off unless the cursor's branch tracks one), Delete (`branch-delete`, tooltip
  `Delete '<name>'` or why not), Deleted Branches… (`restore`, off only until the branches
  have been read; on while a write runs), Compare with Current (`compare`), Show My
  Branches (`my-branches`, pressed while on), Fetch (`fetch`, spins while fetching),
  Mark/Unmark As Favorite (`favorite`), Navigate Log to Selected Branch Head (`locate`),
  Branches Pane Settings (`branch-settings`), a 16×1px line, Expand All (`expand-all`),
  Collapse All (`collapse-all`). Compare with Current, Mark/Unmark As Favorite and Navigate
  Log are off without a branch at the cursor. The buttons act on the cursor's branch.
- A 34px filter row (as tall as the Commit list's toolbar): `search` icon (13px, `dim`,
  `accent` while typing) and an input, placeholder `Filter branches`.
- The tree: `HEAD (Current Branch)` (or `HEAD (<7-char hash>)` when detached), then
  **Local** and **Remote** groups (semibold, count at 11px `dim`). A `/` in a name makes
  folders (`folder` icon 13px, count shown while folded). Indent 6px plus 21px per
  level (the fold arrow's 16px place and the 5px gap), and every row keeps the arrow's
  place, empty on HEAD, branches and tags: siblings' icons line up, and a child's arrow
  sits under its parent's icon. Each level (the group, every folder, every remote) reads the current branch,
  the favorites (★), the folders by name, then the other branches by name. Branch rows: `branch-item` icon (13px) in `ansi3` for the current branch (whose
  name is semibold), `ansi2` for other local branches, `ansi5` for remote ones; then
  `↑N` (`ansi2`) and `↓N` (`ansi4`) at 11px against its upstream. Tooltip: the name, or
  `<name> → <upstream>`. A branch whose upstream is gone from the remote (deleted there
  and pruned here, git's `[gone]`) shows as one that tracks nothing: no `→ <upstream>`,
  no Tracked Branch menu, and Update and Checkout and Update are off, the current
  branch's Update too (in the VCS widget popup's menus as well; a current branch that
  never tracked one keeps Update on). The row the Commit list is limited to has the `selected`
  background; the keyboard's cursor row has `hover`. `origin/HEAD` is not listed.
- Filtering with no match: `No branches match`. While the branches are read: the
  skeleton in the tree's rows' shape (the arrow's place and a name at depth 0; the
  arrow's place, an icon and a name below), under the toolbar and filter row.

**Commit list** (the middle column):

- **Toolbar**, 34px, holding the **filter row** (below), then Refresh, Fetch (`fetch`),
  and Hide (`x`; not in the Git panel, whose tab line has it). The buttons keep their width in a narrow column, and the search box its
  least (96px): the VCS widget, where the toolbar has it, takes at most 260px of what
  those leave, and the filter row keeps 420px of the rest, all of it when that is less.
  The filter buttons that don't fit in the filter row fold behind ⋯ (below): the room they
  count on is what the widget's words leave (`ui-size.js` `widgetWidth`), not its 260px.
- **Progress bar**, at the Log panel's bottom while a write runs on this repository: the
  write's label, the panel's own (`Fetching…`, `Checking out…`, `Creating branch…`,
  `Deleting…`) or another screen's (`Committing…`, `Pushing…`), over a bar sliding back
  and forth; the panel's own write on another repository reads `Checking out… (another
  repository)`. Its tooltip is the full sentence: the label for the panel's own write
  here, `Another git operation is running: Committing…`, or `Another git operation is
  running in another repository: Checking out…`.
- **Rows**: the graph, the subject (`dim` for a merge commit, also when Collapse Linear
  Branches folds its lines into one), the Ref labels, the
  author (120px, 12px `muted`) and the time (124px, 12px `muted`). Below 520px of list
  width the author goes; below 380px the time too.
  - Graph: lanes 14px apart from 5px in, as many lanes as the history has. Stroked
    lines 1.5px. A commit is an 8px dot; HEAD's commit is a 12px ring (1px border,
    `background` inside) around a 6px dot. Lane colors in order: `ansi4`, `ansi2`,
    `ansi3`, `ansi5`, `ansi6`, `ansi1`, `ansi12`, `ansi10`, `ansi13`, `ansi14`, then
    again. A lane keeps its color.
  - The graph part is as wide as the widest row in view needs, at most half the list's
    width, and never more than the row's padding, gaps and shown columns (author, time,
    hash) leave, so a narrow list shrinks the graph part and the subject before it
    pushes the author and time out of line. When the rows in view need more, it scrolls sideways (see How it
    behaves) and a 3px strip sits at the bottom of the list under the graph part, 2px
    from its left: `border` with a `muted` thumb (at least 16px), 2px corners. The
    subject, labels, author and time never move sideways.
  - Ref label: 16px tall, 5px side padding, 4px corners, 1px border and 11px text in
    one color: the current branch `ansi3` semibold, local `ansi2`, remote `ansi5`, tag
    `muted`, a detached `HEAD` `ansi3`. A local branch and its remote twins are one
    label (`origin & main`). Labels longer than 28 characters lose their middle (`…`).
    4px between labels.
  - Which labels show: whole labels from the first, at most three, that fit in 45% of
    the row and leave the subject at least 40px (each label counted as 12px plus 6.5px
    per character); the rest become `+N` (11px `dim`). A first label too long on its
    own loses its middle to fit. A label is never cut at its left edge. When not even
    `+N` fits (6.5px per character), the row shows no labels and leaves no gap for
    them, so its author and time stay in line with the other rows.
  - Time: `Moments ago`, `N minutes ago` within the hour, `Today 2:30 PM`,
    `Yesterday 11:06 PM`, else `11/9/26, 9:05 AM` (local time).
- **States**: the skeleton while commits are read (a lane's dot, a subject bar, and bars
  in the author and time columns the width shows), `No commits yet`,
  `No commits matching filters`. The skeleton also stands while the repository is still
  looked for (above).

**Filter row** (inside the Commit list's toolbar):

- Search box: 24px tall, 96 to 300px wide (less with every filter button folded: ⋯
  below), 5px corners, `input` border (`accent` while
  typing), `search` icon, placeholder `Text or hash`, and two 20px toggles inside it:
  Regex (`regex`) and Match Case (`case-sensitive`), lit when on.
- Four filter buttons, 24px, 12px text: **Branch**, **User**, **Date**, **Path**. Unset:
  the name in `muted` and a `chevron-down`. Set: `selected` background, `Label:` in
  `muted` and the value (cut at 150px; below 760px of list width only the value, cut at
  84px), a tooltip with the whole value, and an 18px `x` beside it that clears it.
- `filter-x` (Clear all filters) at the end while any filter or the branch limit is set.
- **⋯** (`more`, 24px), when the four buttons don't fit beside a 160px search box (and
  Clear all filters, when it shows): they fold from the last behind it, and it sits where
  the first folded one would. With all four folded, the search box's input keeps 40px
  (about six Latin letters or three Hangul syllables): in a row with less, its two toggles
  move behind ⋯ too, then Clear all filters. Less still (a Commit list under about 280px in
  a Log tab), the input gets less, cut at the search box's edge, and ⋯ stays whole.
  Tooltip `More filters`, then each folded filter in force as `Label: value` and each
  folded toggle that is on by its name, a line each. `selected` background while its
  popup is open or one of those is on. Its popup opens under it (5px padding, 4px gaps,
  8px corners, `border`, `popover`, a shadow) and holds what folded in that order, drawn
  as in the toolbar, in rows no wider than the window less 8px each side. A folded button
  opens its own popup under it with ⋯'s still open. A press elsewhere in ⋯'s popup (another
  button, an `x`, a toggle) closes only that one; its `x` clears its filter. A value
  picked in a folded Branch, Date or Path popup closes both; User's stays open for more,
  as in the toolbar. A press outside both closes both; Esc closes the folded button's
  popup, then ⋯'s. The widths are estimated from the words (`ui-size.js` `chipWidth`),
  erring wide, as a menu's are.
- Each button opens a popup under it: 260px wide, 5px padding, 8px corners, `border`,
  `popover`, a shadow, 12.5px text, 26px items. Each item starts with a 14px check slot
  (as a popup menu's) that shows the Commit panel checkbox's tick (11px, no box, in the
  item's text color) on the one in force.
  - Branch: an input (`Search branches`), then every branch as 26px rows, 10 rows
    (260px) at a time with a 6px scroll thumb on the right: `HEAD` (hint: the current
    branch or `detached`), then `Local` and `Remote` headings at 11px `dim` over their
    branches. The row the arrow keys are on has the `hover` background.
  - User: an input (`Name or email`) on top, then a list of 26px rows, 10 rows (260px)
    at a time, drawn and scrolled like the Branch popup's: `me` (hint: the configured
    name or email, or `not set in git`; `dim` and off when git has neither), then each
    typed value in force (hint `contains`), then the repository's authors that match the
    input, by name. An author row's hint is its email, or the first email and `+N` when
    the name has several: the hint takes at most 110px and only the email is cut with
    `…`, never the `+N`. The row's tooltip is the name and every email, one per line.
    Checked rows have the tick in their check slot. While the authors are first
    read, a `Loading…` row (`dim`); a typed input that matches none, `No matching users`;
    a failed read, git's words at 12px `ansi1`. Last, at 11px `dim`:
    `Enter checks a row or adds the text`. The button's value is the one entry (`me`, a
    name or a typed value) or `N users` (`1 user`), and its tooltip
    `User: me, Ann, oan` names every one.
  - Date: `Last 24 hours`, `Last 7 days`, a line, `From: YYYY-MM-DD`, `To: YYYY-MM-DD`,
    and `Enter applies` or what is wrong (`Dates are written YYYY-MM-DD.`,
    `The start date is after the end date.`, `Type a start date, an end date or both.`)
    in `ansi1`. A typed range shows as `2026-11-01 – 2026-11-05`, `From 2026-11-01`,
    `Until 2026-11-05`, or the one day.
  - Path: an input (`Path from the repository root`), `A file or a folder. Enter applies`.

**Commit details** (12.5px text):

- Toolbar, 34px: `N files` (12px `muted`), Expand All, Collapse All.
- The changed files as a folder tree (compact folders as in the Commit panel), indent 6px
  plus 14px per level, Icon theme folder and file icons at 13px, status colors: modified and
  renamed `ansi4`, added `ansi2`, deleted `muted` struck through. A file's tooltip is its
  path (`<path> (renamed from <old>)` for a rename). The tree always takes half the
  column below the toolbar (whole rows, at least 2), with a line under it, whatever the
  commit, its number of files or whether they are still read: the loading skeleton,
  `No changes` (no files) and the rows are drawn inside it, and more rows scroll.
- While a picked commit's files are read, for 300 ms from the pick (picking on meanwhile
  doesn't start it again) the column keeps what it showed: the last commit's files,
  `N files` and message stay, taking no click, key or right-click, and the new commit's
  replace them in one step. With none shown (the first pick, a read still under way or
  failed, `Select commit to view changes`) the message shows what the list knows at
  once over a blank tree. Past 300 ms: what the list knows and the skeleton. A failed
  read shows at once.
- The message area, 10px by 8px padding, the rest of the column, one list that scrolls
  as a whole with a scrollbar on its right: the subject in semibold, the whole body
  however long, then at 12px `muted`:
  `<7-char hash> · 11/9/26, 9:05 AM · Author <email>`, then
  `Committed by Name <email> · <date>` when the committer differs, then the branches:
  `Reading branches…` with a spinner, then `In N branches: a, b` (12 names, then
  `and N more`), `Not in any branch`, or `Branches could not be read.`.
- No selection: `Select commit to view changes`.

**Deleted-branch notice**, at the bottom of the card above its error strip, after a Delete
that removed a branch: the same row as the Commit panel's Rollback notice, with
`Deleted branch '<name>' (<7-char hash>).`, a plain **Restore** button (a spinner while
it restores; off with the running write as its tooltip while any write runs on the
repository) and the `x`.

### Diff tab

A tab in the shown space, titled with the file name, `background`:

- Header, 34px, line under it: the file's Icon theme icon (14px), the file name semibold (up to
  360px), its folder in `dim`, for a file its commit renamed `renamed from <old path>` at
  12px `dim`, what is compared at 12px `muted` (`HEAD → Working Tree`,
  `9d3f6d7 → b7aabca`, or only the right side when there is no left one), then on the
  right `+N` in `ansi4` and `−N` in `ansi1` (12px) and Refresh.
- When cut short, a band under the header: `raised`, 12px `ansi3`,
  `This diff is too large to show in full: it stops after 5,000 lines.` (or
  `400,000 characters.`).
- Lines, 20px rows, 12px in the terminal font (`settings().font_family`, else JetBrains
  Mono): an old and a new line-number column (right-aligned; a side that has no lines at
  all gets no column), an 18px sign column, the text with tabs as 4 spaces. Added rows are
  blue: behind them `ansi4`'s hue at full saturation and lightness 0.12 on a dark
  background or 0.92 on a light one (`diff-colors.js` `rowColor`; graphite gives `#001a3d`,
  paper `#d6e6ff`), their numbers and `+` in `ansi4`. Deleted rows are red the same way
  from `ansi1` (graphite `#3d0007`, paper `#ffd6d6`). Other rows' numbers are `dim`. (Blue,
  not green: red and green rows can't be told apart with red-green color blindness.)
  Hunk headers (`@@ … @@`) on `raised` in `dim`. Git's own
  `\ No newline at end of file` in `dim`. The text is in the file's language colors, the File
  tab editor's: keywords `ansi5`, strings `ansi2`, comments `dim`, functions `ansi4`, types
  `ansi3`, numbers `ansi1`, constants `ansi6`, the rest `foreground`. A language without
  rules, a line over 4,000 characters, and a line not colored yet (a large diff's, for a
  moment after a read) are `foreground`. A colored line keeps every character in the column
  a one-color line has it in: one text per color, the other colors' characters as spaces,
  laid over each other. A line with a character outside printable ASCII (Hangul, CJK, emoji)
  and text of another color after it in view is drawn as colored pieces side by side
  instead, each a little right of its column (about 0.65 px per piece). No side-by-side view.
- States: the skeleton, `Binary file`, `Contents are identical`, `Empty file`,
  `Can't show this diff.`, and git's words in an error strip.

The same screen shows in two more places: the **Diff popup**, a dialog over the window
(centered, 0.8 of the window's width and height, the window dimmed behind it, Herdr's
frame), and a pane right of another pane (Keep Beside), titled with the file's name as a
Diff tab is: the split names it when `panes()` lists it right after, else its own screen
does once it finds its pane, and a name the pane has by then (one someone gave it) stays.
Unnamed, a pane would show the mod's id. In the popup the header ends
after Refresh with Keep Beside (only when a pane had the focus when it opened; git-tools'
own 16px line icon, `muted`, `foreground` on hover) and Open in New Tab (the UI icon
`new-tab`, the source's `openNewTab.svg`, in its own colors) as 24px icon buttons with
tooltips `Keep Beside` and `Open in New Tab`, then `×` (tooltip `Close`).

### Push dialog

A modal dialog, 760×480, `popover`. Every dialog has a 40px title bar (title semibold,
`x` Close on the right, line under it) and a footer (10px padding, line above it, a note
at 12px `muted` on the left, buttons on the right). Title `Push Commits`.

- Left: a 28px line `<branch> → <remote> : <target>` (branch semibold, remote and target
  `accent`, arrows `dim`), a `New` tag (11px `ansi2`, 1px `ansi2` border, 4px corners)
  when the remote doesn't have that branch yet, and `N commits` (`1,000+ commits` past
  1,000) at 12px `dim` on the right. Clicking it selects all commits. Under it one row
  per commit, indented one level: a 7px `ansi4` dot, the subject, the author (up to
  96px, 12px `muted`), the time (12px `dim`). Or `No commits to push`, or git-tools'
  reason in `ansi1` (`This repository has no remote. Add one first: git remote add origin <url>`,
  `HEAD is detached: check out a branch to push.`).
- Right, 290px, line on its left: `N files` (12px `dim`) and the files of the selection
  (all commits, or one) as a folder tree; a folder row folds on click.
- While the commits are read both columns stand, each with its own skeleton inside it:
  left, the 28px target line and commit rows (dot, subject, author, time); right, the
  count line and file rows (the arrow's place, icon, name). Picking a commit reads its
  files again, and only the right column shows the skeleton.
- Footer: the note `<branch> will track <remote>/<target>` when the branch has no
  upstream (`Pushing to <remote>…` while pushing; `Another git operation is running: <label>`
  while another screen writes to the repository), **Cancel**, and the **Push ▾** split
  button: 28px, 6px corners, `solid` when it can push; `Push` (tooltip
  `Push <branch> to <remote>/<target>`, or why it can't), a faint 1px line, and a 24px
  `chevron-down` (tooltip `More push options`; none while its menu is open). While
  pushing: a spinner and `Pushing…` or `Force Pushing…`.
- The ▾ opens a 250px menu with its top left where the ▾ was pressed, with one item,
  **Force Push**. On a Protected branch it is `dim` with the hint `Protected branch` and
  the tooltip `Force Push is not allowed on the protected branch "main"` (the target's
  name when that is Protected, else the branch's); otherwise its tooltip is
  `Overwrites the remote branch, unless someone pushed to it since your last fetch (--force-with-lease)`.
- An error strip above the footer: git's output from a failed push;
  `Nothing was pushed: the current branch is <branch> now. Check the commits shown and push again.`
  (or `it goes to <remote>/<target> now`, `the newest commit to push is a different one now`)
  when the plan changed since the dialog read it;
  `Nothing was started: the Commit panel that opened this dialog didn't respond. Try again.`;
  `The result didn't reach this dialog. The Commit panel shows how it ended.`; or
  `The result didn't reach this dialog. The Commit panel closed while git was running; check the repository before trying again.`

### Rollback dialog

Modal, 520×460, title `Rollback Changes`.

- A 32px row of icon buttons: Group By: Directory (`folder`, lit, on at first), Expand
  All, Collapse All.
- The Changes files in a box (12px side margin, 6px corners, `border`, `background`):
  one `Changes` row with a checkbox, then the files flat or as a tree, drawn like the
  Commit panel's.
- A 26px summary at 12px `muted`: `2 modified, 1 added` (also `deleted`,
  `conflicting`), `No files checked`, or `No changes to roll back`.
- A checkbox row `Delete local copies of added files` (`dim` and disabled when the list
  has no added file).
- Footer note `Rolled-back files can be brought back later with Restore Rolled-Back Changes…` (`Rolling back…` while it runs;
  `Another git operation is running: <label>` while another screen writes to the
  repository), **Close**, **Rollback** (primary, disabled with nothing checked).
- When git fails, its words in an error strip above the footer. Paths left alone are
  listed there one per line under `Not rolled back, to keep what is there now:`, as
  `<path>: a folder is there now`, `<path>: a file git doesn't track is there`,
  `<path>: a file git doesn't track is there at <folder>`,
  `<path>: a file git tracks is there at <folder>` (`<folder>` is the folder above the
  path that is a file or link now), `<path>: something else is there on disk`,
  `<path>: git failed before it could check it` or
  `<path>: git is told not to watch this file (assume-unchanged or skip-worktree); clear
  that flag to roll it back`. A reason ends `; its index could not be put back as it was`
  when the path's staging couldn't be put back, and those paths are also listed under
  `The index could not be put back as it was for:`.

### Restore dialog

Modal, 760×480, title `Restore Rolled-Back Changes`.

- Left, 250px: the repository's Rollback snapshots, newest first, one 24px row each: a
  14px `rollback` icon in `muted`, when it was made (the Commit list's time format:
  `Moments ago`, `Today 2:30 PM`, …) and `N files` at 12px `dim` on the right. The
  selected row has the `selected` background. A record made before a hard reset or a
  forced checkout starts with `Reset` or `Checkout` (`restore.actionReset`,
  `restore.actionCheckout`).
- A record made on another commit than HEAD now shows `Recorded on another commit:
  Restore applies all of it 3-way, and lines changed on both sides may be left as
  conflicts.`, its checkboxes are locked, and Restore applies the whole record; lines
  left in conflict show in the Commit panel's Merge Conflicts node. A changed file HEAD
  doesn't have now (the commit the reset went to came before it) is not merged: it comes
  back as the record's working tree had it, staged as it was when it was staged, else
  untracked, and the result row ends `Not in HEAD now, so brought back as they were in
  the rollback:` with those paths. When something is on disk where such a file would come
  back, nothing is restored: `Nothing was restored: something is on disk now where a
  file HEAD doesn't have would come back:` and the paths.
- Right, line on its left: a 28px row with a checkbox for all the files and `N files`
  (`No files checked` when none is checked) at 12px `dim`, then the selected snapshot's
  files as a folder tree (compact folders, Icon theme icons, a fold arrow on folders,
  a checkbox on every row), names in status colors: modified `ansi4`, added `ansi2`,
  deleted `muted` struck through. Folder rows end with `N files` at 12px `dim`.
- Both columns stand from the start. While the snapshots are read the left one is a
  skeleton of snapshot rows (icon, action, time, count) and the right one keeps its
  check-all line, empty, over a skeleton of file rows (the arrow's place, checkbox, icon,
  name, 8px plus 16px per level). In the left column instead: `Nothing has been rolled
  back in this repository.` (no snapshot), or git's words in `ansi1`.
- After a Restore, a row above the footer (line above, `raised`, scrolling past 108px):
  `Restored N files.`, or
  `Restored N files. Not restored, to keep what is there now:` and one
  `<path>: <reason>` line per path left alone: `it was changed after the rollback`,
  `HEAD has another version of it now`, `git tracks a file at this path now`,
  `something is there on disk now`, `it isn't in this rollback`, or
  `git is told not to watch this file (assume-unchanged or skip-worktree); clear that flag to restore it`.
  Paths whose file came back but whose staging didn't follow under
  `Restored without their staging:`, one `<path>: <reason>` line each:
  `something else is staged for it now`,
  `it was in a conflict, and a conflict can't be brought back`, or
  `git failed before staging it`; in that last case git's words follow as the last line
  (`git failed while staging, without a message.`, `restore.stagingSilent` in the
  screen's language, when git said nothing).
  Any other failure shows in an error strip.
- Footer note `Files changed since the rollback are left as they are.` (`Restoring…`
  while it runs; `Another git operation is running: <label>` while another screen writes
  to the repository), **Close**, **Restore** (primary; off with no snapshot or nothing
  checked; a spinner while it runs).

### Icon sheet

A tab for checking the Icon theme, opened only by a command (nothing on screen opens
it). Toolbar: `Icon sheet` semibold, a 12px `muted` line of lookup timings
(`Lookup: timing…` while it measures, with `<done>/<total>` now and then, then
`Lookup (performance.now, 16 per step): file rules built … ms, …`), and a
`Background: Herdr (dark)` button that cycles Herdr's background, `Light`
(`#ffffff`) and `Dark` (`#1e1f22`). Below, under headings with their counts:
`File icons (1714)`, `File icons with a dark variant (base on light, _dark on dark) (48)`,
`Folder icons, closed (347)`, `Folder icons, open (346)`: each cell 170px wide in 32px
rows, the icon at 14px and at 24px (a file icon as the panels draw it on that
background: its `_dark` variant on a dark one when it has one; the dark-variant cells:
the base icon on a `#ffffff`
chip and the `_dark` one on a `#1e1f22` chip, both 14px) and its name at 12px, its file
path as the tooltip. Only the rows in view are drawn. Its words are English only.

### New Branch and Delete Branch dialogs

- **New Branch**, modal 420×214, title `Create Branch from <HEAD | branch | 7-char hash>`:
  a 30px input (`New branch name`; `accent` border, `ansi1` when refused), a 32px line
  for the reason in 12px `ansi1` (`Branch 'x' already exists.`,
  `'x' is not a valid branch name.`, `Enter a branch name.`,
  `Another git operation is running: <label>`, git's words), a **Checkout branch**
  checkbox (on at first), **Cancel** and **Create** (primary, disabled until git has
  accepted exactly the typed name; a spinner while the Log panel creates it).
- **Delete Branch**, modal 420×190: `N unmerged commits on '<name>' will be lost.`, then
  `No other branch or tag has them.` (`has it` for one) at 12px `muted`, then git's words
  in `ansi1` if it fails, or `Another git operation is running: <label>` in `muted`,
  **Cancel** and **Delete** (primary, a spinner while the Log panel deletes).

### Deleted Branches dialog

Modal, 760×480, title `Deleted Branches`.

- A 28px row, line under it: a checkbox for every branch that can be restored, then
  `N branches checked` (`No branches checked` when none) at 12px `dim`.
- One 24px row per branch deleted in this repository and still kept, newest first, at
  most 50, 8px gaps: a checkbox, the `branch-item` icon (13px, `ansi2`), the name (up to
  40% of the row, cut with `…`), the 7-character hash at 12px `dim`, the commit's subject
  at 12px `muted` (cut with `…`), and when it was deleted at 12px `dim` (the Commit
  list's time format: `Moments ago`, `Today 2:30 PM`, …). The keyboard's row has the
  `selected` background. A row that can't be restored is at 60% opacity with its icon
  and name `dim`, its checkbox off and disabled, and in the subject's place, at 12px
  `ansi3`, `a branch of this name exists now at another commit`; its tooltip is the
  subject.
- While the branches are read the check-all line stands, empty, over a skeleton of
  branch rows (checkbox, icon, name, hash, subject, time). In place of the list:
  `No deleted branches are kept in this repository.`, or git's words in `ansi1`.
- After a Restore, a row above the footer (line above, `raised`, scrolling past 108px):
  `Restored N branches.`, or `Restored N branches. Not restored:` and one
  `<name>: <reason>` line per branch left alone (`a branch of this name exists now`, or
  git's words). Branches made again whose upstream couldn't be set are counted as
  restored and listed under `Restored without their upstream:`, one `<name>: <git's words>`
  line each. Any other failure shows in an error strip.
- Footer note `Deleted branches are kept for about 30 days.` (`Restoring branches…`
  while it runs; `Another git operation is running: <label>` while another screen writes
  to the repository), **Cancel** (off while it runs), **Restore** (primary; off with
  nothing checked or while another write runs; a spinner while it runs).

### Popup menus

A popup at the pointer (the Push dialog's ▾ menu: where the ▾ was pressed), `popover`,
5px padding, 12.8px text. While any menu is open, no git-tools screen shows a tooltip, so
the one of the row or button that opened it doesn't sit over the menu; it comes back
when the menu closes. Items 28px, 8px side
padding, 6px corners; the keyboard's item has `selected`, others `hover`; a disabled
item is `dim` (its tooltip says why); a hint at 11px `dim` on the right; a 1px `border`
line can sit above an item. A menu with items that can be on keeps a 14px check slot
before those items' labels, 9px from the label (the row's gap): an item that is on shows
the Commit panel checkbox's tick there (11px, no box, in the item's text color: `dim`
when the item is off-limits), one that is off leaves it empty, so the labels start in
one place. A group name in such a menu has no slot and starts at the row's left edge; a
menu with nothing to check has no slot at all. Width: at least 220px (or the width
said), wider to fit the longest label (and the check slot), up to 560px.

| where | items |
|---|---|
| Commit panel, a row | `Show Diff` (files only), `Rollback…` (rows in Changes only) |
| Commit panel, View Options | `Group By: Directory` (ticked while on) |
| Branch tree, another local branch (300px) | `Checkout`, `New Branch from '<name>'…`, `Checkout and Rebase onto '<current>'`, `Checkout and Update`, line, `Compare with '<current>'`, `Show Diff with Working Tree`, line, `Rebase '<current>' onto '<name>'`, `Merge '<name>' into '<current>'`, line, `New Worktree from '<name>'…`, line, `Update`, `Push…`, line, `Rename…`, `Delete` |
| Branch tree, the current branch | `New Branch from '<name>'…`, line, `Show Diff with Working Tree`, line, `New Worktree from '<name>'…`, line, `Update`, `Push…`, `Tracked Branch '<upstream>'` (a second menu), line, `Rename…` (a detached HEAD has no Tracked Branch and no Rename…) |
| Branch tree, a remote branch | as another local branch without Checkout and Update, Update, Push… and Rename…, with `Pull into '<current>' Using Rebase`, `Pull into '<current>' Using Merge` before `Delete` |
| Branch tree, a remote's folder | `Edit Remote`, `Remove Remote` |
| Commit list, a commit (260px) | `Copy Revision Number` (hint: 7-char hash), `Create Patch…`, `Cherry-Pick`, line, `Checkout Revision`, `Show Repository at Revision`, `Compare Versions` (two picked) or `Compare with Local`, line, `Reset Current Branch to Here…`, `Revert Commit`, `Undo Commit…`, line, `Edit Commit Message…`, `Fixup…`, `Squash Into…`, `Drop Commits`, `Squash Commits…` (two or more picked), `Interactively Rebase from Here…`, `Push All up to Here…`, line, `Rebase '<current>' onto Selected Commit`, `New Branch…`, `New Tag…`, line, `Go to Child Commit` (hint ←), `Go to Parent Commit` (hint →) |
| Commit details, a file | `Show Diff`, `Show Diff in a New Tab`, `Compare with Local`, `Compare Before with Local`, `Edit Source`, `Open Repository Version`, line, `Revert Selected Changes`, `Cherry-Pick Selected Changes`, `Extract Selected Changes to Separate Commit…`, `Drop Selected Changes`, `Create Patch…`, `Get from Revision`, `Show History up to Here`, `Show Changes to Parents` |
| VCS widget popup, a branch row (›) | the Branch tree's menu for that branch, drawn inside the popup beside the row (on its left on macOS, on its right elsewhere); `Tracked Branch '<upstream>'` turns it into that remote branch's menu in place |
| VCS widget popup, a tag | `Push Tag` (a second menu: `Push to <remote>` per remote) |
| Files panel, a row or a search result | `Open Beside` (files, while a pane has the focus), `Open in New Tab` (files), `Show Diff` (files with a git mark other than ignored), line, `Copy Path`, `Copy Relative Path`, `Reveal in Finder` (in a macOS window, for a space on this computer) |
| Push dialog, ▾ (250px) | `Force Push` |

The menus and toolbars of the Log panel are one table, `MENUS` in `log-menus.js`: the
order, the lines, each item's words key, when it is off (`when`, its reason as the
tooltip) and when it shows (`shown`). An item the screen has no handler for doesn't show.

In the Commit list and Commit details menus, Cherry-Pick, Revert Commit and the history
edits are on or off from the edit facts of the commits picked (`readEditFacts`). The Log
panel keeps the facts it read per commits picked and refs' state (`facts-cache.js`, up to
32), and reads them for the selection once it has stayed 500 ms (`DWELL`; each move starts
the wait again), one read at a time and up to 10 commits, and again on a poll
after a ref moved. A right-click with facts kept at the present refs' state opens the menu with those items settled; without them the menu waits up to 250 ms for the facts,
then opens with those items off and nothing to say until they answer (all on after 3 s
without an answer, checked when picked). Every opening reads the facts again behind the menu
and changes only the items that differ. A `changed` from git-tools' own writes clears the
kept facts.

### Git operations

Every word of these screens is in the tables named under "Words"; the sizes are the
dialog's own (`openDialog` in its file).

- **VCS widget** (block `git-vcs-widget`, macOS, 240px at first and then as wide as the
  widget plus 2px each side, at the left of the block right after the Changes button, in
  the middle of the row's bottom 35px as the Git button is, on a `chrome` strip with no
  line under it; elsewhere the Commit list toolbar's left end): the branch icon, the branch name ▾, commits to pull (blue ↓) and
  to push (green ↑); a detached HEAD shows its 7-char hash, as the Branch tree does; an operation in progress shows
  `⚠ Merging main` and the like (`ops.merging`, `ops.rebasing`, `ops.cherryPicking`,
  `ops.reverting`, named after the current branch) with a green ≫ (resolve, or continue when no conflict is left) and a red
  ■ (abort, after a 420×150 question). The name is cut when the widget would pass 360px.
  Until the block's first read answers, one skeleton bar fills the block at the width
  the layout kept, with no icon or ▾, and the block isn't resized; outside a repository,
  or where there is no folder, it then shrinks to 4px. When the app starts there is no
  folder until Herdr has read its spaces: while the layout a folder would come from is
  still loading (`machines()`: the active space's machine; before a space is active, any
  machine, or none listed yet), no folder is not taken as an answer and the bar stays at its width until
  the folder comes. Moving to another folder does the same until that folder's
  first answer (read once the folder has stayed the focused one 500 ms), except for the 8
  folders it last left: those show what they showed
  (branch, ↓ ↑, operation) at once at their own width, and the read that follows
  changes only what moved since. Until that whole read answers (git's root for the folder,
  then the status with the operation in progress) the widget writes nothing there: ≫, Skip
  and the popup's picks do nothing and ■ asks nothing, also once git has named the same
  repository again, since the operation shown is still the one remembered. The folder may
  hold a repository of its own by now. Nor while the focus has moved and the widget hasn't
  taken the move up yet. ≫ and ■ act on the repository they were drawn on. When the kept width is that 4px (the last folder wasn't a
  repository), the bar doesn't show until the read answers: the block is resized once,
  to the answer, rather than widened for the bar and again for the widget.
  Click: a 380×520 popup 2px below the widget (a click while it is open only closes it),
  kept inside the block's right end: the
  search box `Search for branches and actions` with Refresh; Update Project…, Commit…,
  Push…; the in-progress items; New Branch…, New Worktree…, Checkout Tag or Revision…;
  then Recent (up to 5), Local, Remote and Tags trees, each branch row with a › opening
  the same menu as the Branch tree beside it. The list the widget last read shows at once
  and the popup's own read replaces it, the keyboard and an open branch menu staying on
  their rows. Before the widget has read anything, while the popup reads, the six actions and
  a line show at once and can be picked (the widget runs them on its own repository);
  the groups' place is a skeleton in their rows' shape (26px rows: a group's name, then
  branches 26px in and a remote's 44px in, each with an icon, a name bar and ›). The
  in-progress items of the operation the widget already shows stand from the start and can
  be picked too (they run on the operation the popup shows, its read's once that answers;
  ≫ and ■ run on the widget's own), so nothing
  below them moves when the read answers; the read's answer replaces them if it differs
  (the operation ended meanwhile). Branches… in the VCS Operations popup opens it with the
  operation the Commit panel has read; from a Log panel whose widget hasn't read that
  repository (the Git button is in the window's top bar, or the widget still follows the
  folder just left, the same path on another machine too), the items join once the popup's
  read answers; the widget made for that pick reads the repository once and doesn't watch it.
  A pick made after the widget has moved to another repository does nothing, from the
  popup or from a branch's menu, and so does ■'s yes. ≫, Skip and ■'s yes act only on the
  operation shown: another one in progress by then (started from a terminal) is left as it is. A Recent row
  shows the branch it tracks on its right (11px `dim`), none when that branch is gone from
  the remote. Local and Remote read favorites (★) first, then the current branch, then by
  name.
- **VCS Operations popup** (`cmd-shift-v`, 300px wide, as tall as its rows): title `VCS
  Operations`, group `Git`, then Commit…, Push…, Update Project…, Pull…, Fetch │ Merge…,
  Rebase… │ Branches…, New Branch…, New Tag…, Reset HEAD… │ New Worktree… │ Show Git
  Log, Patch ▸ (Create Patch…, Apply Patch…, Apply Patch from Clipboard…), Uncommitted
  Changes ▸ (Stash Changes…, Unstash Changes…, Rollback…) │ Manage Remotes…, Git
  Console, the first ten numbered 1–9, 0. Rollback… shows only when the Commit panel owns
  the popup; Branches… opens the VCS widget popup. An item without a handler
  (`VCS_ACTIONS` in `view-vcs-ops.js`) wouldn't show; every item has one. When the Log
  panel owns the popup, its items that act on the repository do nothing after a move until
  the panel's search answers (see the Log panel's moves). An item picked, from the top list
  or a group's (Patch ▸, and Uncommitted Changes ▸ Rollback…), acts only on the repository
  the popup was opened on: once the panel that owns it follows another one, nothing.
- **Create Patch** (600×560): the local changes as a checkbox tree (checked as in the
  Commit panel when it owns the popup, all of them when the Log panel does), the counts
  (`N modified`, `N added`, …), `Commit Message` (the Commit panel's draft), Cancel and
  `Create Patch…`, which closes it and opens Patch File Settings.
- **Apply Patch** (600×500; from the clipboard 600×460): `Patch file name:` with 📁 (a
  folder; shown for a space on this computer), the patch's files as a checkbox tree with
  `added`, `modified`, `deleted`, `renamed from <name>`, Cancel and OK. From the clipboard
  the clipboard's patch shows at once; text that isn't a patch shows why and OK is off.
- **Git Remotes** (560×360): a table Name │ URL, a toolbar Add (+), Remove (bin), Edit
  (gear) and OK; double-clicking a row edits it. Add opens an empty Define Remote. A URL
  shows with its credentials hidden, as in the Git console; Define Remote's URL box holds it
  whole.
- **Progress bar**: while a git write runs on the repository, the bottom of the Commit
  panel (Stash tab too) and of the Log panel shows the write's name over a bar sliding
  back and forth; its tooltip is the whole sentence.
- **Commit details toolbar**: View Options (an eye) holds `Group By: Directory` (on by
  default); off, the files are a flat list with each file's folder dim beside it.
- **The VCS widget popup's branch menus** open inside the popup beside the row (click,
  right-click, Enter or →; ← or Esc closes), on the popup's left on macOS and its right
  elsewhere; an item is picked as it is pressed. While a menu is open the popup holds the
  keyboard (opened with the mouse too), so ↑ ↓ Enter ← Esc work in the menu and Esc
  leaves the popup open; once it closes, typing goes to the search box again. ↓ and ↑
  skip lines and remote folders, and while searching the group heads too (a search
  keeps every group open): ↓ after typing lands on the first match. Enter after typing,
  before ↓ or ↑, takes the keyboard to the first match and opens it as Enter on that row
  does (an action runs, a branch's or tag's menu opens beside it).
- **Commit panel in progress**: above the tree a row `⚠ <operation>` with Continue (≫),
  Abort and, for a rebase or several picks, Skip Commit; a `Merge Conflicts` node with a
  `Resolve` link and the conflicted files in the conflict color; the files the operation
  staged checked and locked; the message box holds the operation's message.
- **Stash tab**: the Commit panel's head shows `Commit | Stash` while a stash exists. Rows:
  the message, date and time, the branch on the right; below, the picked stash's files with
  Show Diff, View Options, Expand All and Collapse All; at the bottom Apply (default) and
  Pop.
- **Conflicts dialog** (760×460): the head line by operation, columns Name │ `Yours
  (<branch>)` │ `Theirs (<branch>)` with Modified / Deleted and an Accept per column,
  groups `Unresolved N files` and `Resolved N files`, `Resolve All Simple Conflicts`, and
  Close, Accept and Finish, Resolve Manually (default). A file at the repository's top
  has no folder beside it. After Resolve All Simple Conflicts left files edited by hand,
  the bottom says `N files edited by hand were left as they are.` Overwrite Changes is a
  card over the dialog.
- **Merge Revisions dialog** (1100×680, titled with the path): left `Your version…`
  (read only), middle `Result <path>`, right `Changes from <name>`; chunk buttons ✕ ≫ and
  ≪ ✕ on the borders; toolbar ↑ ↓, `Apply non-conflicting changes:` ≫ ⇋ ≪, the magic wand,
  Edit Result Directly and the count; bottom Accept Left, Accept Right │ Save and Close,
  Apply Changes (default); while the file is read all four stand dimmed, so the row
  doesn't move when it lands. Arrows and chunk buttons are characters, not icons. Its
  questions (`Unprocessed Changes`, `Overwrite Changes`, and the one when the file changed
  on disk since the dialog read it, with Overwrite) are 460px cards over it; Esc on a card
  closes only the card. × and Esc close it without asking about what is left to decide: a result changed since the file
  was opened is written to the working file first (still in conflict, its staging
  unchanged; `conflicts-keep`), and an unchanged one writes nothing. When the working file
  changed on disk since the dialog read it, the same Overwrite question comes first:
  Overwrite keeps the result and closes, Cancel leaves the dialog open. Opening the file again goes on from the working file
  when it has no conflict marks (`<<<<<<<` / `>>>>>>>` lines); with git's marks the
  result starts from the three versions as before. When keeping fails, git's words show
  and the next × or Esc closes without keeping.
- **Smart dialog** (560×440): `Git <name> Problem`, a sentence, the blocking files' tree
  with Group By: Directory, Expand All, Collapse All; buttons Force Checkout, `Don't
  Checkout` and `Smart Checkout` (default) for a checkout (a branch's, and a revision's:
  the Commit list's Checkout Revision and the VCS widget's Checkout Tag or Revision…),
  Cancel and `Smart <name>` (default) for the rest. Force Checkout over a file git doesn't
  track where the target has one (or a folder there, or a file where that file's folder
  is) doesn't run: the error strip names those paths (the first 20, then `…`) and says to
  move or delete them first, as a record can't bring them back.
- **Dialogs**: Stash 520×300 and its Drop and Clear questions 460×190, Unstash 480×260,
  Merge 560×300, Rebase 640×280, Pull 560×230, Update Project 520×230, Git Reset 560×390,
  Reset Head 520×300, Edit Commit Message 560×340, Squashed Commit Message 560×360, Drop
  Commits 480×200, Extract Selected Changes, Rebasing Commits 960×600, New Tag 460×190,
  Rename Branch 460×190, Define Remote 520×240 (adding: the same, empty) and Remove Remote
  420×160, Patch File Settings 560×300, New Worktree 520×300; a form dialog is as tall as
  what it holds, up to that size. Popups: Go to Hash/Branch/Tag 320×74, Checkout Tag or
  Revision 360×74.
- **Space tabs**, one per kind (opening the kind again replaces it): `Compare: <a> and
  <b>`, `Changes Between <ref> and Current Working Tree`, `Changes Between <rev> and Local
  Version`, `Changes Between <a> and <b>`, `<folder> at <rev>`, `History up to <rev>`,
  `Update Info`, `Console` (only in a layout without the Git panel). All but `Console` read as they open, also a tab opened in
  place of the one before, and a first read still unanswered after 6 s is made again
  once. Those with Refresh (`Compare: <a> and <b>`, `Changes Between <rev> and Local
  Version`, `History up to <rev>`, `Update Info`) read again from the top on Refresh even
  while a read is going; an answer older than one shown already is dropped. `<folder> at
  <rev>` keeps the first tree it shows, so folders opened in it stay open. The
  `History up to <rev>` and `Update Info` tabs' `Show more` asked again while its read went
  unanswered adds that page once, whichever answer lands first, and the next page starts
  after the last commit shown. The Git console, tab or Git panel tab, lists the commands
  oldest first, each with its
  time of day (`13:27:35`); a row before each day's first command gives the day:
  `Today`, `Yesterday` or the date (`11/9/26`, `26. 11. 9.`), by the local day when
  it is drawn. An output over 4,000 characters shows its start and its end with a row
  `… 1,234 characters left out …` (`… 1,234자 생략 …`) between them.

## How it behaves

Agent statuses aren't shown anywhere. Nothing moves on its own except spinners and the
Progress bar.

### Where git runs

Both panels follow the focused pane's folder, else the space's folder. A space on
another machine runs every git command on that machine. A panel opened with
`props.folder` (and `props.on`) stays on that folder instead. While a tab git-tools
opened has the focus (a Diff, Compare, History or Update Info tab, a Commit panel or
Log tab opened with `props.folder`, or a Diff kept beside a pane), the side panels follow
that repository (and machine); back on a terminal, they follow its folder again. An open
Diff popup changes nothing: they follow what had the focus under it.

A peek (a sub-agent clicked in the sidebar, or a terminal address Cmd-clicked: Herdr's
dialog over 0.8 of the window, its terminal holding the keyboard) moves nothing: the Log
panel, the Commit panel, the Files panel and the VCS widget keep the folder they showed,
and read nothing while it is open. Their 10 s reads, folder watches and other screens'
changes wait, and so does a read that waited for one before it to end; a read already
under way goes on, with what its answer leads to, and so do the reads a press before the
peek asked for (a commit picked). The Commit list's next batch waits too, until the list
is drawn after the peek, and graph options another screen saved meanwhile are taken at
once, the reads they ask for made once it closes. A screen started under the peek
takes its folder up within 1 s of the close and reads it after the usual 500 ms stay. The
hold lasts while the peek's terminal holds the keyboard: its terminal search (Cmd-F) takes
the keyboard to the search field, and Herdr then names the pane under it, so reads go on
meanwhile (in the same place). A screen that put one off reads once
within 1 s of the peek closing (or with the first read asked before then, which then reads
nothing apart), and one that put nothing off reads nothing then. A Log tab or Commit panel
opened with `props.folder` holds its reads the same way. A screen started under a peek with
no place kept for it (after a reload, in another space) waits with no folder until it
closes. A layout terminal block clicked into is no peek (the panels follow it), and
other overlays (git-tools' own dialogs, other mods') change nothing: Herdr tells a mod of
none. Known limit: a terminal holding the keyboard in a window another mod opened with a
layout is told the same as a peek, so the screens hold then too.

### Language

- The words follow the computer the window is on, also for a space on another machine:
  Korean when its first preferred language starts with `ko` (`ko`, `ko-KR`,
  `ko_KR.UTF-8`), English for anything else or an empty list. macOS: the system's
  preferred languages. Linux: the first set of `LC_ALL`, `LC_MESSAGES`, `LANG`. Windows:
  the display language (PowerShell's `(Get-UICulture).Name`, such as `ko-KR`); an empty
  answer there is not known (not checked on a real Windows machine). There is no switch
  in the mod.
- The language last read is kept in Herdr's shared state, so a screen opened later
  starts in it at once. A screen starts in that (English the very first time), reads
  the system's again, and changes over when it differs. When one screen reads another
  language than the one kept, every open screen follows it.
- An answer that can't be read is not English. Right after Herdr starts there may be no
  window to ask about yet, and the command can fail: the screen then keeps its language
  and asks again after 1, 3 and 10 seconds.
- After changing the system language, open screens follow it at the next start of
  Herdr, or sooner when a screen that reads the system starts (a Diff tab, for one).
- A dialog or popup menu opens in the language of the screen that opened it, from its
  first frame. A screen opened with `props.lang` (`"en"` or `"ko"`) stays in that
  language (a way to see the English screens on a Korean computer).
- Times and dates follow it too: `방금 전`, `25분 전`, `오늘 오후 2:30`,
  `어제 오후 11:06`, `26. 11. 9. 오전 9:05` (English as in the Commit list).
- git's own words (hooks, `fatal: …`, refusals) show as git wrote them.

### Keys and buttons

- **Changes** button (Herdr's tab bar): shows and hides the Commit panel.
- **`cmd-k`**: opens the Commit panel when the side panel is hidden or shows Files, and
  gives its list the keyboard. Pressing it again leaves it open.
- **Git** button (right of Changes, macOS only), **`cmd-shift-g`**, the Commit panel's
  Git Log button (only where the Git button isn't) and the Git panel's Hide: show and hide
  the Git panel, with the tab in front as it was. Drag its top
  edge to resize it (120 to 900px); Herdr keeps the height and the tab in front.
- **`Log`** and **`Console`** in the Git panel's tab line bring that tab to the front.
  Show Git Log in the VCS Operations popup shows the Git panel with the Log panel in front;
  Git Console there and an error strip's View in Console with the console in front, at its
  end. In a layout without the Git panel those two open or pick the space's Console tab.
- **`cmd-shift-v`**: the VCS Operations popup, opened by the Commit panel when it shows,
  else by the Log panel; nothing when neither shows. Behind the console the Log panel
  doesn't show: with `Console` in front and no Commit panel, pick `Log` or open the
  Commit panel first. In it 1–9 and 0 run the numbered items, ↑ ↓ and Enter pick, Esc
  closes.
- In the Commit list, Shift-click picks a range, Cmd-click adds or takes off one,
  Cmd-Shift-click adds a range; ← goes to the child commit and → to the parent.
- In the Files panel, Cmd-click on a file (Ctrl-click on Windows and Linux) opens it beside
  the focused pane, to edit.
- **`cmd-s`** in a File tab saves the file, as its Save does (`ctrl-s` on Windows and
  Linux).
- The keys work only while the `git-tools` layout shows. F2 is Herdr's (renaming a tab)
  and doesn't rename a branch.

### Commit panel

- **Reads**: when the folder changes on disk (this computer only; for a linked worktree
  also its own git folder: HEAD, the index, an operation's state files), every 10 s, on
  Refresh, when the focused folder changes, and when another screen reports a change to
  this repository (none of these under a peek: Where git runs). A folder moved to shows at once (as left, or the skeleton) and is read
  once it has stayed the focused one 500 ms: switching spaces or tabs quickly reads none of
  the folders passed through, and what would read meanwhile waits for that read. A change on disk is read at once and again 1 s later: a terminal's
  `git merge` or `checkout` writes many files, and the watch may wake at the first and
  miss the rest. While the working tree keeps changing (a dev server's cache, a log file,
  `npm install`, ignored by git or not), it is read once a second, the last time after the
  last change: a change shows at most 1 s later than in a quiet folder. A read that finds
  what the panel shows already doesn't redraw the window. A read asked for during a read, or while any screen writes to this
  repository, runs once that ends (when the write lets go of the repository, without
  waiting for its report). A read of another folder doesn't wait for the read going, and
  no read waits for one that started 80 s ago and hasn't ended. A failed read keeps the
  list and shows git's words.
- **Moving to another repository** (the focused pane's folder changes) shows that
  repository at once, also while this panel's own write still runs on the one before:
  the write goes on there, and the write error strip of the repository before goes away.
  A press that writes at once (Commit, Commit and Push…, cmd-enter, Commit and Rebase…,
  Skip, Abort before its question, the Stash tab's Apply and Pop) in the moment after a move, while the panel still
  draws the repository before, writes nothing: the panel reads where it is now and draws
  that, and the next press writes there.
- **Coming back to a folder** shown before: its files, checks, folding and place in the
  list show as they were left from the first frame there, without the skeleton (a group
  folded there never shows its files for a moment), and the read that follows puts them
  right (files gone since then leave the checks). A commit that succeeds
  while the panel shows another repository clears the checks kept for its own. The
  panel keeps this for the 8 folders it last left; a folder not among them starts with
  the skeleton and nothing checked.
- **A detached HEAD** shows its warning line for as long as it lasts; Commit stays one
  press (no second confirmation).
- **Click** a row: selects it. **Double-click**: a file opens its Diff popup, a group or
  folder folds. The arrow folds; the checkbox checks.
- **Checkboxes** start off. A group or folder checks all its files, or unchecks all when
  every one is checked; it shows all / some / none. Checked files stay checked across
  reads while they are still listed.
- **Keys** (after a click in the list, or once `cmd-k`, Commit in the VCS widget or the VCS
  Operations popup, or Fixup… / Squash Into… opened the panel; not the Changes button):
  ↑ ↓ move, ← folds (or goes to the parent), →
  unfolds (or goes to the first child), Space checks, Enter opens the Diff popup or folds.
  Tab puts the keyboard in the commit message (not while a Fixup target, which has no
  message box, is set); Shift-Tab in the message comes back to the list.
- **Right-click** a row: selects it and opens its menu.
- **View Options**: the menu toggles Group By: Directory. The choice is kept.
- **Expand All / Collapse All**: every group (the Last commit group too) and every folder.
- **Rollback…**: opens the Rollback dialog with the selected file, or every file under
  the selected folder, checked; with nothing in Changes selected (a row of the Last
  commit group included), every file. Disabled when Changes is empty or a write runs.
- **Last commit group**: turning Amend on reads the commit HEAD is on and shows its
  files at the bottom, unfolded; turning it off drops the group at once. Every read
  while Amend is on asks where HEAD is and reads the files again only when it moved (a
  commit, an amend, a checkout, another screen's write). A commit or an amend that
  succeeds turns Amend off and the group goes; turned on again, it shows the new commit.
  Moving to another repository turns Amend off, and the group goes with it. Its rows are
  never checked and never rolled back: Space does nothing on them. Double-click, Enter,
  Show Diff and the row menu's Show Diff on one of its files open that commit's Diff popup
  (`<parent> → <commit>`, as Commit details opens it, a renamed file against its old
  path); on its group row or a folder they fold. A commit with no parent lists every
  file as added; a merge lists what it brought in against its first parent. When
  reading the last commit fails, git's words show in the read strip.
- **Rollback notice**: shows when a rollback this panel ran recorded a snapshot and
  rolled back a file. `N` is the files sent to roll back less the ones skipped; when
  every file was skipped there is no notice, only the error strip naming them
  (`rollbackNotice` in `git-rollback.js`). **Restore…** opens the Restore
  dialog with that snapshot selected. The notice goes on `x`, when this panel starts its
  next write, when any copy's write on that repository ends (its `changed`; the
  rollback's own doesn't count), when events went unseen (the bus's `changed` without a
  root), and when the panel moves to another folder; it isn't drawn while the panel
  shows another repository.
- **Restore Rolled-Back Changes…**: opens the Restore dialog with the newest snapshot
  selected. It is on even when nothing was ever rolled back (the dialog says so), so the
  panel doesn't ask git about snapshots on every read.
- **Show Diff**: the selected file's Diff popup.
- **Commit** (or `cmd-enter` in the message box): commits exactly the checked files as
  they are on disk now, whatever git has staged; everything else staged stays staged.
  Unversioned files are committed too. Hooks run. While it runs the panel reads
  nothing on that repository and starts no other write anywhere. Success: the message
  and checks clear and the list reads again. Failure: the message and checks stay, git's
  output shows under the form. When the panel has moved to another repository by the
  time the commit ends, what it shows there (checks, selection, message, Amend) stays
  as it is: a success clears the kept message of the repository committed to, and a
  failure shows in the error strip with that repository's folder name in front.
- **Amend**: off while the repository has no commit. Turning it on keeps the message
  box's text aside and puts the last commit's message in its place (unless something is
  typed before git answers) and, if any remote branch has that commit, shows the
  force-push warning. Turning it off again, Fixup… / Squash Into…, or the panel moving to
  another repository (which turns it off) puts the kept text back (the moved-away
  repository keeps it as its draft). After an Amend commit the box is empty. With Amend
  on, Commit works with nothing checked (only the message changes).
- **Commit and Push…**: commits; only if that worked, opens the Push dialog (also when the
  panel has moved to another repository meanwhile: the dialog names the branch and where
  it goes).
- **Dialogs' writes**: the Push and Rollback dialogs this panel opened ask it to run
  their push or rollback; it runs them as its own writes (see "One git write at a time").
- The message is kept per repository: moving to another repository puts it away and
  brings back that one's.

### Files panel

- **What it shows**: the focused pane's folder (else the space's), on the space's
  machine. Folders open one by one: the top folder and each unfolded folder are read,
  at most 500 entries per folder and 5,000 in all; past that the note shows, and the
  entries kept are the first the system listed, then sorted. Folding a folder drops
  what was read inside it. An unfolded folder not read yet shows the `Loading…` row,
  which the keys skip; one whose read failed or that is gone shows nothing under it.
  A folder that exists but can't be listed or entered (no read or no execute
  permission) is an error, not an empty folder: `<folder> can't be read: no permission.`
  in the states' place for the top folder, in the error strip for an unfolded one.
- **Reads**: when the folder changes on disk (this computer only), every 10 s (also
  while the panel is hidden, not under a peek: Where git runs), and when the focused folder changes: once the folder has
  stayed the focused one 500 ms, with a search still typed (a folder passed through
  quickly is never read). A read asked for during a read runs once
  that ends. A folder unfolded while a read runs keeps what its
  own read found: the read's result is merged with it, not put over it. Coming back to
  a folder shows its unfolded folders as they were left. For the
  8 folders last left the tree itself (its entries, git marks and place) shows at once too,
  without the skeleton, and the read that follows puts it right; an older folder shows
  the skeleton until its read lands, then its unfolded folders as they were.
- **git marks** come from one `git status` of the repository the folder is in; outside a
  repository there are none. When the panel's folder is itself inside an untracked or
  an ignored folder, git names only that folder, and every path in the panel takes its
  mark (added in `ansi2` with `A` and the folder dot, or ignored and dim); a nearer
  folder's or file's own mark wins. A failed git read keeps the marks shown and says
  nothing (the Commit panel shows git's words); only a folder that can't be read shows
  an error. No read writes anything under `.git`.
- **Click** a folder: folds or unfolds it (Cmd-click too). Click a file or a search
  result: its File popup (below); the tree stays as it is. **Cmd-click** (Ctrl-click on
  Windows and Linux: there the Windows key is no click key) a file or a result: its File
  tab in a pane right of the focused pane, to edit, where the popup's Keep Beside puts it,
  with no popup; with the focus on no pane (a layout block's terminal), it opens the
  popup, which then has no Keep Beside. A double-click opens one popup: while this panel's
  popup is open the second press does nothing (the popup the first click opened stays);
  when the first click only closed a popup, the second opens the file's. The panel knows
  its popup closed from the popup itself (shared state `git-tools.file-popup-closed`,
  matched by overlay id).
- **Keys** (after a click on a row or in the search box): ↑ ↓ move, → unfolds (or goes
  to the first child), ← folds (or goes to the parent), Enter folds a folder or opens a
  file's File popup, Esc ends the search. While the search box has the keyboard and is
  empty, only ↑ ↓ go to the tree. On the results: ↑ ↓ move, Enter opens the File popup
  (the box's Enter and the panel's for one press open it once); Esc on that popup gives the
  search box the keyboard back.
- **Search**: typing part of a path (any case) shows the matching files under the
  folder: files whose name holds the text first, then those matching only through their
  folders, each by path, at most 200. Inside a repository it looks through the tracked
  files and the new ones not ignored (not those deleted from disk, not submodules),
  tracked files by path first and the new ones after them, so a cut keeps the tracked
  files; outside one, through the folder's
  files (no `.git`, not following folder links). Either way the first 20,000, with the
  note when there were more. The list is read when a search starts and again when the
  folder changes while one is typed. A refresh while searching (the folder changing on
  disk, the 10 s timer) reads it again at most once per 10 s, keeping the results
  shown until the new list is in, so a file made while searching shows within about
  10 to 20 s and the results don't blink; a failed read again keeps the old list. The
  first result is chosen, so Enter opens it. Emptying the box brings the tree back.
- **Right-click** a row or a result: selects it and opens its menu. **Open Beside** (only
  while a pane has the focus) opens the file's File tab where Cmd-click does; **Open in
  New Tab** in a new tab. **Show Diff** (and the File popup's) opens the file's Diff popup
  against HEAD, as the Commit panel opens a working file. **Copy Path** puts the absolute path on the clipboard
  (with `\` when the folder is written with `\` only). **Copy Relative Path** puts the
  path from the repository root with `/`, or from the panel's folder outside a
  repository. **Reveal in Finder** runs `open -R` on the file or folder.

### File popup and File tab

- **File popup**: the file read only, up to 20,000 lines and 400,000 characters (the band
  says what is left out); a file over 1 MiB, one that can't be read, or one gone says so;
  a file with a NUL byte is binary. No editor: it opens and closes for each file pressed
  without one. It follows the file and its git mark: when the folder watch on the panel's
  folder reports the file or a change under the repository's `.git` (this computer only)
  and every 10 s, while drawn; a read that fails again (over 1 MiB now, no permission)
  shows its notice in place of the text. Show Diff comes with a mark (a clean file
  changed) and goes with it (after a commit). Keys at once: ↑ ↓, PageUp PageDown
  (and Space, Shift-Space), Home End, ← → 8 columns sideways; the wheel scrolls, a
  sideways swipe or shift-wheel sideways. **Show Diff** opens the file's Diff popup in its
  place (whose Keep Beside splits the pane the File popup had); **Keep Beside** and **Open
  in New Tab** move it into a File tab as the Diff popup moves a diff (the same words when
  the pane closed meanwhile, `Can't keep the file beside`), the cursor on the line that
  was at the popup's top and that line at the editor's top (the cursor goes to the end
  first, then up to the line 50 ms after the first draw); **×**, Esc and a click beside it close it. Once one of them has
  moved or closed it, a second click does nothing.
- **File tab**: the file on disk, to edit, opened by the popup's Keep Beside or Open in New
  Tab, by a Cmd-click, Open Beside or Open in New Tab in the Files panel, or by Edit Source
  in Commit details. The copy opened just now takes the keyboard, once: a body made again
  later (the file grew past 400,000 characters, a notice went) takes it only when the
  one before had it. One Herdr opens again after a restart starts on the same line
  without it. Open Repository Version opens a
  commit's file in one, read only, read once.
- **Saving** only with `cmd-s` (`ctrl-s` on Windows and Linux) or Save: nothing is saved on
  its own. A save writes only
  over the text the edits started from: when the file changed on disk since, nothing is
  written and the conflict band asks: Overwrite puts the edits over what is there now
  (once more a conflict should it change again before), Reload from Disk drops the edits
  for it. A save keeps the file's line ends: a file of `\r\n` lines gets `\r\n` for a
  line typed or pasted in, a file of `\n` lines `\n`; one that mixes them is written as
  edited. Nothing else is changed: a byte order mark, a missing final line end and
  any `\r` stay as read.
- **Following the disk**: read again when the folder watch reports the file (this computer
  only), every 10 s while drawn, and after each save. With no edits a changed file loads
  in place, and so does Reload from Disk: only the changed stretch is replaced, and the
  cursor follows its line through a line diff, however many lines above and below it
  changed at once (a formatter, a checkout): on that line's text, at the same column, where
  it is still there; on a changed line, the same column in the line it became; with its
  line gone, the start of the line after; past a shorter text's end, the end. A diff past
  80,000 lines read and compared stops, and the cursor keeps its line number and column.
  The view stays while the cursor is in it. The load is one undo step: Cmd+Z brings back
  what was shown (then unsaved); a deleted file stays shown, marked `Deleted on
  disk`, and Save makes it again. With edits nothing is lost: a change on disk is the
  conflict above, a deletion `The file was deleted on disk. Your edits are kept.` with
  Save Again. A file missing at the first read shows `This file is no longer available`.
  A read that fails again (over 1 MiB now, no permission): with no edits the notice takes
  the editor's place; with edits they stay and the header says the disk can't be read.
- **Read only** (with the reason): a text with U+FFFD in it (bytes that weren't UTF-8 are
  read as that mark, so writing it back would change them), a text over 400,000
  characters, a file opened from a Windows window on another machine, or on a machine
  with no `sh` (Windows). A file over 1 MiB, binary, or unreadable opens as a notice.
- **A failed save** (no permission, a read-only disk, the machine out of reach) writes
  nothing, keeps every edit and says why in the error strip. Herdr writes a file by
  replacing it (a new file beside it, renamed over it, with its permissions), which a
  read-only file doesn't stop: so a file you can't write (`test -w`) is refused first on
  this computer too, and a folder you can't write refuses the new file (`Permission
  denied`).
- **On another machine** the file is read there and compared before each save, then
  written by `hc file write --on <machine> <path>` from a copy in the app home's
  `git-tools/remote-saves/` (a folder only the user can read; the copy goes right
  after, removed by the same `sh` that runs `hc`, so a tab closed during the save
  doesn't leave it; one a crash left, or a tab closed before `hc` started, is removed by
  a later save once it is 10 minutes old). A file there that can't be written is refused
  first (`hc` would replace it anyway). Herdr reads a file there as "none" for any
  failure, so a save expecting no file asks `sh` first: a file there that exists but
  can't be read is refused (`the file there can't be read`), not written over.
- **Closing** a File tab or its pane, switching the layout or quitting Herdr drops unsaved
  edits without asking: Herdr gives a mod no way to keep a tab open (README's known
  limits).

### Log panel

- **Reads**: on Refresh and when the folder changes; after that only when a branch, tag
  or HEAD moved: the panel watches the repository's git folder (this computer; a change
  is checked at once and again 1 s later) and checks every 10 s (one `for-each-ref`). While the panel is hidden, or behind
  the Git console in the Git panel (the same as hidden), it doesn't check, and a watch or
  another screen's change only marks it behind; a move to another folder is still read, as
  while hidden. Then one timer looks at the layout every second, all the while it stays
  hidden or behind (the 10 s check alone marks it, also one a write held off), and the panel
  catches up with one check within a second of being in front again. Under a peek it doesn't check either (Where git runs). After a commit, checkout, branch, delete,
  fetch or push it reads again without Refresh. While any screen writes to the repository it doesn't check; it
  catches up once the write lets go. Refresh and a move to another folder look for the
  repository again, also while a search is still going (on any space: the
  panel shows every space it follows): Refresh at once, a move once the folder has stayed
  the focused one 500 ms (at once it shows as left or, outside the repository shown, the
  columns with their skeletons and none of the folder left's commits; a folder passed
  through quickly is never read).
- **Failed reads**: when finding the repository or reading the branches, commits or
  Commit details fails, what was shown stays, git's words show in the error strip, and
  the next 10 s check reads again without Refresh (Refresh does too); the strip goes once
  a read works. A search for the repository that hasn't ended 80 s after it started is
  made again, and so is the read of a Branch tree or Commit list still showing the skeleton
  80 s after it was asked for. Once, 6 s after the panel (or a Log tab) starts, what is
  still unread is read again.
- **Moving to another repository** shows it at once, with a commit selected or while
  this panel's own write still runs on the one before (that write goes on there).
- **Coming back to a folder** shown before: the Branch tree (with its folding and place)
  and the Commit list (its first 1,000 commits, folded as they were, at the commit that
  was on top, or at the top when that one was further down) show at once, without the
  skeleton, with the commits picked there (those among the first 1,000) picked again, and
  the read that follows replaces them. The Branch tree comes back without its tags: they
  come with that read, and a tree left scrolled into its open Tags group scrolls back
  there when they come, unless its rows or its place changed meanwhile. Commit details
  shows what the list knows of them (subject, author, date) at once and reads their files
  and branches again once the folder has stayed half a second. The branch limit is not
  kept. A folder remembered in the repository shown keeps what is shown instead. The
  Commit list is read afresh with its skeleton (the Branch tree still shows at once) when
  it was kept under a branch limit, or under other filters or graph and sort options than
  the ones now set: the commits picked are picked again when that read lands. It is read
  afresh too, with nothing picked kept, when it was read past its first 1,000 commits with
  No Merges on and merges were left out of it, or when its read hadn't landed or had
  failed on leaving. A Branch tree whose read hadn't landed or had failed shows its
  skeleton. The panel keeps this for the 4 folders it last left (in a repository with
  1,773 branches and 30,315 tags the Branch tree's part is 0.56 MB, 3.06 MB with the
  tags); a folder not among them starts with the skeleton.
- **Column widths**: drag the handles. The Commit list never goes below 360px. Widths
  are kept.
- **Branch tree**:
  - Click a branch (or HEAD): the Commit list shows only what it reaches; click it again
    to show everything. HEAD means the current branch (HEAD itself when detached). The
    Branch filter shows the same value, and setting the Branch filter marks that branch
    in the tree.
  - Click a group or folder: folds it. Typing in the filter shows matching names
    (anywhere in the name, any case) with everything unfolded.
  - Keys (after a click): ↑ ↓ PageUp PageDown Home End move the cursor, ← folds or goes up,
    → unfolds, Enter does what a click does.
  - Right-click: Checkout (disabled on the current branch), New Branch from '…'…, Delete
    (local, not current).
  - **Checkout**: a local branch switches. A remote branch `origin/x` switches to local
    `x` if it exists, else creates `x` tracking it. When local changes are in the way,
    git's refusal shows in the error strip; nothing is forced.
  - **New Branch…** (toolbar): starts at HEAD. From a row's menu: at that branch, even
    when a tag or a local branch has the same short name. If that branch is gone by the
    time Create runs, nothing is made and the error says so.
  - **Delete** (toolbar: the cursor row; menu: that row): a branch whose commits are all
    on another branch, a remote branch, a tag or HEAD is deleted at once (a pushed branch
    too). Otherwise the Delete Branch dialog says how many commits would be lost and
    deletes only on Delete. Remote branches and the current branch can't be deleted.
    Every Delete first records the branch in the repository (see "Deleted branches"
    under Built from); when that fails nothing is deleted and the error strip says
    `Branch '<name>' was not deleted: it couldn't be recorded to restore later.` and
    git's words. A branch checked out in another worktree of the repository is refused
    before anything is recorded:
    `Cannot delete branch '<name>': it is checked out in the worktree at <path>.`
  - **Deleted Branches…** (toolbar): opens the Deleted Branches dialog on this
    repository, owned by this panel.
  - **Deleted-branch notice**: every Delete that removes a branch (toolbar, menu, or the
    Delete Branch dialog) shows it, merged branches too, replacing the one before; the
    notice names the last one only. Cancel in the dialog, a Delete git refuses, and the first try
    on an unmerged branch (which opens the dialog) leave the notice as it was. Restoring
    the notice's branch from the Deleted Branches dialog removes the notice.
    **Restore** makes the branch again under the same name at the same commit, with the
    upstream it tracked (`branch.<name>.remote` and `.merge`), without checking it out;
    the notice then goes, every screen reads again and the branch is back in the tree.
    When a branch of that name exists by then, nothing changes and git's words
    (`reference already exists`) show in the error strip; the notice stays. The notice
    goes on `x` and when the panel moves to another repository (another folder of the
    same repository keeps it).
  - **Fetch** (here or in the Commit list's toolbar): all remotes, pruning remote
    branches that are gone. The button spins; then every screen reads again.
- **Commit list**:
  - All branches, remote branches, tags and HEAD, by commit date. 1,000 commits are read
    at first; scrolling near the end reads the next 1,000, and the graph carries on.
  - Read again over itself (refs moved: the 10 s check or the folder watch saw another
    refs' state, or a checkout, fetch or delete here), with No Merges and Collapse Linear
    Branches off, the list reads from the top as far as the rows drawn (the one in part at
    the bottom too) and 60 rows below them (where the next batch starts reading, so none
    starts right after it lands), the lowest commit picked and the Shift range's anchor,
    in whole batches of 1,000 and never further than the list was ever read in this view
    (rows drawn past the rows held, within that, are read at once: 950 to 980 drawn of
    1,000 held after 3,000 were read reads 2,000, so no next batch follows). The rows past
    that go; scrolling down reads them again as next batches. A list scrolled through 10,000
    commits and looked at from its top reads 1,000 again. When that answer is full and
    lacks a commit picked, the anchor or a row drawn (commits added on top pushed it down,
    or it is gone from history), or the person scrolled or picked further down while git
    answered, the list lets that answer go and reads once more from the top as far as it
    was ever read in this view (a read again that kept fewer rows doesn't lower that: a
    commit picked at row 999 is still a row after two reads again with a commit on top
    each); a commit picked still not there is no longer picked. While Go to Hash reads on
    looking for its commit, a read again reads as far as the list was read: the batches it
    looked through stay, and it goes on below them. A search taken over (another commit
    clicked, another search) keeps no depth, though its batch is still on its way. Both reads use the
    branch limit, filter and graph options the read began with. Under No Merges or Collapse
    Linear Branches, a read again reads as far as the list was read. The first read of
    another branch limit, filter or graph option reads as far as the view before was ever
    read: limited to main, read 3,000 deep, read again to 1,000, then the limit cleared, it
    reads 3,000, so a commit picked that other branches push down stays picked.
  - The first look at a repository, a branch or a filter is read twice at once: without
    tags (no tag labels, no commits that only a tag reaches), which shows as soon as it
    answers, and in full, which replaces it when it lands (a preview that answers
    after the full read is dropped). The Refresh button spins until then, and the next
    1,000 are read only after the full read. When the full read replaces a preview
    that was scrolled, the commit on top stays on top if it is among the commits the
    full read brought (1,000, or as many as the list held before), else the list stays
    at the same row number; a list at its top stays at the top; a selected commit that
    is not among them is no longer selected. A list already
    on screen is read in full only.
    When that read fails, the rows read stay, git's words go in the error strip, and the
    next poll or the next scroll down reads that batch again (at the last row too, where
    the list can't move: each wheel step down is one more try, never two at once). A
    hash search that needs those commits reads it as well. Once it reads, by any of
    these, its error leaves the strip; another action's error stays.
  - Click a row: selects it and shows it in Commit details. Keys: ↑ ↓ PageUp PageDown
    Home End. Right-click: selects it and opens the commit menu. After a menu closes,
    the keys work again without another click.
  - **Sideways**: a sideways swipe, or Shift with the wheel, over the rows moves the
    graph part of every row together, as far as the widest row in view needs; the strip
    under it follows. Up and down scrolling into narrower history pulls it back within
    what those rows need. There is no key or drag for it.
  - **Copy Revision Number**: the full hash on the clipboard. **Checkout Revision**: a
    detached HEAD at that commit (the HEAD row then reads `HEAD (<hash>)`); local
    changes in the way open the Smart dialog, as a branch's checkout does. **New
    Branch…**: the New Branch dialog starting at that commit.
- **Search and filters** (git does the filtering, so commits not read yet are filtered
  too):
  - The search applies on **Enter**; emptying the box removes it at once. Text matches
    commit messages, as typed or as a regular expression (git's extended syntax), any
    case unless Match Case is on.
  - 7 to 40 hex digits on Enter jump to that commit (reading on until it is in the list)
    and select it. If there is none: `Commit <text> not found.`; if it is filtered out:
    `Commit <text> doesn't match the filters in use.`; if no branch or tag has it:
    `Commit <text> is not on any branch or tag.` (in the error strip). A newer search,
    filter change, click or repository drops a jump still running, so a slow one never
    changes the selection afterwards.
  - Branch: a click picks; ↑ ↓ move over the branches (the list follows), Enter picks
    the row they are on, or the first match when they are on none. The wheel scrolls
    the list to its last branch. Opened with a branch in force, that row is in view.
  - User: several people at once; a commit by any of them stays. Opening the popup reads
    the authors of every branch, remote branch and HEAD (not commits only a tag
    reaches), one row per name (after `.mailmap`) with all its emails, sorted by name
    ignoring case (code-unit order: `Óscar` and `김철수` come after `Z`). The input stays
    usable while they are read; the list read last for this repository (the last 8
    repositories are kept) shows at once and is replaced when the new read lands. Typing
    narrows the authors to those whose name or email holds the text, any case. A click,
    or ↑ ↓ then Enter, checks or unchecks a row and the Commit list reads again at once;
    the popup stays open. A checked author matches that exact name only (`Ann` doesn't
    match `Joann`; for case, see the User filter under Watch out). Enter with the arrows on no row adds the typed text as a value that
    matches part of a name or email, literally (a `contains` row; clicking it removes
    it), and empties the input; the popup stays open with the input focused. Typing
    takes the arrows off their row. `me` matches the configured email (`<email>`), else
    name, as part of the author. The button's `x` clears every one.
  - Date: the two presets, or typed days (a day means the
    whole day). Path: one file or folder from the repository root, literally (no
    wildcards).
  - The `x` beside a filter clears it; Clear all filters clears every one and the
    branch limit. Moving to another repository clears them all.
  - With a search, User, Date or Path filter in force the graph shows dots only (the
    commits in between are missing). A branch limit alone keeps the lines.
- **Commit details**: a commit whose files are read within 300 ms replaces the one shown
  in one step, with no skeleton; a slower one shows what the list knows, then the
  skeleton until its files and full message follow; the containing branches come last. Selecting fast through the
  list only ever shows the last one. Double-click or Enter on a file opens the Diff popup of
  that commit's change; a folder folds. Keys: ↑ ↓ ← → Enter. Right-click a file: Show Diff.
  The message area scrolls with the wheel to the end of the message, however long, and
  a newly selected commit starts at its top.

### Diff tab

- Double-click, Enter and Show Diff (menus and buttons) on a file in the Commit panel,
  Commit details, the Stash tab, a Compare tab, History, Update Info and the branch
  compare tab, and Show Diff in the Files panel (a row's or a search result's menu, and
  the File popup), open its Diff popup. In it: **Keep Beside** opens the diff in a
  pane right of the pane that had the focus when the popup opened (usually the terminal
  the panels follow), titled with the file's name, and closes the popup; **Open in New Tab** opens the Diff tab, named
  after the file, and closes the popup; **×**, Esc and a click beside the popup close it.
  With the focus on no pane (a layout block's terminal) there is no Keep Beside. When that
  pane closed meanwhile, Keep Beside leaves the popup open and posts
  `Can't keep the diff beside` / `The pane that had the focus when the diff opened is
  closed. Open in New Tab still works.` (Herdr's words instead when it refuses the split).
  The pane or tab is another copy: it reads the diff again and starts at the top. The
  popup takes the keyboard when it opens. Once Keep Beside, Open in New Tab or × has moved
  the diff or closed the popup, a second click (a double-click) does nothing: one tab or
  pane opens. A Keep Beside that left the popup open can be pressed again.
- These open a Diff tab directly: a double-click in the Restore dialog and the Rebasing
  Commits dialog, `Show Diff in a New Tab` in Commit details, `Show Diff in New Tab` in
  the Stash tab, and Show Changes to Parents on a merge commit (a tab per parent).
- While a Diff kept beside has the focus, the panels follow its repository, as for a tab.
- A working file is compared with HEAD; an unversioned file shows all added, a deleted
  one all removed. A commit's file is compared with the commit's first parent; a first
  commit shows all added. A file the commit renamed (opened from Commit details) is
  compared with the file it was under its old path, so only the changed lines show;
  renamed and nothing else, the body reads `Renamed only: contents are identical`.
- Keys (after a click; in the popup at once): ↑ ↓ one line, PageUp PageDown (and Space, Shift-Space) a page,
  Home End, ← → 8 columns sideways. Mouse wheel scrolls; a sideways swipe or
  shift-wheel scrolls sideways.
- A working file's tab follows the file. It reads again when the folder watch on the
  repository root reports the file, a folder above it, or the root's `.git` folder
  outside `objects` (this computer only); every 10 s; when another screen reports a
  change to its repository; and on Refresh. The watch and the 10 s timer only read a tab
  that was drawn since its last read: a tab behind another one reads once when it is
  shown again. A commit's tab reads once.

### Push dialog

- Lists the commits on HEAD that no branch of the target remote has (as of the last
  fetch or push), newest first, at most 1,000. Click a commit to see only its files;
  click the branch line to see all. Keys: ↑ ↓, Esc closes.
- The files are read as soon as the first list is in, even when a change reported meanwhile
  reads the list again (as one does right after Commit and Push…). A list read again reads
  the files again only when its commits differ. Files whose read failed or never answered
  are read again with the next list, or on a click of the selection shown. Once, 6 s after
  the dialog opens, the list or the files still unread are read again.
- Target: the branch's upstream; without one, `origin` and the same name, and the push
  sets the upstream.
- **Push** pushes exactly what the dialog shows, or nothing. The screen that opened the
  dialog (the Commit panel, the Log panel or the VCS widget) runs it: right before
  `git push` it reads the plan again, and when
  the branch, remote, target or newest commit differ from what the dialog shows, nothing
  is pushed, the dialog says what changed and shows the new plan. While it runs both
  buttons, × and Cancel do nothing. Success: every screen reads again and the dialog
  closes. Failure: git's output stays in the dialog and in the error strip of every
  Commit panel on the repository (the Log panel shows it in its own strip too, the VCS
  widget in a notification), the commit is already made, Push can be pressed again.
  git's output is what a pre-push hook printed (git leaves it on stdout), then git's
  own words.
- Esc closes the dialog even while it pushes (Herdr does that; the mod can't stop it).
  The push goes on in the screen that opened it: every screen reads again when it ends,
  and a failure shows in the Commit panel's error strip.
- When the screen that opened it doesn't take the request within 3 s (it closed),
  nothing is pushed and Push can be pressed again.
- **Force Push** is `--force-with-lease`: git refuses when someone pushed to the remote
  branch since your last fetch. Disabled when the branch or its target is `main` or
  `master`, and when there is nothing to push.
- A remote that asks for a user name, password or passphrase fails with git's message
  (for example `terminal prompts disabled`) instead of waiting.

### Rollback dialog

- **First a Rollback snapshot.** Before writing anything, Rollback records the files it
  is about to roll back, as they are on disk, in the repository (see "Rollback snapshots"
  under Built from). Paths it skips beforehand (flagged, something in the way) are not
  recorded. When the snapshot can't be made, nothing is rolled back and the error strip
  says `Nothing was rolled back: the rollback couldn't be recorded first.` and git's
  words. When every checked path is skipped, no snapshot is made.
- Only the checked files, only on Rollback. Modified and deleted files go back to HEAD,
  in the index and on disk. An added file that HEAD doesn't have is untracked, and its
  file deleted only with `Delete local copies of added files` on (git deletes it, so a
  file git doesn't track is never removed). Unversioned files are never touched.
- A deleted file comes back only where nothing is in its way. Whatever is at its path or
  at a folder above it (a folder, even an empty one, a file git doesn't track, a link, a
  file that isn't checked) stays as it is, under any spelling the disk takes as the same
  name (on macOS `A` and `a`, `Σ` and `ς`, `é` composed and decomposed). The path is named
  in the error strip and its staging is as before; the other checked files are still
  rolled back. A reason names what git has under the same spelling
  (`f: a folder is there now`, `a/b: a file git doesn't track is there at a`), and says
  `something else is there on disk` for the rest (`Σ/x: something else is there on disk`
  with a file `ς`).
- A checked file git is told not to watch (flagged `assume-unchanged` or `skip-worktree`
  in the index) is not rolled back, whatever its state, added files included: its staging
  and its flag stay as they are, and so does its file unless another checked name the
  disk takes as the same name is rolled back (`F` and `f` on macOS). The error strip
  says `f: git is told not to watch this file (assume-unchanged or skip-worktree); clear
  that flag to roll it back`. The other checked files are still rolled back. In a
  repository with `core.ignoreStat` on, git puts `assume-unchanged` on every file it
  stages, so most changed files there are skipped this way. If git can't say which files
  are flagged, nothing is rolled back and git's words show.
- A deleted file git can't confirm was written as HEAD has it (content, kind and
  executable bit) is skipped the same way, `git failed before it could check it` when a
  git call failed on the way. If its staging can't be put back either, its reason ends
  `; its index could not be put back as it was` and the error strip says so after git's
  words.
- The Commit panel that opened the dialog runs the rollback, as for Push: Esc closes
  the dialog even while it runs, the rollback goes on, and a failure also shows in the
  Commit panel's error strip. Not taken within 3 s: nothing is rolled back.
- Click selects, double-click folds, the arrow folds, the checkbox checks. Keys: ↑ ↓ ← →,
  Space. Esc, × and Close close it (not Close and × while it runs).
- Success: every screen reads again and the dialog closes. Failure: git's words stay,
  the files already rolled back stay rolled back, and the list reads again to show what
  is left.
- The footer names the way back: the files, and what was staged of them, come back with
  Restore Rolled-Back Changes….

### Restore dialog

- Opens with the snapshot asked for (the Rollback notice's) or the newest selected, and
  all its files checked. Selecting another snapshot checks all of its files and drops the
  last result. ↑ ↓ move between snapshots; Esc, × and Close close it (not Close and ×
  while it runs). A click on a file selects it, a double-click opens that file's change
  in the snapshot in a Diff tab (`<parent> → <snapshot>`, as a commit's file); a
  double-click or the arrow folds a folder; the checkboxes check.
- **Restore** brings back the checked files as they were right before the rollback: a
  modified file gets that content, a deleted one is deleted again, an added one comes
  back. Then what was staged of each restored file comes back too, so `git status` reads
  as it did right before the rollback: the index entry the snapshot recorded goes back,
  only where the index holds HEAD's entry now (none where HEAD lacks the path). A path
  staged otherwise since, or one that was in a conflict, keeps its index as it is now
  and is listed under `Restored without their staging:` with its reason; its file is
  restored all the same. A new file that was only announced with `git add -N` comes back
  announced the same way (not as an empty file staged). When git fails writing the
  index after the files are written (another git took the index in between), the files
  stay restored, the
  paths whose staging wasn't written are listed with `git failed before staging it`,
  and git's words end the result. A snapshot made before snapshots held the staging, or
  in a repository without a commit, leaves the index alone: an added file then comes
  back untracked. A file that had only its staging changed when it was rolled back (its
  working copy as HEAD had it) is in the list too, by what was staged (its Diff tab shows
  that staged change), and Restore stages it again without writing the file; for such a
  new file (staged, then deleted from disk) that only holds while nothing is at its path. A path
  is restored only when nothing changed it since: HEAD has the same version of it as
  when the rollback ran, the working tree matches HEAD there (for an added file: nothing
  at all is at the path, under any spelling the disk takes as the same name), and it
  isn't flagged `assume-unchanged` or `skip-worktree`. Others are left as they are, their
  index included, and listed with their reason. An added file that is still there under that very name,
  with the content and mode git would record for it (after line-ending conversion and
  filters), counts as restored and is left untouched: what a rollback with
  `Delete local copies of added files` off leaves behind.
- What "changed since" sees is the disk when Restore starts. Another program that edits
  a file between that check and the write (tens of ms to about 100 ms for a few files)
  has its edit overwritten; see Watch out.
- The Commit panel that opened the dialog runs it, as for Push and Rollback, under the
  name `Restoring…`; a skipped path or a failure also shows in that panel's error strip.
  Afterwards every screen reads again and the dialog stays open with the result.
- The snapshot stays after a Restore and can be used again; a Restore makes no snapshot.
- The list shows the 50 newest snapshots. A new rollback while the dialog is open adds
  one on top; the selection stays.

### New Branch and Delete Branch dialogs

- Each name typed is checked with git; Create waits for the answer for exactly that
  text. Enter in the input creates; Esc closes. The new branch tracks nothing. With
  Checkout branch on it is switched to; if switching is refused, no branch is left
  behind and git's words show.
- Delete Branch: Enter deletes, Esc cancels.
- The Log panel that opened them creates or deletes the branch, as for Push: while it
  runs Cancel and × do nothing, Esc still closes the dialog and the branch is still
  made or deleted, and a failure also shows in the Log panel's error strip. Not taken
  within 3 s: nothing happens.
- Both close after success and every screen reads again.

### Deleted Branches dialog

- Lists what the repository's record keeps (every worktree of it shows the same list):
  one row per name and hash, the newest delete first. A branch whose name is a local
  branch at that same commit now is left out (it is back already); one whose name is a
  local branch at another commit is shown but can't be checked.
- Click a row or its checkbox: checks or unchecks it. ↓ ↑ move the keyboard's row,
  Space checks it. The top row's checkbox checks every row that can be restored, or
  none when all are. Esc, × and Cancel close it (not × and Cancel while it runs).
- **Restore** makes each checked branch again under its name at its commit, with the
  upstream it tracked, without checking it out; a name taken meanwhile is left alone and
  listed, and one that fails doesn't stop the rest. A branch made again whose upstream
  can't be set (git can't write its config) stays, counts as restored and is listed
  under `Restored without their upstream:` with git's words. The Log panel that opened the dialog
  runs it under the name `Restoring branches…`: Esc closes the dialog even while it runs
  and the branches still come back, a failure also shows in the Log panel's error strip
  (with the sentence of how many came back when only some did), and when the panel
  doesn't take the request within 3 s nothing happens. Afterwards every screen reads
  again, and the dialog stays open with the result and reads its list again: restored
  branches leave it.
- It opens while another write runs on the repository (Restore stays off until that
  ends), and reads its list again when any screen reports a change there (a Delete adds
  a row).
- Kept: what git's reflog expiry keeps, about 30 days by default (see "Deleted
  branches" under Built from).

### Popup menus

↑ ↓ move (skipping disabled items), Enter picks, a click picks, Esc or a click beside
the menu closes it with nothing picked.

### Git operations

The rules and their reasons are in `docs/design.md` (section 4); what a person sees:

- **Stops and refusals.** An operation that stops on conflicts opens the Conflicts dialog
  from the screen that ran it, and a merge or rebase also notifies (`Merged <name> with
  conflicts`, `Rebase stopped due to conflicts`). Local changes in the way open the Smart
  dialog. Every other failure shows git's words in the error strip.
- **Notifications** (Herdr's `notify` through `ui.js` `notify`, which hides a URL's credentials; no buttons on them): `Revert successful` with the
  hash and subject; `Nothing to cherry-pick` / `Nothing to revert`; `Nothing to update`;
  `Local changes are kept in the stash` when a Smart operation stops; `Local changes came
  back with conflicts`; the history edits' results (`Commit Message Edited`, `Dropped N
  commits`, `Commits Squashed`, `Commit Undone`, `Fixed up commit <hash>`, `Changes
  Extracted`, `Rebased Successfully`) and `Rebase Stopped for Editing`. A cherry-pick that
  worked has no notification. A warning `Local changes came back unstaged` when a Smart
  operation (also a stopped one's cleanup, and Update Project) could bring the changes
  back only without their staging. `Patch applied with a 3-way merge. Its files are
  staged.` when a patch needed a 3-way merge and nothing conflicts; with conflicts the
  Conflicts dialog opens instead. `The remote <name> is defined, but fetching from it
  failed` with git's words when Define Remote added or changed the remote and only its
  Fetch from the remote failed: the dialog closes and the remote stays.
- **Apply Patch's path.** `~` and `~/…` mean the home folder of the machine the patch is
  on; `~name` stays as typed. A patch over 1 MiB, counted in UTF-8 bytes, shows
  `Couldn't read <file>: the patch is larger than 1 MiB`. The checked files are always
  named to git; with more than 1,000 of them, or once their paths add up past 60,000 with
  each counted as six times its length plus 11 (about 10,000 characters of English
  names), they go in parts, and a part git refuses after others leaves those others
  applied.
- **Continue on a rebase with an edited message.** A pick stopped on conflicts keeps its
  author and author date; a commit stopped for editing is amended with the message (and
  what is staged). When more commits were made on top of that stop, git's own Continue
  runs and the edited message is not used.
- **Reading.** The Commit panel reads the operation in progress on every refresh; the
  VCS widget when it starts, when its folder changes, on a write to its repository, when
  its git folder shows a moved ref or HEAD, an operation's state files or the index
  (this computer only; at once and again 1 s later) and every 10 s while shown, none of
  these under a peek (Where git runs); the
  Conflicts dialog every 2 s, and beside a read that hasn't answered in 6 s (so one that
  opens as the operation stops fills in even if its first read gets no answer; an answer
  older than one shown is dropped), at most 2 reads at once: while 2 go unanswered, the
  polls and writes meanwhile make one read that starts once either ends; the Stash tab
  on writes in any worktree of the repository and every 10 s.
- **Remembered.** Update Project's method (the dialog opens every time), the Pull dialog's branch
  per repository, Drop Commits' Don't ask again, the graph and view options, Commit
  details' View Options, the Branch tree's settings and the console's Soft-Wrap are app-wide (`git-tools/settings.json`); favorites are in the
  repository's config.
- **A remote that asks for a password** fails at once with `If the remote asks for a
  password or passphrase, set up a credential helper or an SSH agent: there is nowhere
  here to type one.` first, then git's words (pull, updates, push, Push Tag, fetch, and
  the fetch after defining a remote); nothing waits. A push gets it only when git could
  not reach or read the remote (exit 128); one the remote or a hook refused (exit 1:
  non-fast-forward, a stale lease, pre-push or pre-receive) shows git's words alone
  (`git-remote.js` cannotReach). The hint
  leads so it shows without scrolling the error box, the strip or a notification. Update
  Selected tries each remote once: a branch whose remote already failed fails the same
  way without another fetch, and the notification gives the hint once, on top.

### Errors and limits on screen

- git's words go in the error strip of the panel or dialog where it happened, and what
  was read before stays. A machine that can't be reached shows the same way; the next
  poll tries again. An error strip has `View in Console` only when the console has the
  failure: when the strip's text holds the first line of the stderr or of the stdout,
  10 characters or more, of one of the last 20 failed commands the console recorded
  (`git.js` `inConsole`); both, as a strip shows stderr, or stdout when stderr is empty.
  The answer a dialog gets from the panel that ran its write and a failed push's text that
  other Commit panels show come with credentials hidden and may be cut (below), so they
  may lose those lines or keep only one that other failures share (many git errors end
  with `'git <command> [<revision>...] -- [<file>...]'`). There the panel that ran git
  tells by its whole words, before they are hidden and cut, and says so (`inConsole`, true or
  false, in the answer and in the `push-failed` event); the strip showing the text keeps what
  it said and matches no lines itself, so two failures that read the same once hidden each
  keep their own. A strip is told once, when the failure comes in; a text over 8,000
  characters is looked at in its first and last 4,000 only, as a panel's own strip may get
  megabytes. The console records
  no reads made with the `READ` flags, so such a read's failure, a check made before git
  ran and the Files panel's own errors have none. It shows the Git panel with the console
  in front (in a layout without the Git panel it opens or picks the space's Console tab); a
  console it brings forward reads the log again and shows its end, where the failed command
  is, even if it was scrolled up (it posts `{ type: "console-end" }` naming that console:
  `panel: true` with the window's active `space`, or the `tab` it picked; other consoles
  stay as they were, the Git panel's console in another window included; a console tab that
  doesn't know its tab yet can't tell it was the one picked, so a tab's `console-end` takes
  it to its end only, its Clear All not let go of; a console tab is opened as `newTab` opens
  every tab, with a claim, so its screen finds its tab again after a restart). A console
  cleared with Clear All shows the whole log again then, that failure included.
- **git's words show with a URL's credentials hidden** (a password or token in its user part,
  and in its query the value of a parameter named like a secret: `token`, `private_token`,
  `access_token`, `password`, …) as in the Git console: every error
  strip and a dialog's error text (`ui.js` `scrollText`), centered words (`ui.js` `notice`,
  which some screens show a read's failure in), a notification's title and body (`ui.js`
  `notify`, its omitted line in the language of the screen that made it; the lint stops an
  import of Herdr's `notify` elsewhere), and the few texts drawn outside them (the Push
  dialog's file read error, the Log panel filters' read errors, the Restore and Deleted
  Branches lists' read errors). The Push dialog hides its plan's remote (an upstream can be
  a URL instead of a remote's name) and the plan's error once, when the plan comes in, and
  draws those in the target line, the error, the Push and ▾ tooltips and the footer note;
  the plan itself keeps git's values, for Push to compare with the plan it reads again.
  Git Remotes hides each remote's URL once, when it reads them, a quote in it read as the
  URL's own (in git's words a quote may end git's quotation); Define Remote's URL box
  keeps it whole, as that box is what it writes back. A failure is made ready once, when it comes in, and kept
  with the strip (`ui.js` `failure`, `shared-text.js` `prepared`): hidden and within
  100,000 characters (`SHOWN_CHARS`). A longer one keeps its start and its end with a line
  counting what went between; the Git console keeps only the output's start and end too
  (4,000 characters in all), so the middle is kept nowhere. It is cut before it is hidden,
  and what a cut leaves of a URL's user part is hidden too, all of it when the cut falls
  inside the URL's scheme, and what it leaves of a secret in the URL's query. A read's failure and what a partial Restore left are made ready
  once the same way, with no link (`readFailure`, `shownOnce`); in a tab or a panel, one
  the screen worded (a msg, a key) is worded again when the language changes (`reworded`,
  in `spoke`). The gap's count is of git's characters, not of what hiding added (a user
  part shorter than `***`). A screen draws only what
  was made ready, or its own short words. Anything but a letter right before a URL (a terminal
  code, a digit, an underscore) doesn't stop it from being hidden; after a color code that
  ends in a letter, an ssh URL's user is hidden too. The panel that ran git tells
  `View in Console` by git's words as they came, before they are hidden.
- On every screen, and in the work the Commit panel runs for a dialog, a git command whose
  answer hasn't come 5 s past its timeout (35 s for a read) is given up on (the Files
  panel's reads aside), so the screen doesn't stay loading for
  good: a read is asked once more, then it fails with `git did not answer in 35 s.` like
  any git error. A command that may write is not run again, as it may have done its work.
- **A long output keeps its start and its end.** git's output over 4,000 characters keeps
  about 2,000 at each end and leaves out the middle, each end stopping at a line break when
  one is in its half nearest the gap (else inside a line; an emoji's two UTF-16 halves stay
  together, a combining accent or Hangul jamo may come apart from its letter): in the
  Git console (a row `… 1,234 characters left out …` in its place, an emoji counted as one
  character while the 4,000 count UTF-16 units; the record keeps the count, not the words),
  in the answer a dialog gets from the panel that ran its write, and in a failed push's
  text that other Commit panels show. There the words, in the panel's language, are a line
  of the text, all of it within 4,000 characters, a URL's credentials are hidden first as
  in the console (a short text's too), and an answer's message keeps its key while its
  words, which may hold git's, are cut with the text so the whole answer stays within
  4,000. git's last words
  stay, such as `error: failed to push some refs to …` after a pre-push hook that printed
  at length. A record an older version wrote shows as it was kept, its end cut with `…`.
  A command line over 4,000 characters (many paths) keeps its start, cut with `…`.

### One git write at a time

- **Per repository**: while any screen runs a git write on a repository (Commit, Amend,
  Push, Force Push, Rollback, Restore, Checkout, Checkout Revision, New Branch, Delete,
  a deleted branch's Restore, the Deleted Branches dialog's Restore, Fetch),
  no other write starts there, from any screen: a Commit panel tab, the side panel,
  the Log panel, a dialog. Every screen showing that repository turns its write
  buttons and menu items off (Commit, Commit and Push…, Amend, Rollback…, Push ▾,
  Rollback, Create, Delete, Fetch, New Branch…, Checkout, Checkout Revision, the
  Deleted Branches dialog's Restore) and says
  `Another git operation is running: <label>`: in a dialog's footer or reason line, in
  the tooltips. The Commit panel and the Log panel
  show `<label>` in the Progress bar at their bottom, with that sentence as its tooltip.
  The screen running the write shows its own spinner too. A screen on another repository is
  not held up.
- When the write ends, every screen turns its buttons back on without a click, and reads
  again.
- **Per panel**: a panel runs one write at a time. When it has moved to another
  repository while its write still runs, its write buttons there stay off with
  `Another git operation is running in another repository: <label>` until that write
  ends. Its Progress bar shows it as `<label> (another repository)`, with that sentence
  as its tooltip.

## Built from

### Layout: `layouts/git-tools.json`

`install.mjs` builds it from the person's current `layouts/main.json` with `layout.mjs`.
That `main` is Herdr's from 0.1.19 on: `work` = `[tabs, work-body, work-bottom]`,
`work-body` = `[sheet-left-margin, sheet, sheet-right-margin]`, the sheet a row (a card:
`background`, `corners`) of `main` and `panel`, whose stack `panel-body` holds the blocks
`files` and `changes`.
`toMainGit(main, { button })` is pure and returns `{ ok: true, layout }` or
`{ ok: false, error }`. Five changes, nothing else:

- `panel-body` (stack) > `changes`: same id (the tab bar's Changes button opens it by
  id), content `{ "mod": "git-tools", "props": { "view": "commit", "bare": true } }`, with
  `bare` only where Herdr's own `changes` block has `"bare": true` in its props.
- `panel-body` (stack) > `files`: same id (the tab bar's Files button opens it by id),
  content `{ "mod": "git-tools", "props": { "view": "files", "bare": true } }`, `bare` as
  for `changes`. On every OS, also with `button: false`; the stack's `active` and its
  children's order stay.
- `work-body` (row, `resizable: false`): its child `sheet` is replaced by a column
  `git-work` = `[sheet, git-log]` with `"gap": 8`, between the same margin nodes;
  `work-bottom` stays under `work-body`. `git-log`, the Git panel:
  `{ "id": "git-log", "type": "stack", "hidden": true, "size": { "px": 320 }, "min": 120, "max": 900, "background": "background", "corners": { "radii": [11, 11, 11, 11], "outside": "chrome" }, "header": { "content": { "mod": "git-tools", "props": { "view": "panel-tabs" } }, "height": 28 }, "active": "git-log-panel", "children": [...] }`
  with the children
  `{ "id": "git-log-panel", "type": "block", "content": { "mod": "git-tools", "props": { "view": "log", "bare": true } } }` and
  `{ "id": "git-console", "type": "block", "content": { "mod": "git-tools", "props": { "view": "console", "panel": true, "bare": true } } }`.
  `background` and `corners` are copies of the sheet's, each left out when the sheet has
  none. The margins and the gap give the space around the card, so neither it nor its
  tabs pad themselves. The header is a git-tools screen because Herdr's own stack header
  (`"content": "tabs"`) names the tabs only by number. `props.panel` tells the console it
  is a layout block, not a space tab. The stack keeps the id an older layout's Log panel
  block had (`"type": "block"` with the Log panel's content): the keys and the Git button
  name it, and the height and shown state Herdr saved for that id carry over. Installing
  over such a layout puts the stack in its place; a copy from the gallery keeps the block
  until it is replaced (README).
- `work` > `tabs` (the tab bar's block) is replaced by a row `git-tabs` =
  `[tabs, git-vcs-widget, git-log-button]`, so `work` = `[git-tabs, work-body, work-bottom]`.
  The row takes the tab bar's `size` (its height) and is `resizable: false`; `tabs` keeps
  everything else it had. `git-vcs-widget`:
  `{ "id": "git-vcs-widget", "type": "block", "size": { "px": 240 }, "window_drag": true, "content": { "mod": "git-tools", "props": { "view": "vcs-widget" } } }`;
  `git-log-button`:
  `{ "id": "git-log-button", "type": "block", "size": { "px": 68 }, "window_drag": true, "content": { "mod": "git-tools", "props": { "view": "log-button" } } }`,
  where `window_drag` is the tab bar's own and is left out of both when the tab bar has
  none. The 240px is where the widget block starts: the widget then resizes it to its own
  width plus 2px each side (`layout.resize {id: "git-vcs-widget", px}` from
  `view-vcs-widget.js`, only when it changes), and the layout file keeps 240. Installing over a `git-tools` layout made before the widget adds it in place.
  The tab bar's mod draws the Files and Changes buttons itself and takes no others,
  which is why the Git button is a block beside it. With `button: false` the tab bar is
  left as Herdr has it (and put back on a layout that has the row), so `work` =
  `[tabs, work-body, work-bottom]`. The command line passes `button: true` only on macOS
  (`process.platform === "darwin"`): elsewhere the tab bar ends with the window's
  minimize, maximize and close buttons, and a block right of it would sit outside them.
- The root's `preview` (the picture Settings shows) goes: it is a picture of `main`, which
  has no Git panel. The root's `options` stay as they are, with the nodes they patch by id
  (`sheet`, `main`, `panel`).

It refuses, writing nothing and naming the node, unless `work` is a column holding the
block `tabs` and `work-body`, which holds the row `sheet`, which holds the stack
`panel-body`, which holds the blocks `changes` and `files`. Without the `sheet` (the `main`
of Herdr 0.1.18 and before) the reason ends `update Herdr to 0.1.19 or later and run this
again`. On its own output it finds `sheet` inside `git-work` and `tabs` inside `git-tabs`
and rebuilds the same thing.
`node layout.mjs <main.json>` only checks; `node layout.mjs <main.json> <out.json>`
writes, keeping `cloned_from` and `link_handlers` of an existing file
(`carryOver(layout, old)`: Herdr adds a mod with link rules to a layout's `link_handlers`
only once, so a list lost in a rebuild never comes back; the old list wins over one `main`
carries). It writes with
`writeWhole(fs, path, text)`: the whole text goes to a temporary file in the same folder,
which is then renamed over the target, so a write that fails halfway leaves the old file
as it was.
`node layout.mjs --portable <main.json> <out.json> [<version>]` writes the repository's
`layouts/git-tools.json`, the file the gallery copies: `toPortable(main, version)` is
`toMainGit` with `button: false`, without `link_handlers` (Herdr fills that list in for
each person) and with `cloned_from: { "name": "main", "version" }`. The version defaults to
what `herdr-app --version` prints. It writes the whole file with `writeWhole` and carries
nothing over. `layout.test.mjs` checks that file's shape, and where the app home has a
`layouts/main.json`, fails when a rebuild from it would differ.

### Install: `install.mjs`

`node install.mjs`, in order, stopping with `Nothing was changed.` at any of the first four:

1. `layouts/main.json` exists in the app home (`$HERDR_APP_HOME`, else
   `~/.config/herdr-app`).
2. `readMain(fs, from)` (`layout.mjs`) reads it and `toMainGit` accepts it; what is wrong
   goes to stderr.
3. `herdr-app status` answers (Herdr is running).
4. The app home's `mods/git-tools` is not a link, and the folder it is (links above it
   resolved) is not the repository's `mods/git-tools`, doesn't hold it and doesn't sit
   inside it, compared as folders (device and inode), so no other path to the same place
   hides it, a case-only difference included: the copy deletes the modules the
   repository's mod doesn't have, tests among them. What is wrong, or a check that fails
   (`Cannot check …`), goes to stderr.
5. Copies `mods/git-tools/` into the app home with `copyChanged(fs, from, to)`
   (`layout.mjs`) → `{ written, same, removed }`. Tests (`*.test.mjs`) are not copied.
   It writes only the files the app home lacks or holds with other bytes: Herdr reloads
   every copy of the mod each time a file in its folder is saved. Each file to write first
   goes whole to a hidden name beside its place (`.<name>.<pid>.tmp`; Herdr doesn't
   reload for hidden files), then all are renamed into place. After the last rename it
   deletes the `.js` and `.mjs` files the app home's mod folder has and the repository's
   doesn't, in subfolders too, so the writes and the deletes land within the short span
   Herdr folds into one reload. Every other file only the app home has stays, as do hidden
   files and anything in a hidden folder. It prints `N files updated, M already the same.`
   (`N files updated, M already the same, K removed.` when it deleted any). Then runs
   `herdr-app check` on the folder and stops with its exit code if it fails.
6. The first time only: `herdr-app do layout.clone '{"name":"main","as":"git-tools"}'`
   (so the person's clicks and theme pick come along).
7. Writes `layouts/git-tools.json` (`writeLayout` in `layout.mjs`), runs
   `herdr-app do layout.switch '{"name":"git-tools"}'`, and stops, printing Herdr's reason,
   if Herdr says `layouts/git-tools.json was not applied: <why>` among `herdr-app status`'s
   errors or in the app home's `layout.error` (`layoutRefusal`). Herdr loads the layout
   during the switch and writes that line there when it can't; a line about another layout
   doesn't stop it. Neither does a reason made only of Herdr's look problems (`lookProblem`:
   `theme "…" is not one of …`, `themes/….json: …`, `colors.…: "…" is not #rrggbb or #rrggbbaa`,
   `minimum_contrast … is outside 1..21`, `font_weight… … is outside 100..900`,
   `font_size … is outside 6..72`, joined by `; `): Herdr writes those, in the same form,
   after the layout applied. A value is quoted as Rust's `{:?}` writes it, so a `; ` inside
   quotes is the value's (`lookParts`). The install prints `Herdr says a look setting is wrong (this install adds none):`, the reason,
   `Look in Herdr's settings.json and the theme it names, and in the look settings of layouts/main.json (theme, colors, font_size…), which this layout copies.` (a layout's own look wins over the person's, and this one is built from
   main's on every run) and `Fix it there. Until then that note would also hide a refusal
   of this layout: if the Git panel doesn't show, run this again once it's fixed.` on
   stderr, and goes on.
8. Adds the keys of `keys.json` to the app home's `keys.json` (`addKeys`, which merges
   with the pure `mergeKeys`): a key already bound in the same section, `global` or
   `terminal` is left alone and reported. When it adds any, it writes
   `keys.json.<pid>.tmp` next to it and renames that over `keys.json`. Without an
   app-home `keys.json` it says to add the keys by hand.

`install(…)` takes `fs` and the `herdr-app` runner as arguments; `install.test.mjs` runs
it against a temporary app home and a stand-in `herdr-app`.

`layouts/main.json` is never written.

### Keys: `keys.json`

Section `layout:git-tools`: `cmd-k` → `mod.open:git-tools`, `cmd-shift-g` →
`layout.toggle:git-log`, `cmd-shift-v` → `git-tools.vcs-ops` (a mod command: every shown
copy gets it, and `takesVcsOps` in `vcs-ops.js` lets one of them open the popup). Added
under other names (below), the section takes the layout file's name (`layout:git-tools-2`
for `layouts/git-tools-2.json`), and `mod.open:` and the mod command take the mod's, the
`content.mod` of that layout (`mod.open:git-tools-2`, `git-tools-2.vcs-ops`). The gallery
renames each only when its own name is taken, so the two may differ. Nothing renames the
keys: the person adds them by hand after the gallery (README).

### Mod: `mods/git-tools/`

`mod.json`: `{ "place": "none", "title": "Git", "overlay": { "kind": "popup", "width": 1, "height": 1 } }`.
The overlay entry exists only for `mod.open:git-tools` (`cmd-k`).

**Its name.** Herdr knows the mod by its folder's name. Its gallery adds the mod under
another name (`git-tools-2`) when `git-tools` is taken, and changes the layout's
`content.mod` to match. Herdr has no call that tells a mod its name, so `mod-name.js`
reads it once, when it loads, from the path QuickJS writes in an `Error`'s stack
(`    at <anonymous> (<app home>/mods/<name>/adapters/out/mod-name.js?v=1:48:24)`), and
falls back to `git-tools` when no frame has that path. Every `mod` the screens hand Herdr
(`openOverlay`, `tab.new`, `pane.split`), every `mod` they look for in `panes()` and
`layout()` (`focus-repo.js`, `space-tabs.js`, `git-panel.js`, `ui.js` `showConsole`), the
paths `image()` and `svg()` get (`mods/<name>/icons/…`), its shared-state keys but three,
and its folder in the app home go by it; the folder is `git-tools/installed-as/<name>/`,
never one of the app home's own (a mod installed as `layouts` would write over a layout).
What lies in a repository keeps `git-tools` (`refs/git-tools/…`, the scratch index files,
`gittools.*`), and so do three shared values every installed copy reads (`commonKey`): the
write lock, as copies under two names may write to the same repository; the tab record, as
the panels of one follow a tab the other opened (a layout switch leaves the tabs; an entry
of a copy under another name carries that name, `mod`, so it counts only for that mod's
pane); and the
repository changes on `git-tools.bus`, which a copy under another name posts there and
hears there besides its own bus (`changes` in `bus.js` `makeCopy`). The path in the stack
has its links resolved: a mod folder that links to a folder of another name reads that
folder's name.

The files sit in folders by role, ports and adapters. Imports go `adapters/in` → `core`
← `adapters/out`: nothing under `core/` imports `herdr`, `gpui-*` or `adapters/`
(`.oxlintrc.json` fails it), so bun loads every core module as it is. Screens may import
out adapters (`makeGit`, the locks, the bus) directly; an out adapter never imports a
screen. A file's name is unique across the folders, so the rest of this brief names files
alone. Every `*.test.mjs` sits beside the module it tests; one that reads several
files sits with them (`commit-move`, `commit-press`, `log-wait`, `vcs-widget-start` in `adapters/in/panels/`;
`console-view` in `adapters/in/tabs/`; `push-shown`, `remotes-shown` in `adapters/in/dialogs/`; `failure-fields`, `first-reads`, `screen-fields`, `tab-storage`, `ui-ids` in
`adapters/in/shared/`).

```text
mods/git-tools/
  main.js, mod.json         the router and the mod's entry; Herdr looks for them here
  icons/                    theme/ (the Icon theme), ui/ (UI icons), git-tools' own line icons
  jsconfig.json, gpui-kit.d.ts   types for an editor
  core/                     knows neither herdr nor the screens
    domain/                 git rules as pure functions: tree, merge-chunks, rebase-plan, branch-order
    app/                    the git modules that run git and read its answer: git-*.js
                            (all but git.js, git-console.js and git-port.js)
    ports/                  git-port.js: what core expects of a git runner
    i18n/                   i18n.js and messages-<area>.js (core's git modules word errors and times)
  adapters/
    in/                     the Herdr screens
      panels/               view-commit, commit-form, commit-stash-tab, view-log, log-branches,
                            log-list, log-details, log-filters, log-pick, log-rewrite,
                            view-files, view-vcs-widget, view-log-button, view-panel-tabs
      tabs/                 view-diff, view-console, view-compare-files, view-compare-branches,
                            view-file, view-revision-tree, view-history-tab, view-update-info,
                            view-icon-sheet
      dialogs/              every other view-*.js: dialogs and popups (view-file-popup among them)
      shared/               ui.js, serve-actions.js, space-tabs.js, code-rows.js
      logic/                the screens' pure modules and data (graph, read-turns, later,
                            icon-theme, icon-theme-data, files-tree, file-edit, ui-size, recent, ...)
    out/                    git.js (the runner), git-console, clock, folder-watch,
                            app-files, bus, lock, files-data, file-write, mod-name
```

One mod, many screens. `main.js` owns the one `View`. In `init` it makes the copy's
side of the bus (`subscribe()`, set on the screen as `screen.bus`) and of the write locks
(`lockSide(bus.id)`, set as `screen.locks`), both before the screen's `init`; routes on
`props().view`; gives the screen its language (below) before the screen's `init`; runs
the `nextCommand()` loop and the event loop (a `request` event goes
to the screen's `serve`, and is answered `This screen can't run that git operation.`
when it returns false); beats the locks every 5 s (`cx.timer.every(LOCK_BEAT, …)`);
calls `bus.pump(cx)` in every render; and in `close` stops the bus and releases the
copy's locks (`locks.releaseAll()`) before the screen's own `close`:

| `view` | file | opened as |
|---|---|---|
| `commit` | `view-commit.js` (+ `commit-form.js`) | layout block `changes` |
| `files` | `view-files.js` | layout block `files` |
| `log` | `view-log.js` (+ `log-branches.js`, `log-filters.js`, `log-list.js`, `log-details.js`) | layout block `git-log-panel` in the stack `git-log` (an older layout: the block `git-log`) |
| `log-button` | `view-log-button.js` | layout block `git-log-button` |
| `panel-tabs` | `view-panel-tabs.js` | the stack `git-log`'s header (the Git panel's tab line) |
| `diff` | `view-diff.js` | Diff popup: dialog 0.8×0.8 of the window, not modal (`openDiffPopup` in `ui.js`); Keep Beside: `pane.split { pane, direction: "right", mod, props }`, then `pane.rename { pane, name }`; Open in New Tab and a dialog's Diff: `tab.new { name, mod, props }` |
| `push` | `view-push.js` | modal dialog 760×480 |
| `rollback` | `view-rollback.js` | modal dialog 520×460 |
| `restore` | `view-restore.js` | modal dialog 760×480 |
| `branch-new` | `view-branch-new.js` (`mode: "delete"`: Delete Branch) | modal dialog 420×214 (delete 420×190) |
| `deleted-branches` | `view-deleted-branches.js` | modal dialog 760×480 |
| `menu` | `view-menu.js` | popup at the pointer, at least 220 wide (or the width asked), wider to fit its longest label up to 560 |
| `icon-sheet` | `view-icon-sheet.js` | `tab.new { name, mod, props }` only (a check screen) |
| `vcs-widget` | `view-vcs-widget.js` | layout block `git-vcs-widget` (elsewhere drawn by the Log panel) |
| `vcs-popup` | `view-vcs-popup.js` (`mode: "abort"`: the question before an abort) | popup 380×520, 2px below the widget part pressed and inside the block's right end (question: modal dialog 420×150) |
| `vcs-ops` | `view-vcs-ops.js` | popup 300 wide, as tall as its rows |
| `console` | `view-console.js` | layout block `git-console` in the stack `git-log` (`props.panel`); in a layout without it a space tab, one per space |
| `compare-files`, `compare-branches` | `view-compare-files.js`, `view-compare-branches.js` | space tab, one per kind (`space-tabs.js`) |
| `compare-diff` | `view-compare-files.js` | as `diff` |
| `compare-file` | `view-file.js` (the File tab) | `tab.new { name, mod, props }`; beside: `pane.split { pane, direction: "right", mod, props }`, then `pane.rename { pane, name }` |
| `file-popup` | `view-file-popup.js` (the File popup) | dialog 0.8×0.8 of the window, not modal (`openFilePopup` in `ui.js`), as `diff`'s popup |
| `revision-tree`, `history`, `update-info` | `view-revision-tree.js`, `view-history-tab.js`, `view-update-info.js` | space tab, one per kind |
| `conflicts` | `view-conflicts.js` | modal dialog 760×460 |
| `merge-revisions` | `view-merge-revisions.js` | modal dialog 1100×680 |
| `smart` | `view-smart.js` | modal dialog 560×440 |
| `stash`, `unstash` | `view-stash.js` (also the Drop and Clear questions), `view-unstash.js` | modal dialogs 520×300 (questions 460×190), 480×260 |
| `merge`, `rebase`, `pull`, `update-project` | `view-merge.js`, `view-rebase.js`, `view-pull.js`, `view-update-project.js` | modal dialogs 560×300, 640×280, 560×230, 520×230 |
| `reset`, `reset-head` | `view-reset.js`, `view-reset-head.js` | modal dialogs 560×390, 520×300 |
| `reword`, `squash`, `drop-commits`, `extract`, `interactive-rebase` | `view-reword.js`, `view-squash.js`, `view-drop-commits.js`, `view-extract.js`, `view-interactive-rebase.js` | modal dialogs 560×340, 560×360, 480×200, by mode, 960×600 |
| `tag`, `rename-branch`, `remote` | `view-tag.js`, `view-rename-branch.js`, `view-remote.js` (`mode: "edit"`, `"add"`: an empty Define Remote that adds; `"remove"`: the question) | modal dialogs 460×190, 460×190, 520×240 (question 420×160) |
| `remotes` | `view-remotes.js` (Git Remotes) | modal dialog 560×360 |
| `patch`, `worktree` | `view-patch.js`, `view-worktree.js` | modal dialogs 560×300, 520×300 |
| `create-patch`, `apply-patch` | `view-create-patch.js`, `view-apply-patch.js` (`clipboard: true`: from the clipboard) | modal dialogs 600×560, 600×500 (from the clipboard 600×460) |
| `go-to-hash`, `checkout-ref` | `view-go-to-hash.js`, `view-checkout-ref.js` | popups 320×74, 360×74 |
| none, with `overlay` | `OpenCommitPanel` in `main.js` | `mod.open`: runs `layout.select {stack: "panel-body", child: "changes"}` and `layout.show {id: "panel"}`, closes itself in `init` |

Every dialog opens with `frame: "none"` (`openDialog` in `ui.js`) and draws its own card
with `dialogFrame` (10px corners, a 1px `border` line, a shadow). The size above is the
most: a form dialog is as tall as what it holds, centered; the dialogs that fill with a
list (`dialogFills` in `ui-size.js`: conflicts, deleted-branches, interactive-rebase,
merge-revisions, restore, push, rollback, smart, create-patch, apply-patch, remotes, and
the Merge Revisions dialog's questions) fill the height they were opened with. An overlay
can't grow once open, so a form dialog opens 80px taller than the height above
(`dialogRoom`, `ERROR_ROOM`): room for git's words under its rows (at most 60px,
`ERROR_BOX`, scrolling past that), so an error never covers the rows or cuts the buttons;
unseen until an error shows, as the card is only as tall as what it holds. The
conflict dialogs' questions are a 460px card over the dialog on a dark veil, as tall as
what it holds.

For a git-tools tab or pane (a screen with `props.root` or `props.folder` and no
`props.overlay`, so never a Diff popup), `main.js`
records the tab's pane with its repository (`claimTab` in `init`, again from `render`
while the record lacks its pane, nothing in `close`; see `git-tools.tabs` below). A screen that finds its pane
there also names it when it has no name yet (`ownPaneRename`): a Diff kept beside after its
file, any other after its tab when the tab is named, so a tab's pane header reads the tab's
name, not the mod's id. `newTab` and `splitPane` name the pane first when `panes()` lists
it right after; a name the pane has stays.

A screen is a plain class: `init(props, cx)`, `render(cx)`, and optionally
`command(name, cx)`, `event(e, cx)`, `close(cx)`, and `serve(e, cx)` (a dialog's request
`{ key, action, args }` for this copy to run; true when it took it). A part a panel embeds
is a class with `init(host, cx)` and `render(cx)`.

Props: every screen takes `view` and `lang` (`"en" | "ko"`: fixes its language).
`commit` and `log` take `folder` and `on` (stay on that
folder); `log` takes `filters` (`{ text, regex, matchCase, branch, user, users, date, path }`;
`user` may be `"me"` or a part of a name or email; `users` is a list of `"me"`, a part
of a name or email, `{ name }` (exactly that author) or `{ text }` (a part), added to
`user`; `date` a preset label (`"Last 24 hours"`, `"Last 7 days"`, English whatever the
language) or `{ since, until }`) and `filterOpen`
(`"branch" | "user" | "date" | "path"`). `diff`: `root, on, path, commit, status`.
`push`: `root, on, owner`. `rollback`: `root, on, files, checked, owner`. `restore`:
`root, on, owner, select, chosen` (`select`: a snapshot's hash to select first).
`branch-new`: `root, on, from, label, name, chosen, owner` or
`mode: "delete", root, on, name, unmerged, chosen, owner`. `deleted-branches`:
`root, on, owner, chosen`. `files`: only `view` (it follows the focused folder). `menu`: `key, items`.
`icon-sheet`: `look` (`"light" | "dark"`: a fixed background).
`owner` is the opening panel copy's bus id (`bus.id`): that copy runs the dialog's
write. `chosen` is true when a Log tab opened with `props.folder` opened the dialog.

Screen openers: `openDiff({ root, on, path, commit, status, oldPath })`,
`openRollback({ root, on, files, checked, owner, lang })`,
`openPush({ root, on, owner, lang })`,
`openRestore({ root, on, owner, select, chosen, lang })`,
`openBranchNew({ root, on, from, label, name, chosen, owner, lang })`,
`openBranchDelete({ root, on, name, unmerged, chosen, owner, lang })`,
`openDeletedBranches({ root, on, owner, chosen, lang })` (every caller
passes `lang: this.lang`, or `host.lang` in a part), and in `log-details.js`
`openCommitMenu(host, commit, cx)`, `copyRevision(commit, cx)`,
`checkoutCommit(host, commit, cx)`, `newBranchAt(host, commit)`.

Dialog writes, run by the panel copy named in `owner` from its `serve`:
`servePush(panel, e, cx)` (`view-push.js`, action `push`, args
`{ root, on, force, shown }`: `shown` is the plan on screen, `{ ok, err, branch, remote,
target, top }`), `serveRollback(panel, e, cx)` (`view-rollback.js`, action `rollback`,
args `{ root, on, files, deleteAdded }`; when a snapshot was made it calls
`panel.rolledBack(repo, { snapshot, n })` before the lock is let go, which sets the
Rollback notice), `serveRestore(panel, e, cx)` (`view-restore.js`, action `restore`, args
`{ root, on, snapshot, paths }`), `serveBranch(panel, e, cx)`
(`view-branch-new.js`, actions `branch-create` `{ root, on, name, from, checkout }` and
`branch-delete` `{ root, on, name }`; a delete that removed a branch calls the Log
panel's `noteDeleted(repo, deleted)`), `serveDeletedBranches(panel, e, cx)`
(`view-deleted-branches.js`, action `branches-restore`, args
`{ root, on, branches: [{ name, hash, upstream }] }`; the answer's list of branches not
restored is worded by the panel). The Commit panel serves `push`, `rollback` and
`restore`, the Log panel the three branch actions. A result whose words hold other
sentences (Rollback's and Restore's lists of skipped paths, Push's "the plan moved") is
worded again by the panel in its language before it goes back (`wordRollback`,
`wordRestore`).

**Hosts.** The Commit panel gives `commit-form.js`: `repo` (`{ git, root, on, folder }`
or null), `hasHead`, `included()`, `busy`, `held` (the repository `busy` runs on, which
may no longer be `repo`), `setBusy(work, cx)` (work: `{ key, args? }`, a message key
naming the write) → false when the lock can't be taken,
`writeBlock()`, `bus`, `committed(cx, repo)` (clears Included and reads again only while
the panel still shows `repo`), `refresh(cx)`, `amendChanged(cx)` (Amend was turned on or
off: the panel reads or drops the Last commit group). For
`serveRequest` the Commit panel also has `setBusy(work, cx, repo)` and
`writeFailed(text, cx)`. The Log panel gives its parts: `repo`, `frame` (`logFrame` for the panel's state: what
each part draws while the repository is looked for), `branch` (the one ref
the Commit list is limited to, shared by the Branch tree and the Branch filter),
`setBranch(ref, cx)`, `filterArgs`, `setFilterArgs(args, cx)`, `selected`,
`select(hash, cx)`, `pick(hash, cx)` (the person's own pick: drops a running hash jump),
`beginJump()`, `jumpLive(turn)`, `goTo(hash, cx, turn?)` → `true | false | null` (null:
the jump was dropped), `reload(cx)`, `busy`, `setBusy(work, cx, repo?)` → bool,
`writeBlock()`, `writingHere()` (`busy` while it runs on the shown repository, else null;
its `key` says which button spins), `spoke()` (the language changed),
`shows(repo)`, `failedOn(repo, text, cx)` (a write's failure in the strip, with the
folder name in front when the panel has moved on), `writeFailed(text, cx)`,
`fail(text, cx)`, `error`, `fetch(cx)`,
`listWidth`, `fixed`, `bus`, and `list`, `branches`, `details` (the parts). Parts:
`LogBranches` (`reload`, `command`), `LogFilters`, `LogList` (`reload`, `find`, `goTo`,
`command`, `handle`), `LogDetails` (`show(commit, cx)`, `retry(cx)`, `command`).
Filters are made before the list. Both hosts also give `t` and `lang` (the copy's), and
the Log panel `noteDeleted(repo, deleted)` and `restoredElsewhere(repo, restored)` (the
Deleted Branches dialog brought `[{ name, hash }]` back: a notice for one of them goes); parts word everything with `host.t` at draw
time and never keep `t` in a variable.

**Language.** `main.js` gives each screen `this.t` (`t(key, args)`) and `this.lang`
before its `init`: `props.lang` when set (fixed), else the shared `git-tools.lang`, else
English. An unfixed copy then reads the system's language in a `cx.spawn` of its `init`
(`askLang` → `readSystemLang`), writes `git-tools.lang` when it differs, and when it
differs from its own it swaps `t` and `lang` and redraws (`turnTo`). A null answer (not
known) changes nothing and is asked again after 1, 3 and 10 seconds (`ASK_AGAIN`). In
`render`, an unfixed copy whose language isn't the shared one turns to it in a
`cx.timer.after(0, …)`, so every copy follows the one that read. `main.js` runs the screen's `init`,
`render`, `command`, `event`, `serve` and `close` inside `speakAs(this.t, …)`, so the
shared parts in `ui.js` speak the copy's language while one of those calls runs; in a
click handler or after an `await` they take the screen (`askOwner`, `serveRequest`,
`writeBlock`, `writeName` use `screen.t`) or an optional `tr` argument (`runningText`,
`elsewhereText`, `notRepository`), else English. `openDialog` and `openMenu` put the
language in the props: the caller's `lang`, else the running screen call's, else the
shared one, else English. `openTab` puts none (a tab's props are saved, and a saved
language would outlive a change of the system's), so a tab reads its own.

**`ui.js`** (shared parts): `MOD`, `ROW` (24), `icon(name)`; the language:
`speakAs(t, fn)`, `fixedLang(props)`, `rememberedLang()`, `rememberLang(lang)`,
`readSystemLang()` → Promise of `"ko" | "en"`, or null when it isn't known (no window
yet, or the command failed or couldn't start),
`sentence(t, msg, text)` (from `i18n.js`); the Icon theme: `darkLook(color?)`
(whether `color`, default `theme().background`, is dark; read once per render),
`darkColor(color)` (true, false, or null when it can't read it), `fileGlyph(path, { dark, size })` and
`folderGlyph(name, { open, size })` (an `image` of the icon, 14px unless said);
`noteBar(id, text, t, { action: { label, onClick, busy, disabled, title }, onDismiss })`
(the notice row; the screen keeps whether it shows); `location()` →
`{ folder, on, space, loading }` (`loading`: no folder yet because Herdr is still reading
the layout one would come from, `focus-repo.js` `layoutLoading`; while a peek is open, the
place it gave before the peek in the same space, else no folder and `loading`); `LOG_NODE`, `logPanelShown()` (true, false, or null without the
node), `peeking()` (whether Herdr's peek is open over the window, `focus-repo.js` `peekOpen`), `toggleLogPanel()`, `openCommitPanel()`; `subscribe()` (a new copy side of the
bus each call), `broadcast(event)`; the write locks: `lockSide(owner)`, `LOCK_BEAT`
(5000), `runningText(label)` (`Another git operation is running: <label>`),
`elsewhereText(label)` (`Another git operation is running in another repository: <label>`),
`writingOn(screen, repo)` (the screen's own write runs on `repo`: only then its spinner
shows), `writeBlock(screen, repo)` (why a write can't start on `repo`: the screen's own
`busy` there, its own write elsewhere as `elsewhereText`, or another copy's lock as
`runningText`; null when it can), `writeName(screen, repo)` (the Progress bar's
short form of the same: the label, or `<label> (another repository)` for the screen's own
write elsewhere; null when a write can start), `readBlocked(screen, repo)` (a write, the screen's or
any copy's, runs on `repo`), `fromRepo(screen, repo, text)` (a failure as the screen
shows it: with `<folder name>: ` in front when the screen no longer shows `repo`),
`workName(work, tr)` (a work `{ key, args? }` worded in tr's language),
`takeWrite(screen, repo, work)` → bool (takes the lock with the work and its words, sets
`screen.busy` to the work and `screen.held`), `releaseWrite(screen)`,
`copyId(key)` (the copy's id for its scratch index: lower-case hex kept in
`localStorage` under `key`, or made for the run without storage), `appCopyId()` (the
same kind of id, one for the app, kept in the shared value `git-tools.copy`: for the
screens `newTab` and `splitPane` open, whose props, and so whose `localStorage`, are new
each time; the compare tabs' Get and Get from Revision in Commit details use it);
dialog requests: `ASK_WITHIN` (3000), `askOwner(screen, action, args, who, cx, done)`
(from a dialog; `done(r, cx)` gets `{ ok, err, msg?, moved?, inConsole? }`, or `{ ok: false,
err, unheard: true }` when the owner didn't take it in time; `inConsole`, on a failure, says
whether the Git console has it, and the dialog's strip keeps that: `failureOf`),
`serveRequest(screen, e, label, work, cx)` (from a panel's `serve`: `label` is a work
`{ key, args? }`; takes the lock on the request's repository with
`setBusy(label, cx, repo)`, runs `work(repo)`, releases,
broadcasts `changed` when the write succeeded or `changed: true`, hands the failure to
`writeFailed` (through `fromRepo` when the panel shows another repository by then; a
success there leaves its strip alone), answers the dialog with git's words, a URL's
credentials hidden and a longer text cut to 4,000 characters (`shareAnswer`): its start
and its end with `omittedText(chars, tr)` (`… 1,234 characters left out …`) on a line
between them, the msg's words hidden and cut with it so the whole answer stays within
4,000, and `inConsole: true` when `inConsole` finds the failure in git's words before
that); `clip(text, tr)` does the same for a text alone (a failed push's for other
Commit panels);
`scriptedRepo(git, root)` → Promise of
true when `git config --local --type=bool --get gittools.scripted` says `true`;
`openDialog(view, props, { width, height })`, `openTab(view, props, name)`,
`openDiffPopup(view, props)` (the Diff popup, its anchor the pane focused now), `splitPane(args, name)`
(`pane.split`, noting and naming the pane it added as `newTab` does: `pane.rename` to `name` when
`paneRename` finds the pane; a refused rename is ignored; when `panes()` doesn't list the
pane yet, the pane's screen names it from `claimTab`);
`openMenu(bus, items, { width, at, lang })` → Promise of the picked `value` or null (`bus`: the
opening copy's, `this.bus` on a screen, `host.bus` in a Log panel part; `at`: `{ x, y }`
in window coordinates, a mouse event's `position`, passed to `openOverlay` as its `at`),
`answerMenu(bus, key, value)`,
`menuMetrics`; `panelFrame(id, t, { bare })` (a panel's card; `bare`: no corners and no border, for a block the layout gives `bare`), `toolbar`, `spacer`, `row`, `iconButton`, `checkbox`,
`button`, `notice`, `skeleton(t, specs, size)` (the loading skeleton: a screen's
description of its rows, `skeleton.js`, or none for the plain shape; `size`, a
`skeletonSize(id)` the screen keeps, one per list, where the list remembers its measured
height; anything else is an error), `skeletonSize` (from `skeleton.js`), `faded(id, el)`
(`el` at half opacity under a cover, element id `id`, that stops left and right presses:
what waits for its screen's repository, drawn without its tooltips, its `iconButton`s
`inert`: drawn as on, without the hand, the hover or presses), `heldText(value,
placeholder, t, size)` (an input's text, or its placeholder, as plain text: a faded field
takes no keys), `TOOLBAR_PAD`, `TOOLBAR_GAP`, `ICON_BUTTON` (a toolbar's padding and gap and an
`iconButton`'s size, for a screen sharing a toolbar's width out), `notRepository`,
`failure(text, tr, has?)` (a failure as an error strip keeps it, made once where it comes in:
`{ text, shown, inConsole }`, `shared-text.js` `prepared`; `has`, as the panel that ran git
said, or else `inConsole(text)`), `failureOf(tr, r, key?)` (the same for an answer `r`, its
`msg` worded in `tr` and its `inConsole` kept), `shownOnce(text, tr)` (words made ready
the same way with no link: a read's failure, a partial Restore's list), `readFailure(tr, r,
key?)` (`shownOnce` for a read's result), `reworded(said, tr)` (readFailure's words made again in
`tr`'s language when the screen worded them, for a tab's or a panel's `spoke`), `errorStrip`, `scrollText` (a prepared
failure's shown words, or a string hidden and cut the same way), `notify(n, tr)` (Herdr's,
title and body hidden the same way, the omitted line in `tr`), `shownText(text, tr?)`,
`dialogFrame`, `close`,
`takeEscape(el, onEscape)` (answers Herdr's `overlay.close` on `el`, so Esc runs
`onEscape(cx)` and the overlay stays; only while an inner menu, card or question is open), `textBox`,
`strokePath`, and `WindowedList` (draws only the rows in view, its own wheel handling
and a 6px thumb; `render`, `reveal`, `scrollBy`, `scrollTo`, `drawn(count)` (the rows
drawn: those that fit and one more), `want(margin)` (those rows and `margin` below them),
`nearEnd` (fewer rows held than that), and an
`onWheel(rows, cx)` hook told of every wheel step, moved or not: the Commit list reads a
failed next batch again on it).

**Screens talking to each other.** One small value in Herdr's shared state, key
`git-tools.bus`: `{ seq, era, events: [{ seq, ...event }] }`, the last 8 events. `era` is
made with the first event after the value was empty, so a copy tells numbers that started
over even once they reach or pass the one it handled. `bus.js`
(no herdr) has the pure `KEEP`, `latest`, `era`, `append`, `take`, plus `post(io, event)` and
`makeCopy(io, { id, now })`, where `io` is `{ read, write }` on the shared-state slot
(`ui.js` passes `shared`/`setShared`). `makeCopy` holds everything one copy owns: its
`id`, the number it has handled, its queue, the waiting `next()`, whether it stopped,
whether a pump is scheduled, the menus and requests it waits for and the keys it
answered. Its methods: `next`, `stop`, `pump`, `wait(key)`, `answer(key, value)`,
`request(to, action, args, within)` → `{ key, reply }`, `acked(key)`, `drop(key)`.
`broadcast(event)` and `answerMenu` set the value. Setting it re-renders every shown
copy; each copy's render calls its `bus.pump(cx)`, which on a number it hasn't handled
schedules `cx.timer.after(0, …)` in that copy and hands the new events to its screen's
`event`. A menu answer resolves `openMenu`'s promise only in the copy that opened the
menu, in that copy's own timer. `stop(unanswered)` (from `close`) ends only that copy,
and answers each request it took and hasn't answered with `unanswered`. A copy that
was away for more than 8 events gets `{ type: "changed" }` without a root (read
everything again), and each menu or request it waits for since before the last lost
event ends with null; one it began waiting for after that stays open (each wait keeps
the newest number at the time it began).
Events: `{ type: "changed", root, by? }` after every git write (`by`: the request's key
when a panel ran the write for a dialog; a Rollback notice on `root` ends on any
`changed` there but its own Rollback's, and on one without a root); `{ type: "menu", key, value }`
(a menu's pick, or the answer to a request); `{ type: "request", to, key, until, action,
args }` (only copy `to` takes it, only until `until`, and posts
`{ type: "ack", key }` at once).

**The write lock.** A second value in Herdr's shared state, key `git-tools.lock`:
`{ [lockKey]: { owner, label, work, beat } }`, one record per repository being written to.
`work` is the write as a message key and its values (`{ key: "commit.committing", args: {} }`):
each copy words it in its own language. `label` is the same in the holder's language,
for a copy that reads only the label; a record without `work` (written by such a copy)
is shown by its label. `lock.js` (no herdr) has `BEAT` (5000), `STALE` (15000),
`lockKey({ on, root })` (the JSON of `[on, root]`) and `makeLocks(io, owner, now)` →
`take(repo, label, work?)` → `{ ok } | { ok: false, label, work? }`,
`holder(repo)` → `{ label, work?, mine } | null`,
`release(repo)`, `releaseAll()`, `beat()`. `take` reads and writes in one synchronous
call and refuses while any live record holds the repository, the copy's own included.
The holding copy rewrites its records' `beat` every 5 s while it holds any (most writes
end sooner and never beat); a record not beaten for 15 s is dead and ignored. Only the
holder can release a record. A record that isn't well formed counts as none. Every
screen that writes keeps `busy` (its own write's work; which button spins is told by its
key, never by its words) and `held` (the repository it
holds) and goes through `takeWrite`/`releaseWrite` from its `setBusy`; panels skip their
polls while `holder(repo)` is set and read once it is gone (the Log panel's Refresh,
filter and branch changes and next batch run anyway).

**The language value.** A third value in Herdr's shared state, key `git-tools.lang`:
`"en"` or `"ko"`, the system language a copy last read. Written only when it changes
(every write redraws every copy).

**More shared values.** `git-tools.menu-rows`: the open menu's rows that settled after it opened, `{ key, states }` (a shared value and not an event: the answer can come before the menu's copy has started). `git-tools.menus`: how many popup menus `openMenu` has open;
while it isn't 0, `tip(el, text)` in `ui.js` attaches no tooltip, and every screen
attaches its tooltips only through `tip` (`ui-ids.test.mjs` fails on a `.tooltip(` call
anywhere else; the menu screens draw their own). Herdr builds a tooltip once, when the
pointer comes to rest, and keeps it while the element is the same, so `tip(el, text, id)`
takes the element's id where the text can change under a resting pointer (Commit after
Amend Commit, Push naming another branch, every `button` and `iconButton`): it names the
element `<id>~<a short hash of the text>`, and a new text drops the old tooltip and
builds a new one at the next rest. `git-tools.tabs`:
`{ <pane id>: { root, on, claim } }`, the git-tools tabs and the repository each was opened on
(`focus-repo.js`: `noteOpened`, `registerTab`, `whereFocused`); `location()` in `ui.js`
follows a recorded pane's repository while it has the focus. `newTab` and `splitPane` put a
key no other screen has in the screen's props (`props.claim`, saved with the tab) and note
the pane `tab.new` or `pane.split` added (`panes()` before and after) under it, when there
is exactly one; they name it too, after the tab or the file. A screen's pane is Herdr's
`props().pane` when there is one, else the pane recorded under its claim, else a guess,
recorded under its claim: the focused pane when it is the only git-tools pane of its tab
and not recorded yet. A guess never takes a recorded pane. A tab `newTab` opened carries
its name in `props.tabName`, and the guess takes the one unrecorded lone git-tools pane of a
tab of that name (with several, the focused one of them), never another tab's: tabs opened
one after another (Show Changes to Parents) each record their own pane while the focus is
on the last.
A Diff kept beside a pane is recorded too: its props carry the pane it was split beside
(`props.beside`), and the guess takes the one unrecorded git-tools pane of that pane's tab,
none when there are several (with that pane gone, the lone-pane guess), never another
tab's. An entry without a claim reads the same and is never claimed.
No screen takes its pane out when it closes: `close` runs when the app quits too, and a
copy started again with the same props (the app restarted, or a layout switch) finds its
pane by its claim while the pane keeps its id. Panes that closed drop out on the next write.

**A dialog's write.** Push, Rollback, Restore, New Branch and Delete Branch never run a git write
themselves. The dialog calls `askOwner`, which posts a `request` to `props.owner` and
waits for the answer. The owner copy takes it in its own timer, acks it, and runs it with
`serveRequest` as its own write under the lock. When no ack has come 3.25 s after asking
(`ASK_WITHIN` plus 250 ms), the dialog drops the request and says
`Nothing was started: the <Commit panel | Log panel> that opened this dialog didn't respond. Try again.`;
the owner never runs a request after its `until`. A copy takes requests as it draws, and the
Git panel's Log panel behind the Git console isn't drawn: a dialog it opened (its copy id
starts with `log-panel-`, `ui.js` `subscribe`) brings it to the front before asking, as
the dialog's View in Console may have brought the console forward. An answer that never arrives says
`The result didn't reach this dialog. The <who> shows how it ended.`. An owner copy that
closes while it runs a request answers it in `close` (synchronously, `bus.stop(UNKNOWN)`),
and the dialog says
`The result didn't reach this dialog. The <who> closed while git was running; check the repository before trying again.`
and turns its buttons back on; it never says nothing started and never runs it again.
Push carries the
plan on screen (`shown`), and `servePush` reads the plan again and pushes nothing when
it moved (the answer then has `moved: true`). Every other dialog's write is a line of
`SERVE_ACTIONS` in `serve-actions.js`: `"<name>": { work: "<words key>", run: (git, root,
args, panel) => … }`, served by the Commit panel, the Log panel and the VCS widget block
alike: `conflicts-accept`, `conflicts-unresolve`, `conflicts-resolve-simple`,
`conflicts-save` (the result travels as a temporary file's path), `conflicts-keep` (the
same, written to the working file without marking it resolved), `reset`,
`restore-3way`, `patch-create`, `stash-create`, `stash-apply`, `stash-drop`,
`stash-clear`, `branch-create`, `rewrite-reword`, `rewrite-squash`, `rewrite-drop`,
`rewrite-extract`, `rewrite-drop-changes`, `rebase-interactive`, `smart-run`,
`smart-force`, `tag-create`, `branch-rename`, `remote-edit`, `remote-add`, `remote-remove`,
`remote-pull`, `remote-update`, `remote-reset`, `merge-start`, `rebase-start`,
`worktree-create`, `patch-local` (Create Patch's commit, then Patch File Settings on it),
`patch-apply`. A menu item's handler is a line of `ACTIONS` in `view-log.js` (Log
panel), `POPUP_ACTIONS` in `view-vcs-popup.js` (VCS widget popup) or `VCS_ACTIONS` in
`view-vcs-ops.js` (VCS Operations popup).

**Git and pure modules** (in `core/`, `adapters/out/` and `adapters/in/logic/`; no herdr
import, so bun tests each with its `*.test.mjs`; the git ones run against real temporary
repositories):

| file | exports |
|---|---|
| `git.js` | `makeGit(exec, on, { record, wait })` → `git(cwd, args, { timeout, env })` (`cwd` null: git starts where exec starts programs) → `{ ok, code, out, err }` and `git.read` (with the screen's clock `wait(ms, ring) → stop`, a command whose answer hasn't come 5 s past its timeout is given up on: a read is asked once more, then it is `git did not answer in N s.`; an answer takes its ring back), `PARALLEL` (4: the git commands one runner keeps going at once; the rest wait their turn, and one Herdr refuses for too many execs at once is tried again after one of the runner's own ends, five runs at most), `recordWith(fn)` (the recorder for runners made without one), `inConsole(text)` (whether `text` holds the first line of the stderr or the stdout, 10 characters or more, of one of the last 20 failed commands a recorder took, a text over 8,000 characters looked at in its first and last 4,000: an error strip's View in Console, asked once where the failure comes in) |
| `git-port.js` | `READ` (the flags of a command that only looks), `chunks(paths, cost?)` (a path list split to fit one command each), `ASK_IN_C` (the C locale for a read told by git's words), `outsideRepo(r)` (whether such a read failed for being outside a repository), `missingFolder(r)` (whether such a read, given the folder with `-C`, failed for the folder not being there) |
| `git-root.js` | `repoRoot(git, folder)` → `{ ok: true, root }` or `{ ok: false, notRepo, gone, err }` (`gone`, one case of `notRepo`: the folder isn't there; git is given the folder with `-C`, never started in it) |
| `read-turns.js` | `readTurns({ stuck, now, most })` → `{ start, ask, again, busy, stuck, use, end, drop }` (a screen's repeated read: going only for `stuck` ms after it starts, a newer one may always start, up to `most` going at once through `ask`, the asks past it kept as one that `again` starts once a read ends; an answer is dropped only when a newer one was used), `pageAt(list, skip, page)` (the list with a page read from `skip` after it, or null when the list no longer ends there: a next page answered twice is placed once), `STUCK` (80 s) |
| `clock.js` | `makeClock(arm, now?)` → `{ wait(ms, ring) → stop, close() }` (the copy's one clock for its git runners: one host timer, `arm` = `cx.timer.after`, set for the soonest deadline and cancelled once no call waits; `wait` throws when the host refuses the timer and none is set; `close` drops every deadline and the timer) |
| `later.js` | `oneTimer()` → `{ after(cx, ms, fn), busy() }` (what render leaves to a timer, one at a time; a refused timer leaves nothing set), `DWELL` (500 ms), `dwell({ now })` → `{ moved, hold(cx, fn), late }` (a followed folder is read once it has stayed `DWELL` ms; `hold` sets one timer for the time left; `late` says a held read lost its timer and the time is up), `GRACE` (300 ms), `grace({ now })` → `{ start(cx, fn), skip, waiting, over, end }` (a wait a screen shows only once it has lasted `GRACE` ms: `start` counts from the first start until `end`, so starting again doesn't push it back, and sets one timer per wait; `skip` makes a wait already shown over at once), `each(...fns)` (calls every fn, also past one whose task or timer the host refuses; the refusal is not thrown on, any other error is once all have run), `spawnOrUndo(cx, undo, body)` (`cx.spawn`; a refused task runs `undo` and is thrown on), `PEEK_LOOK` (1000 ms), `peekHold(peeking, resume)` → `{ hold(cx, ask?), pending }` (asked where a read would start: under a peek the read is put off with its ask, and one timer looks every `PEEK_LOOK` ms, then calls `resume(cx, asks)` once the peek is over; a hold after the peek and before that timer is true too, its ask kept, and resume runs from a 0 ms timer; false with no peek and nothing put off; `pending` says reads are put off: a screen whose own check reads nothing asks `hold` anyway then, so reads left by refused timers are made) |
| `folder-watch.js` | `SETTLE` (1 s), `watchSettled(watchFolder, dir, { live, wakes, wake, failed, settle, gap }, cx)` → `{ stop }` (wakes after each change and once more `settle` ms later; with `gap` (default 0: none), a wake after another waits until `gap` ms have passed and the changes and second looks of that time make one wake at its end; `stop` cancels the pending `watchFolder` call at once; a refused second look, a refused gap timer (the next wake comes at once) or a wake that throws keeps the watch going) |
| `mod-name.js` | `SHIPPED` (`"git-tools"`), `modName(stack)` (the name of the folder that holds `mod-name.js` in an Error's stack, else `SHIPPED`), `MOD` (the installed name, read when the module loads), `ASSETS` (`mods/<name>/`), `appFolder(name)` (`git-tools`, else `git-tools/installed-as/<name>`), `APP_FOLDER` (this one's), `sharedKey(key)` (`<name>.<key>`) and `commonKey(key)` (`git-tools.<key>`, shared by every installed copy) |
| `one-at-a-time.js` | `oneAtATime(run)` → `ask(arg)` (at most one `run` going; a newer ask replaces a waiting one, which resolves undefined without running: Commit details' branch walks while arrowing through the log) |
| `let-go.js` | `letGo(screen)` (a closing copy empties its screen: each field that holds data gets an empty value of its kind, `""` for a string over 1,000 characters, `[]` for an array, a new Map or Set, and for a plain object a copy with its own fields emptied the same way, one level deep; the screen's parts, the objects whose `host` it is, are emptied the same way; numbers, flags, functions and objects of a class stay) |
| `git-status.js` | `readStatus` |
| `git-commit.js` | `commit`, `lastMessage`, `headIsPushed` |
| `git-rollback.js` | `rollback` (→ `{ ok, code, out, err, msg?, snapshot, skipped: [{ path, reason, msg }] }`; `snapshot`: the Rollback snapshot's hash or null), `wordRollback(t, r)` (`r.msg` with its list of reasons worded again in `t`'s language), `rollbackAnswer(t, r)` (what a panel serves for Rollback: `r` with its `msg` worded in `t` and `changed`, the list whole for the shared value to cut once), `rollbackNotice(files, r)` (→ `{ snapshot, n }` for the Rollback notice, or null when no snapshot was recorded or every file was skipped) |
| `git-snapshot.js` | `SNAPSHOTS` (`"refs/git-tools/rollback"`), `LIST_LIMIT` (50), `ACTIONS` (`["Rollback", "Reset", "Checkout"]`: the write a snapshot was taken before, its message's first word), `record(git, root, paths, copy)` → `{ ok, code, out, err, snapshot }` (only Rollback calls it), `listSnapshots(git, root)` → `{ ok, code, err, snapshots: [{ hash, time, files: [{ path, status }] }] }` (newest first, `status` `modified` / `added` / `deleted`), `restore(git, root, { snapshot, paths, copy })` → `{ ok, code, out, err, msg?, restored: [path], skipped: [{ path, reason, msg }], stagingSkipped: [{ path, reason, msg }], changed }` (`stagingSkipped`: restored paths whose staging stayed as it is now; `changed`: anything on disk changed, also when git failed partway), `applySnapshot(git, root, { snapshot, copy })` (a snapshot made on another HEAD put back whole and 3-way, the way `git stash apply --index` applies a stash; conflicts left for the Conflicts dialog; changed files HEAD no longer has are written as the snapshot had them instead, in `revived`), `reasonList(skipped, word?)`, `wordRestore(t, r)` (r.msg with the skipped reasons, the staging reasons and a worded cause in t's language) |
| `git-diff.js` | `MAX_ROWS` (5000), `MAX_CHARS` (400000), `parseDiff`, `readDiff` (`oldPath`: a renamed file's path before its commit), `touchesDiff(changed, root, path)` (whether watched changes can change a working file's diff) |
| `git-push.js` | `PROTECTED` (`["main", "master"]`), `readPushPlan`, `readPushFiles`, `push` |
| `git-log.js` | `readLog`, `readRefsState`, `readGitDir(git, root, { own })` (the common git folder, or with `own` the checkout's own), `refsChanged`, `stateChanged(dir, paths)` (a ref, HEAD, an operation's state files or the index moved), `resolveCommit`, `shortenMiddle`, `labelRefs`, `formatCommitTime`, `readNotPicked(git, root, branch)` → `{ ok, err, notPicked: [hash] }` (the branch's commits whose change HEAD has no copy of, `git cherry`'s "+") |
| `git-branch.js` | `readBranches` (each local branch's `upstream` and `gone`), `trackedBranch(b)` (its upstream, null when gone), `readTags(git, root)` → `{ ok, code, out, err, tags: [name] }`, `readFavorites(git, root)`, `setFavorite(git, root, ref, on)` (the `gittools.favorite` and `gittools.unfavorite` marks), `readMyBranches(git, root)` → `{ ok, code, out, err, email, mine }` (`mine`: branches holding a commit by `user.email`), `checkout`, `checkoutRevision`, `checkBranchName`, `createBranch`, `fetchAll`, `deleteBranch` (refuses a branch checked out in another worktree before recording, `branches.checkedOutElsewhere`; records the branch first and deletes nothing when that fails; a branch it removed comes back as `deleted: { name, hash, upstream }`, `upstream` `{ remote, merge }` or null, read before `branch -D`), `restoreBranch(git, root, { name, hash, upstream })`, `readDeletedBranches(git, root)` → `{ ok, err, branches: [{ name, hash, subject, time, upstream, restorable, reason, msg? }] }` (newest first, at most 50), `restoreBranches(git, root, branches)` → `{ ok, code, out, err, msg?, restored: [{ name, hash }], skipped: [{ name, hash, reason, msg? }], untracked: [{ name, hash, err }] }` (`untracked`: restored branches whose upstream config failed, with git's words) |
| `git-log-filter.js` | `DATE_PRESETS` (`{ label, key, since }`: `label` is the saved English name, `key` the words), `datePreset(label)`, `dateText(t, { dateLabel, since, until })`, `isDate`, `filterArgs` (`users: [{ name } \| { text }]` besides `user`), `isHash`, `readMe`, `userOf`, `readAuthors(git, root)` → `{ ok, err, authors: [{ name, emails }] }`, `matchAuthors(authors, query)`, `readBranchNames` |
| `i18n.js` | `LANGS` (`["en", "ko"]`), `pickLang(tags)`, `readAppleLanguages(stdout)`, `readLocaleEnv(stdout)`, `systemLang(platform, read)` (→ `"ko" \| "en"`, or null when it isn't known; `platform` `"macos"`, `"linux"` or `"windows"`, where an empty answer is not known), `TABLES`, `translator(lang, tables?)` → `t(key, args)` (`t.lang`), `sentence(t, msg, text)`, `formatTime(seconds, lang, now?)`, `formatDateTime(seconds, lang)`, `formatDay(seconds, lang, now?)` (`Today`, `Yesterday` or the date) |
| `messages-<area>.js` | `en` and `ko` (one file per area, see "Words") |
| `files-data.js` | `PER_FOLDER` (500), `TOTAL` (5000), `SEARCH_LIMIT` (20000), `readFolder(exec, folder, { on, platform, limit, room })` → `{ ok, entries: [{ name, dir }], limited, gone, denied, err }` (`denied`: there but without permission to list or enter it; `sh` only), `readMarks(exec, folder, { on })` → `{ ok, repo: { root, prefix } \| null, marks: { [path]: mark }, err }` (key `""`: the folder itself is inside an untracked or ignored folder), `readMark(exec, root, path, { on })` → `{ ok, mark, err }` (one file's mark, `path` from the repository's root; null: clean, ignored or not the repository's), `readSearchList(exec, folder, { on, platform, limit })` → `{ ok, repo, files: [path], limited, err }` (at most `limit` files, inside a repository or not; no submodules), `roomFor(loaded, path, total?)` (a folder's share of `TOTAL`) |
| `files-tree.js` | `markLookup(marks)` → `{ mark(path), dot(folder) }`, `SEARCH_SHOWN` (200), `rankSearch(files, query, { limit })` → `{ items: [{ path, name, dir }], limited }`, `visibleRows(entries, open, failed?)` → `[{ path, name, folder, depth, open, loading? }]` (a `loading` row under an open folder neither read nor in `failed`), `keepPressed(read, now, open)` → Map (a refresh's folder reads with the unfolded folders read meanwhile; none below a folder that failed), `pressLands(folders, open, path)` → boolean (an unfolded folder's read goes in only while it is open and every folder above it read fine), `failureKey({ folder, error })` → string, `stripFailure(failures, closed)` → `{ show, closed }` (the first folder read failure not closed by hand), `pressFailure(failure, closed)` → `{ show, closed }` (an unfolded folder's failure shows and leaves the closed ones), `moveKey(rows, current, key)` → `{ current, expand, collapse, open }` (skips `loading` rows; `open`: the file Enter opens), `pressOf(row, press, { platform, popupOpen })` → `"toggle"`, `"popup"`, `"beside"` (Cmd held on a file on macOS, Ctrl on Windows and Linux) or null (a double-click's second press on a file while this panel's popup is open, a `loading` row), `LETTER` (a mark's letter; the marks Show Diff opens), `diffTarget({ repoRoot, prefix, on, path, mark })` → the Diff tab's file or null, `rowMenu({ folder, diff, beside, reveal })` → `[{ key, value, rule? }]` (the row menu's items in order: Open Beside only with `beside`, Open in New Tab and Show Diff for files) |
| `file-edit.js` | `EDIT_CHARS` (400000: the longest text the File tab edits), `SHOW_LINES` (20000), `SHOW_CHARS` (400000: what the File popup's rows show at most), `joinPath(root, path)` (in the root's own separator), `touchesFile(changed, root, path, { repo })` (whether a watch batch can change the file, or with `repo` its git mark), `NOTES` (the message keys said in place of the text), `readOf(text)` → `{ kind: "gone" \| "binary" \| "text", lock: null \| "notUtf8" \| "tooLong" }`, `readRefusal(error)` → `"tooLarge"` or `"unreadable"`, `readStep(state, answer)` → `"same"`, `"text"`, `{ note }` or `{ unread }` (what a read changes on screen), `headerMarks(marks)` → the File tab header's marks in order, `keyboardOf({ first, fresh, had })` (whether a new body takes the keyboard), `saveKey(platform)` → `{ keystroke, label }` (Cmd+S on macOS, Ctrl+S elsewhere), `codeLines(text, { lines, chars })` → `{ lines, cut }` (no line ends, a CRLF one included), `lineEnds(text)` → `"crlf"`, `"lf"`, `"mixed"` or `"none"`, `keepLineEnds(original, edited)` (the edited text with the file's own line ends), `lineStart(text, line)` (never past the end), `reloadEdit(old, next, cursor)` → `{ start, end, text, cursor }` or null (a new text as one stretch replaced, the cursor following its line), the File tab's doc: `opened(text)`, `dirty(doc, value)`, `diskRead(doc, disk, value)` → `{ doc, load }`, `saveOf(doc, value)` → `{ text, expected, value }` or null (no edits, or a conflict), `overwriteOf(doc, value)`, `discard(doc)` → `{ doc, load }` or null, `savedAs(doc, save, outcome)` |
| `file-write.js` | `SAVES` (`<APP_FOLDER>/remote-saves`: the copies a save on another machine hands `hc`), `refusalOf(message)` → `"large"`, `"permission"`, `"machine"`, `"unreachable"` or `"other"`, `writeFile(host, path, text, expected, { on })` → `{ saved: true }`, `{ saved: false, disk }` (the disk didn't hold `expected`: its text now, null when gone) or `{ saved: false, failure: { reason, detail } }` (`host`: `exec`, `readTextFile`, `writeTextFile`, `appHome`), `saveLock(host, { on, platform })` → null, `"window"` (another machine from a Windows window) or `"machine"` (no `sh` there) |
| `editor-language.js` | `editorLanguage(name)` (the extension the File tab hands the editor: the file's own, or a close syntax's for a language the editor lacks) |
| `icon-theme.js` | `THEME_ROOT` (`"mods/git-tools/icons/theme"`), `DEFAULT_FILE_ICON` (`"file"`), `DEFAULT_FOLDER_ICON` (`"folder"`), `DEFAULT_DISABLED_PACKS` (`["ANGULAR"]`), `DEFAULT_EXCLUDE` (`["Zeit Now Ignore"]`), `ICON_MEMO_MAX` (`2048`, the paths and folder names a theme remembers, the least recently looked up going first), `makeIconTheme({ fileRules, folderRules, disabledPacks, exclude, root, memoMax })` → `{ fileIcon, folderIcon, warm, stats }`, and the shared `fileIcon(path, { dark })`, `folderIcon(name, { open })` → the icon's path, `fileIconPath(icon, { dark, root })` (an icon name's file, its `_dark` variant on a dark background when it has one), `warmIcons()` (compiles the shared rules; `main.js` init) |
| `icon-theme-data.js` | generated: `SOURCE`, `FILE_RULES`, `FOLDER_RULES` (`{ name, pattern, priority, icon, pack? }`, in source order), `DARK_FILE_ICONS`, `CLOSED_ONLY_FOLDER_ICONS`, `SKIPPED_RULES` |
| `git-show.js` | `readCommit`, `readLastCommit(git, root, { known })` → `{ ok, err, hash, subject, files, same }` (`hash` null without a commit; `same`: HEAD is still `known`, nothing else read), `readContaining` |
| `graph.js` | `layoutGraph(commits, carry)`, `graphWindow({ widest, listWidth, others, left })` → `{ room, left, max }`, `lineReach(row, x)` → px (the most one of a row's lines spans sideways), `linesIn(row, from, to, { x, reach, hide })` → line indexes (a row's lines that touch the px range, by their left end, less the hidden ones), `fitLabels(labels, room, { char, pad, gap, most })` → `{ shown, rest }` (`rest` 0 when not even `+N` fits), `reachableFrom(commits, start, { firstParent, through })` → Set (the hashes `start` reaches by the lines the graph draws), `collapseLinear(commits, { firstParent, through })` (the commits shown with linear branches folded: one parent, one child and no Ref label is left out), `longEdges(rows, { long, part })` → Map (with long edges off, where a line of `long` rows or more is cut and an arrow marks each cut) |
| `tree.js` | `buildRows(items, { grouped, collapsed, compact })`, `folderKeys`, `parentIndex`, `checkState`, `toggleIncluded`, `keepIncluded` |
| `bus.js` | `KEEP`, `latest`, `era`, `append`, `take`, `post`, `makeCopy` |
| `lock.js` | `BEAT`, `STALE`, `lockKey`, `sameRepo(a, b)` (same machine and root; false when either has no root), `writeTarget(screen, shown)` (where a write asked on `shown` goes: the screen's `writeRepo()`, the repository it has found for the folder the focus is on, when that is `shown`; else null), `repoName(root)` (the root's last folder name), `makeLocks` |
| `git-operation.js` | `readOperation`, `runOperation(git, root, { type, … })` (merge, rebase, checkout-rebase, cherry-pick, revert), `continueOperation(git, root, { kind, … })`, `abortOperation(git, root, { kind })`, `skipOperation(git, root, { kind })` (with `kind`, only that operation: another one in progress is refused quietly), `settle` → `outcome` `done` · `stopped` · `empty` · `refused` · `failed`, `MERGE_OPTIONS`, `REBASE_OPTIONS` (the options the Merge and Rebase dialogs offer, as git spells them), `requestProblem(request)` (the refusal `runOperation` would give before running anything, or null), `operationName(op, { step })` → `{ key, args }` ("Merging main", for the VCS widget and the Commit panel), `authorOf(lines)` (a rebase's `author-script` lines → its `GIT_AUTHOR_*` values), `conflictsLeft(n)` (the refusal while n files are in conflict) |
| `pick-notes.js` | `pickNotes(type, commits, r)` → `[{ title, body, level }]` (the notifications a Cherry-Pick or Revert Commit ends with), `commitsOf(request)` → `[{ hash, subject }]`, `noteText(t, note)` |
| `git-conflict.js`, `merge-chunks.js` | the three versions, accepting a side, saving a result, undoing a resolution, resolving simple conflicts; the chunks, decisions and result text |
| `conflicts-model.js`, `merge-revisions-model.js` | what the two conflict dialogs show and allow |
| `git-blocked.js` | `blockedBy(git, root, request)` (the local changes in the way of a request, a checkout's `{ name, remote }` or `{ revision }` among them), `checkoutTarget` (where a checkout goes), `checkoutBranch` and `checkoutRevisionOf` (refused with the files in the way) |
| `git-smart-stash.js` | `smartRunWith(git, root, { request, run, now })` (a request run with the local changes stashed before it and brought back after), `smartMessage` (the stash's message), `SMART_MARK` (the `gittools.smart-stash` mark a stopped request leaves), `readSmartMark` and `settleSmartStash` (the read that brings a stopped request's changes back) |
| `git-smart.js` | `forceCheckout`, `SMART_RUNS` (the requests Smart runs itself, by type), `smartRun` (`smartRunWith` with the request run by its type), the other exports of `git-blocked.js` and `git-smart-stash.js` again (one place for screens to take Smart from) |
| `git-stash.js`, `git-reset.js`, `git-rewrite.js`, `rebase-plan.js`, `git-changes.js` | stash; reset and the record before a hard one; history edits through one rebase plan (`editCheck`, `readEditFacts`); file-level revert and cherry-pick |
| `git-remote.js`, `git-refs.js`, `git-heads.js` | pull, update, Update Project, the Update Info range; tags, branch names, remotes, Push Tag; what the VCS widget shows and keeps of a folder it left (`faceOf`), the popup's rows (`popupRows`), where ↑ ↓ go among them (`popupStep`) and the branch a row's menu is about (`popupTarget`) |
| `git-compare.js`, `git-revision.js`, `git-worktree.js` | comparisons, patches, Get from, Show Changes to Parents (`parentDiffs`); a revision's files, history, child commits; new worktrees and Checkout Tag or Revision |
| `git-patch.js` | `readPatchFiles(text)` (pure: a patch's files, statuses and names as `git apply -p1` takes them), `applyPatch(git, root, { file, paths })` (checked files only, always named with `--include`, in parts when there are many; a 3-way retry; conflicts from `ls-files -u`), `READ_LIMIT`, `readMayBeCut(text)` (the 1 MiB read limit in UTF-8 bytes), `homePath(typed, home)` (a leading `~` or `~/` as that machine's home), `changesCommit(git, root, { paths, message })` (a commit of the checked local changes on HEAD, no ref) |
| `git-console.js`, `log-menus.js`, `log-select.js`, `log-options.js`, `branch-order.js`, `vcs-ops.js`, `ui-icons.js` | console records, with a URL's credentials hidden (`hideCredentials`, found from each "://", its @ looked for in its user part only and its scheme read back once; in its query, the value of a parameter whose name holds token, secret, passw, pwd, key, signature, credential or auth, or is sig, pass or pw, its %XX decoded to tell; a ? or ; that starts no parameter is the secret's; a query in a query's URL goes on; `hideUrl` for a URL given whole, a quote in it the URL's own), and a text cut to its two ends (`cutMiddle`, `keepEnds`, and `hideEnds`, which cuts first and hides what it keeps, what a cut leaves of a URL's user part or of a secret in its query too, and counts the gap in git's characters); the Log panel's menus; picking commits; graph and view options; branch order and favorites (the widget popup's favorites first) and the Branch tree's rows (`treeRows`, a tag's row made when asked for); the VCS Operations popup's items and the widget its Branches… opens with (the Log panel's own only on the same repository and machine); UI icons |
| `ui-size.js`, `focus-repo.js` | `textWidth`, `menuWidth`, `menuChecks`, `menuStates`, `MENU_TEXT`, `HINT_TEXT`, `MENU_GAP`, `MENU_CHECK`, `CHIP`, `chipWidth(label, value, narrow)` (a Log filter button's estimated px, its `x` included), `foldFilters(room, { keep, least, chips, gap, more, tail, box })` → `{ shown, least, toggles, tail }` (how many filter buttons stay in the row, the search box's least width there, and whether its toggles and Clear all filters stay in the row), `WIDGET`, `widgetWidth({ name, behind, ahead, progress })` (the VCS widget's estimated px), `TAB_BAND` (the tab bar row's bottom 35px, where the Git button and the VCS widget sit as the tab bar's own buttons do), `GIT_BUTTON` (the Git button's sizes and the row's right padding), `gitButtonWidth()` (the px those take: `layout.mjs` `BUTTON_WIDTH` holds it), `belowSpot`, `pressSpot`, `sideOf`, `dialogFills`, `dialogRoom`, `ERROR_BOX`, `ERROR_ROOM`, `widgetBlockWidth`; `whereFocused`, `peekOpen({ focused, layout })` (whether the keyboard is in a terminal over the layout, Herdr's peek: `focused()` with no pane names a terminal no block of the layout holds, hidden ones and stack children included since `layout()` leaves the layout's options out, floating blocks not; `layout` is a function, called only then), `layoutLoading({ space, machines })` (whether a missing folder is only Herdr still reading a layout: the active space's machine `loading`, or with no active space any machine `loading` or none listed), `newPanes`, `rememberTab`, `noteOpened(record, { before, after, props })` → `{ added, record }` (the new panes' ids, and the record with the pane noted under `props.claim` when they hold exactly one), `isTabScreen`, `registerTab` (→ `{ pane, record }`, `record` null when nothing changes), `paneRename(added, name)` → `{ pane, name }` for `pane.rename` when the new panes' ids hold exactly one and the name isn't empty, else null, `ownPaneRename(props, pane, panes, tabs)` → the same for a screen naming the pane it found, only while `panes()` lists that pane with no name: a Diff kept beside (`props.beside`) after its file, any other after its tab when the tab is named, else null |
| `console-wrap.js` | `wrapJob(rows, width, ...earlier)` (the console's rows cut a part at a time: `shown`, each command and output cut into pieces that fit a list `width` layout px wide, a command's later pieces with `more: true` and, under its time and place on a row of their own, `alone: true`, a row that fits the same object; `from` and `shift`, the row each piece came from as `from - shift`; `at`, where in that row's text it starts, -1 for a command's own row of time and place; `done`; given an earlier wrap of the same width whose rows these still have, the log read again, it takes the pieces cut of them), `wrapSome(job, budget)` (one part: rows cut until about `budget`, `SLICE` by default, was spent, the characters cut and `ROW_COST` for each row shown), `wrapTurn(job, now)` (parts until `TURN` ms passed, one at least), `wrapRows(rows, width)` → `{ rows, from, at, shift }` (all at once), `cutText(text, cols)` → `{ starts, ends }` or null when it fits, `wrapText(text, cols)` (after the last space that fits, else where the columns run out, never inside a drawn character: a surrogate pair, a mark (Unicode category M), a Hangul jamo written apart, a joined emoji, a flag), `lastSpace(s, from, end)`, `textColumns(text)` (a wide character two), `commandColumns(row, width)` (null when the time and place leave fewer than 8), `outputColumns(width)`, `rowOf(wrap, k)`, `firstOf(wrap, row)`, `pieceAt(wrap, row, offset)` (the piece holding that character of the row, to keep it at the top), `recordAt(rows, i)` → `[id, n]` (the command at or before a row and how far after it) and `rowAtRecord(rows, [id, n])` (that row again in another read, -1 with its record gone), `place(row)` (a command's `[repository (machine)]`), and the row's layout `TEXT_SIZE`, `COLUMN`, `PAD`, `INDENT`, `GAP` that `view-console.js` draws with |
| `git-panel.js` | `gitPanel(tree)` → `{ id, stack, hidden, log, console, active }` or null (the Git panel in Herdr's `layout()`: the stack `git-log` with its children found by the screen they show, or an older layout's Log panel block; `active` is the child Herdr shows: the stack's `active` while that child is there and not hidden, else its first child not hidden), `logInFront(tree)` (whether the Log panel shows: false behind the console, null with no Log panel), `pickSteps(tree, view)` → the `layout.select` that brings `"log"` or `"console"` to the front of the stack, and `layout.show` of that child when it is hidden itself (`[]` for an older layout's block, null with no place for it; the tab line picks with it), `showSteps(tree, view)` → `pickSteps` and then `layout.show` of the panel, or null when the layout has no place for it (the console opens as a space tab), `consoleEndFor(e, { panel, tab, space })` → `"own"` for the console a `console-end` brought forward, `"end"` for a space tab's console that doesn't know its tab (to its end only), else null, `panelTabs(tree)` → `{ id, tabs, active }` for the tab line |
| `log-frame.js` | `logFrame({ repo, notRepo, read })` → `{ columns, waiting, empty }` (what the Log panel draws while it looks for the folder's repository: `columns`, the three columns, unless the folder is outside any repository; `waiting`, no repository yet, so the filter rows are faded and Fetch and Go to Hash off; `empty`, the search ended without a repository, so no skeleton), `inRepo({ folder, on }, repo)` (the folder is the repository's root or below it, on the same machine: a move the Log panel doesn't draw at once; Windows paths compared with `/` for `\` and in one case) |
| `commit-shown.js` | `SHOWN` (the Commit panel's fields render, the rows and the commit form draw from), `shownOf(panel)` (those fields as they are, and `reading`: whether a read runs), `sameShown(a, b)` (field by field by content; false when either is missing), `same(a, b)` (content equality: plain objects, arrays, Sets in any order, Maps; functions and class instances only equal themselves): a read that ends with what the last frame drew asks for no redraw |
| `commit-included.js` | `INCLUDED_FROM` (the Commit panel's fields its Included files and locked rows come from: `changes`, `unversioned`, `picked`, `locked`), `includedCache()` → `{ on(panel), included(panel), isLocked(panel, row) }` (the checked paths, picked and locked together; the checked files of both groups in list order; whether the operation staged every path of a row), each kept until one of those fields holds another object, the row's answer by row: a frame during a merge that staged thousands of files doesn't go over them all again. What it keeps sits in the cache's own fields (lists, sets, a WeakMap, no plain object) and its methods read `this`, so a closed panel's `letGo` empties it too |
| `recent.js` | `keepRecent(map, key, value, limit)` (the newest last; past `limit` the oldest go: what a panel keeps of the folders it left), `takeRecent(map, key)` (taken out as it is used), `moveRecent(map, from, kept, to, limit)` (a move: the folder come back to is taken out before the one left goes in, so `limit` folders are kept besides the one shown), `newestKept(map, test)` (the newest value kept that `test` takes, left in the map: the Log panel's view of a repository kept on another of its folders), `firstBatch({ commits, seen, through }, batch)` → the Commit list's first `batch` commits, or null under No Merges with merges left out past one batch (where they end in git's order is lost) |
| `reread.js` | `readsShort({ fresh, moved, rowsView, view, noMerges, collapsed, searching })` → whether a read again may stop short of as far as the list was read: only a read from the top over rows of the same view, with No Merges and Collapse Linear Branches off and no live Go to Hash search; `rereadCount(depth, deepest, batch)` → how many commits the Commit list reads when read again over the same view: whole batches down to the `depth`th row, at least one, never past whole batches of `deepest` (the most git gave the list in this view; a `depth` past the rows held but within it reads to `depth`); `misses(keep, commits)` → whether an answer lacks one of the hashes kept (the commits picked, the anchor, the rows drawn, repeats allowed): false when nothing is kept, found by hash, the walk ending once all are found |
| `shared-text.js` | `SHARED_CHARS` (4000), `SHOWN_CHARS` (100000), `shareText(text, mark, max?)` (a failure's text for a shared value: a URL's credentials hidden and the text within `max`; a longer one cut to its two ends first, then hidden, `hideEnds`, and so is one hiding takes over `max`, its gap counted in git's characters), `shareAnswer(err, msg, mark, max?)` → `{ err, msg? }` (a dialog's answer: the msg's key kept, its words hidden and cut with err so all of it fits in `max`; err cut once, as it came), `shownUrl(url, mark)` (a URL given whole, a remote's: as shownText, a quote in it the URL's own), `shownText(text, mark)` and `shownNote(n, mark)` (git's words and a notification as a screen shows them: shareText within `SHOWN_CHARS`; a notification's title or body prepared already goes as its shown words), `prepared(text, inConsole, mark)` → `{ text, shown, inConsole }` (an error strip's failure, made once where it comes in: the words whole, as shown, and whether the Git console has them, exactly as told) |
| `diff-colors.js` | `DARK_ROW` (0.12: a row's lightness on a dark background), `LIGHT_ROW` (0.92: on a light one), `rowColor(color, dark)` → `#rrggbb` (a Diff tab row: `color`'s hue at full saturation and that lightness; a gray stays gray; null for what isn't `#rgb`, `#rrggbb`, `#rrggbbaa` or `rgb(…)`) |
| `diff-popup.js` | `POPUP_SIZE` (0.8: the Diff popup's share of the window's width and height), `anchorPane({ focused, panes })` → the focused pane as `panes()` lists it, or null (the pane Keep Beside splits), `popupOverlay(view, props, { anchor, lang })` → the `openOverlay` spec (a dialog, not modal, `POPUP_SIZE` each way, the props with `view`, `anchor` and `lang`), `movedProps(props)` (the props without `overlay`, `anchor`, `lang` and `diff`; a File popup's `view` becomes the File tab's, `compare-file`), `besideSplit(props, panes)` → `{ pane, direction: "right", mod, props }` with `beside` the anchor, or null once the anchor is gone, `fileName(props)` → the file's name (`""` without a path), `newTabOf(props)` → `{ view, props, name }` (`fileName`), `strayPress(press)` (a click's second press or later: a double-click's), `popupExits(host)` → `{ keepBeside, toTab, showDiff, close }`, each given the click and returning whether it did anything (Keep Beside splits, passing `fileName` for the pane's name, then closes, or posts `besideFailed` and stays; Open in New Tab opens the tab then closes; Show Diff, for a host with `openDiff`, opens the Diff popup then closes; `host.props` is read at the press, `host.words` gives a File popup its own words; once one has moved or closed the popup, or for a stray press, none does anything) |
| `diff-syntax.js` | `diffSyntax(path)` → a language's rules (by the file's `editorLanguage`; by the extension for a language that borrows another's editor syntax but reads differently, such as Swift or TOML), or null for a language without rules, `paintJob(syntax, rows)` → a Diff tab paint, or null without rules (each side of a hunk read on its own from the hunk's start; a context row gets the new side's colors), `paintSome(job, budget)` → true once every row has its colors (whole rows until `budget` characters are read), `KINDS` (`plain`, `keyword`, `string`, `comment`, `function`, `type`, `number`, `constant`), `pieceStart(n)`, `pieceKind(n)` (a row's colors: one number per piece, where it starts and its kind), `layers(text, colors, from, to)` → the columns `from`..`to` of a colored row as one text per kind (`{ kind, text }`), each from column `from` with the other kinds' characters as spaces, for drawing over each other; null when a character outside printable ASCII has another piece after it in view, `LONG_LINE` (4,000: a longer line stays one color and leaves its side as it was), `SLICE` (8,000: `paintSome`'s budget, one timer turn) |
| `skeleton.js` | `HEIGHT` (720: the height a list fills before its column is measured), `ROOM` (24: the empty end of a bar that takes a row's rest), `LEAD` (the fixed places `slot`, `check`, `icon`, `file`, `mark`, `dot`: their width and what stands in for them), `skeletonRows(specs, { height })` → `[{ height, left, right, gap, pieces }]` (a skeleton list's rows from a screen's description of its real rows, as many as the height shows plus one; `ui.js` `skeleton` draws them), `skeletonCount(specs, height)` (that many rows without the pieces: a new height redraws only when it changes), `skeletonFills(specs)` (whether a section fills, so the height is measured), `skeletonSize(id)` (what a screen keeps for one list: the element id and the measured height), `checkSize(size)` (the size when it came from `skeletonSize` or is left out, else an error naming what it got) |
| `popup-press.js` | `SAME_PRESS` (200 ms: a press this soon after the popup's answer is the press that closed it), `popupPress({ now })` → `{ opened, closed(shown), opens }` (whether a press on the control that opened a popup opens it or only closes it; a popup whose answer never comes costs one press) |
| `hand-over.js` | `handOver(key, value)`, `takeOver(key)` (what an opener has read, handed to the popup it opens without copying it; one slot, emptied when taken) |
| `facts-cache.js` | `CACHE_MAX` (32: the sets of commits kept), `factsKey(repo, hashes)` (the repository, its machine and the commits in their order; null with none), `factsCache(max)` → `{ get(key, refs), put(key, refs, facts), clear(), size() }` (edit facts kept per key at the refs' state they were read at; another state or none known finds nothing; only facts that were read are kept; past `max` the one used longest ago goes), `menuFacts(kept)` → `{ now(), first(facts), done(facts), late() }` (what a commit menu's items get while the facts are read: kept facts at once, else waiting, then the first facts, then the whole; `late()` after 3 s stops the waiting and keeps what is known), `sameFacts(a, b)` (equal but for git's own words) |

Each of these files' header says what it exports and why.

`log-list.js` works out each row's graph once when its commits arrive (its lines, their
`lineReach` and its width `5 + 5 + 14 × cols` px). On each render it takes the widest row in
view for `graphWindow` (the graph part's room, at most half the list and no more than the
row's padding, gaps and columns leave, and how far it may scroll), draws only the lines `linesIn` the visible range, and fits each row's labels
with `fitLabels` (kept until the room changes). Commit details draws the message with
`gpui-kit`'s `list` (one item per line, only the items in view) and a
`Scrollbar.vertical` over it.

Every git module function takes `git` and the repository root and returns a result
instead of throwing. Each file's top comment has the details.

**Commands** (`git-tools.<name>`, for keys and scripts; they reach shown copies only).
A command that changes a repository runs only where it can't reach the person's own
work: in a copy opened with `props.folder` (a dialog: opened from one, `chosen`), or for
a repository with `git config --local gittools.scripted true` (`scriptedRepo`, asked
when the command arrives). Elsewhere it does nothing. Commands that only move, fold,
filter or read run everywhere.

- `refresh`: Commit panel, Log panel, Diff tab, Push dialog. `focus`: Commit panel,
  Rollback dialog, Diff tab, Log panel (Herdr sends it only to a mod whose `mod.json`
  has `"focusable": true`, which this one doesn't).
- Commit panel: `commit-group-by-directory`, `commit-expand-all`, `commit-collapse-all`,
  `commit-up`, `commit-down`, `commit-left`, `commit-right`, `commit-toggle`,
  `commit-show-diff`, `commit-rollback` (opens the dialog), `commit-restore` (opens the
  Restore dialog; every shown Commit panel does). Only in a copy opened with
  `props.folder`: `commit`, `commit-and-push`, `commit-amend`, `commit-message`.
- Restore dialog: `restore-next`, `restore-prev` (the snapshot), `restore-toggle-all`,
  `restore-cancel`, and `restore-run` only for a repository with
  `git config --local gittools.scripted true` or in a dialog a Commit panel tab opened
  with `props.folder` opened.
- Rollback dialog: `rollback-up`, `rollback-down`, `rollback-left`, `rollback-right`,
  `rollback-toggle`, `rollback-delete-added`, `rollback-group-by-directory`,
  `rollback-expand-all`, `rollback-collapse-all`. No command runs the rollback.
- Diff tab: `diff-up`, `diff-down`, `diff-page-up`, `diff-page-down`, `diff-top`,
  `diff-end`, `diff-left`, `diff-right`.
- Push dialog, only for a repository with `git config --local gittools.scripted true`:
  `push-run`, `push-force`, `push-menu`, `push-next`, `push-prev`, `push-all`,
  `push-cancel`.
- Commit list: `log-next`, `log-prev`, `log-top`, `log-end`, `log-page-down`,
  `log-page-up`, `log-focus`, `log-fetch`, `log-restore-branch` (the deleted-branch
  notice's Restore; with the guard above, like `log-fetch`).
- Branch tree: `branches-next`, `branches-prev`, `branches-page-down`,
  `branches-page-up`, `branches-top`, `branches-end`, `branches-left`, `branches-right`,
  `branches-toggle`, `branches-menu`, `branches-checkout`, `branches-new-from`,
  `branches-new`, `branches-delete`, `branches-deleted` (opens the Deleted Branches
  dialog), `branches-fetch`, `branches-expand-all`,
  `branches-collapse-all`, `branches-focus`, `branches-filter-focus`,
  `branches-filter:<text>`. `branches-checkout` and `branches-delete` need the guard
  above, and so does `details-checkout-revision`.
- Commit details: `details-next`, `details-prev`, `details-left`, `details-right`,
  `details-open`, `details-menu`, `details-expand-all`, `details-collapse-all`,
  `details-focus`, `details-commit-menu`, `details-copy-revision`,
  `details-checkout-revision`, `details-new-branch`.
- New Branch and Delete Branch dialogs: `branch-new-toggle-checkout` and
  `branch-dialog-cancel` anywhere; `branch-new-create`, `branch-new-name:<text>` and
  `branch-delete-confirm` with the guard above.
- `vcs-ops` (`cmd-shift-v`): opens the VCS Operations popup from the copy `takesVcsOps`
  picks. `commit-stash`, `commit-unstash`: open the Stash and Unstash dialogs. The git
  operations have no commands that write; they run from the screens only.
- Deleted Branches dialog: `refresh`, `deleted-branches-toggle-all`,
  `deleted-branches-cancel` anywhere; `deleted-branches-run` with the guard above.
- The Files panel takes no commands.

**Herdr and UI functions used.** `herdr`: `exec`, `run` (`layout.toggle`,
`layout.select`, `layout.show`, `tab.new`, `pane.split`, `pane.rename`), `props`, `nextCommand`, `theme`, `settings`,
`layout`, `spaces`, `panes`, `focused`, `watchFolder`, `readTextFile` (the File popup's file,
the File tab's file, the Conflicts dialog's working-tree file,
Apply Patch's patch file, and the app home's `console.jsonl` and `settings.json`),
`writeTextFile` (the File tab's save, and the copy a save on another machine hands `hc`),
`appHome`,
`openOverlay` (with `at` for the Push dialog's ▾ menu), `closeOverlay`, the app action
`overlay.close` (Esc; answered with `on_action`), `shared`,
`setShared` (keys `git-tools.bus`, `git-tools.copy`, `git-tools.file-popup-closed`, `git-tools.lock`, `git-tools.lang`,
`git-tools.menu-rows`, `git-tools.menus` and `git-tools.tabs`), `window` (its `platform`, for reading the system language, the
Files panel's folder reads, Reveal in Finder and whether the File tab can save on another
machine) and `settings().dark` (Herdr's look, for
the dark icon variants only when the theme's color can't be read). Also
`localStorage` (keys `commit.grouped`, `commit.copy`, `log.branches`,
`log.details`), `cx.timer.after`, `cx.timer.every`, `cx.focus_handle` and
`cx.write_to_clipboard`.
`gpui-kit`: `View`, `div`, `svg`, `image` (the Icon theme), `list`, `PathBuilder`
(`PathBuilder.stroke`), `window.paint_path`. `gpui-base`: `h_flex`, `v_flex`, `Textarea`,
`TextareaState`, `Input`, `InputState`, `Popover`, `Scrollbar`, `Editor` and
`EditorState` (the File tab's editor, and Merge Revisions' and the revision tree's). No shipped mod is used.

**Art.** Directly under `mods/git-tools/icons/`, git-tools' own line icons (`currentColor`
strokes, no fill, drawn in the text color through `svg`): `spinner`, `checkbox-all` and
`checkbox-some` (24px viewBox: the spinner, and the Commit panel checkbox's tick and dash;
the tick is also a menu's check mark), `beside` (16px viewBox: the Diff popup's Keep
Beside). Every other button and menu icon is a UI icon in
`mods/git-tools/icons/ui/`: Atom Material Icons by Elior "Mallowigi" Boukhobza, MIT License, from
`AtomMaterialUI/a-file-icon-idea` at commit `12c2ce7a0dd4c00f92437034417d44dfbc8f7976`
(plugin 210.0.2), the source's bytes at their path below `common/src/main/resources/`,
with the source's `LICENSE` and a `NOTICE.md`. `ui-icons.js` names each file and says
whether it keeps its colors or takes the text color.

The Icon theme in `mods/git-tools/icons/theme/`: Atom Material Icons by Elior
"Mallowigi" Boukhobza, MIT License, from `AtomMaterialUI/iconGenerator` at commit
`90e051eecb393c6380be18a1941c3096170c15d6` (the rules and icons of
Atom Material Icons 210.0.2). `files/` (1,797 SVGs, 48 of them the `_dark` variants),
`folders/` (351) and `foldersOpen/` (351), the source's `LICENSE`
verbatim and a `NOTICE.md` (source, commit, plugin version, what was changed), plus the
rules in `icon-theme-data.js`: 1,779 file rules and 346 folder rules, with their lookup
hints. 2,502 files, about 5.6 MB. The SVGs are the source's with their XML comments (the license header repeated
in each) removed. Individual icons depict third-party logos and marks, which stay with
their owners.

### Rollback snapshots

A Rollback snapshot is a commit object kept under the private ref
`refs/git-tools/rollback` with its reflog; it is no branch or tag, so no Commit list
read, Branch tree, branch list, tag list or push reaches it. `git-rollback.js`
`rollback` calls `git-snapshot.js` `record` after sorting out the paths it will skip and
before its first write, under the Rollback's write lock:

1. `rev-parse --absolute-git-dir`; the temporary index is
   `<git dir>/git-tools-rollback-index-<copy>`. `<copy>` is the id of the Commit panel copy
   that runs the Rollback (or Restore): 20 random lower-case hex digits made once and kept
   in that copy's `localStorage` (`commit.copy`), or made for the run when there is no
   storage. A compare tab's Get and Get from Revision in Commit details take the app's
   id instead (`appCopyId`, the shared value `git-tools.copy`): a tab's props carry a
   new claim each time it opens, and `localStorage` is kept per props, so an id kept there
   would be new, and leave one more file, each time. Copies of another Herdr app have other ids, so none of them writes this file;
   copies of one app that share the storage take turns under the write lock. `record`
   and `restore` take the id as an argument and refuse anything but lower-case hex, and
   a missing id, before any git call:
   `This copy of git-tools has no id to name its scratch index with.` The file without an
   id (`git-tools-rollback-index`) is never read or written.
2. With `GIT_INDEX_FILE` set to it: `read-tree HEAD` (`read-tree --empty` without a
   commit), `update-index --add --remove -- <paths>` (the working tree's content, a
   link, or nothing), `write-tree`.
3. Outside the recorded paths the tree must be HEAD (`diff-tree -r --name-only`, or
   `ls-tree -r --name-only` without a commit). Otherwise nothing is recorded or rolled
   back:
   `The recorded files changed while they were being recorded (<path>); another rollback may be running on this repository. Try again.`
4. With a commit, the staging, in the same temporary index: `ls-files -s -z -- <paths>`
   on the real index, then `read-tree HEAD`, `update-index --force-remove` for the paths
   the index lacks (a staged deletion), `update-index --add --cacheinfo` for each staged
   entry, `write-tree`, the same check as step 3, and
   `commit-tree --no-gpg-sign <tree> -p HEAD -m "Index of Rollback: N files" -m "Copy <copy>"`.
   A path in a conflict (stages 1 to 3) stays as HEAD has it here and is named in the
   snapshot's message as a line `Conflict: <path as a JSON string>`. A path the index
   only announces (`git add -N`, intent-to-add) looks like an empty file staged in
   `ls-files -s`; `diff-files --raw -z` on the real index tells it apart (status `A`,
   which no entry git really holds can have). It is left out of this tree, as if the
   index lacked it, and named after the conflict lines as `Intent: <path as a JSON string>`.
5. `commit-tree --no-gpg-sign <tree> -p HEAD -p <staging commit> -m "Rollback: N files" -m "After <hash>" -m "Copy <copy>"`
   (`<hash>`: the snapshot the ref points at, none for the first; then the `Conflict:`
   and `Intent:` lines; no parent and no staging without a
   commit), then `update-ref --create-reflog -m … refs/git-tools/rollback <commit>`. The
   body makes a rollback of the same state in the same second another commit (one after
   another in a copy, or two apps' copies that read the same snapshot before theirs), so
   the reflog gains an entry for each. Both with
   `-c user.name=git-tools -c user.email=git-tools@localhost`, so a repository with no
   user set still rolls back; no config is written.
6. The temporary index is emptied (`read-tree --empty`: 65 bytes in a SHA-1 repository,
   89 in a SHA-256 one), also after a failure.

So a snapshot's diff against its first parent is what the rollback threw away, and its
second parent holds what was staged. The list is
`log -g --max-count=50 --format=%x01%H %ct --name-status --no-renames --root --diff-merges=first-parent -z refs/git-tools/rollback --`
(git 2.31 or later: with two parents `--name-status` lists nothing otherwise; one call; when it fails, `rev-parse -q --verify` tells a missing ref, an empty list,
from git failing). A second call, `log --no-walk=unsorted --format=%x01%H --name-status
--no-renames -z` on the listed snapshots' second parents, adds the files that had only
their staging changed: their working copy was as HEAD had it, so the first diff doesn't
name them. It is read word by word between NULs: a status is always followed by
its path, so a path holding `\x01`, a tab or a line break is one path. A type change
counts as `modified`.

`restore` decides per path, the first reason that applies:

| condition | reason |
|---|---|
| the snapshot and its parent have the same entry | `it isn't in this rollback` |
| the index flags it `assume-unchanged` or `skip-worktree` | `git is told not to watch this file (assume-unchanged or skip-worktree); clear that flag to restore it` |
| HEAD's entry now differs from the snapshot's parent's | `HEAD has another version of it now` |
| an added file the index has now | `git tracks a file at this path now` |
| a modified or deleted file whose working tree differs from HEAD | `it was changed after the rollback` |
| an added file git refused to write | `something is there on disk now` |
| a modified or deleted file git left neither as HEAD nor as the snapshot has it when it failed partway | `git failed while writing it: it is neither as HEAD has it nor as it was before the rollback` |

Modified and deleted files are written with
`--literal-pathspecs restore -q --worktree --source=<snapshot> -- <paths>` (the index
untouched here; the staging follows, below). When that call fails, its paths are read again (`diff --name-only <snapshot>`
and against HEAD): those the disk holds as the snapshot has them count as restored, the
ones git left half-way are listed with their reason, and the result says the repository
changed. Added files are written one path per call with `checkout-index -- <path>`
from the temporary index holding only those paths (`update-index --add --cacheinfo`),
never `--force`, so git refuses whatever is at the path or a folder above it, under any
spelling the disk takes as the same name. For each refused path,
`ls-files -o -z -- ':(literal,icase)<path>'…` (the real index) lists the untracked files
there under the names the disk holds, its folders included; only a path listed exactly as
asked has that name (`dir/new.txt` on disk is not `Dir/new.txt`). A plain pathspec would
lend its own spelling to the folders it names. For those, `update-index -q --refresh` then `diff-files
--name-only -z -- <paths>`, both on the temporary index, say whether git would record the
file as the snapshot has it: content after the repository's line-ending conversion and
filters, and the executable bit as `core.fileMode` counts it. A file that matches counts
as restored and is not written; anything else (another content or mode, a folder, a
link, a failed call) stays skipped. The temporary index is emptied afterwards. Each file
written counts as restored, and once one is written the result says the repository
changed even when a git call after it fails; so does a write that ends without a result
(`checkout-index` timed out, code -1), which may have written the file. A failure after skipped paths comes with its own key
(`restore.failedNotAll`: git's words, then the list). Whether the
working tree matches HEAD is `diff --name-only HEAD` with `-c diff.autoRefreshIndex=true`
(not a read: it may rewrite the index's timestamps, never its entries). The snapshot
argument must be 40 or 64 hex digits, or git is not called (`No rollback to restore from.`).

Then the staging of the restored paths: `cat-file commit <snapshot>` gives its parents and
its `Conflict:` and `Intent:` lines; `ls-tree` of the first parent, of HEAD and of the
second parent give each path's entry then, now and as staged; `ls-files -s` and
`diff-files --raw` give the index now. A path that was in a conflict is listed
`it was in a conflict, and a conflict can't be brought back`. A path whose staged entry
equals the first parent's needs nothing. A path named `Intent:` is announced again with
`--literal-pathspecs add -N -f -- <path>` (`-f` for a file announced past `.gitignore`)
where the index holds nothing for it now, or HEAD's entry (removed first); one announced
already needs nothing. Otherwise, when the index holds the snapshot's staged entry
already nothing is written; when it holds HEAD's entry now (none where HEAD lacks the
path), `update-index --force-remove` (staged as deleted or not at all) or
`update-index --add --cacheinfo` puts the staged entry back; anything else is listed
`something else is staged for it now` and left. These lists come after the skipped
paths, under `Restored without their staging:` (`restore.stagingNotAll`, or
`restore.notAllStaging` with both lists). The index is written in batches, each one
call that writes all of it or nothing; when reading the index or a write fails, the
paths of that batch and the ones after it are listed `git failed before staging it`, the
result is a failure with git's code, and its sentence ends with git's words, or
`restore.stagingSilent` as the result's `msg.cause` when git said nothing
(`restore.stagingNotAllFailed`, or `restore.notAllStagingFailed` with both lists); the
files stay restored and batches written before stay written. A snapshot with one parent
leaves the index alone.

Retention is git's reflog expiry. A snapshot the ref no longer points at goes 30 days
later, when `gc` runs (the default of `gc.reflogExpireUnreachable`). The newest snapshot
stays as long as the ref points at it. The mod deletes none and has no setting for it.

### Deleted branches

Every Delete records the branch before `branch -D`, in the reflog of the private ref
`refs/git-tools/deleted-branches` (`git-branch.js`, under the Delete's write lock; see
`docs/adr/0003-deleted-branches-in-a-reflog.md`). First, a branch another worktree has
checked out (`for-each-ref --format=%(refname)%00%(worktreepath) refs/heads/`, git 2.23
or later) is refused with nothing recorded:
`Cannot delete branch '<name>': it is checked out in the worktree at <path>.` Then:

1. Where the ref rests: the commit it is on while `merge-base --is-ancestor <it> HEAD`
   says HEAD still reaches it; otherwise the root of HEAD's first-parent history
   (`rev-list --first-parent --max-parents=0 HEAD`), or of the branch's own history when
   HEAD has no commit.
2. `update-ref --create-reflog -m "deleted <name>" refs/git-tools/deleted-branches <hash>`
   (`deleted <name> <remote> <merge>` when it tracks a branch; `%`, spaces and control
   characters in each field written `%XX`), then the same back to the resting commit
   with `-m parked`. git adds no entry for a move to the commit the ref is already on, so
   when the branch is on that very commit, the ref first steps aside to a commit with no
   parent made from the branch's tree (`commit-tree -m "git-tools: deleted-branches"`,
   made with `-c user.name=git-tools -c user.email=git-tools@localhost`), also
   `parked`. No config is written.
3. When recording fails, the branch is not deleted
   (`Branch '<name>' was not deleted: it couldn't be recorded to restore later. <git's words>`).
   When a move fails after the ref has moved, the ref is moved back to the resting
   commit (`parked`) first, so the step-aside commit doesn't stay in `git log --all`.

The deleted commit is then in that reflog only: `git log --all`, the branch list and the
tag list don't show it, and `gc --prune=now` keeps it. The ref is outside `refs/heads/`,
so every worktree shares it, and `push --all` and clone don't carry it (`push --mirror`
carries the ref, not its reflog). The list is
`log -g --date=unix --format=%H%x00%gd%x00%gs%x00%s refs/git-tools/deleted-branches --`
and `for-each-ref refs/heads/`: the `deleted …` entries, newest first, one per name and
hash, at most 50; a name that is a local branch at the same hash now is left out, one at
another hash is listed with `restorable: false` and
`a branch of this name exists now at another commit`. Restore makes each branch with
`update-ref refs/heads/<name> <hash> ""` and its upstream config, as the notice's Restore
does; a name taken by then is skipped (`a branch of this name exists now`). Whether a
branch was made is what `update-ref` answered: a branch made whose `git config` then
fails counts as restored and is listed with git's words under
`Restored without their upstream:` (`branches.notAllUpstream`, or
`branches.notAllRestoredUpstream` with skipped ones too). The notice's Restore of one
branch shows such a config failure as git's words in the error strip.

Retention is git's reflog expiry: a deleted commit is one the ref no longer reaches, so
it goes 30 days later when `gc` runs (`gc.reflogExpireUnreachable`). The mod expires
nothing and has no setting for it.

### Icon theme

`icon-theme.js` (no herdr) picks icons the way the plugin does: among the rules whose
pattern matches the **whole** name (`^(?:pattern)$`), the one with the highest
priority; on a tie the one first in the source. A pattern holding `/` is matched against
the repository-relative path with a `/` in front (75 file rules, e.g. tests folders).
Rules of the `ANGULAR` pack are left out (the plugin's default). Examples: `package.json`
is NPM (100) over JSON (1), `a.test.ts` Test TypeScript over TypeScript. Each rule in
`icon-theme-data.js` carries hints the generator read from its pattern: `names` (every whole
name it can match), `exts` (every last extension, when each match ends in `.` and an
extension holding no `.` or `/`), `sure` (`.*\.ext$`: the extension alone decides),
`needles` (runs of plain characters one of which any match holds), `path` and `rank` (its
place in rank order). The mod never reads a pattern: once, on the first lookup or
`warmIcons()`, it files each rule in rank order under its names and extensions, and a rule
with neither (80 file rules, 3 folder rules, and any rule written by hand) is tried for
every name, after the needles check. A lookup tries, in rank order, only the rules filed
under the name and its last extension plus those, each with its own `^(?:pattern)$`, made
the first time it is needed. Over the source's example names a first lookup runs 0.9 regular expressions on
average, 7 at most. The last 2,048 paths (file) and names (folder) looked up are remembered
(`ICON_MEMO_MAX`, the least recently looked up going first: the memo lives as long as the
mod), so a redraw runs the rules only for a name not drawn lately. `dark` and `open` pick from the remembered
icon: `<icon>_dark.svg` where the theme has one, `foldersOpen/<icon>.svg` (closed for
`plastic`, which has no open one). `makeIconTheme({ exclude })` makes a copy without the
named rules, the place for an icon that draws wrong; left out, it is `DEFAULT_EXCLUDE`,
the rules the shared theme goes without (`Zeit Now Ignore`: a near-black icon with no
`_dark` twin, unseen on a dark background).

`tools/gen-icon-theme.mjs <iconGenerator folder> [mod folder]` (node, no dependencies,
never downloads) builds `icons/theme/` and `icon-theme-data.js` from the source unpacked
at the pinned commit (`git archive` or GitHub's tarball; its head comment has both
commands). It refuses another version (the two rule files' SHA-256 are pinned), leaves out
the four `<type>` rules (IDE file types, not names) and rules whose icon is missing
(`Groovyfile`), replaces the source patterns listed in `PATTERN_FIXES`
(`tools/icon-pattern-fixes.mjs`: 34 file rules and 8 folder rules whose pattern misses a
name the rule itself lists, such as `Skill`'s `^skills?\.md$`, which becomes
`^(skills?|SKILLS?)\.md$` for `SKILL.md`; each replacement still takes every name the
source pattern took, and a rule that misses only names that are the mistake keeps the
source's pattern), adds each rule's
lookup hints and rank, and writes the same bytes for the same input (hint lists sorted by
code point). It stops when a listed rule is not in the source exactly once, its source pattern is not the
one written there, its kind is neither `file` nor `folder`, or the rule is left out.
`ICON_THEME_SOURCE=<folder> bun tools/gen-icon-theme.test.mjs` regenerates into a
temporary folder and compares every byte; without the variable it prints `skip: …`
and `ok`.

### Words

Every word on screen comes from `t(key, args)`. The tables are `messages-<area>.js`, each
exporting `en` and `ko` with the same keys, keys starting `<area>.`, placeholders
`{name}` the same in both. An English value that changes with a count is
`{ one, other }` (`one` when `args.n === 1`); Korean has one form. `t` of a missing key
returns the key itself, so a missing word shows. A git module that writes its own sentence
keeps its English `err` (or a skipped path's `reason`) and adds
`msg: { key, args }` with a literal key; screens show `sentence(this.t, r.msg, r.err)`,
and git's own words have no `msg`. `i18n.test.mjs` finds every table, checks keys,
placeholders and empty values, and checks that every literal key in the mod's source
(`msg: { key: "…"`, `t("…")`) is in a table.

The Korean uses the terms Korean developer tools use (커밋, 푸시, 롤백, 복원, 브랜치, 리비전, 페치,
체크아웃); the rest is worded in the same voice. In the tables, `one / other` are the two
English forms and ⏎ is a line break.

The git operations' words aren't copied below; their tables are the source:
`messages-ops.js` (operation in progress), `messages-conflicts.js` (both conflict
dialogs), `messages-smart.js`, `messages-stash.js`, `messages-merge.js` (Merge and Rebase
dialogs), `messages-remote.js` (Pull, Update Project, Update Info), `messages-pick.js`,
`messages-reset.js`, `messages-rewrite.js` and `messages-interactive.js` (history edits),
`messages-refs.js` (tags, branch names, remotes), `messages-compare.js`,
`messages-revision.js` (repository at revision, history, patch), `messages-patch.js`
(Create Patch, Apply Patch, Git Remotes), `messages-worktree.js`,
`messages-graph.js` (graph and view options), `messages-branch-tree.js`,
`messages-vcs.js` (VCS widget), `messages-vcs-ops.js` and `messages-console.js`; new keys
of the older areas (the Log panel's menus in `messages-log.js` and `messages-branches.js`,
Restore's `Reset` and `Checkout` records in `messages-restore.js`) are there too. The
Korean names are the ones Korean developer tools give the same actions (`현재 브랜치를
여기로 재설정…`, `다음으로 스쿼시…`, `여기부터 대화식으로 리베이스…`); Cherry-Pick stays
in English.

`messages-ui.js`

| key | English | Korean |
|---|---|---|
| `ui.notRepository` | `{folder} is not in a git repository.` | `{folder}은(는) git 저장소 안에 있지 않습니다.` |
| `ui.folderGone` | `{folder} no longer exists.` | `{folder} 폴더가 더 이상 없습니다.` |
| `ui.thisFolder` | `This folder` | `이 폴더` |
| `ui.loading` | `Loading…` | `로드 중…` |
| `ui.running` | `Another git operation is running: {label}` | `다른 git 작업이 실행 중입니다: {label}` |
| `ui.runningElsewhere` | `Another git operation is running in another repository: {label}` | `다른 저장소에서 git 작업이 실행 중입니다: {label}` |
| `ui.anotherRepository` | `{label} (another repository)` | `{label} (다른 저장소)` |
| `ui.commitPanel` | `Commit panel` | `커밋 패널` |
| `ui.logPanel` | `Log panel` | `로그 패널` |
| `ui.notTaken` | `Nothing was started: the {who} that opened this dialog didn't respond. Try again.` | `아무것도 시작하지 않았습니다. 이 창을 연 {who}이(가) 응답하지 않았습니다. 다시 시도하세요.` |
| `ui.lostWhileRunning` | `The result didn't reach this dialog. The {who} closed while git was running; check the repository before trying again.` | `결과가 이 창에 도착하지 않았습니다. git이 실행되는 동안 {who}이(가) 닫혔습니다. 다시 시도하기 전에 저장소를 확인하세요.` |
| `ui.lostShownThere` | `The result didn't reach this dialog. The {who} shows how it ended.` | `결과가 이 창에 도착하지 않았습니다. 어떻게 끝났는지는 {who}에 표시됩니다.` |
| `ui.noRepository` | `No repository to work in.` | `작업할 저장소가 없습니다.` |
| `ui.gitFailed` | `git failed.` | `git이 실패했습니다.` |
| `ui.omitted` | `… {n} characters left out …` | `… {n}자 생략 …` |
| `ui.cantServe` | `This screen can't run that git operation.` | `이 화면은 그 git 작업을 실행할 수 없습니다.` |
| `ui.noScreen` | `git-tools has no screen called "{view}".` | `git-tools에 "{view}" 화면이 없습니다.` |
| `ui.dismiss` | `Dismiss` | `닫기` |
| `ui.close` | `Close` | `닫기` |

`messages-commit.js`

| key | English | Korean |
|---|---|---|
| `commit.changes` | `Changes` | `변경` |
| `commit.unversioned` | `Unversioned Files` | `버전이 없는 파일` |
| `commit.files` | `1 file / {n} files` | `{n}개 파일` |
| `commit.noChanges` | `No changes` | `변경 사항 없음` |
| `commit.refresh` | `Refresh` | `새로고침` |
| `commit.rollback` | `Rollback…` | `롤백…` |
| `commit.showDiff` | `Show Diff` | `Diff 표시` |
| `commit.viewOptions` | `View Options` | `보기 옵션` |
| `commit.groupByDirectory` | `Group By: Directory` | `그룹화 기준: 디렉터리` |
| `commit.expandAll` | `Expand All` | `모두 펼치기` |
| `commit.collapseAll` | `Collapse All` | `모두 접기` |
| `commit.gitLog` | `Git Log` | `Git 로그` |
| `commit.amend` | `Amend` | `수정` |
| `commit.messagePlaceholder` | `Commit Message` | `커밋 메시지` |
| `commit.commit` | `Commit` | `커밋` |
| `commit.commitTitle` | `Commit (⌘Enter)` | `커밋(⌘Enter)` |
| `commit.commitAndPush` | `Commit and Push…` | `커밋 및 푸시…` |
| `commit.commitAndPushTitle` | `Commit, then review and push` | `커밋한 뒤 검토하고 푸시` |
| `commit.amendCommit` | `Amend Commit` | `커밋 수정` |
| `commit.amendCommitTitle` | `Amend Commit (⌘Enter)` | `커밋 수정(⌘Enter)` |
| `commit.amendCommitAndPush` | `Amend Commit and Push…` | `커밋 수정 및 푸시…` |
| `commit.amendCommitAndPushTitle` | `Amend the last commit, then review and push` | `마지막 커밋을 수정한 뒤 검토하고 푸시` |
| `commit.committing` | `Committing…` | `커밋 중…` |
| `commit.amending` | `Amending…` | `수정 중…` |
| `commit.notRepository` | `Not in a git repository` | `git 저장소 안에 있지 않습니다` |
| `commit.selectFiles` | `Select files to commit` | `커밋할 파일을 선택하세요` |
| `commit.specifyMessage` | `Specify a commit message` | `커밋 메시지를 입력하세요` |
| `commit.noCommitsToAmend` | `No commits to amend yet` | `아직 수정할 커밋이 없습니다` |
| `commit.amendWarning` | `The last commit is already pushed: after amending it, the next push needs Force Push.` | `마지막 커밋이 이미 푸시되었습니다. 수정한 뒤의 다음 푸시에는 푸시 강제 실행이 필요합니다.` |
| `commit.detachedWarning` | `HEAD is detached: a commit made here is on no branch. Create a branch to keep it.` | `HEAD가 분리되어 있습니다. 여기서 만든 커밋은 어느 브랜치에도 없습니다. 보존하려면 브랜치를 만드세요.` |
| `commit.commitFailed` | `git commit failed.` | `git commit이 실패했습니다.` |
| `commit.noMessage` | `Specify a commit message.` | `커밋 메시지를 입력하세요.` |
| `commit.noFiles` | `No files to commit.` | `커밋할 파일이 없습니다.` |
| `commit.stillRegistered` | `These files are still registered for commit (git rm --cached failed: {reason}): {files}` | `이 파일들은 아직 커밋 대상으로 등록되어 있습니다(git rm --cached 실패: {reason}): {files}` |
| `commit.stillRegisteredAfter` | `{output}⏎⏎These files are still registered for commit (git rm --cached failed: {reason}): {files}` | `{output}⏎⏎이 파일들은 아직 커밋 대상으로 등록되어 있습니다(git rm --cached 실패: {reason}): {files}` |
| `commit.noCommitsYet` | `No commits yet.` | `아직 커밋이 없습니다.` |
| `commit.forEachRefFailed` | `git for-each-ref failed` | `git for-each-ref가 실패했습니다` |
| `commit.statusFailed` | `git status failed` | `git status가 실패했습니다` |

`messages-log.js`

| key | English | Korean |
|---|---|---|
| `log.noCommit` | `No commit {text}` | `커밋 {text}이(가) 없습니다` |
| `log.noUser` | `git has no user.name or user.email set.` | `git에 user.name 또는 user.email이 설정되어 있지 않습니다.` |
| `log.notRemoteBranch` | `'{name}' is not a remote branch.` | `'{name}'은(는) 원격 브랜치가 아닙니다.` |
| `log.notLocalBranch` | `'{name}' is not a local branch.` | `'{name}'은(는) 로컬 브랜치가 아닙니다.` |
| `log.enterBranchName` | `Enter a branch name.` | `브랜치 이름을 입력하세요.` |
| `log.invalidBranchName` | `'{name}' is not a valid branch name.` | `'{name}'은(는) 올바른 브랜치 이름이 아닙니다.` |
| `log.branchExists` | `Branch '{name}' already exists.` | `브랜치 '{name}'이(가) 이미 있습니다.` |
| `log.branchUnder` | `'{name}' is taken: branch '{existing}' exists under it.` | `'{name}'은(는) 사용할 수 없습니다: 그 아래에 브랜치 '{existing}'이(가) 있습니다.` |
| `log.branchAbove` | `Branch '{existing}' exists, so nothing can be named '{existing}/…'.` | `브랜치 '{existing}'이(가) 있으므로 '{existing}/…' 이름은 쓸 수 없습니다.` |
| `log.notBranchOrCommit` | `'{from}' is not a branch or a commit.` | `'{from}'은(는) 브랜치나 커밋이 아닙니다.` |
| `log.notFullRef` | `'{from}' is not a full ref name or commit hash.` | `'{from}'은(는) 전체 ref 이름이나 커밋 해시가 아닙니다.` |
| `log.onlyLocalDelete` | `'{name}' is not a local branch. Only local branches can be deleted.` | `'{name}'은(는) 로컬 브랜치가 아닙니다. 로컬 브랜치만 삭제할 수 있습니다.` |
| `log.deleteCurrent` | `Cannot delete the current branch '{name}'.` | `현재 브랜치 '{name}'은(는) 삭제할 수 없습니다.` |
| `log.unmerged` | `Branch '{name}' has {n} unmerged commit that would be lost. / Branch '{name}' has {n} unmerged commits that would be lost.` | `브랜치 '{name}'에 병합되지 않은 커밋 {n}개가 있어 삭제하면 잃게 됩니다.` |
| `log.configFailed` | `git config {key} failed.` | `git config {key}이(가) 실패했습니다.` |
| `log.last24Hours` | `Last 24 hours` | `지난 24시간` |
| `log.last7Days` | `Last 7 days` | `지난 7일` |
| `log.dateFrom` | `From {since}` | `{since}부터` |
| `log.dateUntil` | `Until {until}` | `{until}까지` |
| `log.dateRange` | `{since} – {until}` | `{since} – {until}` |
| `log.checkingOut` | `Checking out…` | `체크아웃 중…` |
| `log.deleting` | `Deleting…` | `삭제 중…` |
| `log.fetching` | `Fetching…` | `페치 중…` |
| `log.restoring` | `Restoring…` | `복원 중…` |
| `log.local` | `Local` | `로컬` |
| `log.remote` | `Remote` | `원격` |
| `log.headCurrent` | `HEAD (Current Branch)` | `HEAD(현재 브랜치)` |
| `log.filterBranches` | `Filter branches` | `브랜치 필터` |
| `log.selectLocalToDelete` | `Select a local branch to delete` | `삭제할 로컬 브랜치 선택` |
| `log.remoteNoDelete` | `Remote branches can't be deleted here` | `여기서는 원격 브랜치를 삭제할 수 없습니다` |
| `log.currentNoDelete` | `The current branch can't be deleted` | `현재 브랜치는 삭제할 수 없습니다` |
| `log.checkout` | `Checkout` | `체크아웃` |
| `log.alreadyCheckedOut` | `Already checked out` | `이미 체크아웃되어 있습니다` |
| `log.newBranchFrom` | `New Branch from '{name}'…` | `'{name}'에서 새 브랜치…` |
| `log.delete` | `Delete` | `삭제` |
| `log.newBranch` | `New Branch…` | `새 브랜치…` |
| `log.deleteBranch` | `Delete '{name}'` | `'{name}' 삭제` |
| `log.fetch` | `Fetch` | `페치` |
| `log.expandAll` | `Expand All` | `모두 펼치기` |
| `log.collapseAll` | `Collapse All` | `모두 접기` |
| `log.noBranchesMatch` | `No branches match` | `일치하는 브랜치 없음` |
| `log.noCommits` | `No commits yet` | `아직 커밋이 없습니다` |
| `log.noMatchingCommits` | `No commits matching filters` | `필터와 일치하는 커밋 없음` |
| `log.textOrHash` | `Text or hash` | `텍스트 또는 해시` |
| `log.regex` | `Regex` | `정규식` |
| `log.matchCase` | `Match Case` | `대/소문자 구분` |
| `log.branch` | `Branch` | `브랜치` |
| `log.date` | `Date` | `날짜` |
| `log.path` | `Path` | `경로` |
| `log.clearFilter` | `Clear the {label} filter` | `{label} 필터 지우기` |
| `log.clearAllFilters` | `Clear all filters` | `모든 필터 지우기` |
| `log.moreFilters` | `More filters` | `필터 더 보기` |
| `log.commitNotFound` | `Commit {text} not found.` | `커밋 {text}을(를) 찾을 수 없습니다.` |
| `log.commitFiltered` | `Commit {text} doesn't match the filters in use.` | `커밋 {text}이(가) 사용 중인 필터와 일치하지 않습니다.` |
| `log.commitNowhere` | `Commit {text} is not on any branch or tag.` | `커밋 {text}이(가) 어느 브랜치나 태그에도 없습니다.` |
| `log.searchBranches` | `Search branches` | `브랜치 검색` |
| `log.detached` | `detached` | `분리됨` |
| `log.noMatchingBranches` | `No matching branches` | `일치하는 브랜치 없음` |
| `log.fromDate` | `From: YYYY-MM-DD` | `시작: YYYY-MM-DD` |
| `log.toDate` | `To: YYYY-MM-DD` | `끝: YYYY-MM-DD` |
| `log.enterApplies` | `Enter applies` | `Enter로 적용` |
| `log.dateNeeded` | `Type a start date, an end date or both.` | `시작 날짜나 종료 날짜, 또는 둘 다 입력하세요.` |
| `log.dateFormat` | `Dates are written YYYY-MM-DD.` | `날짜는 YYYY-MM-DD 형식으로 입력합니다.` |
| `log.dateOrder` | `The start date is after the end date.` | `시작 날짜가 종료 날짜보다 뒤입니다.` |
| `log.pathFromRoot` | `Path from the repository root` | `저장소 루트부터의 경로` |
| `log.pathHint` | `A file or a folder. Enter applies` | `파일 또는 폴더. Enter로 적용` |
| `log.selectCommit` | `Select commit to view changes` | `변경 사항을 확인할 커밋 선택` |
| `log.files` | `{n} file / {n} files` | `{n}개 파일` |
| `log.noChanges` | `No changes` | `변경 사항 없음` |
| `log.renamedFrom` | `{path} (renamed from {from})` | `{path} ({from}에서 이름 변경됨)` |
| `log.committedBy` | `Committed by {who} · {date}` | `커밋한 사람: {who} · {date}` |
| `log.readingBranches` | `Reading branches…` | `브랜치 읽는 중…` |
| `log.branchesUnread` | `Branches could not be read.` | `브랜치를 읽을 수 없습니다.` |
| `log.inNoBranch` | `Not in any branch` | `어느 브랜치에도 없음` |
| `log.inBranches` | `In {n} branch: {list} / In {n} branches: {list}` | `브랜치 {n}개에 포함: {list}` |
| `log.listAndMore` | `{list} and {more} more` | `{list} 외 {more}개` |
| `log.showDiff` | `Show Diff` | `Diff 표시` |
| `log.copyRevision` | `Copy Revision Number` | `리비전 번호 복사` |
| `log.checkoutRevision` | `Checkout Revision` | `리비전 체크아웃` |
| `log.title` | `Log` | `로그` |
| `log.refresh` | `Refresh` | `새로고침` |
| `log.hide` | `Hide` | `숨기기` |

`messages-filters.js`

| key | English | Korean |
|---|---|---|
| `filters.user` | `User` | `사용자` |
| `filters.me` | `me` | `나` |
| `filters.meNotSet` | `not set in git` | `git에 설정되지 않음` |
| `filters.userPlaceholder` | `Name or email` | `이름 또는 이메일` |
| `filters.loading` | `Loading…` | `로드 중…` |
| `filters.noUsers` | `No matching users` | `일치하는 사용자 없음` |
| `filters.typed` | `contains` | `포함` |
| `filters.userHint` | `Enter checks a row or adds the text` | `Enter로 줄을 체크하거나 글자를 추가` |
| `filters.users` | `{n} user / {n} users` | `사용자 {n}명` |

`messages-branches.js`

| key | English | Korean |
|---|---|---|
| `branches.deleted` | `Deleted branch '{name}' ({hash}).` | `삭제된 브랜치: '{name}' ({hash})` |
| `branches.restore` | `Restore` | `복원` |
| `branches.unknownCommit` | `Branch '{name}' can't be restored: its commit isn't known.` | `브랜치 '{name}'을(를) 복원할 수 없습니다: 커밋을 알 수 없습니다.` |
| `branches.notRecorded` | `Branch '{name}' was not deleted: it couldn't be recorded to restore later. {err}` | `브랜치 '{name}'을(를) 삭제하지 않았습니다: 나중에 복원할 수 있게 기록하지 못했습니다. {err}` |
| `branches.checkedOutElsewhere` | `Cannot delete branch '{name}': it is checked out in the worktree at {path}.` | `브랜치 '{name}'을(를) 삭제할 수 없습니다: {path}의 worktree에서 체크아웃되어 있습니다.` |
| `branches.nameTaken` | `a branch of this name exists now at another commit` | `같은 이름의 브랜치가 지금 다른 커밋에 있습니다` |
| `branches.skipExists` | `a branch of this name exists now` | `같은 이름의 브랜치가 지금 있습니다` |
| `branches.notAllRestored` | `Restored 1 branch. Not restored:⏎{list} / Restored {n} branches. Not restored:⏎{list}` | `브랜치 {n}개를 복원했습니다. 복원하지 않은 브랜치:⏎{list}` |
| `branches.notAllUpstream` | `Restored 1 branch. Restored without their upstream:⏎{untracked} / Restored {n} branches. Restored without their upstream:⏎{untracked}` | `브랜치 {n}개를 복원했습니다. 추적 브랜치는 되돌리지 못한 브랜치:⏎{untracked}` |
| `branches.notAllRestoredUpstream` | `Restored 1 branch. Not restored:⏎{list}⏎Restored without their upstream:⏎{untracked} / Restored {n} branches. Not restored:⏎{list}⏎Restored without their upstream:⏎{untracked}` | `브랜치 {n}개를 복원했습니다. 복원하지 않은 브랜치:⏎{list}⏎추적 브랜치는 되돌리지 못한 브랜치:⏎{untracked}` |
| `branches.openDeleted` | `Deleted Branches…` | `삭제된 브랜치…` |
| `branches.dialogTitle` | `Deleted Branches` | `삭제된 브랜치` |
| `branches.keptNote` | `Deleted branches are kept for about 30 days.` | `삭제된 브랜치는 약 30일 동안 보관됩니다.` |
| `branches.noneKept` | `No deleted branches are kept in this repository.` | `이 저장소에 보관된 삭제된 브랜치가 없습니다.` |
| `branches.checked` | `1 branch checked / {n} branches checked` | `브랜치 {n}개 선택됨` |
| `branches.noneChecked` | `No branches checked` | `선택한 브랜치 없음` |
| `branches.restoring` | `Restoring branches…` | `브랜치 복원 중…` |
| `branches.restored` | `Restored 1 branch. / Restored {n} branches.` | `브랜치 {n}개를 복원했습니다.` |

`messages-dialogs.js`

| key | English | Korean |
|---|---|---|
| `dialogs.gitCommandFailed` | `{command} failed` | `{command}이(가) 실패했습니다` |
| `dialogs.cancel` | `Cancel` | `취소` |
| `dialogs.files` | `1 file / {n} files` | `{n}개 파일` |
| `dialogs.push.title` | `Push Commits` | `커밋 푸시` |
| `dialogs.push.push` | `Push` | `푸시` |
| `dialogs.push.pushing` | `Pushing…` | `푸시 중…` |
| `dialogs.push.forcePushing` | `Force Pushing…` | `푸시 강제 실행 중…` |
| `dialogs.push.force` | `Force Push` | `푸시 강제 실행` |
| `dialogs.push.forceHelp` | `Overwrites the remote branch, unless someone pushed to it since your last fetch (--force-with-lease)` | `마지막 페치 뒤에 다른 사람이 푸시하지 않았다면 원격 브랜치를 덮어씁니다(--force-with-lease)` |
| `dialogs.push.protectedHint` | `Protected branch` | `보호된 브랜치` |
| `dialogs.push.forceProtected` | `Force Push is not allowed on the protected branch "{name}"` | `보호된 브랜치 "{name}"에는 푸시 강제 실행을 할 수 없습니다` |
| `dialogs.push.more` | `More push options` | `추가 푸시 옵션` |
| `dialogs.push.pushTo` | `Push {branch} to {remote}/{target}` | `{branch}을(를) {remote}/{target}(으)로 푸시` |
| `dialogs.push.pushingTo` | `Pushing to {remote}…` | `{remote}(으)로 푸시 중…` |
| `dialogs.push.pushingToRemote` | `Pushing to the remote…` | `원격으로 푸시 중…` |
| `dialogs.push.willTrack` | `{branch} will track {remote}/{target}` | `{branch}이(가) {remote}/{target}을(를) 추적합니다` |
| `dialogs.push.new` | `New` | `신규` |
| `dialogs.push.commits` | `1 commit / {n} commits` | `{n}개 커밋` |
| `dialogs.push.manyCommits` | `{n}+ commits` | `{n}+개 커밋` |
| `dialogs.push.noRepository` | `No repository to push` | `푸시할 저장소 없음` |
| `dialogs.push.noRepositoryDot` | `No repository to push.` | `푸시할 저장소가 없습니다.` |
| `dialogs.push.noCommits` | `No commits to push` | `푸시할 커밋 없음` |
| `dialogs.push.noFiles` | `No files changed` | `변경된 파일 없음` |
| `dialogs.push.failed` | `git push failed.` | `git push가 실패했습니다.` |
| `dialogs.push.moved` | `Nothing was pushed: {why}. Check the commits shown and push again.` | `아무것도 푸시하지 않았습니다: {why}. 표시된 커밋을 확인하고 다시 푸시하세요.` |
| `dialogs.push.movedUnread` | `the plan could not be read` | `푸시 계획을 읽을 수 없습니다` |
| `dialogs.push.movedSomething` | `there is something to push now` | `이제 푸시할 것이 있습니다` |
| `dialogs.push.movedBranch` | `the current branch is {branch} now` | `현재 브랜치가 이제 {branch}입니다` |
| `dialogs.push.movedDetached` | `the current branch is a detached HEAD now` | `현재 브랜치가 이제 분리된 HEAD입니다` |
| `dialogs.push.movedTarget` | `it goes to {remote}/{target} now` | `이제 {remote}/{target}(으)로 푸시됩니다` |
| `dialogs.push.movedTop` | `the newest commit to push is a different one now` | `푸시할 최신 커밋이 이제 다른 커밋입니다` |
| `dialogs.push.detached` | `HEAD is detached: check out a branch to push.` | `HEAD가 분리되어 있습니다. 푸시하려면 브랜치를 체크아웃하세요.` |
| `dialogs.push.noHead` | `git could not read HEAD.` | `git이 HEAD를 읽지 못했습니다.` |
| `dialogs.push.noRemoteList` | `git could not list the remotes.` | `git이 원격 목록을 읽지 못했습니다.` |
| `dialogs.push.noRemote` | `This repository has no remote. Add one first: git remote add origin <url>` | `이 저장소에는 원격이 없습니다. 먼저 원격을 추가하세요: git remote add origin <url>` |
| `dialogs.push.upstreamUndefined` | `The upstream remote "{remote}" of {branch} is not defined.` | `{branch}의 업스트림 원격 "{remote}"이(가) 정의되어 있지 않습니다.` |
| `dialogs.push.noOrigin` | `{branch} has no upstream branch and there is no remote named "origin".` | `{branch}에 업스트림 브랜치가 없고 "origin"이라는 원격도 없습니다.` |
| `dialogs.push.protected` | `Force Push is not allowed on the protected branch "{name}".` | `보호된 브랜치 "{name}"에는 푸시 강제 실행을 할 수 없습니다.` |
| `dialogs.branch.newTitle` | `Create Branch from {label}` | `{label}에서 브랜치 생성` |
| `dialogs.branch.namePlaceholder` | `New branch name` | `새 브랜치 이름` |
| `dialogs.branch.checkout` | `Checkout branch` | `브랜치 체크아웃` |
| `dialogs.branch.create` | `Create` | `생성` |
| `dialogs.branch.creating` | `Creating branch…` | `브랜치 생성 중…` |
| `dialogs.branch.deleteTitle` | `Delete Branch` | `브랜치 삭제` |
| `dialogs.branch.delete` | `Delete` | `삭제` |
| `dialogs.branch.unmergedLost` | `1 unmerged commit on '{name}' will be lost. / {n} unmerged commits on '{name}' will be lost.` | `'{name}'에서 병합되지 않은 커밋 {n}개가 사라집니다.` |
| `dialogs.branch.noOtherHas` | `No other branch or tag has it. / No other branch or tag has them.` | `다른 브랜치나 태그에는 없는 커밋입니다.` |
| `dialogs.diff.noFile` | `No file to show.` | `표시할 파일이 없습니다.` |
| `dialogs.diff.unreadable` | `git could not read the diff.` | `git이 Diff를 읽지 못했습니다.` |
| `dialogs.diff.noFileTab` | `This tab has no file to show.` | `이 탭에는 표시할 파일이 없습니다.` |
| `dialogs.diff.workingTree` | `Working Tree` | `작업 트리` |
| `dialogs.diff.refresh` | `Refresh` | `새로고침` |
| `dialogs.diff.cantShow` | `Can't show this diff.` | `이 Diff를 표시할 수 없습니다.` |
| `dialogs.diff.binary` | `Binary file` | `바이너리 파일` |
| `dialogs.diff.identical` | `Contents are identical` | `내용이 동일합니다` |
| `dialogs.diff.renamedFrom` | `renamed from {from}` | `{from}에서 이름 변경됨` |
| `dialogs.diff.renamedOnly` | `Renamed only: contents are identical` | `이름만 바뀌었습니다. 내용은 동일합니다` |
| `dialogs.diff.empty` | `Empty file` | `빈 파일` |
| `dialogs.diff.cutLines` | `This diff is too large to show in full: it stops after {n} lines.` | `Diff가 너무 커서 전부 표시할 수 없습니다. {n}줄까지만 표시합니다.` |
| `dialogs.diff.cutChars` | `This diff is too large to show in full: it stops after {n} characters.` | `Diff가 너무 커서 전부 표시할 수 없습니다. {n}자까지만 표시합니다.` |
| `dialogs.diff.keepBeside` | `Keep Beside` | `옆에 두기` |
| `dialogs.diff.newTab` | `Open in New Tab` | `새 탭으로 열기` |
| `dialogs.diff.besideFailed` | `Can't keep the diff beside` | `Diff를 옆에 둘 수 없습니다` |
| `dialogs.diff.anchorGone` | `The pane that had the focus when the diff opened is closed. Open in New Tab still works.` | `Diff를 열 때 포커스가 있던 pane이 닫혔습니다. 새 탭으로는 열 수 있습니다.` |
| `dialogs.rollback.title` | `Rollback Changes` | `변경 내용 롤백` |
| `dialogs.rollback.run` | `Rollback` | `롤백` |
| `dialogs.rollback.running` | `Rolling back…` | `롤백 중…` |
| `dialogs.rollback.restoreLater` | `Rolled-back files can be brought back later with Restore Rolled-Back Changes…` | `롤백한 파일은 나중에 롤백된 변경 내용 복원…으로 되살릴 수 있습니다.` |
| `dialogs.rollback.changes` | `Changes` | `변경` |
| `dialogs.rollback.groupByDirectory` | `Group By: Directory` | `그룹화 기준: 디렉터리` |
| `dialogs.rollback.expandAll` | `Expand All` | `모두 펼치기` |
| `dialogs.rollback.collapseAll` | `Collapse All` | `모두 접기` |
| `dialogs.rollback.deleteAdded` | `Delete local copies of added files` | `추가된 파일의 로컬 복사본 삭제` |
| `dialogs.rollback.noChanges` | `No changes to roll back` | `롤백할 변경 사항 없음` |
| `dialogs.rollback.noFilesChecked` | `No files checked` | `선택한 파일 없음` |
| `dialogs.rollback.noRepository` | `No repository to roll back in.` | `롤백할 저장소가 없습니다.` |
| `dialogs.rollback.noFiles` | `No files to roll back.` | `롤백할 파일이 없습니다.` |
| `dialogs.rollback.countModified` | `{n} modified` | `{n}개 수정됨` |
| `dialogs.rollback.countAdded` | `{n} added` | `{n}개 추가됨` |
| `dialogs.rollback.countDeleted` | `{n} deleted` | `{n}개 삭제됨` |
| `dialogs.rollback.countConflict` | `{n} conflicting` | `{n}개 충돌` |
| `dialogs.rollback.skipOnDisk` | `something else is there on disk` | `디스크의 그 자리에 다른 것이 있습니다` |
| `dialogs.rollback.skipOnDiskNotPutBack` | `something else is there on disk; its index could not be put back as it was` | `디스크의 그 자리에 다른 것이 있습니다. 인덱스를 원래대로 되돌리지 못했습니다` |
| `dialogs.rollback.skipUnchecked` | `git failed before it could check it` | `git이 확인하기 전에 실패했습니다` |
| `dialogs.rollback.skipUncheckedNotPutBack` | `git failed before it could check it; its index could not be put back as it was` | `git이 확인하기 전에 실패했습니다. 인덱스를 원래대로 되돌리지 못했습니다` |
| `dialogs.rollback.skipFlagged` | `git is told not to watch this file (assume-unchanged or skip-worktree); clear that flag to roll it back` | `git이 이 파일을 보지 않도록 설정되어 있습니다(assume-unchanged 또는 skip-worktree). 롤백하려면 그 설정을 해제하세요` |
| `dialogs.rollback.skipFolder` | `a folder is there now` | `지금 그 자리에 폴더가 있습니다` |
| `dialogs.rollback.skipUntracked` | `a file git doesn't track is there` | `지금 그 자리에 git이 추적하지 않는 파일이 있습니다` |
| `dialogs.rollback.skipUntrackedAt` | `a file git doesn't track is there at {at}` | `지금 {at}에 git이 추적하지 않는 파일이 있습니다` |
| `dialogs.rollback.skipTrackedAt` | `a file git tracks is there at {at}` | `지금 {at}에 git이 추적하는 파일이 있습니다` |
| `dialogs.rollback.notRolledBack` | `Not rolled back, to keep what is there now:⏎{list}` | `지금 있는 것을 지키려고 롤백하지 않은 파일:⏎{list}` |
| `dialogs.rollback.failedNotRolledBack` | `{err}⏎Not rolled back, to keep what is there now:⏎{list}` | `{err}⏎지금 있는 것을 지키려고 롤백하지 않은 파일:⏎{list}` |
| `dialogs.rollback.indexLost` | `The index could not be put back as it was for:⏎{paths}⏎{err}` | `다음 파일의 인덱스를 원래대로 되돌리지 못했습니다:⏎{paths}⏎{err}` |
| `dialogs.rollback.failedIndexLost` | `{gitErr}⏎The index could not be put back as it was for:⏎{paths}⏎{err}` | `{gitErr}⏎다음 파일의 인덱스를 원래대로 되돌리지 못했습니다:⏎{paths}⏎{err}` |

`messages-restore.js`

| key | English | Korean |
|---|---|---|
| `restore.button` | `Restore Rolled-Back Changes…` | `롤백된 변경 내용 복원…` |
| `restore.title` | `Restore Rolled-Back Changes` | `롤백된 변경 내용 복원` |
| `restore.none` | `Nothing has been rolled back in this repository.` | `이 저장소에서 롤백한 적이 없습니다.` |
| `restore.files` | `1 file / {n} files` | `{n}개 파일` |
| `restore.close` | `Close` | `닫기` |
| `restore.run` | `Restore` | `복원` |
| `restore.running` | `Restoring…` | `복원 중…` |
| `restore.hint` | `Files changed since the rollback are left as they are.` | `롤백한 뒤에 바뀐 파일은 그대로 둡니다.` |
| `restore.noFiles` | `No files checked` | `선택한 파일 없음` |
| `restore.restored` | `Restored 1 file. / Restored {n} files.` | `{n}개 파일을 복원했습니다.` |
| `restore.notAll` | `Restored 1 file. Not restored, to keep what is there now:⏎{list} / Restored {n} files. Not restored, to keep what is there now:⏎{list}` | `{n}개 파일을 복원했습니다. 지금 있는 것을 지키려고 복원하지 않은 파일:⏎{list}` |
| `restore.rolledBack` | `Rolled back 1 file. / Rolled back {n} files.` | `{n}개 파일을 롤백했습니다.` |
| `restore.open` | `Restore…` | `복원…` |
| `restore.noSnapshot` | `No rollback to restore from.` | `복원할 롤백 기록이 없습니다.` |
| `restore.notRecorded` | `Nothing was rolled back: the rollback couldn't be recorded first.⏎{err}` | `롤백을 먼저 기록하지 못해 아무것도 롤백하지 않았습니다.⏎{err}` |
| `restore.recordChanged` | `The recorded files changed while they were being recorded ({path}); another rollback may be running on this repository. Try again.` | `기록하는 동안 기록할 파일이 바뀌었습니다({path}). 이 저장소에서 다른 롤백이 실행 중일 수 있습니다. 다시 시도하세요.` |
| `restore.noCopy` | `This copy of git-tools has no id to name its scratch index with.` | `이 git-tools 사본에는 임시 인덱스의 이름에 쓸 식별자가 없습니다.` |
| `restore.skipNotIn` | `it isn't in this rollback` | `이 롤백에 없는 파일입니다` |
| `restore.skipFlagged` | `git is told not to watch this file (assume-unchanged or skip-worktree); clear that flag to restore it` | `git이 이 파일을 보지 않도록 설정되어 있습니다(assume-unchanged 또는 skip-worktree). 복원하려면 그 설정을 해제하세요` |
| `restore.skipHeadMoved` | `HEAD has another version of it now` | `지금 HEAD에 다른 버전이 있습니다` |
| `restore.skipChanged` | `it was changed after the rollback` | `롤백한 뒤에 변경되었습니다` |
| `restore.skipTracked` | `git tracks a file at this path now` | `지금 git이 이 경로의 파일을 추적합니다` |
| `restore.skipTaken` | `something is there on disk now` | `지금 디스크의 그 자리에 다른 것이 있습니다` |
| `restore.skipBroken` | `git failed while writing it: it is neither as HEAD has it nor as it was before the rollback` | `쓰는 도중 git이 실패했습니다. 지금은 HEAD의 내용도, 롤백하기 전의 내용도 아닙니다` |
| `restore.failedNotAll` | `{err}⏎Not restored, to keep what is there now:⏎{list}` | `{err}⏎지금 있는 것을 지키려고 복원하지 않은 파일:⏎{list}` |
| `restore.notRestored` | `Not restored, to keep what is there now:⏎{list}` | `지금 있는 것을 지키려고 복원하지 않은 파일:⏎{list}` |
| `restore.stagingNotAll` | `Restored 1 file. Restored without their staging:⏎{staged} / Restored {n} files. Restored without their staging:⏎{staged}` | `{n}개 파일을 복원했습니다. 스테이징은 복원하지 않은 파일:⏎{staged}` |
| `restore.notAllStaging` | `Restored 1 file. Not restored, to keep what is there now:⏎{list}⏎Restored without their staging:⏎{staged} / Restored {n} files. Not restored, to keep what is there now:⏎{list}⏎Restored without their staging:⏎{staged}` | `{n}개 파일을 복원했습니다. 지금 있는 것을 지키려고 복원하지 않은 파일:⏎{list}⏎스테이징은 복원하지 않은 파일:⏎{staged}` |
| `restore.stagingChanged` | `something else is staged for it now` | `지금 다른 내용이 스테이징되어 있습니다` |
| `restore.stagingConflict` | `it was in a conflict, and a conflict can't be brought back` | `충돌 중이던 파일이라 충돌 상태는 복원하지 못합니다` |
| `restore.stagingFailed` | `git failed before staging it` | `스테이징하기 전에 git이 실패했습니다` |
| `restore.stagingSilent` | `git failed while staging, without a message.` | `스테이징하던 중 git이 아무 메시지 없이 실패했습니다.` |
| `restore.stagingNotAllFailed` | `Restored 1 file. Restored without their staging:⏎{staged}⏎{err} / Restored {n} files. Restored without their staging:⏎{staged}⏎{err}` | `{n}개 파일을 복원했습니다. 스테이징은 복원하지 않은 파일:⏎{staged}⏎{err}` |
| `restore.notAllStagingFailed` | `Restored 1 file. Not restored, to keep what is there now:⏎{list}⏎Restored without their staging:⏎{staged}⏎{err} / Restored {n} files. Not restored, to keep what is there now:⏎{list}⏎Restored without their staging:⏎{staged}⏎{err}` | `{n}개 파일을 복원했습니다. 지금 있는 것을 지키려고 복원하지 않은 파일:⏎{list}⏎스테이징은 복원하지 않은 파일:⏎{staged}⏎{err}` |

`messages-files.js`

| key | English | Korean |
|---|---|---|
| `files.title` | `Files` | `파일` |
| `files.noFolder` | `No folder` | `폴더 없음` |
| `files.empty` | `No files` | `파일 없음` |
| `files.denied` | `{folder} can't be read: no permission.` | `{folder} 폴더를 읽을 권한이 없습니다.` |
| `files.limited` | `File list limited to {perFolder} entries per folder and {total} total` | `파일 목록은 폴더당 {perFolder}개, 전체 {total}개까지만 보입니다` |
| `files.loadingFile` | `Loading file…` | `파일 로드 중…` |
| `files.mark.modified` | `Modified` | `수정됨` |
| `files.mark.added` | `Added` | `추가됨` |
| `files.mark.deleted` | `Deleted` | `삭제됨` |
| `files.mark.conflict` | `Conflict` | `충돌` |
| `files.mark.ignored` | `Ignored` | `무시됨` |
| `files.changedInside` | `Changed files inside` | `안에 바뀐 파일이 있음` |
| `files.search` | `Search files` | `파일 검색` |
| `files.noMatches` | `No matching files` | `일치하는 파일 없음` |
| `files.moreMatches` | `Showing the first {n} matches` | `일치하는 파일 중 처음 {n}개만 보입니다` |
| `files.searchLimited` | `Searched only the first {n} files in this folder` | `이 폴더의 처음 {n}개 파일에서만 찾았습니다` |
| `files.showDiff` | `Show Diff` | `Diff 표시` |
| `files.copyPath` | `Copy Path` | `경로 복사` |
| `files.copyRelativePath` | `Copy Relative Path` | `상대 경로 복사` |
| `files.revealInFinder` | `Reveal in Finder` | `Finder에서 보기` |
| `files.revealFailed` | `Finder could not show this file.` | `Finder에서 이 파일을 보이지 못했습니다.` |
| `files.openBeside` | `Open Beside` | `옆에 열기` |
| `files.openInNewTab` | `Open in New Tab` | `새 탭으로 열기` |
| `files.besideNone` | `No pane has the focus to open the file beside. Open in New Tab still works.` | `파일을 옆에 열 pane에 포커스가 없습니다. 새 탭으로는 열 수 있습니다.` |
| `files.popup.readOnly` | `Read only` | `읽기 전용` |
| `files.popup.besideFailed` | `Can't keep the file beside` | `파일을 옆에 둘 수 없습니다` |
| `files.popup.anchorGone` | `The pane that had the focus when the file opened is closed. Open in New Tab still works.` | `파일을 열 때 포커스가 있던 pane이 닫혔습니다. 새 탭으로는 열 수 있습니다.` |
| `files.read.gone` | `This file is no longer available` | `이 파일을 더 이상 열 수 없습니다` |
| `files.read.binary` | `Binary file · no text to show` | `이진 파일 · 보여 줄 텍스트 없음` |
| `files.read.tooLarge` | `This file is over 1 MiB and can't be opened` | `1 MiB가 넘는 파일이라 열 수 없습니다` |
| `files.read.unreadable` | `This file can't be read` | `이 파일을 읽을 수 없습니다` |
| `files.read.cutLines` | `Showing the first {n} lines of this file` | `이 파일의 처음 {n}줄만 보입니다` |
| `files.read.cutChars` | `Showing the first {n} characters of this file` | `이 파일의 처음 {n}자만 보입니다` |
| `files.edit.save` | `Save` | `저장` |
| `files.edit.saveTip` | `Save ({key})` (`⌘S` on macOS, `Ctrl+S` elsewhere) | `저장({key})` |
| `files.edit.unsaved` | `Unsaved` | `저장 안 됨` |
| `files.edit.unread` | `Can't read the file on disk` | `디스크의 파일을 읽을 수 없음` |
| `files.edit.unreadLarge` | `The file on disk is over 1 MiB` | `디스크의 파일이 1 MiB를 넘음` |
| `files.edit.gone` | `Deleted on disk` | `디스크에서 삭제됨` |
| `files.edit.changed` | `The file changed on disk. Overwrite it with your edits, or reload it from disk and drop them.` | `디스크의 파일이 바뀌었습니다. 편집한 내용으로 덮어쓰거나, 편집을 버리고 디스크에서 다시 읽으세요.` |
| `files.edit.deleted` | `The file was deleted on disk. Your edits are kept.` | `디스크에서 파일이 삭제되었습니다. 편집한 내용은 남아 있습니다.` |
| `files.edit.overwrite` | `Overwrite` | `덮어쓰기` |
| `files.edit.reload` | `Reload from Disk` | `디스크에서 다시 읽기` |
| `files.edit.saveAgain` | `Save Again` | `다시 저장` |
| `files.edit.lock.notUtf8` | `Read only · not UTF-8 text` | `읽기 전용 · UTF-8 텍스트가 아님` |
| `files.edit.lock.tooLong` | `Read only · over {n} characters` | `읽기 전용 · {n}자 초과` |
| `files.edit.lock.window` | `Read only · another machine's files can't be saved from a Windows window` | `읽기 전용 · Windows 창에서는 다른 머신의 파일을 저장할 수 없음` |
| `files.edit.lock.machine` | `Read only · this machine's files can't be saved` | `읽기 전용 · 이 머신의 파일은 저장할 수 없음` |
| `files.edit.failure.permission` | `Not saved: no permission to write this file. Your edits are kept.` | `저장하지 못했습니다: 이 파일에 쓸 권한이 없습니다. 편집한 내용은 남아 있습니다.` |
| `files.edit.failure.unreadable` | `Not saved: the file there can't be read. Your edits are kept.` | `저장하지 못했습니다: 그곳의 파일을 읽을 수 없습니다. 편집한 내용은 남아 있습니다.` |
| `files.edit.failure.large` | `Not saved: over 1 MiB. Your edits are kept.` | `저장하지 못했습니다: 1 MiB가 넘습니다. 편집한 내용은 남아 있습니다.` |
| `files.edit.failure.machine` | `Not saved: this machine's files can't be saved. Your edits are kept.` | `저장하지 못했습니다: 이 머신의 파일은 저장할 수 없습니다. 편집한 내용은 남아 있습니다.` |
| `files.edit.failure.unreachable` | `Not saved: the machine is out of reach. Your edits are kept.` | `저장하지 못했습니다: 머신에 연결할 수 없습니다. 편집한 내용은 남아 있습니다.` |
| `files.edit.failure.other` | `Not saved. Your edits are kept.` | `저장하지 못했습니다. 편집한 내용은 남아 있습니다.` |

### Programs, network and files outside the mod folder

- **Programs the mod runs**, through `exec`, on the space's machine when it has one:
  `git`, and `env` when a call sets a variable (`env GIT_TERMINAL_PROMPT=0 git …` for
  push and fetch, `env LC_ALL=C git rev-parse …` for the read that finds the repository a
  folder is in, so a computer set to another language still says `not a git repository`). git subcommands: `rev-parse`, `status`, `add --intent-to-add`,
  `commit`, `rm`, `log`, `for-each-ref`, `checkout`, `restore --staged`,
  `checkout-index` (never `--force`), `update-index` (`--force-remove`, `--cacheinfo`,
  `--unresolve`), `diff-files`, `hash-object` (without `-w`),
  `ls-tree`, `ls-files`, `diff` (also `--no-index` against `/dev/null`), `diff-tree`,
  `rev-list`, `show`, `show-ref`, `symbolic-ref`, `config --get` (reads only; also
  `config --local --type=bool --get gittools.scripted`), `remote`, `check-ref-format`,
  `branch`, `fetch`, `push`; for Rollback snapshots and Restore also `read-tree`,
  `update-index --add --remove`, `--add --cacheinfo` and `-q --refresh`, `write-tree`,
  `checkout-index` and `diff-files` (these five only on the temporary index
  `GIT_INDEX_FILE`), `ls-files -o`,
  `commit-tree --no-gpg-sign`, `update-ref --create-reflog refs/git-tools/rollback`,
  `restore -q --worktree --source=<snapshot>`, `log -g`, `rev-list --parents`; for a
  deleted branch's Restore `update-ref refs/heads/<name> <hash> ""` and
  `config -- branch.<name>.remote|merge <value>`; for a snapshot's staging
  `ls-files -s` and `diff-files --raw` (on the real index), and for putting it back
  `cat-file commit`, `ls-tree` and, on the real index, `update-index --force-remove`,
  `--add --cacheinfo` and `add -N -f`; for deleted-branch records
  `for-each-ref --format=%(refname)%00%(worktreepath)`, `merge-base --is-ancestor`, `rev-list --first-parent --max-parents=0`,
  `update-ref --create-reflog refs/git-tools/deleted-branches`, `commit-tree` (the
  step-aside commit) and `log -g` on that ref; for the Last commit group
  `rev-parse -q --verify HEAD^{commit}`; for the Files panel
  `rev-parse --show-toplevel --show-prefix`,
  `status --porcelain=v2 -z --no-renames --ignored=matching --untracked-files=normal`
  and `ls-files -z --cached`, `--others --exclude-standard` and `--deleted`, with
  `config -z -f .gitmodules --get-regexp` and `ls-files -z --stage` on the paths it
  names (submodules); for the User popup
  `log --use-mailmap --format=%aN%x00%aE`. Every read carries `--no-optional-locks -c core.fsmonitor=false -c diff.autoRefreshIndex=false -c log.showSignature=false`
  (the last so a signed commit's verification lines never lead what `log` or `show` prints);
  the snapshot's commits and reflog and the step-aside commit carry
  `-c user.name=git-tools -c user.email=git-tools@localhost`,
  and Restore's one comparison with HEAD `-c diff.autoRefreshIndex=true`.
- **For the Files panel**, on the space's machine: `sh -c` with a short script that lists
  one folder (stopping one past the limit; a folder it may not list or enter is answered
  with its own exit code) and one that walks a folder outside a
  repository for the search (stopping past 20,000 files). For a folder on a Windows
  computer, `powershell -NoProfile -Command` with `Get-ChildItem` instead (also when a
  space's machine has no `sh`). Reveal in Finder runs `open -R <path>` on this computer.
- **For the File tab**, on a space's machine only: `sh -c 'exit 0'` once (whether `sh`
  starts there), and before each save `sh -c 'test -e "$1" && ! test -w "$1"'` on the
  file. On this computer: `sh -c` making `git-tools/remote-saves` in the app home
  (`umask 077`, `chmod 700`, older copies than 10 minutes deleted), then
  `sh -c 'exec hc file write --on <machine> <path> < <copy>'` (`hc` from the PATH, else
  `~/.local/bin/hc`) and `rm -f <copy>`. A file on this computer is written with
  `writeTextFile` alone.
- **For Apply Patch's `~` path**, once per dialog: `printenv HOME` on the space's machine
  when it has one, Herdr's `home()` on this computer.
- **To read the system language**, on the computer the window is on (never a space's
  machine): `defaults read -g AppleLanguages` on macOS, and on Linux
  `sh -c 'printf "%s\n%s\n%s\n" "$LC_ALL" "$LC_MESSAGES" "$LANG"'`, and on Windows
  `powershell -NoProfile -Command "(Get-UICulture).Name"`. Once per screen when
  it opens, and again after 1, 3 and 10 seconds while the answer isn't known; 5 s
  timeout.
  Branch and remote names go after `--end-of-options` (or as full `refs/heads/…` names),
  so a branch called `-f` or a remote called `--force` stays a name.
- **git 2.37 or later** (`--since-as-filter` for the Date filter; `--end-of-options`
  needs 2.24). With an older git on a space's machine, the Date filter fails with git's
  error and branch and push actions fail too.
- **For the git operations**, also: `merge`, `rebase` (and `rebase -i` with
  `GIT_SEQUENCE_EDITOR` writing git-tools' todo list and, beside it, the file its `exec`
  lines load their messages and paths from), `cherry-pick` (also `--no-commit`
  on a scratch index `<git dir>/git-tools-changes-index`), `revert`, `pull`, `stash`
  (`push`, `list`, `apply`, `pop`, `drop`, `clear`, `branch`), `reset` (`--soft`,
  `--mixed`, `--hard`, `--keep`), `tag`, `branch -m`, `branch --set-upstream-to`,
  `remote rename|set-url|remove`, `worktree add`, `cherry`, `diff --output`, `restore
  --pathspec-from-file` (inside the rebase's `exec` lines), `update-index --unresolve`
  and `checkout -m`, `config
  --get-all|--add|--unset-all|--fixed-value --unset` on `gittools.*` keys, and
  `git grep --no-index` to read the operation's state files; `remote add --end-of-options
  <name> <url>`; for patches `apply --check`, `apply` and `apply --3way` (with `--include`
  per checked path) and `ls-files -u -z`, and for Create Patch `read-tree`, `update-index
  --add --remove`, `write-tree` on the temporary index `<git dir>/git-tools-patch-index`
  (emptied after) and `commit-tree --no-gpg-sign` with the same `user.name`/`user.email`
  as the snapshots. `merge`, `rebase`, `pull` and Update Project's merge or rebase carry
  `--no-autostash`; every commit with a message carries `--cleanup=whitespace` (a rebase's
  continue `-c commit.cleanup=whitespace`). Continuing and rewriting run
  with `GIT_EDITOR=true`. Saving a merge result on another machine runs `sh` there with
  `mktemp`, `cp -p`, `printf … >>` and `mv`.
- **Network**: `git fetch --all --prune` (every remote; Fetch buttons and
  `log-fetch`/`branches-fetch`), `git fetch --prune <remote>` (Update Project and Reset to
  the Remote Branch: only the current branch's tracked remote, none when it tracks a local
  branch), `git fetch <remote>` (Pull, Update,
  Checkout and Update, an edited remote with Fetch from the remote), `git pull`, and `git
  push` (Push and Force Push,
  `--force-with-lease=refs/heads/<target>:<last seen hash>` for Force Push,
  `--set-upstream` when the branch has none, `<hash>:refs/heads/<target>` for Push All up
  to Here, `refs/tags/<tag>:refs/tags/<tag>` for Push Tag). All run with
  `GIT_TERMINAL_PROMPT=0`. Nothing else reaches the network; a bare `--force`, `-f` or
  `+refspec` is never passed.
- **Writes to repositories**: only through the buttons and menu items above (commit,
  rollback, restore, checkout, branch create, delete and restore, fetch, push, and the git
  operations). `reset --hard` runs only for a Hard reset and Reset to the Remote Branch,
  and `checkout --force` only for Force Checkout, each after recording the local changes
  under `refs/git-tools/rollback` (`Reset: N files`, `Checkout: N files`); without the
  record it doesn't run, and `checkout --force` doesn't run either while it would write
  over an untracked file. The repository's local config gets `gittools.favorite`,
  `gittools.unfavorite` and `gittools.smart-stash`. Each Rollback adds a
  snapshot commit (and, with a commit, its staging commit) and a reflog entry under
  `refs/git-tools/rollback`; each Delete adds a `deleted …` and a `parked` entry (and,
  when the branch is on the ref's commit, a step-aside commit) under
  `refs/git-tools/deleted-branches`. Each Rollback leaves the
  emptied file `<git dir>/git-tools-rollback-index-<copy>` (65 bytes in a SHA-1
  repository, 89 in a SHA-256 one) in the git folder, one for each Commit panel copy that
  rolled back or restored there, and one for the app's id once a compare tab's Get or
  Get from Revision ran there. A history edit writes `rebase-merge/gittools-vars` in
  the git folder while its rebase runs or is stopped (the new messages and the picked
  paths, as shell assignments); git removes it with that folder when the rebase ends.
  Restore
  writes working-tree files and the index entries of the paths it restored. git config
  is written only by a deleted branch's Restore, putting back that branch's
  `branch.<name>.remote` and `.merge`. The Files panel writes nothing.
- **Outside the mod folder**: the clipboard (Copy Revision Number, Copy Path, Copy
  Relative Path, Create Patch to the clipboard), eight keys of the app
  home's `shared.json` (through `setShared`): `git-tools.bus` (the last 8 events),
  `git-tools.copy` (the app's scratch index id, `appCopyId`), `git-tools.file-popup-closed` (the
  last File popup that closed: its overlay id, whether Esc closed it, when), `git-tools.lock` (`{}` when nothing writes), `git-tools.lang` (`"en"` or `"ko"`),
  `git-tools.menu-rows` (the open menu's settled rows), `git-tools.menus` (the open menus' count) and `git-tools.tabs` (the git-tools tabs'
  panes and repositories; a closed pane's entry stays until the next write), `localStorage`, and the app home's `git-tools/` folder:
  `console.jsonl` (at most 512 KiB), `settings.json`, and a `git-tools-result.XXXXXXXX`
  file (mode 0600) while a merge result is saved or a clipboard patch is applied, removed
  after. Installed under another name, the mod writes that name in place of `git-tools` in
  those keys but `git-tools.lock` and `git-tools.tabs`, posts repository changes on
  `git-tools.bus` too, and keeps its files in `git-tools/installed-as/<name>/` (`mod-name.js`). Create Patch to a file writes where the person says, on the space's machine. The
  mod reads the clipboard only for Apply Patch from Clipboard.
  Besides its own files in the app home (`console.jsonl` and `settings.json`), the mod
  reads a file directly only for the File popup's file, the File tab's file, the
  Conflicts dialog's working-tree file and Apply Patch's patch file
  (`readTextFile`, up to 1 MiB), and writes one only for the File tab's save (with
  `writeTextFile` on this computer, through `hc` on another machine); `watchFolder` watches the repository root and its git
  folder, and the Files panel's folder.
- **`install.mjs`** runs `herdr-app status`, `herdr-app check`,
  `herdr-app do layout.clone` (first time) and `herdr-app do layout.switch`, and writes in
  the app home: `mods/git-tools/` (only the files that differ, and it deletes the `.js` and
  `.mjs` files there the repository no longer has), `layouts/git-tools.json`, and
  `keys.json` (only added to). Each file is written whole to a temporary file next to it
  and renamed over it.

## Watch out

**Scrolling and long lists**

- `overflow_y_scrollbar()` wraps its element. Given only `max_h(...)`, the area inside
  the wrapper grows with its content, the wrapper clips it, and the wheel finds nothing
  to scroll (no bar shows either). This cut the Branch popup off at 280px and git's
  errors at 108px. A list gets a height in px (the Branch popup: rows × 26, at most
  260) and a text that should grow up to a limit uses `scrollText` in `ui.js`: a plain
  `max_h(...).overflow_y_scroll()` with `Scrollbar.vertical(id)` laid over it.
- The Branch popup draws only the rows in view (`WindowedList`): a repository can have
  thousands of branches, and every render would build them all.
- Herdr stops a render that runs past about 50 ms and leaves the last frame under a strip
  `This view could not be re-rendered; showing the last version that worked / interrupted`
  (`herdr-app check` on herdr-app 0.1.15: 45 ms passes, 55 ms is stopped). Mods run in
  QuickJS, where making 30,000 small objects alone takes about 90 ms. So a render's work
  must follow the rows in view, never the size of the repository: the Branch tree's rows
  are made when what they show changes (a read, the filter, a fold, a favorite, a
  setting; a timer when the language changes), never in `render`, and a tag's row only
  when it is drawn (`branch-order.js` `treeRows`). `readTags` reads names alone, one split
  of git's output. The VCS widget popup keeps its rows until the answer, the search text,
  a fold or the language changes, and a folded group only counts. Measured in QuickJS on
  a repository with 32,056 refs (30,300 tags, 1,557 remote branches): every row as an
  object, tags included, 155–183 ms; without the tag rows 25–44 ms; the 30 rows in view
  under 1 ms. Tags as `{ name, hash }` objects 105 ms, names alone 2–4 ms.
- A preview stands in only until its own full read lands: `LogList.awaited` holds that
  turn and the full read clears it. The `loading` flag can't say this, since reading
  the next batch sets it again, and a late preview would then replace the full rows
  under a batch counted from them. No node test covers the order of answers (the list
  is a screen): change `preview`, `fetch` and `reload` together.
- The preview read of the Commit list (`readLog` with `tags: false`) is only for the
  first look. It lacks the commits that only tags reach, so nothing is counted or read on
  from it (`--skip` on the full list would land elsewhere), and an empty preview shows
  nothing: the full read decides between `No commits yet` and commits that hang on tags.
  Measured on a repository with 29,686 tags: 1,078 ms in full, 142 ms without tags.
- git writes `# branch.head (detached)` for a detached HEAD and for a branch someone
  named `(detached)`: on that one branch the warning shows too.

**Copies and who owns the work**

- Every place the mod shows (panel, dialog, popup, tab) is a separate copy with its own
  `View` instance. Whether copies share the mod's modules depends on the Herdr build:
  0.1.15's app home `AGENTS.md` says module code runs once and is shared by copies
  (observed: a Commit panel and a Log panel reported the same module), while 0.1.13
  gave each copy its own modules (a `Map` at module level in `ui.js` was empty in the
  popup). So module level holds only constants and pure functions, and anything a copy
  owns lives on its instance: one copy's state at module level is either missing in
  the other copies (separate modules) or trampled by them (shared). Nothing is handed
  between copies through module variables or `globalThis`.
- Never hand a promise or callback to another copy. Whatever the receiving code starts
  then (an `exec`, `cx.spawn`, a timer) belongs to the copy whose call it runs in, and
  when that copy closes the work is dropped, neither resolved nor rejected. A dialog
  that told a panel "changed" and closed left the panel's read hanging with its
  `loading` flag on, and every read after it blocked; a popup menu's pick never ran.
  Hence the `shared` bus: each copy takes events in its own render, in its own timer.
  `{ owner: <another view> }` is refused by the platform.
- The bus's per-copy bookkeeping (handled number, queue, waiting `next()`, stopped,
  scheduled pump, open menus, answered keys) is `bus.js` `makeCopy`, made once per copy
  in `main.js` `init`. With it at module level and modules shared, the 1×1 popup that
  `cmd-k` opens closing itself stopped every copy's pump, and a menu's answer could
  settle in whichever copy pumped first. `openMenu` therefore takes the opening copy's
  `bus`, and a pick settles in that copy's own timer.
- Every event costs one write of `shared.json` and one re-render of the whole window,
  so events go out only after git writes or a person's own action and carry nothing
  large.
- `close(cx)` gets 250 ms, and isn't called when a copy crashes or is killed. `main.js`
  releases the copy's locks first, synchronously, before the screen's own `close`.
- Herdr's Esc is its `overlay.close` action, bound to escape over an overlay. It comes
  before any `on_key_down` and closes the top dialog or popup: a key handler can't stop it,
  only an element holding the keyboard that answers the action (`on_action`). git-tools
  answers it only while an inner menu, card or question is open (`takeEscape` in `ui.js`),
  so Esc on a dialog itself still closes it, even while it waits. git goes on, but nothing
  after the closed copy's current `await` runs: no `changed`, no error shown, no lock
  released. Hence a dialog only asks (`askOwner`) and the panel copy that opened it runs
  the write. A panel copy lives long, so its locks rarely go without being released.

**The write lock**

- It only keeps git-tools from *starting* a second write on a repository. It isn't git's
  own lock: git (`index.lock`) still refuses on its own, and a terminal's `git` in the
  same repository isn't held up. git's refusal then shows as git's words in the error
  strip.
- A copy that goes without `close` (a crash) leaves its record. It stops beating, and 15 s
  after the last beat the record counts as dead and anyone may write. The buttons come
  back on at the next redraw after that (a 10 s check, a click), not exactly at 15 s.
  Between those, git's own lock is what stops a clash.
- A copy that was stalled for longer than 15 s has lost its record: `beat()` doesn't
  revive a dead one.
- A record whose beat lies more than 15 s in the future (the clock was set back) counts
  as dead too, so it can't hold a repository for that long. The holder's own next beat
  writes the time again however far ahead its record lies, so a live holder keeps the
  repository. Between the clock going back by more than 15 s and that beat (up to 5 s),
  another screen can start a write there; git's own lock still refuses one that
  overlaps.
- Every take, release and beat writes `shared.json` and redraws every copy. Beats happen
  only while a write runs longer than 5 s, so a quiet window writes nothing.
- Records are keyed by machine and root as JSON (`[on, root]`): the same folder on two
  machines is two repositories.

**Rendering**

- Inside `render`, `cx.notify()` throws and `cx.spawn` runs its function's first part
  during the render. Anything a render starts goes through `cx.timer.after`.
- A field with the same name as a method hides the method (the Commit panel's checked
  set is `picked` because `included()` is what the form calls).
- `herdr-app check` renders the mod with no props: it loads the files and draws the
  "no screen" fallback. A screen's own render errors only show in `herdr-app status` once
  it is on screen.
- `herdr-app check` writes `gpui-kit.d.ts` and `jsconfig.json` into the folder it checks;
  `.gitignore` leaves them out.
- `herdr-app shot` returns the last frame drawn. With the screen locked or the display
  asleep it is an old picture. Compare two shots before trusting one.
- `v_virtual_list` can't hold handlers inside a row, so every list of rows is a
  `WindowedList`. The commit message is the exception: its lines wrap, so their heights
  are known only once drawn, and it is `gpui-kit`'s `list` (no handlers needed). Its
  scroll position belongs to its id, so the id carries the commit's hash and the item
  count.
- The app runtime's `toLocaleString` doesn't group digits; the Diff tab and the Push
  dialog write `5,000` and `1,000+` themselves.
- A `WindowedList` thumb drag ends at a release inside the list or at the next press
  anywhere: a move event doesn't say whether the button is still down, and a release
  outside the list never arrives.
- The graph part's width is the widest row *in view*, so it changes while scrolling up
  and down; the sideways position is kept and clamped to what the rows in view need.
  There is no text measuring in a mod: label widths are estimated at 6.5px a character
  (above the font's average), so a label counted as fitting does fit.
- An `agent-desktop` sideways wheel (line steps) doesn't reach Herdr as a sideways
  scroll (the Diff tab's doesn't either); pixel scroll events do.

**Commands and scripts**

- A `git-tools.<command>` reaches every shown copy at once and can't say which one it
  means. So: the commit commands only act in a copy opened with `props.folder` (never the
  side panel that follows the person's work), the push commands only for a repository
  with `gittools.scripted` set to true, and no command runs a rollback. The Branch tree,
  Commit details and branch dialog commands that change the repository
  (`branches-checkout`, `branches-delete`, `details-checkout-revision`, `log-fetch`,
  `branches-fetch`, `branch-new-create`, `branch-new-name:`, `branch-delete-confirm`)
  act in a Log tab
  opened with `props.folder` (and the dialogs it opened) or for a repository with
  `gittools.scripted`. The Log panel asks `scriptedRepo` when the command arrives, since
  it may have moved to another repository since its last read.
- Write commands also respect the write lock: a scripted `branches-checkout` while a
  commit runs does nothing, like the button.
- A Log panel command that writes, or opens a dialog that writes (`log-fetch`,
  `branches-fetch`, `branches-checkout`, `branches-delete`, `branches-new`,
  `branches-new-from`, `details-checkout-revision`, `details-new-branch`), does what its
  menu item does after a move: nothing until the panel's search answers. It is checked when
  it arrives and again when it runs, so one that arrived before the search answered does
  nothing even if the search answers while the panel reads whether the repository takes
  scripts. `log-restore-branch` goes to the repository the branch was deleted from.
- A hidden copy gets no commands. `cmd-k` therefore can't be a mod command: no single
  app command selects a stack child and shows its hidden parent
  (`layout.show {id: "changes"}` answers ok and changes nothing while `panel` is hidden),
  so the key runs `mod.open:git-tools`, a 1×1 popup that does `layout.select` +
  `layout.show`, posts `{ type: "commit-focus", space }` and closes in `init`. The mod
  isn't focusable, so the panel gets no keys from Herdr: the Commit panel of the window
  showing `space` focuses its list when it takes the event in its own timer, after the
  popup has closed. Commit in the VCS widget and the VCS Operations popup, and Fixup… /
  Squash Into…, open the panel the same way (`ui.js` `openCommitPanel`).
- In a command name the text after `:` arrives as typed (`branches-filter:<text>`).
- `overlay.close` closes the topmost overlay, toasts included. Saving any file of the mod
  (and so an `install.mjs` that changes one) restarts every copy: open dialogs close and
  what screens held (checks, a typed message, filters) starts over.
- Each of those reloads ties up about 23 MB of the JS heap all mods share (256 MB) until
  Herdr is restarted, with the panels on a big repository: the old module code and what
  the old copies held stay, and a reload doesn't call their `close`. Files written in one
  burst are one reload. After about ten, every mod's view shows `This view could not be
  re-rendered … Null"null"`, and `herdr-app status` doesn't list it. While working on the
  mod, restart Herdr now and then.
- The app's JS engine frees no reference cycles: garbage that points at itself stays until
  Herdr is restarted, with all it holds. So code that runs again and again makes none.
  Recursion is a function of the module that is handed what it needs (`tree.js`
  `walkRows`, `branch-order.js` `levelRows`, `files-tree.js` `walkOpen`, `view-vcs-ops.js`
  `openGroup`), never a closure that calls itself: that one keeps every row it made (with
  the Commit panel up, one pull that changed 9,000 files left 20 MB). `git.js`'s runner has
  no `read` that closes over the runner, and its clock holds nothing of an answer (a call
  takes its ring back once git answers): raced against the answer with `Promise.race`, the
  clock kept each answer until it rang.
- Herdr takes at most 1,024 unfinished host tasks for every mod together: past that,
  `cx.sleep`, `cx.timer.after`, `exec` and `cx.spawn` throw at once ("… exceeded the
  per-runtime outstanding host task limit of 1024"), and a pending `watchFolder` call
  counts too. So each copy's git calls share one timer (`clock.js`; a timer, since a
  cancelled one gives its place back and a `cx.sleep` can't be cancelled), a folder's watch
  is cancelled when the screen leaves the folder (`folder-watch.js`), the panels read a folder
  only once they have stayed on it 500 ms (`later.js` `dwell`), and what a screen set for a
  timer or a task (a move to take up, `loading`, a write lock, the bus's pump) goes back when
  Herdr refuses it, so the next render tries again instead of the screen staying stuck.
- A closed screen stays as well (it and its handlers point at each other), so a closing
  copy empties it: `main.js` `close` calls `letGo(screen)` after the screen's own `close`,
  then drops its props. `letGo` empties a plain object one level deep and keeps objects of a
  class, so a screen that holds big values deeper lets them go in its own `close` and keeps
  nothing a read brings after it: the VCS popup its `made.heads`, Merge Revisions its
  `file.state`, Create Patch and Apply Patch their `CheckedFiles`.
  Closing a Log tab on a big repository gives back about 7 of its 11 MB. node frees
  cycles, so neither rule shows in a node test: measure in QuickJS.
- `herdr-app status` lists overlays by mod name only.

**Its installed name**

- A string the mod gives Herdr as its own name or path is built from `mod-name.js`
  (`MOD`, `ASSETS`, `APP_FOLDER`, `sharedKey`, `commonKey`), never written out: under
  another name a literal `"git-tools"` opens the other installed copy's dialogs and menus
  (or none, once that copy is gone), and the Git panel's tab line, which looks for its
  children by `content.mod`, comes up empty. `mod-name.test.mjs` fails on such a string,
  and loads copies of the mod named `git-tools` and `git-tools-2` side by side, `ui.js`
  on a stand-in for the app's modules.
- What every installed copy shares goes through `commonKey`, never `sharedKey`: with a
  lock of its own, a copy under another name writes to a repository the other is writing
  to; with a tab record of its own, its panels take the space's folder while the other's
  Diff tab has the focus; with changes on its own bus only, the other's comparison tabs
  miss its commits.
- The name is that of the folder the files really are in: a `mods/git-tools` that links to
  `~/dotfiles/herdr-git` reads `herdr-git`, a name Herdr doesn't know the mod by (README).
- The name comes from the stack's path, so moving `mod-name.js` changes what it looks for
  (`HERE` in the file); the copy test fails when the two part.
- Under `git-tools` every key and path is what it always was, so a person's shared state,
  console records and settings carry over.

**Git**

- Paths always go with `--literal-pathspecs` or `:(literal)`: `app/[id]/page.tsx`, `*.ts`
  or `:x` must never match other files.
- `exec` has no stdin, so paths are arguments. Rollback splits them into calls of at
  most 1,000 paths and 60,000 bytes; Commit passes all checked paths in one call, so
  checking a very large number of files can hit the system's argument-length limit.
- `exec` has no env option: variables go through `env`. It stops a command after 30 s
  unless told: fetch waits up to 5 min; each call of Rollback, Restore and Apply Patch
  2 min; every other command that may write (commit, push, checkout, a new or deleted
  branch, a tag, a stash, …) 10 min (`git.js`), since hooks and the network may take that long and git stopped halfway may
  leave a ref half written or a lock behind. Its output is capped at 8 MiB.
- Reads must not write under `.git` (`git-port.js` `READ`), or the folder watch wakes the next
  read and the panel reads forever.
- A commit refused by git (a hook, a merge in progress) takes back the
  `add --intent-to-add` of the paths this commit added to the index (it checks the index
  with `ls-files --cached` first), never entries someone else staged meanwhile; after a
  timeout or a lost machine it doesn't, because the commit may have gone through.
- Names that look like options: `git checkout -f` would throw changes away. A ref or
  remote name never sits where git reads options: `--end-of-options`, full
  `refs/heads/…` names, or a hash checked with `rev-parse --verify`.
- The current branch is read as the full `refs/heads/…` name and cut there:
  `symbolic-ref --short` answers `heads/main` when a tag `main` also exists, which
  would push the wrong ref and miss that `main` is Protected.
- `git status` runs with `--no-renames`, so a staged rename lists as a delete and an add.
  Commit details uses rename detection and hands the old path to the Diff tab, which
  compares the two files themselves (`git diff <parent>:<old path> <commit>:<path>`):
  nothing depends on git pairing them again. A working file's diff asks about one path
  with `--no-renames`, so the added half of a rename there is the whole file.
- Rollback decides untrack-or-restore from HEAD at the time of the rollback (`ls-tree`),
  not from the list the dialog was opened with.
- `checkout HEAD -- f` removes a folder `f` (its files staged or not), overwrites an
  untracked `f`, and for `a/b` replaces whatever is at `a`, all without asking. Rollback
  uses it only for a file git finds on disk three ways: in the index, not `D` in
  `diff-files --raw` (`D` also covers a folder at the path or a link above it), and not
  in `ls-files --deleted` (which takes a folder or another spelling at the path for the
  file). Any one of them calling a path missing makes it a deleted file. A deleted file
  first gets HEAD's index entry (`restore --staged --source=HEAD`, the disk untouched),
  then is written by `checkout-index` without `--force`, which refuses when anything is at
  the path or a folder above it isn't a folder, under whatever spelling the disk folds to
  it. Which names are one place is the disk's to say (case, `Σ`/`ς`, `ſ`/`S`, `ß`/`ẞ`,
  NFC/NFD, other systems' rules) and git can't be asked it without reading the disk, so
  names are never folded: no `icase`, no lowering, no normalizing.
- `diff-files` passes over without a look an entry flagged assume-unchanged
  (`update-index --assume-unchanged`, or any entry staged while `core.ignoreStat` is on)
  or skip-worktree, so the disk under such an entry can't be checked. Before any write,
  `ls-files -v` names the flagged ones (a lower-case tag, or `S`), and those paths are
  skipped: no `restore`, `checkout`, `checkout-index`, `update-index` or `rm` names them.
  If that call fails, nothing is written. Flagged is what `ls-files -v` says then: a
  tracked file a sparse checkout left out, made again on disk, shows `H` (git clears its
  `skip-worktree` when it finds the file there), so Rollback takes it back to HEAD like
  any modified file and the index keeps it without the flag.
- Where `checkout-index` refuses, the path's index goes back as it was:
  `update-index --force-remove` for a staged deletion, `update-index --cacheinfo` for a
  staged change, `update-index --unresolve` for a conflict (git keeps its sides when
  `restore --staged` resolves it; checked with git 2.54.0, Apple Git-157). With
  `core.ignoreStat` on, `update-index --cacheinfo` puts `assume-unchanged` on the entry it
  writes, so a staged change whose flag was cleared by hand comes back flagged.
  `checkout-index`'s exit says neither which path failed nor how far it got:
  `cannot create directory` stops the whole call, `already exists` goes on. So
  after a failure the paths still counted as missing are tried again, halved when a call
  wrote nothing; a path no longer missing counts as written only if `hash-object` gives
  HEAD's object and the mode `diff-files --raw` sees on disk is HEAD's, so the kind and
  the executable bit match too (two of the call's names the disk folds into one place:
  the second finds the first one's file). A link or a submodule there is taken by its
  mode alone. With `core.fileMode=false`, `diff-files` doesn't report the executable bit,
  so two deleted names the disk folds into one place, with the same content in HEAD and
  only the executable bit apart, are both counted as rolled back after one file is
  written: the other's staging becomes HEAD's and its executable bit isn't on disk.
  Nothing on disk is removed or overwritten by it.
- A deleted file whose writing git didn't confirm, because a git call failed on the way
  (`hash-object` through a failing clean filter, say), is skipped like one refused
  (`git failed before it could check it`) and its index goes back as it was. Where
  putting an index back fails, the other paths are still put back, that path's reason
  ends `; its index could not be put back as it was`, and err lists those paths under
  `The index could not be put back as it was for:` after the first failure's words.
- Checking and writing are separate git calls. If another program changes a path between
  them (a file there turns into a folder of files, say), the `checkout HEAD` for a path
  found on disk can overwrite or remove what is there now. git offers no call that checks
  and writes at once without `--force`, so this stays.
- Before any of that git is asked about the same spelling (`ls-files --cached` and
  `--others`, ignored files included, at the path and at each folder above it, one depth
  per call: `ls-files -- ':(literal)a' ':(exclude,literal)a/'` names only an entry called
  exactly `a`). A folder of files at `f`, or a file or link at `a` for `a/b`, skips the
  path with a reason that names it. This also keeps `restore --staged` from dropping a
  staged file `a`, or the staged files of a folder `f`, from the index.
- A file git sees at the path is that file. With the deletion not staged, an untracked
  `f.txt` where the index has `F.txt`, on a disk that folds case, is `F.txt` modified to
  git and the Commit panel, and Rollback overwrites it. Two tracked names the disk takes
  as one (`F` and `f`, from a repository made where case counts) are one file on disk:
  rolling back `f` writes HEAD's `f` there, even with `F` flagged and skipped. Paths are
  taken as git lists them (`git status`); a name HEAD doesn't list exactly goes to
  `checkout`, which refuses it.
- New Branch from a row passes the full ref (`refs/heads/…`, `refs/remotes/…`) or, for
  a detached HEAD or a commit, the full hash, never the short name: a tag or a local
  branch may share it. `createBranch` takes only those. A ref must exist under exactly
  that name (`show-ref --verify`): `rev-parse` would read a gone `refs/heads/x` as a
  branch called `refs/heads/x` and take `refs/heads/x~1`. A hash must come back whole
  from `rev-parse --verify`: in a SHA-256 repository 40 characters are only a prefix.
- A Diff tab opened as unversioned checks whether git tracks the file now; if it does,
  it compares with HEAD.
- "Unmerged" for Delete is git-tools' own count (commits no other branch, remote branch,
  tag or HEAD reaches), so a pushed branch goes without a question; `git branch -D`
  then deletes it.
- Protected applies to the branch name and the target's name: a local `work` that tracks
  `origin/main` can't be force pushed either.
- Search and User share one pattern syntax and one case switch in git (`--grep`,
  `--author`): both are extended regular expressions, plain text is escaped. The regex is
  git's, not Java's.
- `--until=<day>` means that day at the current time; a bare day gets `23:59:59` (and
  the start `00:00:00`).
- The start date is `--since-as-filter` (git 2.37), not `--since`: `--since` stops the
  walk at the first commit older than the date, and misses later-dated commits behind it
  when dates go backwards in history. `--since-as-filter` walks the whole history, so a
  Date filter on a very large repository is slower.
- Since git 2.48 a fetch can create `origin/HEAD`. It's a pointer, not a branch: every
  list leaves out a symbolic ref or a remote name ending in `/HEAD`.
- Credentials and GPG: the mod has no place to type a password, passphrase or GPG PIN.
  Push and fetch run with `GIT_TERMINAL_PROMPT=0`, so a remote that asks fails with
  the credential hint, then git's words, instead of waiting. Commit sets nothing of the kind: what a signing
  setup does there depends on its own pinentry.

**Panels**

- A column drag that ends outside the Log panel doesn't end; the next press inside it
  does.
- The Log panel skips its 10 s check while hidden or behind the Git console (Herdr keeps a
  hidden copy's timers running, and a stack's child behind another keeps its copy) and
  catches up when shown.
- A panel moving to another repository is noticed in `render`, which can't start
  anything: the move happens in a `cx.timer.after(0, …)` of that copy. Starting the
  read from render throws at its `cx.notify()` and leaves the Log panel loading. The
  Commit panel takes up what it shows in `render` itself (the rows it kept for that
  folder, none built), so its first frame there isn't the folder left; stopping the old
  watches and reading wait for the timer.
- After a popup menu over the Log panel closes, the panel focuses its Commit list itself
  (the `"focus"` command never comes without `"focusable": true`).
- Commit details hides below 930px of panel width with the default columns. In a
  1024px-wide window with the sidebar open the Log panel is about 735px, so it isn't
  shown.
- A copy behind another tab stays alive, timers and watch included. The Diff tab's watch
  and 10 s timer only mark such a tab stale: `render` sets `drawn`, a wake without it
  reads nothing, and the next `render` starts the read in a timer. Every read ends in
  `cx.notify()`, so a tab on screen is drawn again and its next wake reads. The first
  wake of a tab nobody draws also stops its watch (the pending `watchFolder` call is
  cancelled); the read when it is drawn again starts the watch again.
- A watch batch names absolute paths. One that isn't under the root as git spells it
  (the root itself, another spelling) can't be judged and counts as a change.
- `localStorage` is per copy and kept across restarts; copies of the same mod with the
  same props share it.
- `watchFolder` only works on this computer: spaces on other machines rely on the 10 s
  timers.

**Setup**

- The `git-tools` layout is a copy of Herdr's `main`: it doesn't follow Herdr updates. Run
  `node install.mjs` again after one. Edits made by hand to `git-tools.json` are lost then,
  except its `link_handlers`.
- `git-tools.json` keeps the `cloned_from` of the first install and its `link_handlers`.
- `layout.clone` copies clicks (an open side panel, sizes) into the `git-tools` layout.
- The key section is `layout:git-tools`, not `global`: in other layouts these node ids
  don't exist. `cmd-shift-l` (Herdr's `layout.switch`) moves to the next layout; with
  more than two layouts, press it until `main` shows. Herdr's own Changes is unchanged
  there.
- `install.mjs` writes `layouts/git-tools.json` and `keys.json` to a temporary file and
  renames it over the old one. Herdr reads the renamed `git-tools.json` as it reads an
  edited one (the install switches to it right after).
- `layouts/.state/<name>.json` disappears when nothing differs from the layout file; that
  is not an error.

**Rollback snapshots and Restore**

- The newest snapshot shows as one commit (`Rollback: N files`, author `git-tools`) in
  commands that look at every ref, like `git log --all` or a GUI's full graph, the way
  `git stash` does. The Commit list, Branch tree and Push never show it. Snapshots live
  in this clone only: they are not pushed or fetched.
- The temporary index file is emptied, not deleted: git has no command that deletes a
  file and the mod runs only `git` in repositories (`update-ref -d` on it is refused as a
  broken ref). Each Commit panel copy has its own, `<git dir>/git-tools-rollback-index-<copy>`
  (its id from `localStorage`, `commit.copy`), reused by every snapshot and Restore it
  runs there: a repository keeps one small file per id that rolled back or restored in
  it. Copies with the same props share their storage and so one id and one file; a copy
  without storage makes a new id each run, so it leaves one more file per run. The
  compare tabs and Get from Revision share the app's one id (`git-tools.copy`) and its
  file.
- The file is per copy because the write lock is per Herdr app (shared state): two apps
  on different machines rolling back the same repository at the same moment would
  otherwise write one file between each other's steps and record the wrong tree. With
  their own files they don't meet; copies of one app share an id only when they share
  storage or take the app's id, and then the lock makes them take turns. Two apps can still hold the same id
  when Herdr's app home is copied to another computer or kept in sync between two: if such apps roll back the same repository at the same
  moment, their snapshots can get mixed up. The tree is still checked outside
  the recorded paths (it must be HEAD), and a mismatch stops the Rollback with
  `The recorded files changed while they were being recorded (<path>); another rollback may be running on this repository. Try again.`
- What the snapshot can't see: a file changed by another program between the snapshot
  and the rollback's own writes (the same short gap Rollback has between its check
  and its write).
- Without `--create-reflog` git keeps no reflog for a ref outside `refs/heads` and HEAD,
  and the list would hold one snapshot.
- `exec` has no stdin, so `mktree` can't be fed; the snapshot's tree comes from the
  temporary index.
- Reading "does the working tree match HEAD" with the read flags
  (`diff.autoRefreshIndex=false`) reported files the Rollback had just written (only
  their timestamps differ) as changed. Restore's comparison refreshes the index, which can
  rewrite its timestamps; entries, modes and stages stay.
- Two paths a snapshot records can still end up as they were: a deleted file the disk
  refuses while Rollback writes it (another spelling is there), and an added file rolled
  back with `Delete local copies of added files` off (untracked, its file stays). Restore
  skips the first as changed. The second counts as restored while git would record it
  as the snapshot has it; once edited, it is skipped. Nothing is overwritten.
- Restore's "changed since" is the disk when it starts. A file another program edits
  between the check and the write (tens of ms to about 100 ms for a few files) is
  overwritten. No single git call checks and writes together: git's own checkout has
  the same gap. Rollback has the same kind of gap.
- Restoring many added files on another machine is one `checkout-index` call per file:
  one call with several paths stops at the first refusal.
- The Rollback notice's `N` is the files sent less the ones skipped; when git fails
  halfway it can be larger than what was rolled back.
- The Rollback dialog's footer says files can be brought back with Restore
  Rolled-Back Changes…: their content and their staging come back, except the staging
  of a path staged otherwise since or one that was in a conflict.
- A file only announced with `git add -N` comes back announced (` A`) only from a
  snapshot that names it in an `Intent:` line. A snapshot made before snapshots carried
  those lines holds it as an empty file staged, and from that one it comes back as an
  empty content staged (`AM`), which a plain `git commit` would commit empty. A file
  announced but missing from disk when the rollback runs can't be told apart either
  (`diff-files` shows it deleted, not `A`).
- A submodule path (a gitlink) rolled back has only its index entry taken back to HEAD;
  the submodule's checkout stays as it was, so Restore skips it with
  `it was changed after the rollback`, and its staged commit doesn't come back. The
  reason's words don't fit what happened.
- When the index write fails partway, the batches written before stay; the result names
  the paths whose staging wasn't written, and git's words.
- The newest snapshot's second parent (its staging) shows in `git log --all` too, as a
  commit `Index of Rollback: N files`.

**Deleted branch**

- The branch comes back with `update-ref refs/heads/<name> <hash> ""` (the empty old
  value means "only if it doesn't exist"), not `git branch`: `git branch` refuses a name
  like `-f`, which Delete can delete. The upstream is read before `branch -D`, which
  drops the branch's config section.
- If setting the upstream fails after the branch was made, the branch stays and git's
  words show; it isn't deleted again. When `.remote` was set and `.merge` failed,
  `branch.<name>.remote` stays set alone.
- The notice under the Log panel names only the last deleted branch, and only on that
  Log panel copy; every one is in the Deleted Branches dialog.
- `git log --all --decorate` shows `refs/git-tools/deleted-branches` on the first commit
  of HEAD's history; no deleted commit shows. In a repository whose HEAD has no commit
  yet the ref rests on the deleted branch's first commit, which `git log --all` can show.
- Records live in that clone and are dropped by git's reflog expiry (about 30 days); the
  list shows the newest 50. A repository missing a recorded commit object (damaged) can
  make the whole list fail with git's words.
- A branch checked out in another worktree is refused before it is recorded. But while
  any worktree, this clone's own included, is rebasing or bisecting that branch on a
  detached HEAD, the branch is neither the current branch (HEAD is detached) nor shown
  as checked out (`%(worktreepath)` is empty), so it is recorded and then git refuses
  to delete it. The list leaves that record out while the branch is at that
  commit; once the branch moves, the record shows as
  `a branch of this name exists now at another commit`, though it was never deleted.
- When recording fails partway and moving the ref back fails too, the ref stays where it
  was: on the step-aside commit, which `git log --all` shows until the next Delete
  moves the ref again. When the move back after a `deleted …` entry fails, that entry
  stays in the reflog of a branch that wasn't deleted, as above.

**User filter**

- Names are as `.mailmap` maps them, because git's `--author` matches the mapped name
  (checked with git 2.54: `^Raw <` stops matching once mapped), and the filter passes
  `--use-mailmap` so a repository with `log.mailmap` off matches the same way. The Commit
  list and Commit details show the mapped names too (`%aN %aE`, and `%cN %cE` for the
  committer), and so does the Push dialog's commit list (`%aN`), so the popup and the
  lists name people alike.
- In the app, Enter in the User popup's input (checking the row under the arrows, or
  adding typed letters) also made the `Popover` ask to close, while a click on a row
  didn't; which part asks isn't known. The popup refuses a close that comes within
  500 ms of an Enter unless Escape or a press outside the popup (its button included)
  came after the Enter, and reopens when the close was reported before the Enter's
  `submit`; either way the input gets the keyboard back.
- A checked name is `--author=^<name with regex characters escaped> <`. git has one case
  switch (`--regexp-ignore-case`) for `--grep` and `--author`. With only names checked
  (no text searched, nothing typed in the popup) it is off, so checking `bob` matches
  `bob` alone. It is on while a text is searched with Match Case off, or letters typed in
  the popup are in force with no Match Case text, and then checking `bob` also matches
  `Bob`. The text and the typed letters match as without a checked name, letters outside
  ASCII in any case too where git runs in a UTF-8 locale.
- An author with an empty name is left out of the list (it can't be picked by name); a
  typed email still matches.
- The last list per repository is kept on the Log panel copy's instance (`authorsSeen`,
  8 repositories), never at module level.

**Language**

- Screens word everything at draw time with `this.t(key, args)` and never keep `t` in a
  variable; text made ahead (Branch tree rows, the Commit list's times, Commit details'
  meta line) is kept with its language and made again when the language changes.
- `InputState` and `TextareaState` take their placeholder only when made. When a copy's
  language changes, the inputs (`log-filters.js`, `log-branches.js`, `view-files.js`,
  the VCS widget popup's search) and the message box (`commit-form.js`) are made again
  outside render, in a timer, carrying the typed text over; the Compare tab's filter
  inputs (User, Date, Path) are made again in its `spoke(cx)`, which `main.js` calls
  outside render. A read failure a tab or a panel worded itself is worded again there too
  (`ui.js` `reworded`). The old state isn't released (a handler may still hold it). Dialogs
  need none of this: they open with a fixed language (`props.lang`).
- `speakAs` only holds during a screen call from `main.js`. A click handler or the code
  after an `await` is outside it: pass `screen.t` or `tr`, or the shared parts speak
  English. A dialog or menu opened there needs `lang: this.lang`, or it opens in the
  system's language (it differs only in a copy opened with `props.lang`).
- Values that are saved or passed in props stay English whatever the language (the date
  presets `"Last 24 hours"`, `"Last 7 days"`); the button's words come from `dateText`.
- The write lock carries the running write as a message key (`work`), and each copy
  words it in its own language: a Korean copy's commit reads `Committing…` in a copy
  opened with `props.lang: "en"`. A screen turns its own spinner on by the key
  (`writingHere()?.key === "log.deleting"`), never by the words. The lock's `label` (the
  holder's words) is only for a copy that reads no key, which shows it as it is.
- Commit details' text is made again when the language changes in the screen's
  `spoke(cx)`, which `main.js` calls right after replacing `t`; the Icon theme's rules
  are compiled in `main.js` init (`warmIcons`), not in the first row's render.
- The system language is read on the window's computer only. Windows, Linux and an
  English macOS were not checked on a real machine (the Korean macOS was). On Windows
  it is unchecked whether `exec` finds `powershell` on the PATH, what the output's form
  and encoding are (`ko-KR` and a line break is assumed), whether PowerShell answers
  within the 5 s timeout (a later ask tries again), and whether the display language,
  not the region format, is the one a person expects.
- No `Intl` in the app's runtime and `toLocale*` ignore the language: `formatTime`,
  `formatDateTime` and `formatDay` write both forms by hand.

**Files panel**

- The mod isn't `focusable`, so Herdr never hands it the keyboard: the panel takes it
  when a row or the search box is pressed, and takes it back after a row menu closes.
- A failed git read keeps the marks it had and shows nothing: the Commit panel shows
  git's words, and a machine without git would show an error every 10 s.
- While searching, the search list is read again at most once per 10 s, counted from
  when the last list came in: outside a repository it is a walk of up to 20,000 files,
  which a watch event shouldn't start each time. With the 10 s timer the gap can be
  10 to 20 s.
- Inside a repository git gives all tracked files in one answer and all new files in
  another, which are then cut at 20,000. Each answer takes a path's length plus one
  byte per file, so with paths of 60 bytes on average, more than about 140,000 tracked
  (or new) files pass `exec`'s 8 MiB output limit; that, or the call's time limit, may
  make the list fail (untested).
- Submodules are found from the paths `.gitmodules` names. A gitlink `.gitmodules`
  doesn't name (a nested repository added without `.gitmodules`, or a `.gitmodules` that
  is broken or deleted from the working tree) isn't left out and shows in the search as
  a file.
- A refresh's reads take the place of a folder's read only when the refresh read that
  folder: a folder folded and unfolded again while a refresh runs may show the
  refresh's older entries until the next refresh.
- The `Loading…` row shows only while an unfolded folder has no read yet; a folder read
  quickly may never show it.
- When a folder is cut at 500 entries, the ones kept are the first the system listed,
  not the first by name.
- The File popup and the File tab read through `readTextFile`, which stops at 1 MiB: a
  bigger file says it can't be opened. `writeTextFile` refuses over 1 MiB too: a text
  that grows past it while edited can't be saved (the error strip says so).
- The File tab can't tell bytes that weren't UTF-8 from a file holding U+FFFD itself: both
  open read only. Whether Herdr's `readTextFile` refuses such bytes or reads them as
  U+FFFD wasn't seen (`herdr-app check` runs no async read); either way nothing is
  saved over them.
- Herdr gives a mod no way to keep a tab or a pane from closing: unsaved edits in a File
  tab go with it, without a question.
- On Windows the folder lists and the search walk go through PowerShell and were not
  checked on a real machine; whether the walk follows folder links there is unknown, and
  Copy Path uses `\` only when the folder is written with `\` alone. A folder without
  permission there isn't told apart: PowerShell's own words show as the error.

**Icon theme**

- Herdr runs mods in QuickJS, whose regular expressions refuse more than 255 capture
  groups (`too many captures`) and run a long alternation slowly: each rule has its own
  expression, and a lookup runs only the few the name could match. The Icon sheet's
  toolbar shows the lookup's speed in QuickJS (node: filing the rules about 2 ms,
  3,000 new paths about 12 ms, again under 1 ms).
- Reading the rules' patterns at a mod's start (a small regex reader, to file them by name
  and extension) is too slow in QuickJS: on an Intel Mac it goes past Herdr's limit for one
  call (`interrupted` in `init`). So the generator reads them and ships the result; the mod
  only files what it is given.
- Herdr stops a script call that runs too long (`git-tools did not load: interrupted`):
  3,000 first lookups in one call did, in the Icon sheet's `init`. The sheet times them
  in steps on `cx.timer.after(0, …)`, each at most 16 lookups and none started after
  4 ms. Filing the rules is one step that can't be cut (the same work every copy does
  once in `main.js`). A screen that looks up names itself asks only for the rows in view.
- The theme adds 2,502 files, about 5.6 MB, to the mod folder; `install.mjs` copies the
  folder whole. The source SVGs are not minified, and no minifier is used (it would be a
  dependency).
- Rules match the whole name, and a rule with `/` sees the repository-relative path, not
  an absolute one: a rule never matches on a folder outside the repository.
- Changed-file folders use the theme's folder icons; the Branch tree's folders stay plain
  outlines.
- The dark variants follow the color the rows are painted on, not Herdr's look setting:
  `darkLook(color)` is the color's relative luminance under about 0.179, where white and
  black ink have the same contrast with it (the `_dark` icons are light ink, the base
  ones dark ink), so a mid grey such as `#a0a0a0` keeps the base icons
  (`theme().background` unless a color is given; the Push and Restore dialogs give
  `theme().popover`, the color their lists sit on; the Rollback dialog's list is painted
  with `theme().background`, so it gives that). Judged from
  `settings().dark`, panels drawn light with `appearance` set to `light` showed the
  `_dark` icons (light grey), which disappeared. Only a color it can't read (not `#hex`
  or `rgb()`) falls back to `settings().dark`.
- An icon that draws wrong goes back to the plain icon by naming its rule in
  `DEFAULT_EXCLUDE` (`icon-theme.js`); the generated files are never edited by hand.

## Done when

Each line is one check: do what it says, see what follows.

**Offline**

1. Run `bun layout.test.mjs` and `bun install.test.mjs` at the root, `bun <file>` for
   every `*.test.mjs` in `mods/git-tools` (95 files), `bun tools/gen-icon-theme.test.mjs`
   and `bun tools/docs.test.mjs`: each exits 0 and prints `ok` (`docs: pass` for the last; the
   icon theme's after `skip: …` unless `ICON_THEME_SOURCE` is set). `node layout.test.mjs`
   and `node install.test.mjs` pass too: the install runs on node.
2. Run `herdr-app check mods/git-tools`: it passes.

`bun tools/check.mjs` runs both steps and prints one line per test file. `bun run lint`
(oxlint with `.oxlintrc.json`, after `bun install` once) reports nothing; `bun run check`
runs it before both steps.

**Install**

3. Run `node install.mjs` with Herdr open: it ends with `Layout git-tools is shown.`, the
   window shows the `git-tools` layout, `layouts/main.json` is byte for byte as before, and the app
   home's `keys.json` has `cmd-k` and `cmd-shift-g` under `layout:git-tools` (or a line
   saying which key was already taken).
4. Run `node install.mjs` again: it prints `0 files updated, …`, and
   `layouts/git-tools.json` and `keys.json` are byte for byte as after the first run. The
   app home's `mods/git-tools/` holds no `*.test.mjs`.
5. Point `HERDR_APP_HOME` at a copy whose `layouts/main.json` lacks `panel-body`, run
   `node install.mjs`: it names the missing node, prints `Nothing was changed.` and writes
   nothing.

**Local flow** (a practice repository with a remote, in a local space)

6. Change two files and add a new one: within about 2 s the Commit panel lists them,
   modified in `ansi4` under Changes, the new one in `ansi1` under Unversioned Files.
7. Check one modified file and the new file: the group checkboxes show "some".
8. Select a file, press Show Diff: a Diff popup opens over the window (0.8 of its width
   and height) with `HEAD → Working Tree`, red and blue rows and line numbers, and
   the Keep Beside and Open in New Tab icon buttons (each names itself in a tooltip) and `×`
   after Refresh; ↓ scrolls it at once. Press
   Open in New Tab: a tab named after the file opens with the same diff, its pane header
   reading the file's name too, and the popup closes; a double-click there opens one tab. Show Diff again, then Keep Beside: the diff stands in a pane right of the
   pane that had the focus, titled with the file's name, and the popup closes; with that pane focused, the Log panel
   follows the diff's repository. Show Diff again, then Esc, then again and a click
   beside it: each closes it.
9. Type a message, press Commit: `git show --stat HEAD` lists exactly the two checked
   files; the other modified file is still modified; the message and checks clear.
10. The Log panel (`cmd-shift-g`) shows the new commit on top with a ring on its dot,
    without Refresh.
11. Click the commit: Commit details shows its two files, message,
    `<hash> · <date> · <author> <email>`, then `In 1 branch: main` (or the branches).
12. Double-click a file there: a Diff popup opens comparing `<parent> → <hash>`.
13. Turn Amend on with the box empty: it fills with the last message; edit it, Commit:
    the commit count is the same, the hash and message changed. Type `draft`, turn Amend
    on (the last message replaces it) and off again: the box says `draft`; the same after
    going to another repository with Amend on and coming back.
14. Check a file, type a message, Commit and Push…: the commit is made, then the Push
    dialog lists it with its files.
15. Press Push: the dialog closes, the branch's `↑N` in the Branch tree goes away, and the
    remote has the commit.

**Rollback, push, failure**

16. Modify two files, select one, press Rollback…: the dialog opens with only that file
    checked; Rollback restores it, the other stays modified, the dialog closes and the
    Commit panel drops the file.
17. On a branch other than `main`, amend a pushed commit (the warning line shows), open
    Push: Push fails with git's words and the dialog stays; ▾ → Force Push succeeds.
18. On `main`, open the ▾: Force Push is `dim` with `Protected branch`.
19. Set the remote's URL to an unreachable or password-protected one, Push: the dialog
    shows git's error (no prompt, no hang) and stays open; the commit is still there.

**Branches and filters**

20. Click a branch in the Branch tree: the Commit list shows only its commits and the
    Branch button reads `Branch: <name>`. Click it again: both clear.
21. Pick a branch in the Branch filter: the same branch row is highlighted in the tree.
22. Right-click a remote branch → Checkout: a local branch tracking it is current, and the
    Branch tree, Commit list and Commit panel all show the new state without Refresh.
23. New Branch… from the toolbar with a new name: the dialog closes, the branch is current
    in the tree and labeled in the list.
24. Fetch: the button spins, then remote branches pushed elsewhere appear.
25. Delete a branch with an unpushed commit: the Delete Branch dialog says
    `1 unmerged commit on '<name>' will be lost.`; Delete removes it from the tree.
26. Type part of a commit message and Enter: only matching commits remain. Type a 7-char
    hash and Enter: that commit is selected and in view.
27. Set User `me`, Date `Last 7 days`, Path to a folder: each button shows its value and
    the list narrows to commits matching all; Clear all filters restores the full list.
28. Right-click a commit: the menu has Copy Revision Number (the clipboard then holds the
    full hash), Checkout Revision (HEAD row reads `HEAD (<hash>)`), New Branch… (dialog
    titled `Create Branch from <hash>`).
29. Right-click a file in Commit details → Show Diff: its Diff popup opens; → Show Diff in
    a New Tab: its Diff tab opens.

**Elsewhere**

30. In a space on another machine, steps 6 to 16 work against that machine's repository,
    and a change made there shows in the Commit panel within 10 s.
31. In a repository with more than 1,000 commits, scroll to the bottom of the Commit list:
    more commits load and the graph continues without breaks.
32. In a folder outside a repository both panels say `<folder> is not in a git repository.`,
    also on a computer set to Korean whose git has its translations (no error strip). Remove
    a worktree a terminal is still in: both panels showing it turn to
    `<folder> no longer exists.` within 10 s, with no error strip, and say the same when the
    focus comes back to that terminal.
33. In a repository without commits: the Commit panel lists the files, Amend is off with
    `No commits to amend yet`, the Commit list says `No commits yet`.
34. In a clean repository the Commit panel says `No changes`.
35. After Checkout Revision, the Branch tree's top row reads `HEAD (<hash>)`; a Commit and
    Push… there opens the Push dialog with `HEAD is detached: check out a branch to push.`
36. With the side panel at its 280px minimum, the Commit panel's toolbar, Amend line and
    both buttons don't overlap.
37. With the keyboard only: `cmd-k` opens the Commit panel; in its list ↑ ↓ ← → Space
    Enter work; Tab goes to the message, where typed text lands (Shift-Tab goes back to
    the list); `cmd-enter` in the message commits; Esc closes the Rollback and Push
    dialogs; ↑ ↓ Enter work in a popup menu and in the Branch tree.
38. Press `cmd-shift-l` until `main` shows (it moves to the next layout each time):
    Herdr's own Changes shows under the Changes button, Herdr's own Files under the
    Files button, and there is no Log panel.

**Push and Rollback edge cases**

39. Press the ▾ next to Push: the menu opens at the ▾ (its right side may reach past the
    dialog).
40. Open the Push dialog on branch `a`, run `git checkout b` in a terminal, press Push:
    the remote is unchanged, and the dialog shows
    `Nothing was pushed: the current branch is b now. Check the commits shown and push again.`
    in the strip under `b`'s commits, above the buttons.
41. In a repository with a tag `main` as well as the branch `main`, open Push on `main`:
    the line reads `main → origin : main`, and ▾ → Force Push is `dim` with
    `Protected branch`.
42. Commit a file `f`, delete it, create a folder `f` holding `f/x`, then Rollback… with
    `f` checked and press Rollback: `f/x` is still there, and the dialog's and the
    Commit panel's error strips say `Not rolled back, to keep what is there now:` and
    `f: a folder is there now`. Then delete a committed file `g`, create an empty folder
    `g` and roll `g` back: `g` is still an empty folder and the strip says
    `g: something else is there on disk`.
43. Run `git rm f` on a committed file `f`, write a new file `f`, then roll `f` back: the
    new file's content is unchanged and the strip says
    `f: a file git doesn't track is there`.
    Then commit `a/b`, delete the folder `a` and `git add -u`, write a new file `a`, and
    roll `a/b` back: the file `a` is unchanged, `a/b` stays deleted, and the strip says
    `a/b: a file git doesn't track is there at a`. On macOS do the same with `Σ/x` and a
    new file `ς`: `ς` is unchanged and the strip says
    `Σ/x: something else is there on disk`.

**Wide graph and long message**

44. In a repository with 25 branches open at once (26 lanes), open the Log panel: the
    graph part stops at half the Commit list's width and a 3px strip shows under it.
45. Swipe sideways (or Shift and the wheel) over the rows: the lanes past the 16th come
    into view with their dots, lines stay joined from row to row, the strip's thumb
    moves, and the subject, labels, author and time stay where they are.
46. Narrow the Log panel until a row's Ref labels don't fit: whole labels show, then
    `+N`; no label is cut at its left edge. Narrower still, `+N` is whole or gone, never
    half; at every width the HEAD row's author and time line up with the other rows'.
47. Select a commit whose message has 500 lines and scroll the message area: it reaches
    the 500th line, then the hash line and the containing branches.

**One write at a time** (a practice repository whose hooks sleep: pre-commit 60 s,
pre-push 20 s, reference-transaction 12 s, each made to fail when a check says so)

48. Commit there: until it ends, the Log panel's Progress bar says `Committing…` with the
    bar sliding, its tooltip says
    `Another git operation is running: Committing…`, Fetch, `+` and Delete are off, and
    a branch's right-click menu has Checkout, New Branch… and Delete off.
49. Commit from a Commit panel tab (opened with `props.folder`) on that repository, then
    go back to a terminal tab on it: the side panel's Amend, Commit and Commit and Push…
    are off with `Another git operation is running: Committing…` as their tooltip, and
    the Progress bar says `Committing…`.
50. While a commit runs past 15 s, the `git-tools.lock` record in the app home's
    `shared.json` has a `beat` no older than 5 s, and the buttons are still off.
51. When the commit ends: the buttons and menu items come back on without a click, the
    new commit tops the Commit list, and `git-tools.lock` is `{}`.
52. While a commit runs, open a tab on another repository: its Log panel's buttons are
    on and it shows no Progress bar.
53. Press Push (pre-push sleeping 20 s), then Esc: the dialog closes, the Log panel's
    and the Commit panel's Progress bars say `Pushing…`, and 20 s later the remote has the commit, the label reads
    `origin & main` and the buttons come back on.
54. The same with a pre-push hook that fails: after Esc, the Commit panel's error strip
    shows the hook's words and `error: failed to push some refs …`; the remote is
    unchanged.
55. New Branch… → Create (reference-transaction sleeping 12 s), then Esc: the Log panel's
    Progress bar says `Creating branch…`; 12 s later the new branch is current in the tree and
    labeled in the list. With the hook failing: the Log panel's error strip shows
    `fatal: ref updates aborted by hook` and no branch was made.
56. Start the 60 s commit, then move to a tab on another repository: the Commit panel shows
    that repository's files and its own message at once; its Amend, Commit and Commit and
    Push… are off with
    `Another git operation is running in another repository: Committing…` as their
    tooltip, the Progress bar says `Committing… (another repository)`, no spinner shows,
    and they come back on without a click when the commit ends. That
    repository's checks and message are as they were.
57. Go back to the first repository: the commit is there and the message box is empty.
58. Repeat 56 with the pre-commit hook failing: the second repository's error strip shows
    `<first repository's folder>: <git's words>`.
59. Run a Checkout from the Log panel (reference-transaction sleeping 12 s), then move to
    another repository: the Log panel shows that repository at once with
    `Checking out… (another repository)` in its Progress bar, the tooltip
    `Another git operation is running in another repository: Checking out…`, and Fetch
    off; when the checkout ends that repository's selection and filters are
    unchanged.
60. Leave a write error in the Commit panel (step 42), then move to another repository:
    the strip is gone.
61. In the Rollback dialog press Close: the dialog closes.
62. In a repository with 320 local and 1,300 remote branches open the Branch filter: 10
    rows show with a thumb; the wheel scrolls down to the last remote branch. ↓ three
    times puts the highlight on the second local branch (HEAD, then over the `Local`
    heading), Enter limits the list to it.
63. Commit against a pre-commit hook that prints 40 lines and fails: the error strip
    shows the first lines and the wheel scrolls it to the last one.
64. Open a repository with 30,000 annotated tags: the Commit list shows its commits
    without tag labels while Refresh still spins, then the tag labels appear and the
    commit that only a tag reaches is in the list. The Branch tree's Tags group counts
    30,000 and scrolls to the last tag; typing in its filter, folding Tags and opening
    the VCS widget popup never put up `This view could not be re-rendered`.
65. Check out a commit (Checkout Revision): the Commit panel shows
    `HEAD is detached: a commit made here is on no branch. Create a branch to keep it.`
    above the message box; check out a branch and the line is gone.
66. Check a file, move to a tab on another repository and come back: the file is still
    checked and the list shows without the skeleton.
67. Start the 60 s commit (step 56) with a file checked, move to another repository,
    wait for the commit to end, change that file again and go back: it is listed and
    not checked.

**Restore** (a practice repository with three committed files `m`, `d`, `a0`)

68. Modify `m`, delete `d`, create and `git add` a new file `n`, then Rollback… with all
    three checked and `Delete local copies of added files` on: under the Commit panel's
    form a row says `Rolled back 3 files.` with **Restore…** and an `x`, and
    `git log -g --oneline refs/git-tools/rollback` lists one `Rollback: 3 files`.
69. Run `git log --oneline --all`: the snapshot `Rollback: 3 files` and its staging
    `Index of Rollback: 3 files` show as two commits; the Commit list,
    the Branch tree and `git branch -a` don't show them.
70. Press **Restore…**: the Restore dialog opens with the newest snapshot selected and
    `m`, `d`, `n` checked, in their status colors.
71. Double-click `m` there: a Diff tab opens comparing `<parent> → <snapshot>` with the
    modification.
72. Press **Restore**: the dialog stays open and says `Restored 3 files.`; `m` has its
    modification, `d` is gone, `n` is back and staged as it was, the Commit panel lists
    the three without Refresh, and `git status --short` reads as it did before the
    rollback.
73. Roll back `m` again, edit `m` once more, then Restore that snapshot: the dialog and
    the Commit panel's error strip say
    `Restored 0 files. Not restored, to keep what is there now:` and
    `m: it was changed after the rollback`; `m` keeps the new edit.
74. Roll back a new file `n2`, create a folder `n2` in its place, Restore: `n2` stays a
    folder and the reason is `something is there on disk now`. Roll back a new file `n3`
    with `Delete local copies of added files` off, then Restore: `n3` is counted among
    the restored files, not listed as skipped, and its file is unchanged.
75. Press **Restore Rolled-Back Changes…** in the toolbar of a repository never rolled
    back: the dialog says `Nothing has been rolled back in this repository.`
76. Press `x` on the Rollback notice: it goes. Roll back again, then start a commit: it
    goes. Roll back again, then move to another repository: it isn't there; it isn't
    there either after coming back.
77. In a space on another machine, roll back and restore a file: both happen in that
    machine's repository (`git log -g refs/git-tools/rollback` run there lists it).

**Deleted branch**

78. Delete a merged branch `x` from the Branch tree's toolbar: under the Log panel a row
    says `Deleted branch 'x' (<7-char hash>).` with **Restore**; press it: `x` is back in
    the tree at the same commit and the current branch hasn't changed.
79. Delete a branch `y` that tracks `origin/y` and has an unpushed commit, through the
    Delete Branch dialog, then Restore: `git rev-parse y` gives the same hash as before
    and the tree shows its `↑1` again.
80. Delete `x`, then delete `z`: the notice names `z` only. Open the Delete Branch
    dialog for another branch and press Cancel: the notice still names `z`.
81. Delete `x`, create a new branch `x`, press Restore: the error strip shows git's
    `reference already exists` and the new `x` is unchanged.
82. Delete `x`, then move to another repository and back: the notice is gone.

**User filter** (a practice repository with authors `Ann`, `Joann`, `Bob Stone` under
two emails, and one author reached only by a tag)

83. Open User: `me` and the authors by name; `Bob Stone` is one row with
    `<first email> +1`, the `+1` whole even when the email is cut; resting on it shows
    both emails; the tag-only author isn't listed.
84. Type `oan`: only `Joann` remains. Clear it, click `Ann` and `Joann`: both checked,
    the popup stays open, the Commit list holds both one's and the other's commits
    only, and the button reads `2 users` with the tooltip `User: Ann, Joann`.
85. Check `Ann` alone: no commit by `Joann` is listed. With a `.mailmap` that maps an
    old name and email to `Ann`, the Commit list and Commit details show `Ann` and the
    mapped email on that old commit too.
86. With the input empty and no row under the arrows, type `bob` and press Enter: a
    `bob` row with `contains` appears checked and the input empties; `Bob Stone`'s
    commits are listed too. The popup stays open and typing goes on in its input.
87. Press ↓ until `Ann`, press Enter: `Ann` is unchecked and the popup stays open.
    Escape closes it; so do a press outside it and a press on the button. Press the
    button's `x`: the filter is empty.
88. In a repository with 400 authors open User and scroll with the wheel: 10 rows show
    at a time and the last author can be reached.

**Icon theme**

89. Commit panel with `a.ts`, `a.test.ts`, `package.json`, `README.md`, `Dockerfile`,
    `.gitignore` and `x.unknownext` changed: each shows its own icon (TypeScript, Test
    TypeScript, NPM, README, Docker, GitIgnore, the plain file icon), names still in their
    status colors.
90. Group by directory with a folder `src`: it shows the Sources folder icon, closed when
    folded and open when unfolded; a compact row `src/app` shows `app`'s icon.
91. The same files show the same icons in Commit details, the Push, Rollback and Restore
    dialogs, and the Diff tab's header; the Branch tree's folders keep the plain outline.
92. Switch Herdr between a light and a dark look (`appearance`): an icon with a dark
    variant (`README.md`'s: `readme.svg` and `readme_dark.svg`) changes with the panel's
    background, dark ink on light and light on dark.
93. Run
    `herdr-app do tab.new '{"name":"Icon sheet","mod":"git-tools","props":{"view":"icon-sheet"}}'`:
    the tab opens at once with `File icons (1714)` and the other three sections, and
    every cell has a visible icon, on Herdr's dark background and on `Dark` too
    (`11ty` and `agents` drawn in their light `_dark` ink). The timing line reads `Lookup: timing…` and, once
    every step has run, `Lookup (performance.now, 16 per step): file rules built … ms,
    3000 distinct paths … ms, …`, the 3,000 distinct paths under 1,500 ms;
    `herdr-app status` shows no `interrupted` error. `Background:` cycles
    Herdr (named `dark` or `light` by Herdr's background), Light, Dark.
94. Change 3,000 files and scroll the Commit panel's list from top to bottom: it follows
    the wheel without stalls.

**Korean**

95. On a computer whose first preferred language is Korean, the three panels, the six
    dialogs, the Diff tab, the popup menus and the tooltips are Korean as in "Words";
    the Commit list's times read like `25분 전`; git's own error words stay as git wrote
    them.
96. Open a Log tab with `props.lang` set to `"en"`
    (`herdr-app do tab.new '{"name":"git en","mod":"git-tools","props":{"view":"log","lang":"en"}}'`):
    it and the dialogs and menus it opens are English as above, from their first frame.
97. In a Korean window, open the Push dialog and a right-click menu: they show Korean
    from their first frame, never English first.
98. With the side panel at 280px in Korean: the toolbar, the Amend line, `커밋` and
    `커밋 및 푸시…`, and the Rollback notice with `복원…` and `x` don't overlap.
99. In a folder outside a repository, a Commit panel tab says
    `<folder>은(는) git 저장소 안에 있지 않습니다.`; the app home's `shared.json` has
    `"git-tools.lang": "ko"`.

**Diff tab follows the file**

100. Open a modified file's Diff tab from the Commit panel (Show Diff, then Open in New
     Tab), then change the file from a
     terminal (`echo more >> <file>`): the tab shows the new line within a few seconds,
     without Refresh. `git checkout -- <file>` there turns it to
     `Contents are identical`.
101. Select another tab, change the file several times, and select the Diff tab again:
     it shows every change.
102. Commit a rename with an edit (`git mv a.txt b.txt`, change one line, commit). Commit
     details lists `b.txt` as renamed; its Diff tab's header reads `renamed from a.txt`
     and the body shows only the changed line with its context. A file the commit only
     renamed reads `Renamed only: contents are identical`.

**Git button** (macOS)

103. A `Git` button stands right of Changes, in a strip that continues the tab bar (same
     height and color, no line under it or between them), level with Files and Changes
     and the same size. Click it: the Log panel
     shows and the button is lit like Changes. Click it again: the panel hides and the
     button reads like Files. The Commit panel's toolbar has no Git Log button.
104. Drag the tab bar where it is empty, then the strip beside the Git button: each
     moves the window.

**Language at the start of Herdr**

105. On a Korean computer, with the Commit panel and the Log panel showing, quit Herdr
     and start it: within about 15 seconds both panels are Korean, and the app home's
     `shared.json` has `"git-tools.lang": "ko"`.

**Restore brings back staging** (a practice repository with committed files `a`, `b`,
`c`, `d`)

106. Stage a change to `a`; stage a change to `b`, then change `b` again; `git rm c`;
     change `d` without staging; create and `git add` a new file `n`
     (`git status --short`: `M  a`, `MM b`, `D  c`, ` M d`, `A  n`). Roll back all five
     with `Delete local copies of added files` on: `git status --short` is empty and
     `git log -g -1 --format=%P refs/git-tools/rollback` names two parents.
107. Restore that snapshot with all five checked: `git status --short` reads as in 106,
     and `git diff --cached b` and `git diff b` show what they showed before the
     rollback.
108. Roll back `a` and `b` again. Stage another content for `a` (its file left as HEAD
     has it), then Restore: `a`'s file comes back and its staging stays the new one,
     `b` is `MM` again, and the dialog and the Commit panel's error strip say
     `Restored 2 files. Restored without their staging:` and
     `a: something else is staged for it now`.
109. Run `git log --oneline --all`: the newest snapshot and one `Index of Rollback: …`
     commit show; the Commit list and the Branch tree show neither.
110. Create a new file `m` and only announce it, `git add -N m` (`git status --short`:
     ` A m`). Roll back `m`, then Restore it: `git status --short` reads ` A m` again and
     `git diff --cached --name-only` is empty, so `git commit` without paths commits
     nothing of `m`.

**Deleted Branches dialog** (a practice repository with a remote and several branches)

111. In a repository nothing was ever deleted from, press Deleted Branches… in the Branch
     tree's toolbar: the dialog says `No deleted branches are kept in this repository.`,
     the footer `Deleted branches are kept for about 30 days.`, and Restore is off.
112. Delete four branches, one of them through the Delete Branch dialog (an unpushed
     commit): `git log -g --format=%gs refs/git-tools/deleted-branches` lists a
     `deleted <name>` and a `parked` entry for each; `git log --all --oneline` shows no
     commit it didn't show before. Open the dialog: the four, newest first, each with its
     name, 7-character hash, subject and `Moments ago`; a long name is cut.
113. From a terminal, create a branch of the first name at another commit and one of the
     second name at its own commit, then open the dialog again: the second is gone; the
     first is dim, says `a branch of this name exists now at another commit` (its
     subject as the tooltip) and can't be checked.
114. Check the other two (↓ and Space check one too): `2 branches checked`. Press
     Restore: `Restored 2 branches.`, the dialog reads its list again without them, both
     are back in the Branch tree at their commits (`git rev-parse <name>` as before the
     delete) with the upstreams they tracked, and the current branch and the working
     files haven't changed.
115. Delete a branch, open the dialog, check it, press Restore and Esc at once: the
     branch still comes back and the Branch tree shows it.
116. Delete `x` (the notice under the Log panel names it), then restore `x` from the
     dialog: the notice is gone.
117. Point a Log tab at another worktree of the same repository and open the dialog
     there: it lists the same branches.
118. Check out a branch `w` in another worktree (`git worktree add ../w w`), then Delete
     `w` in the Log panel here: its error strip says
     `Cannot delete branch 'w': it is checked out in the worktree at <path>.`, `w` stays,
     and the dialog doesn't list it (`git log -g --format=%gs refs/git-tools/deleted-branches`
     has no new `deleted w`).
119. Delete a branch that tracks an upstream, create an empty `.git/config.lock`, then
     restore it from the dialog: the result row above the footer (no error strip in the
     dialog) says `Restored 1 branch. Restored without their upstream:` and
     `<name>: error: could not lock config file …`; the branch is back at its commit,
     without its upstream. Remove `.git/config.lock`.

**Last commit group** (a practice repository whose last commit changed a file `b` and
renamed `docs/guide.md` to `manual.md`)

120. Turn Amend on: at the bottom of the Commit panel's list a group appears unfolded:
     the commit glyph, the last commit's subject, `2 files` (`2개 파일` in Korean),
     then its files without checkboxes; its tooltip is the full hash. The buttons read
     `Amend Commit` and `Amend Commit and Push…`. Turn Amend off: the group goes and the
     buttons read `Commit` and `Commit and Push…`.
121. Double-click `manual.md` in the group: a Diff popup `<parent> → <commit>` reading
     `renamed from docs/guide.md`. Select `b`, press Show Diff: its Diff popup of that
     commit.
122. With the keyboard, ↓ from the changed files goes into the group; Space on its rows
     does nothing. With the group row selected, Rollback… opens with every changed file
     checked and none of the group's.
123. Amend with only the message changed: the hash changes, the staging is unchanged,
     Amend goes off and the group with it. Turn Amend on again: the group shows the new
     commit.
124. With Amend on, move the focus to a terminal in another repository: Amend is off
     there and no group shows, at once.
125. At the side panel's 280px, in English and in Korean, with a long subject: the group
     row shows the whole file count and cuts the subject; the two Amend buttons don't
     overlap.

**Files panel** (a practice repository with a modified, a new, an ignored and a
conflicting file, and an ignored folder `node_modules`)

126. Press the Files button: the Files panel shows the folder as a tree, folders first.
     The modified file is `ansi4` with `M`, the new one `ansi2` with `A`, the conflicting
     one semibold with `U`; `node_modules` and the ignored file are dim with half-opacity
     icons and no letter; a folder holding a changed file has the `ansi4` dot, and
     `node_modules` has none.
127. Change a file from a terminal: within about 2 s it shows its mark without a click.
     Delete the folder shown: `<folder> no longer exists.`
128. Press a file: its File popup over the window, with line numbers and syntax colors,
     `Read only` in its header and, for a changed file, Show Diff there; the tree behind
     it stays as it was. A file with a NUL byte says `Binary file · no text to show`; a
     file over 1 MiB says `This file is over 1 MiB and can't be opened`.
129. Type part of a file name: matching files show, those whose name holds the text
     first, each with its folder; Enter opens the first's File popup once; Esc empties the
     box and the tree is back. A text nothing matches: `No matching files`.
130. In a folder outside a repository holding more than 20,000 files, search: the note
     `Searched only the first 20,000 files in this folder`. In a folder with more than
     500 entries: `File list limited to 500 entries per folder and 5,000 total`.
131. Click a row, then ↑ ↓ move, → unfolds a folder or goes to its first child, ← folds
     or goes to the parent, Enter folds or opens a file's File popup.
132. Right-click the modified file: `Open Beside`, `Open in New Tab`, `Show Diff`, a line,
     then the copies. Show Diff opens its Diff popup `HEAD → Working Tree`;
     Copy Path puts its absolute path on the clipboard, Copy Relative Path its path from
     the repository root; Reveal in Finder shows it selected in Finder. An ignored
     file's menu has no Show Diff.
133. In a space on another machine the Files panel shows that machine's folder and marks
     (within 10 s of a change), and its menu has no Reveal in Finder.
134. Point `HERDR_APP_HOME` at a copy whose `layouts/main.json` lacks the `files` block,
     run `node install.mjs`: it names `files`, prints `Nothing was changed.` and writes
     nothing.
135. Make a folder `locked` unreadable (`chmod 000 locked`) and unfold it: the error
     strip says `locked can't be read: no permission.` and nothing shows under it (no
     `Loading…` row). `chmod 755 locked` afterwards.
136. Move a terminal into a new untracked folder of the repository holding `b.js` and a
     folder `inner` with a file: `b.js` is `ansi2` with `A` and `inner` has the dot. In a
     terminal inside `node_modules`, everything is dim with no letter.
137. In a repository with a submodule `sm`, search `sm`: the submodule itself isn't a
     result.
138. In a repository with more than 20,000 tracked files, search: the note
     `Searched only the first 20,000 files in this folder`.
139. Search for a text, then from a terminal create a file it matches: within about
     20 s the file is in the results, and meanwhile the results stay without blinking
     to the skeleton.

**Windows** (not run yet: no Windows machine was at hand)

140. On a Windows computer whose display language is Korean, the screens are Korean; on
     one in English, English. The Files panel lists folders and searches there.
141. On Windows or Linux, the VCS widget is at the left end of the Commit list's toolbar
     and its popup opens from there.

**Operation in progress and conflicts** (a practice repository with a remote, where
`main` and `feature` both change the first line of `a.txt` and `feature` also adds
`b.txt`; on `main`)

142. In a terminal run `git merge feature`: within about 2 s the Commit panel shows
     `⚠ Merging main`, a `Merge Conflicts` node with `Resolve` above `a.txt` in the conflict
     color, `b.txt` checked and locked, and the message box `Merge branch 'feature'`; the
     commit button and Amend are off, and the button's tooltip says
     `Resolve the conflicts first: 1 file(s) still in conflict.` The VCS widget reads
     `⚠ Merging main` with ≫ and ■.
143. Press Resolve: the `Conflicts` dialog opens with `Merging branch feature into branch
     main`, the columns Name │ `Yours (main)` │ `Theirs (feature)`, `a.txt` as Modified /
     Modified with an Accept per column, `Unresolved 1 file`, and Close, Accept and Finish
     (off), Resolve Manually.
144. Press Resolve Manually: a dialog titled `a.txt` shows `Your version, branch main` │
     `Result a.txt` │ `Changes from feature`, the conflict in red with ✕ ≫ on the left and
     ≪ ✕ on the right, and `No changes, 1 conflict` in its toolbar.
145. Press Accept Left: the dialog closes, `a.txt` holds main's line, and the Conflicts
     dialog reads `✓ All conflicts resolved` with `Resolved 1 file` and Accept and Finish on.
146. Press Accept and Finish, then Commit in the Commit panel: `git log -1 --format=%P`
     prints two parents, and the progress line, the node and the widget's ⚠ are gone.
147. Start the merge again and press ■ in the VCS widget: `Are you sure you want to abort
     the merge?` with Cancel and Abort; Abort puts `main` back where it was and the node
     goes away.
148. Start it again, Resolve Manually, press Edit Result Directly, type a line in the
     middle pane and press it again: the pane is drawn again with the typed line and the
     count no longer lists the conflict you edited.
149. In that dialog with a conflict left, press Apply Changes: `Unprocessed Changes` asks
     with Continue Resolving and Save Current Result; Continue Resolving keeps the dialog.
150. Accept one side in the Conflicts dialog, then right-click the file → Revert Conflict
     Resolution: it is under Unresolved again and `git status` lists it as conflicted.
151. Edit `a.txt` by hand while it is in conflict, then press Accept: `Overwrite Changes`
     asks first, with Discard and Accept.
152. While `a.txt` is still in conflict (`git status` lists it as unmerged), check it and
     press Commit, or Amend: nothing is committed and the reason (`Resolve the conflicts
     first: 1 file(s) still in conflict.`) shows. Once `git add a.txt` marks it resolved,
     its content is not checked: it is committed as it is, conflict markers included.
153. On `feature`, run `git rebase main` in a terminal: the widget reads `⚠ Rebasing
     feature`, the Log panel's HEAD row shows `Detached HEAD`, and the Conflicts dialog's
     Yours column is the commit being rebased (accepting it keeps feature's line). The
     widget popup offers Abort Rebase, Continue Rebase and Skip Commit.
154. Cherry-pick a `feature` commit in a terminal so it stops: the Conflicts dialog reads
     `Conflicts during cherry-picking commit <hash> made by <author>`; after resolving,
     the commit button finishes the cherry-pick with the commit's own message.
155. Make a stash whose pop conflicts and pop it in a terminal: the Commit panel shows the
     node and the file but no progress line, and the commit button is off.

**Smart operation** (same repository, `a.txt` changed and staged on `main`)

156. Check out `feature` from the Branch tree: the `Git Checkout Problem` dialog lists
     `a.txt` with Group By: Directory, Expand All, Collapse All and the buttons Force
     Checkout, Don't Checkout, Smart Checkout. Checkout Revision on `feature`'s commit
     in the Commit list, and Checkout Tag or Revision… with its hash, open the same
     dialog; Smart Checkout there leaves HEAD detached at it with `a.txt` changed again,
     Force Checkout with `a.txt` recorded first and then gone.
157. Press Smart Checkout: `feature` is current and `a.txt` is changed and staged again;
     if the change collides with `feature`'s line, a notification `Local changes came back
     with conflicts` shows and the Conflicts dialog opens with `Conflicts during unstashing
     stash@{0}`.
158. Again with Force Checkout: the checkout happens, and Restore Rolled-Back Changes…
     lists a `Checkout` record with the changed file. With an untracked `b.txt` of your
     own on `main` (`feature` adds one), Force Checkout doesn't run: the error strip names
     `b.txt`, HEAD stays and no record is added.
159. With `a.txt` changed, pick `Merge 'feature' into 'main'`: `Git Merge Problem` with
     Cancel and Smart Merge; Smart Merge merges and `a.txt` is changed again.

**Stash**

160. VCS Operations popup → Uncommitted Changes → Stash Changes…: the `Stash` dialog shows
     Git root, Current branch, Message, Keep index, Include untracked, Cancel and Create
     Stash. Create Stash: the changes are gone and the Commit panel's head shows `Commit`
     and `Stash`.
161. Open the Stash tab: the row shows the message, date and branch; its files show below;
     double-clicking a file opens its Diff popup (an untracked file of an `Include untracked`
     stash too).
162. Press Apply: the changes are back and the stash stays. Press Pop on it: it is gone,
     and with no stash left the tab row goes back to Commit alone.
163. Right-click a stash: Pop, Apply, Unstash…, Drop, Clear │ Show Diff, Show Diff in New
     Tab. Drop asks `Remove Stash stash@{0}?`; Clear asks `Remove All Stashes?`.
164. Unstash… with `As new branch:` filled: Pop stash and Reinstate index stay checked,
     the button reads `Branch`, and pressing it makes that branch current with the changes
     and their staging.
165. Create Stash with nothing changed: `No local changes to save`.
166. Make a stash in a terminal: the Stash tab shows it within about 10 s.

**Merge, rebase, pull, update** (a practice repository with a remote that has one
commit `main` lacks)

167. Right-click `feature` in the Branch tree: Checkout, `New Branch from 'feature'…`,
     `Checkout and Rebase onto 'main'`, Checkout and Update │ `Compare with 'main'`, `Show
     Diff with Working Tree` │ `Rebase 'main' onto 'feature'`, `Merge 'feature' into
     'main'` │ `New Worktree from 'feature'…` │ Update, Push… │ Rename…, Delete; Merge
     merges with no dialog.
168. The same branch's submenu in the VCS widget popup has the same items in the same order.
169. VCS Operations popup → Merge…: `Merge into main` with `git merge`, a branch ▾,
     Modify options ▾ (`--ff-only`, `--no-ff`, `--squash`, `-m`, `--no-commit`,
     `--no-verify`, `--allow-unrelated-histories`), Cancel and Merge; a picked option
     shows as a chip with ×.
170. VCS Operations popup → Rebase…: `Rebase` with `git rebase`, `Branch or hash`, Modify
     options ▾ (`--onto`, another branch to rebase, `--rebase-merges`, `--keep-empty`,
     `--root`, `--update-refs`); Rebase is off until a target is picked.
171. VCS Operations popup → Pull…: `Pull to main` with `git pull` │ origin ▾ │ main ▾,
     Modify options ▾, Cancel and Pull. Pull brings the commit in and an `Update Info` tab
     opens: `1 file(s) updated in 1 commit(s)`, the commit, and its files. With no option
     picked and no `pull.rebase` set, Pull merges (`git pull --no-rebase`): after a local
     commit that origin/main lacks, it makes a merge commit instead of asking how to
     reconcile the branches. With `--no-ff`, `--squash` or `--no-commit` picked, Pull
     merges that way also where `pull.rebase` is set.
172. Pick another remote branch in the Pull dialog, pull, open it again: that branch is
     picked. One that diverged from `main` is merged in the same way.
173. VCS widget → Update Project…: `Update Project` with `Merge incoming changes into the
     current branch` (picked) and `Rebase the current branch on top of incoming changes`,
     Reset to the Remote Branch, Cancel and OK, with no empty space below them. OK
     fetches, merges, and opens the `Update Info` tab (the same tab is reused next time).
174. Update Project with nothing new: a notification `Nothing to update`.
175. Pick Rebase and press OK, then Update Project again: the dialog shows again, with
     Rebase picked.
176. Reset to the Remote Branch: a question first; afterwards `main` is where
     `origin/main` is, and with local changes Restore Rolled-Back Changes… lists a `Reset`
     record.
177. On a branch you aren't on, behind its remote branch, pick Update: it moves to the
     remote branch without a checkout. Diverged: a notification `'<name>' and
     '<upstream>' have diverged: it can only move forward.`
178. On a branch without a tracked branch, Checkout and Update and the Branch tree's
     Update Selected are off.
179. Right-click a remote branch: `Pull into 'main' Using Rebase` and `Pull into 'main'
     Using Merge` pull it into the current branch.
180. Merge a branch that conflicts from its menu: a notification `Merged feature with
     conflicts` and the Conflicts dialog opens by itself. Rebase onto it: `Rebase stopped
     due to conflicts`.
181. Right-click a commit not on the current branch: `Rebase 'main' onto Selected Commit`
     is on; on a commit of the current branch it is off.
182. Set the remote's URL to one that asks for a password and Pull: it fails at once with
     `If the remote asks for a password or passphrase, set up a credential helper or an
     SSH agent: there is nowhere here to type one.` on top, then git's words. Push, Fetch
     and Push Tag to it say the same; a push refused as non-fast-forward shows git's
     words alone.

**Cherry-Pick, Revert, Reset**

183. Right-click a `feature` commit → Cherry-Pick: a new commit on `main` with that
     commit's message and author, without a `cherry picked from` line, and no progress left.
184. Cmd-click two `feature` commits → Cherry-Pick: both land, the older first.
185. On a commit already on `main`, Cherry-Pick is off. Cherry-picking a commit whose
     changes `main` already has shows `Nothing to cherry-pick` with `All changes from
     <hash> have already been applied`.
186. Right-click a commit → Revert Commit: a new commit `Revert "<subject>"` and the
     notification `Revert successful` with `<hash> <subject>`. On a merge commit it is off.
187. The Log toolbar's Cherry-Pick button is off with nothing picked and spins while it
     runs.
188. In Commit details, right-click one file of a two-file commit → Revert Selected
     Changes: a new commit undoes only that file. Cherry-Pick Selected Changes on another
     branch's commit: that file's change is staged, nothing is committed.
189. Right-click a commit → Reset Current Branch to Here…: `Git Reset` shows `main ->
     <hash> "<subject>" by <author>`, Soft, Mixed (picked), Hard, Keep with their notes,
     Hard's in the warning color; picking Hard turns the button into `Hard Reset`.
190. With a staged and an unstaged change, Hard Reset to an older commit: Restore
     Rolled-Back Changes… lists `Reset` with the 3-way note and locked checkboxes; Restore
     brings back both changes and the staging. A changed file the older commit doesn't
     have comes back as it was (staged only if it was staged), with no conflict, and the
     result names it under `Not in HEAD now, so brought back as they were in the rollback:`.
191. Keep with a local change to a file that differs between the commits: git's words show
     and nothing changes.
192. VCS Operations popup → Reset HEAD…: `Reset Head` with Git Root, Current Branch, Reset
     Type [Mixed ▾], To Commit [HEAD] and Validate; a commit that doesn't exist shows `The
     specified commit expression did not pass validation.`

**History edits** (`feature` with three unpushed commits; `main` pushed)

193. Right-click `main`'s pushed HEAD commit: Undo Commit…, Edit Commit Message…,
     Fixup…, Squash Into…, Drop Commits and Interactively Rebase from Here… are off, and
     hovering one shows `Commits from current branch have already been pushed to
     protected branch origin/main`.
194. On `feature`, Undo Commit… on the last commit: the commit is gone and its files are
     in the Commit panel as changes (a new file as added).
195. Edit Commit Message… on the oldest of the three: `Edit Commit Message` with `Edit
     message for commit <hash> by <author>`; OK rewrites it, the later commits keep their
     content, and nothing is left in progress.
196. Drop Commits on one: `Do you want to drop 1 commits from the 'feature' branch?` with
     Don't ask again; OK drops it. With Don't ask again checked, the next Drop asks nothing.
197. Cmd-click two commits → Squash Commits…: `Squashed Commit Message` holds both
     messages, older first; OK leaves one commit.
198. Check a changed file, right-click an older commit → Fixup…: the Commit panel shows
     `Fixup: <hash> <subject>` with Cancel and only `Commit and Rebase…`; pressing it puts
     the file into that commit and notifies `Fixed up commit <hash>`. Squash Into… does the
     same with the commit's message in the box.
199. With nothing changed, Fixup… and Squash Into… are off with `Nothing to commit`.
200. In Commit details, right-click one file of a two-file commit → Extract Selected
     Changes to Separate Commit…: a message dialog; OK splits the commit in two, the new
     one after. Drop Selected Changes takes that file out of the commit. With every file
     selected both are off with their reason.
201. Interactively Rebase from Here… on the oldest: `Rebasing Commits` with Move Up, Move
     Down, Pick, Stop to Edit, Reword, Squash ▾, Drop, Undo, Redo, the commits oldest on
     top, the files and Commit Details on the right, Reset, Cancel and Start Rebasing. Move
     a commit up and Start Rebasing: the order changes and nothing is left in progress.
     Squash's ▾ opens its Fixup menu right under the ▾, inside the dialog.
202. In that dialog Squash, Fixup, Drop and Reword (double-click the subject) a commit
     each and start: the history shows exactly that. A Squash or Fixup right after a
     dropped commit melds into the commit kept before the drop. Pick on a reworded row
     shows the commit's own message again. Closing with changes asks `Cancel
     Rebase` first; Esc on that question closes only the question. Esc in a reword's box
     leaves the reword (asking first when its text changed) and the dialog stays.
203. Mark a commit Stop to Edit and start: the notification `Rebase Stopped for Editing`
     says to continue or abort from the VCS widget or the Commit panel; Continue Rebase
     there finishes. A commit reworded after that stop has its new message once the
     rebase is continued.
204. Drop every commit and start: `Git Rebase` asks first; the branch then sits on the
     picked commit's parent.

**Tags, branch names, remotes**

205. Right-click a commit → New Tag…: the dialog's title is the full hash, with `Enter the
     name of new tag`; OK puts the tag's Ref label on the commit. The same name again shows
     git's error.
206. Right-click a local branch → Rename…: `Rename Branch <name>` with the name filled;
     Rename renames it and `git config branch.<new name>.merge` still names its tracked
     branch. The item shows no `F2`, and F2 in the Branch tree doesn't rename a branch.
207. Right-click an older commit → Push All up to Here…: the Push dialog shows `<hash> →
     origin : feature` and only the commits up to it; Push leaves the remote branch there.
208. Right-click the current branch → `Tracked Branch 'origin/main'`: a second menu with
     the remote branch's items opens.
209. Right-click another local branch → Push…: the Push dialog for that branch opens.
210. Right-click a remote's folder → Edit Remote: `Define Remote` with Name, URL and Fetch
     from the remote; changing the URL changes `git remote -v`. Remove Remote: `Remove the
     remote <name>? Its remote branches are removed too.`; Remove removes both.
211. VCS widget popup → a tag → Push Tag → `Push to origin`: the remote has the tag.

**Compare and browse** (in a local space, then once in a space on another machine)

212. Branch tree `feature` → `Compare with 'main'`: a tab `Compare: main and feature`
     with `Commits in main that are not in feature` above and the other way below, each
     with filters and Commit details.
213. Show Diff with Working Tree: a tab with `Difference between files in feature and
     current working tree on main:`, Swap branches, and files in blue (different), gray
     (only in feature) and green (a tracked file only the working tree has). Only files
     git tracks are compared: an untracked file is not listed. With the tab left open
     over a checkout, the line names the branch checked out now.
214. Right-click a commit → Compare with Local: `Changes Between <hash> and Local
     Version`. Pick two commits → Compare Versions: `Changes Between <a> and <b>`. Opening
     the same kind again replaces that tab; other kinds stay.
215. In Commit details, a file with local changes → Get from Revision: the file is that
     version, and Restore Rolled-Back Changes… lists a record of the change it replaced.
216. Right-click a commit → Show Repository at Revision: a tab `<folder> at <hash>` with
     the tree and a read-only preview.
217. Commit details toolbar → Show History up to Here: `History up to <hash>`; from a file:
     `<name>: History up to <hash>`.
218. Right-click a commit → Create Patch…: `Patch File Settings` with To file, To clipboard,
     Base path, Reverse patch; OK writes `<branch>__<subject>.patch`; To clipboard puts the
     patch on the clipboard.
219. Log toolbar → Go to Hash/Branch/Tag: a small popup; a hash, branch or tag selects that
     commit; an unknown name shows in the error strip.
220. Pick a commit and press ← and →: Go to Child Commit and Go to Parent Commit; a commit
     with two children opens a popup to pick one. The menu items show ← and →.
221. In Commit details, right-click a file: Compare Before with Local, Edit Source, Open
     Repository Version and Show Changes to Parents each open their tab (Edit Source a
     File tab to edit, Open Repository Version one read only with the short hash).

**Branch tree and Commit list options**

222. The Branch tree's Local group reads the current branch, then ★`main`, then the folders
     (`team`), then the rest by name: on `dev`, `dev`, `main`, `team`, `feature`,
     `gone-topic`; inside a folder, and inside each remote, the same order. `origin/main`
     has ★ too.
223. Hover a branch: an empty star shows; click it: the branch is a favorite, moves up, and
     `git config --get-all gittools.favorite` names it. The toolbar's Mark/Unmark As
     Favorite does the same.
224. Show My Branches: only branches holding a commit with your `user.email` stay; without
     `user.email`, `Set user.email in git to see your branches.`
225. Hide Git Branches: the tree narrows to its toolbar; press it again to bring it back.
226. Branches Pane Settings ⋮: On Single Click (Update Branch Filter / Navigate Log to
     Branch Head), Group by Directory, Show Tags, each ticked while on; with Navigate Log, clicking
     a branch selects its head commit.
227. Graph Options ◇: Topologically, First Parent and No Merges each change the list and its
     lines; Collapse Linear Branches draws folded runs as a dotted line.
228. View Options ⊞: Compact References View, Tag Names, Long Edges, Commit Timestamp,
     References on the Left, Columns ▸, and Highlight My Commits (bold), Merge Commits (dim),
     Current Branch; after restarting Herdr the choices stay, and another Log panel follows.
229. Click a commit, Shift-click another, Cmd-click one in between: Commit details reads
     `N commits selected` with one row per commit and their files.

**VCS widget and VCS Operations popup**

230. The VCS widget reads `main` with ↓1 after a fetch that brings a commit, ↑1 after a
     local commit, and the 7-char hash on a detached HEAD, as the Branch tree's `HEAD (…)`.
231. Click it: a 380×520 popup with `Search for branches and actions`, Update Project…,
     Commit…, Push…, New Branch…, New Worktree…, Checkout Tag or Revision…, then Recent,
     Local, Remote and Tags; typing narrows branches and actions together. A branch
     whose remote branch was deleted and pruned (`git fetch --prune`) shows no
     `origin/…` on its right, and its › menu has Update and Checkout and Update off and
     no Tracked Branch; the Branch tree's row and menu say the same.
232. Checkout Tag or Revision… with a tag name: HEAD is detached at it; an unknown name
     shows a notification.
233. New Worktree…: `New Worktree` with Source branch ▾, New branch, Location and Create
     Worktree and Open; a branch checked out elsewhere shows `The selected branch is
     already checked out in another worktree`, which goes as soon as New branch is on (the
     source is then only where the new branch starts); Create opens a new space on that
     folder.
234. Press `cmd-shift-v` with the Commit panel showing: a `VCS Operations` popup with
     group Git and numbered items; press a number to run one, Esc closes it. With only the
     Files panel showing, nothing opens; with `Console` in front of the Git panel and the
     Commit panel closed, nothing opens either, and nothing opens later on its own.
235. Pick Git Console: the Git panel shows with `Console` in front (in a layout without
     the Git panel, a `Console` space tab); it lists the git commands git-tools ran with time,
     repository, command and output, a failure with `Exit code N`; a new commit's commands
     follow at once. A `Today` row stands over today's commands, and records from earlier
     days sit under a row with their date (`Yesterday` for the day before).
236. Make a git-tools write fail (a commit whose pre-commit hook prints a line and exits
     1, or a push from the Push dialog whose pre-push hook prints 80 lines of 60 characters
     and exits 1):
     its error strip has View in Console, which brings the Git panel's Console tab to the
     front, scrolled to its end: the failed command and its exit code show even
     if the console had been scrolled up. A read's failure (Refresh a `Compare` tab after
     deleting one of its branches) shows git's words without View in Console. For that
     push the console shows the hook's first lines, a row `… N characters left out …`, the
     hook's last lines and `error: failed to push some refs to …`; the Push dialog's error
     and the strip of another Commit panel on the repository end with that line too, after
     a line `… N characters left out …` (`… N자 생략 …` in Korean).

**Button and menu icons**

237. Toolbar and menu icons are in color at 16px; a disabled button draws the same shape in
     gray; branch rows show the colored branch, current branch and tag icons; tree arrows,
     folders and the search magnifier are in the text color, in a light and a dark theme.

**Korean, git operations**

238. On a Korean computer the new screens read in Korean: the commit menu (`현재 브랜치를
     여기로 재설정…`, `여기부터 대화식으로 리베이스…`, `여기까지의 내용을 모두 푸시…`), the
     Commit panel's `커밋` and `스태시`, the `충돌` dialog, the `VCS 작업` popup and the
     widget's `⚠ main 병합 중`.

**History edits through Smart, and the rest** (`feature` with three unpushed commits and
a changed, staged tracked file)

239. With that change, run each of Edit Commit Message… on an older commit, Drop Commits,
     Squash Commits…, Interactively Rebase from Here…, Extract Selected Changes to
     Separate Commit… and Drop Selected Changes: each opens `Git Rebase Problem` listing
     the file; `Smart Rebase` rewrites the history, the change comes back staged, and the
     edit's own notification shows (`Dropped 1 commit` and so on). When it stops on a
     conflict, `Local changes are kept in the stash` shows and the Conflicts dialog opens.
240. With the same change, Fixup… and Squash Into… don't open the Smart dialog: they
     commit the checked change into the target.
241. With a local change in the way, Cherry-Pick a commit `main` already has through Smart
     Cherry-Pick: `Nothing to cherry-pick` shows; Revert Commit through Smart Revert:
     `Revert successful` with the hash and subject.
242. Commit details toolbar → View Options: `Group By: Directory` is checked; uncheck it:
     the files are a flat list with their folders dim; another Log panel follows, and after
     restarting Herdr it stays off.
243. VCS widget popup → a branch: the menu opens beside the row clicked, and holds `Compare
     with '<current>'` and `Show Diff with Working Tree`, each opening its tab.
244. `cmd-shift-v` → New Worktree… opens the New Worktree dialog from the Commit panel and
     from the Log panel alike. Branches… opens the VCS widget popup from both too; with
     only the Log panel showing, Push… is there and Rollback… isn't.

**Patches and remotes** (a practice repository with a remote, local changes to `a.txt`
and `b.txt` and a new file `c.txt`)

245. Check `a.txt` alone in the Commit panel, type a message, then `cmd-shift-v` → Patch ▸ →
     Create Patch…: `Create Patch` shows the changes with only `a.txt` checked, the
     message box holds the draft, and the counts read `1 modified`. Create Patch… closes
     it and opens Patch File Settings offering `<branch>__<message's first line>.patch`;
     To file writes a patch with `a.txt` only, To clipboard puts it on the clipboard.
     `git status` and the staging are as before.
246. With only the Log panel showing, Create Patch… has every changed file checked.
247. Patch ▸ → Apply Patch…: type that patch's path; within about half a second its files
     show (`modified`); 📁 shows only in a space on this computer. Uncheck nothing and
     press OK: `a.txt` changes and nothing is staged. A patch of two files with one
     unchecked changes only the checked one.
248. Patch ▸ → Apply Patch from Clipboard… with the patch on the clipboard: its files show
     at once. With plain text on the clipboard: `This is not a patch.` and OK is off.
249. Apply a patch that doesn't fit the file but merges: the notification `Patch applied
     with a 3-way merge. Its files are staged.` One that conflicts: the Conflicts dialog
     opens with the file.
250. `cmd-shift-v` → Manage Remotes…: `Git Remotes` lists Name │ URL with `origin`; the
     toolbar has + (Add), the bin (Remove) and the gear (Edit), and OK. A remote whose URL
     is `https://person:secret@host/r.git` or `https://host/r.git?private_token=secret`
     shows as `https://***@host/r.git` or `…?private_token=***`; Edit on it shows the URL
     whole in its URL box.
251. Press +: an empty `Define Remote` with the name box focused; enter `second` and a URL
     with Fetch from the remote checked: `second` is in the table and its remote branches
     are in the Branch tree. The same name again shows git's words; with the name or URL
     empty, OK is off.
252. Double-click `second` (or the gear): `Define Remote` with its name and URL; change the
     URL: `git remote -v` shows it. The bin: `Remove the remote second? …`; Remove takes
     it and its remote branches out, and the table reads again.

**Widget, menus, dialogs** (macOS, a branch `a-rather-long-branch-name-for-the-widget`)

253. The VCS widget sits right after the Changes button with no empty space before the Git
     button. Check out the long branch, then `main`: the block widens and narrows with
     the name, and the long name is cut. With an operation in progress (≫ ■) it still
     fits.
254. Click the widget: the popup opens 2px below it without covering it, inside the
     window.
255. In the popup, branch rows have ›. Click one, right-click it, or press Enter or →: the
     popup stays open and the branch's menu shows beside the row (on the popup's left);
     an item runs when pressed; ← and Esc close the menu and leave the popup open, also
     when the menu was opened with the mouse. Type a name and press ↓: the first matching
     branch is highlighted, not a group's head. On the current branch,
     `Tracked Branch 'origin/main'` turns the menu into `origin/main`'s menu in place.
256. Mark a branch as a favorite: in the popup's Local and Remote groups ★ branches come
     first, then the current branch, then by name; the Branch tree keeps the current
     branch first.
257. Update Project, Pull, Push and Fetch each show the Progress bar at the bottom of the
     Commit panel and of the Log panel, with the operation's name and a sliding bar; with
     the Stash tab showing too; it goes away when the write ends.
258. Right-click the long branch in the Branch tree, and open its menu in the widget popup:
     every item reads to its end, and a branch name longer than 30 characters loses its
     middle (`Rebase 'main' onto 'a-rather-long-b…for-the-widget'`).
259. Open New Branch…, New Tag…, Git Reset and Update Project: each card is as tall as
     what it holds, with rounded corners, a line and a shadow, and no empty space under
     the buttons; the Conflicts, Push, Rollback and Restore dialogs fill their height as
     before. In Korean too.

**Conflicts, Smart and the rest** (the conflict repository of 142)

260. While `a.txt` is in conflict, edit it by hand and press Accept in the Conflicts
     dialog: `Overwrite Changes` is a small card over the dialog with the dialog dim
     behind it; Esc, Enter and Cancel work on it, and Esc closes only the card.
261. Resolve Manually, then edit `a.txt` in a terminal and press Apply Changes (or Save and
     Close): a question says the file was changed on disk, with Overwrite. Edit it by
     hand before opening and press Accept Left: the overwrite question shows first.
     In Resolve Manually, take one side with » and close with ×: no question, `a.txt`
     now holds that result and is still in conflict (`git status` shows it unmerged, the
     staging unchanged); Resolve Manually again shows that result. Close without changing
     anything: the file is untouched.
262. With two simple conflicts, one of them edited by hand, press Resolve All Simple
     Conflicts: the edited file stays as you left it and the bottom reads `1 file edited
     by hand was left as it is.` A file at the repository's top shows no folder beside
     it. The dialog's bottom Close closes it.
263. On `main`, with a commit that changed line 1 of `a.txt` (`feature` has another line
     1), change line 3 and stage it, then Smart Checkout `feature`: a warning `Local
     changes came back unstaged` shows and the change is there, unstaged.
264. Hover a stash row, the Branch tree's ⋮ and the Log toolbar's ⋯ until the tooltip
     shows, then open the menu: no tooltip covers the first item; after the menu closes,
     hovering shows the tooltip again.
265. Update Project with Merge on `main` behind `origin/main`: the merge commit reads
     `Merge remote-tracking branch 'origin/main'`; on another branch it ends with
     ` into <branch>`.
266. In Rebasing Commits, Reword a commit and press ⌘↩ in its new message box: the row
     reads Reword and the message changes. ⌘↩ inside Edit Commit Message, Squashed Commit
     Message and Extract Selected Changes confirms them too. In all four the message box
     has the keyboard as soon as it shows: typing goes into it without a click. Rebasing
     Commits itself takes its keys (↑ ↓, P, R, D) right after it opens from the menu.
267. In Commit details, right-click a file the commit added → Show Changes to Parents: the
     whole file shows as added. On a merge commit's file: one tab per parent, each named
     `<file> (<parent's 8-char hash>)`; with either tab focused, the Branch tree, the
     Commit panel and the VCS widget show that repository, and both tabs' panes are
     under `git-tools.tabs`.
268. In a space whose terminal has `cd`'d into another repository, Pull and look at the
     `Update Info` tab: the Branch tree, the Commit panel and the VCS widget show that
     repository while the tab has the focus; click the terminal: they follow it. The
     same with a Diff tab, a Diff kept beside a pane, a Compare tab, History up to, and
     Show Repository at Revision.
     The app home's `shared.json` has the tab's pane under `git-tools.tabs`; after the tab
     closes, its entry goes once another git-tools tab or pane opens. Keep two files' Diffs
     beside one terminal, quit the app and start it again: with either Diff focused, the
     panels show that Diff's repository, and `git-tools.tabs` still has both panes.
269. With an untracked file at a path an older commit has, Hard Reset to that commit:
     Restore Rolled-Back Changes… lists `Reset` with that file; move HEAD back and Restore
     brings the file back.
270. Set the remote's URL to `https://user:secret@host/repo.git` and Fetch: the Git console
     shows `https://***@host/repo.git` in the command and the output. Set it to
     `https://host/repo.git?private_token=secret` and Fetch, then Push: the console, the
     error strip and the Push dialog's target line show `?private_token=***`.
271. Commit a message whose second line starts with `#` (also with `git config
     commit.cleanup strip`): the line is in the commit. With `merge.autoStash` and
     `rebase.autoStash` set, a merge or rebase blocked by a local change opens the Smart
     dialog and leaves no stash of git's own.
272. In Commit details of an older commit, stage a change to one of its files and pick
     Revert Selected Changes on it: the error strip says `Staged changes to <file> would go
     into the revert commit: unstage or commit them first.`, and nothing changes.
273. With a repository's terminal focused, switch to another layout and back
     (`herdr-app do layout.switch '{"name":"main"}'`, then `'{"name":"git-tools"}'`): the Log
     panel, the Commit panel and the VCS widget fill in within about 2 s, three times in a row.
     With Files picked in the right panel, do the same round trip: the focused repository's
     tree fills in without another click.
274. With the Log panel shown, move the focused tab to a repository the panel hasn't shown
     (`cd` there): by the next frame it shows the three columns with their skeletons and
     none of the folder left's commits, and the columns don't move when the commits come.
     At 600px inside the card, with the Branch tree shown, Hide is whole while the panel
     looks and once it has found the repository, the widget on a long branch name
     included. A `cd` into a submodule's folder ends on the submodule's commits, and its
     write buttons write there. In the round trip of 273 the panel shows the three columns
     from its first frame. On a folder outside any repository it ends on the toolbar and
     the notice. Pick a commit, then a tab of the same space on another folder of the same
     repository: the first time there the columns' skeletons show until the search answers,
     then the same rows with that commit picked and its Commit details; back, and between
     the two from then on, nothing on the panel changes. To a tab outside any repository and
     back: the commit is picked again from the first frame back, its subject and author in
     Commit details at once and its files a moment later.

**Git panel**

275. Show the Git panel (Git button): `Git`, `Log` underlined and `Console` above the
     Log panel, Hide at the right; the Log panel's toolbar has no Hide of its own. Press
     `Console`: the console shows at once, underlined; press `Log`: the Log panel is back
     at once as it was (no skeleton, the same commit picked and the list where it was).
276. With `Console` in front, commit from a terminal in the repository the Log panel
     shows and wait 15 s: the Log panel stops its checks meanwhile, as with the panel
     hidden (no `for-each-ref` in a `ps` loop); press `Log`: the new commit shows within a
     second, after one check.
277. Hide the panel with its Hide, `cmd-shift-g` and the Git button: each hides and shows
     it whole, with the tab in front as it was. Show Git Log (`cmd-shift-v`) shows it with
     `Log` in front; Git Console there and View in Console on a failure with `Console` in
     front, at the end. Switch to `main` and back: the tab in front and the height stay.
278. In the console, Clear All: the lines go, `Cleared. Commands run from now on show
     here.`; a commit's commands then show alone under a day row. A `Console` space tab
     opened in another layout still shows the older lines; View in Console on an earlier
     failure shows the whole log again, at its end, and that space tab doesn't move.
279. Over a `git-tools` layout from before the Git panel (`git-log` a block), the Log
     panel shows and hides as before, its own Hide included, and Git Console opens a
     `Console` space tab. `node install.mjs` makes it the Git panel with the height and
     shown state kept.
280. In the console, Soft-Wrap: the button shows selected and a line longer than the list
     goes on in the rows under it (a command's under its text, an output's at its indent),
     no row's end hidden, Hangul lines and a commit subject with a few emoji (`✅ ☕ ⭐`)
     included; a row full of emoji may lose its end (README's known limits). Narrow the panel: the rows cut again and
     the top row stays at the top. Another space's console follows, and after a Herdr
     restart it is still on. Off, each line is one row again. With a full log (512 KiB,
     a quarter of its lines Hangul), turning it and narrowing the panel land within a second,
     and no "This view could not be re-rendered" strip shows.
281. In a Log tab in a pane beside a shell, narrow the Commit list to about 400px, in
     English and in Korean: the filter row holds the search box and ⋯, nothing cut. Widen
     it step by step: Branch, User, Date and Path come back into the row in that order,
     and ⋯ goes once all four fit. At about 300px with a Path filter set, the search box
     shows a few letters of its placeholder, its toggles are in ⋯'s popup and nothing is
     drawn over ⋯ or Clear all filters; at about 280px Clear all filters is in ⋯'s popup too.
     Press ⋯, then Date in its popup: Date's popup opens under it with ⋯'s still open.
     Press in its first date box and type: the letters land there and both stay open. Pick
     `Last 7 days`: both close, ⋯ is lit and its tooltip says `Date: Last 7 days`. Open ⋯
     and Date again and press Date's `x`: the filter clears, Date's popup closes and ⋯'s
     stays open. Open Date again and press outside both: both close. Narrow the Herdr
     window until ⋯'s popup can't hold its buttons, values set, in one row: they wrap, every
     `x` in reach. Where the Log panel's toolbar has the VCS widget, on `main`, the four
     stay in a Commit list about 780px wide.
282. In the Log panel, click one commit after another, then hold ↓ through the list:
     Commit details never shows its skeleton or a blank tree between two commits whose
     files come at once, and the message under the tree doesn't jump. With a commit's
     files shown, click another and at once click a file row or press ↓ in the tree:
     nothing happens until the new commit's files are in.

**File popup and File tab** (the Files panel's practice repository, with `a.txt` saved
with `\r\n` line ends)

283. Press a file, then double-click another: one File popup each time, and the
     double-click's popup stays open. Esc, `×` and a click beside it close it. With a
     popup open, double-click another file: the first click closes the popup, the second
     opens the other file's. Type in the search box, Enter, then Esc: the popup closes and
     typing goes on in the box.
284. In a File popup, scroll down, then Keep Beside: a pane right of the pane that had the
     focus, titled with the file's name, its cursor on the line that was at the popup's
     top, that line the editor's first line, and the keyboard in it. Open in New Tab does the same
     in a tab. With the focus on a layout block's terminal there is no Keep Beside.
285. A changed file's File popup → Show Diff: its Diff popup takes the File popup's place,
     and its Keep Beside opens beside the same pane. A clean file's File popup left open:
     change the file from a terminal, Show Diff comes; commit it, Show Diff goes.
286. Cmd-click (Ctrl-click on Windows and Linux) a file in the tree and in the search results: its File tab beside the
     focused pane at once, no popup; Cmd-click a folder folds it. With the focus on no
     pane, a Cmd-click opens the popup (no Keep Beside). The row menu's Open Beside and
     Open in New Tab open the same; Open Beside isn't listed with the focus on no pane.
287. In a File tab, type: `● Unsaved`; leave the tab and come back: still unsaved, nothing
     written. `cmd-s` (`ctrl-s` on Windows and Linux; and Save): written, the mark goes. Undo back to what is on disk:
     the mark goes without a save.
288. In `a.txt`'s File tab add a line and save; `od -c a.txt` shows `\r \n` at every line
     end, the new one included.
289. With edits, change the file from a terminal: the band `The file changed on disk…`;
     Save is off. Overwrite writes the edits; again with Reload from Disk, the file's text
     comes in and the edits go. Without edits, a change from a terminal shows in the tab
     within about 2 s. In a file of 200 lines, scroll to line 100 and click there: a line
     added at the top, one changed at line 150 and Reload from Disk each leave the same text
     under the cursor and the same lines in view; Cmd+Z then brings back what was shown.
     A line added at the top and one changed below the cursor in one write, in a `\n` file
     and a `\r\n` one, leave the cursor on the same text too.
     In a pane about 160px wide the conflict band and a failed save's strip show every line.
290. With edits, delete the file from a terminal: `The file was deleted on disk. Your edits
     are kept.`; Save Again makes it with the edits. Without edits it shows `Deleted on
     disk`; an edit then shows `Deleted on disk` and `● Unsaved` both, and Save makes it
     again. A File tab opened on a file deleted just before shows `This file is no longer
     available`, not the skeleton.
291. `chmod 444` a file and save edits in its File tab: `Not saved: no permission to write
     this file. Your edits are kept.` under the header; the file is unchanged and the
     edits stay. `chmod 644` and save: written. `chmod 555` its folder and save: the same
     strip (`Permission denied`). With no edits, `chmod 000` the file: the tab and its
     popup show `This file can't be read`; with edits, they stay and the header says
     `Can't read the file on disk`.
292. A file with Latin-1 bytes (`printf 'caf\xe9\n' > l1.txt`): its File tab says
     `Read only · not UTF-8 text` (or it can't be read); nothing can be typed. A file
     over 400,000 characters: `Read only · over 400,000 characters` and the popup's rows.
293. In a space on another machine, edit and save a file: the file there holds the edits;
     `git-tools/remote-saves/` in the app home is empty afterwards, also when the tab is
     closed right after Save. A file there made read-only: `Not saved: no permission…`. With
     edits, delete the file there and make it again with `chmod 000`: the tab says `Deleted
     on disk` (Herdr reads it as none), and Save Again says `Not saved: the file there
     can't be read…`.
294. Close a File tab with unsaved edits: it closes without a question (README's known
     limits).

**Peek** (an agent whose sub-agent works in another repository, a worktree)

295. Click the sub-agent in the sidebar: the peek opens, and the Log panel, the Commit panel, the
     Files panel and the VCS widget under it go on showing the repository they showed
     (no skeleton, the widget's branch unchanged). Commit in that first repository from
     outside Herdr (another terminal app), then close the peek with ✕: within about 1 s the new commit is in
     the Log panel and the Commit panel, without Refresh.
