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
export function includedCache() {
  let from = null, values = null, on = null, included = null, rows = null;
  const take = (panel) => {
    if (from && INCLUDED_FROM.every((key, i) => from[i] === panel[key])) return values;
    from = INCLUDED_FROM.map((key) => panel[key]);
    values = Object.fromEntries(INCLUDED_FROM.map((key, i) => [key, from[i]]));
    on = null; included = null; rows = new WeakMap();
    return values;
  };
  const onOf = (v) => (on ??= v.locked.size ? new Set([...v.picked, ...v.locked]) : v.picked);
  return {
    on: (panel) => onOf(take(panel)),
    included(panel) {
      const v = take(panel);
      if (!included) {
        const checked = onOf(v);
        included = [...v.changes, ...v.unversioned].filter((file) => checked.has(file.path));
      }
      return included;
    },
    isLocked(panel, row) {
      const v = take(panel);
      let locked = rows.get(row);
      if (locked === undefined) {
        locked = v.locked.size > 0 && row.paths.length > 0 && row.paths.every((path) => v.locked.has(path));
        rows.set(row, locked);
      }
      return locked;
    },
  };
}
