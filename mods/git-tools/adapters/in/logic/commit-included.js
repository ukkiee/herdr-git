// The Commit panel's Included files and its locked rows (view-commit.js), worked out once
// per change of the fields they come from instead of on every frame: during a merge that
// staged thousands of files, going over all of them takes milliseconds each render, and a
// render is cut short at about 50 ms.
//
// INCLUDED_FROM: those fields, the only ones the answers read. The answers stand while each
// field holds the same object: the panel puts a new list or set in place when one changes
// and never changes one in place (commit-included.test.mjs reads view-commit.js for that).
export const INCLUDED_FROM = Object.freeze(["changes", "unversioned", "picked", "locked"]);

// includedCache() → { on(panel), included(panel), isLocked(panel, row) }:
//   on: the checked paths, picked and locked together, as a Set (the picked Set itself while
//     nothing is locked)
//   included: [{ path, status }], the checked files of both groups in list order. Shared
//     between calls: read it, don't change it.
//   isLocked: whether the operation staged every path of the row (row.paths), so its
//     checkbox stays checked and off. Kept by row object: rows are built anew when what
//     they list changes.
// What it worked out sits in its own fields, each a list, set or map: the panel keeps the
// cache in a field, and a closed panel is emptied by letGo (main.js close), which reaches a
// plain object's fields one level down but nothing a closure holds. So no field may hold a
// plain object, and the methods read `this`: letGo puts a copy in the panel's field.
export function includedCache() {
  return {
    // The objects the answers come from, in INCLUDED_FROM order; [] until the first ask
    // and once emptied, which no panel's fields match.
    from: [],
    checked: null,
    files: null,
    rows: new WeakMap(),
    take(panel) {
      if (this.from.length === INCLUDED_FROM.length && INCLUDED_FROM.every((key, i) => this.from[i] === panel[key])) return;
      this.from = INCLUDED_FROM.map((key) => panel[key]);
      this.checked = null; this.files = null; this.rows = new WeakMap();
    },
    checkedOf(panel) {
      return (this.checked ??= panel.locked.size ? new Set([...panel.picked, ...panel.locked]) : panel.picked);
    },
    on(panel) {
      this.take(panel);
      return this.checkedOf(panel);
    },
    included(panel) {
      this.take(panel);
      if (!this.files) {
        const checked = this.checkedOf(panel);
        this.files = [...panel.changes, ...panel.unversioned].filter((file) => checked.has(file.path));
      }
      return this.files;
    },
    isLocked(panel, row) {
      this.take(panel);
      let locked = this.rows.get(row);
      if (locked === undefined) {
        locked = panel.locked.size > 0 && row.paths.length > 0 && row.paths.every((path) => panel.locked.has(path));
        this.rows.set(row, locked);
      }
      return locked;
    },
  };
}
