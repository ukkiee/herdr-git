// The edit facts a commit menu last read (git-rewrite.js readEditFacts), kept so the next
// right-click on the same commits opens with its items settled. Pure: no herdr import
// (facts-cache.test.mjs).
//
// Facts are kept for the refs' present state only (git-log.js readRefsState, which the Log
// panel reads on every poll and tells the cache, at): they hold while no branch, tag or HEAD
// has moved. The facts read no tag (readEditFacts looks at HEAD, branches and remote
// branches), so a tag rename the state can miss leaves no stale fact. A big repository's
// state is hundreds of kilobytes, so the cache holds none but the present one: facts read at
// an older state are dropped, also when their read ends after the move.
// What that state doesn't show (an operation begun, files changed) git-tools' own writes
// announce, and the panel clears the cache then; the menu also reads again behind every
// opening and corrects what changed.

// How many sets of commits are kept: right-clicks move among a few nearby commits.
export const CACHE_MAX = 32;

// factsKey(repo, hashes) → the key of `hashes` (in their order) in the repository `repo`
// ({ root, on }), or null when there is nothing to key.
export function factsKey(repo, hashes) {
  if (!repo?.root || !hashes?.length) return null;
  return `${repo.on ?? ""}\0${repo.root}\0${hashes.join(" ")}`;
}

// factsCache(max) → { at(refs), get(key, refs), put(key, refs, facts), clear(), size() }
//   at: the refs' present state, or null (none known, the panel closed). Facts kept at
//   another state go; the same state keeps them (and holds the string given last).
//   get: the facts kept for `key`, when `refs` is the present state; else null.
//   put: keeps facts that were read (ok) at the present state, replacing the key's older
//   ones; facts read at another state are dropped. Past `max` keys the one used longest ago
//   goes. clear: forgets the facts, the present state stays.
export function factsCache(max = CACHE_MAX) {
  const kept = new Map();
  let present = null;
  return {
    at(refs) {
      if (refs !== present) kept.clear();
      present = refs ?? null;
    },
    get(key, refs) {
      const facts = key == null || refs == null || refs !== present ? null : kept.get(key);
      if (!facts) return null;
      kept.delete(key);
      kept.set(key, facts);
      return facts;
    },
    put(key, refs, facts) {
      if (key == null || refs == null || refs !== present || !facts?.ok) return;
      kept.delete(key);
      kept.set(key, facts);
      while (kept.size > max) kept.delete(kept.keys().next().value);
    },
    clear() { kept.clear(); },
    size() { return kept.size; },
  };
}

// menuFacts(kept) → { now(), first(facts), done(facts), late() }: what a commit menu's model
//   gets as its facts (log-menus.js ctx: { edit?, editPending? }) while they are read.
//   kept: the facts kept for these commits (factsCache get), or null.
//   now(): the present answer. Each call below returns it, the same object when nothing
//   changed, so the menu redraws only on a change.
//   first(facts): all but the local changes answered (readEditFacts first). Kept facts are
//     whole already and stay.
//   done(facts): the read ended. Facts that were read replace the kept ones where they
//     differ; a failed read keeps the kept ones, else leaves the items to check when picked.
//   late(): FACTS_WAIT passed with the read still going. Nothing waits any more: what is
//     known holds (git status may be all that is left) and the rest checks when picked.
export function menuFacts(kept) {
  let now = kept ? { edit: kept } : { editPending: true }, read = false;
  return {
    now: () => now,
    first(facts) {
      if (!kept && !read && facts) now = { edit: facts, editPending: true };
      return now;
    },
    done(facts) {
      read = true;
      if (facts?.ok ? !sameFacts(kept, facts) : !kept) now = facts?.ok ? { edit: facts } : {};
      return now;
    },
    late() {
      if (!read && now.editPending) now = now.edit ? { edit: now.edit } : {};
      return now;
    },
  };
}

// sameFacts(a, b) → whether `b` shows the menu nothing `a` didn't: equal but for git's own
// words (out, err).
export function sameFacts(a, b) {
  const plain = (f) => (f ? JSON.stringify({ ...f, out: undefined, err: undefined }) : null);
  return plain(a) === plain(b);
}
