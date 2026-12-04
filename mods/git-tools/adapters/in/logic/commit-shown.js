// What the Commit panel draws from its own fields, to tell whether a read changed any of it
// (view-commit.js). render keeps shownOf(panel); a read that ends with the same values
// (sameShown) asks for no redraw. A folder whose ignored files change all the time (a dev
// server's cache, a log) wakes a read after read that finds nothing new, and every redraw
// is the whole window's.
//
// SHOWN: the fields render, the rows and the commit form draw from, which a read or
// anything that leaves the redraw to the next read may set. commit-shown.test.mjs fails when
// the read sets a field, or render reads one, that is neither here nor in its list of fields
// a read leaves alone or nothing draws.
export const SHOWN = Object.freeze([
  "repo", "notRepo", "missing", "folder", "error", "writeError", "note", "op", "last",
  "changes", "unversioned", "hasHead", "detached", "locked", "paths", "picked", "grouped",
  "rows", "at", "selected", "read", "waiting",
]);

// shownOf(panel) → the values drawn now: the SHOWN fields as they are, and whether a read
// runs (the refresh button turns while it does). The values are kept as they are, not
// copied: a read puts new lists and sets in place, it doesn't change the ones drawn.
export function shownOf(panel) {
  const shown = { reading: panel.reads.busy() };
  for (const key of SHOWN) shown[key] = panel[key];
  return shown;
}

// sameShown(a, b): the same values field by field, by content (a read builds new lists and
// sets even when nothing changed). false when either is missing: nothing was drawn yet.
export function sameShown(a, b) {
  if (!a || !b) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => same(a[key], b[key]));
}

// Content equality for what a read builds: plain objects, arrays, Sets of paths (members
// compared as they are, in any order), Maps. Functions and class instances only equal
// themselves.
export function same(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!same(a[i], b[i])) return false;
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size) return false;
    for (const v of a) if (!b.has(v)) return false;
    return true;
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !same(v, b.get(k))) return false;
    return true;
  }
  const proto = Object.getPrototypeOf(a);
  if (proto !== Object.getPrototypeOf(b) || (proto !== Object.prototype && proto !== null)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const key of keys) if (!Object.prototype.hasOwnProperty.call(b, key) || !same(a[key], b[key])) return false;
  return true;
}
