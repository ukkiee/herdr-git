// node graph.test.mjs: where the commit graph puts dots and lines (pure, no git).
import assert from "node:assert/strict";
import { layoutGraph, collapseLinear, reachableFrom, longEdges, graphWindow, lineReach, linesIn, fitLabels } from "./graph.js";

// Commits as git-log.js gives them, newest first: [hash, ...parents].
const commits = (...list) => list.map(([hash, ...parents]) => ({ hash, parents }));
const line = (from, to, color) => ({ from, to, color });
// `from`: the lane at the row's top edge, `to`: the lane at its bottom edge; null is the
// row's own dot. What a row draws, without the bookkeeping fields.
const drawn = (rows) => rows.map((r) => ({ lane: r.lane, color: r.color, lines: r.lines }));

// A straight line: one lane, one color, every dot joined to the next.
{
  const { rows, carry } = layoutGraph(commits(["a", "b"], ["b", "c"], ["c"]));
  assert.deepEqual(drawn(rows), [
    { lane: 0, color: 0, lines: [line(null, 0, 0)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(null, 0, 0)] },
    { lane: 0, color: 0, lines: [line(0, null, 0)] },
  ]);
  assert.deepEqual(carry.lanes, [], "nothing is left open after the root commit");
  assert.deepEqual(rows.map((r) => r.cols), [1, 1, 1]);
}

// A branch: two tips on the same parent. The second tip gets its own lane and color,
// and both lanes run into the parent's dot.
{
  const { rows } = layoutGraph(commits(["a", "c"], ["b", "c"], ["c"]));
  assert.deepEqual(drawn(rows), [
    { lane: 0, color: 0, lines: [line(null, 0, 0)] },
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(null, 1, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, null, 1)] },
  ]);
  assert.deepEqual(rows.map((r) => r.cols), [1, 2, 2]);
}

// A merge: the first parent stays in the merge's lane, the second opens a lane in a
// new color, which its commits keep until they reach the fork.
{
  const { rows, carry } = layoutGraph(commits(["m", "a", "b"], ["a", "c"], ["b", "c"], ["c"]));
  assert.deepEqual(drawn(rows), [
    { lane: 0, color: 0, lines: [line(null, 0, 0), line(null, 1, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, 1, 1), line(null, 0, 0)] },
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(1, null, 1), line(null, 1, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, null, 1)] },
  ]);
  assert.deepEqual(carry.lanes, []);
}

// A merge whose second parent already has a lane (another branch is on its way there):
// the merge's line joins that lane instead of opening a third.
{
  const { rows } = layoutGraph(commits(["x", "p"], ["m", "a", "p"], ["a", "p"], ["p"]));
  assert.deepEqual(drawn(rows), [
    { lane: 0, color: 0, lines: [line(null, 0, 0)] },
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(null, 1, 1), line(null, 0, 0)] },
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(1, null, 1), line(null, 1, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, null, 1)] },
  ]);
}

// Several branches that cross: a lane that ends is free for the next branch, and a
// lane in use is never given to another commit.
{
  // lanes:  a(0) b(1) c(2); b ends at d, then e takes lane 1 again.
  const { rows } = layoutGraph(commits(["a", "d"], ["b", "d"], ["c", "f"], ["d", "f"], ["e", "f"], ["f"]));
  assert.deepEqual(rows.map((r) => r.lane), [0, 1, 2, 0, 1, 0]);
  assert.deepEqual(rows.map((r) => r.color), [0, 1, 2, 0, 3, 0]);
  assert.deepEqual(rows[3].lines, [line(0, null, 0), line(1, null, 1), line(2, 2, 2), line(null, 0, 0)]);
  assert.deepEqual(rows[5].lines, [line(0, null, 0), line(1, null, 3), line(2, null, 2)]);
  assert.deepEqual(rows.map((r) => r.cols), [1, 2, 3, 3, 3, 3]);
}

// A parent outside the batch: its lane stays open in `carry`, and the next batch goes on
// in the same lane and color.
{
  const first = layoutGraph(commits(["a", "c"], ["b", "x"]));
  assert.deepEqual(first.carry.lanes, [{ hash: "c", color: 0 }, { hash: "x", color: 1 }]);
  assert.deepEqual(first.rows[1].lines, [line(0, 0, 0), line(null, 1, 1)]);
  const second = layoutGraph(commits(["x"], ["c"]), first.carry);
  assert.deepEqual(drawn(second.rows), [
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(1, null, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0)] },
  ]);
  // The carry handed in is not changed: reading the same batch again gives the same rows.
  assert.deepEqual(first.carry.lanes, [{ hash: "c", color: 0 }, { hash: "x", color: 1 }]);
  assert.deepEqual(layoutGraph(commits(["x"], ["c"]), first.carry).rows, second.rows);
}

// A bigger history with long-lived branches, merges both ways and an octopus merge.
// History is written oldest first here and reversed, as git lists it.
const history = [];
{
  let n = 0;
  const add = (...parents) => { const hash = `h${n++}`; history.push({ hash, parents }); return hash; };
  let main = add(), dev = main, fix = null;
  for (let i = 0; i < 60; i++) {
    if (i % 3 === 0) main = add(main);
    if (i % 2 === 0) dev = add(dev);
    if (i % 7 === 3) fix = add(main);
    if (i % 7 === 5 && fix) { fix = add(fix); main = add(main, fix); fix = null; }
    if (i % 10 === 9) dev = add(dev, main);
    if (i % 20 === 19) main = add(main, dev);
    if (i === 30) { const x = add(main), y = add(dev); main = add(main, x, y); }
  }
  add(main); add(dev);
  history.reverse();
}

// Lanes don't break or overlap: every line leaving a row's bottom edge is picked up at
// the next row's top edge in the same lane and color, each lane at an edge carries one
// commit's line only, and a dot sits on the lane its lines come from.
{
  const { rows, carry } = layoutGraph(history);
  assert.equal(rows.length, history.length);
  const index = new Map(history.map((c, i) => [c.hash, i]));
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const tops = new Map();
    for (const l of row.lines) {
      if (l.from === null) continue;
      assert.ok(!tops.has(l.from), `row ${i}: one line per lane at the top edge`);
      tops.set(l.from, l.color);
    }
    const bottoms = new Map();
    for (const l of row.lines) {
      if (l.to === null) continue;
      if (bottoms.has(l.to)) assert.equal(bottoms.get(l.to), l.color, `row ${i}: lines that share a lane share its color`);
      bottoms.set(l.to, l.color);
    }
    const next = i + 1 < rows.length ? new Map(rows[i + 1].lines.filter((l) => l.from !== null).map((l) => [l.from, l.color])) : new Map(carry.lanes.flatMap((lane, at) => (lane ? [[at, lane.color]] : [])));
    assert.deepEqual([...bottoms].sort(), [...next].sort(), `row ${i}: the bottom edge matches the next row's top edge`);
    // Lines into the dot arrive in the dot's lane or bend into it; one of them (if any) is the lane itself.
    const into = row.lines.filter((l) => l.from !== null && l.to === null);
    if (into.length) assert.ok(into.some((l) => l.from === row.lane && l.color === row.color), `row ${i}: the dot is on a lane that reaches it`);
    // One line out per parent (parents in this history are all different).
    assert.equal(row.lines.filter((l) => l.from === null).length, history[i].parents.length, `row ${i}: a line to each parent`);
    assert.ok(row.cols > Math.max(row.lane, ...row.lines.map((l) => Math.max(l.from ?? 0, l.to ?? 0))), `row ${i}: cols covers every lane drawn`);
  }
  // Every child's line really ends at its parent: follow the first parent's lane down.
  for (let i = 0; i < rows.length; i++) {
    const parent = history[i].parents[0];
    if (!parent) continue;
    let lane = rows[i].lines.find((l) => l.from === null).to;
    for (let j = i + 1; j < index.get(parent); j++) {
      const through = rows[j].lines.find((l) => l.from === lane);
      assert.ok(through && through.to === lane, `row ${j}: the lane from row ${i} passes straight through`);
    }
    assert.ok(rows[index.get(parent)].lines.some((l) => l.from === lane && l.to === null), `row ${i}: its lane ends in its parent's dot`);
  }
  // Colors: a first parent keeps its child's lane color when it is the lane the dot takes.
  assert.ok(new Set(rows.map((r) => r.color)).size > 3, "branches get colors of their own");
}

// Laid out in batches of any size, the rows are the rows of the whole.
{
  const whole = layoutGraph(history);
  for (const size of [1, 7, 50, history.length]) {
    const rows = [];
    let carry = null;
    for (let at = 0; at < history.length; at += size) {
      const part = layoutGraph(history.slice(at, at + size), carry);
      rows.push(...part.rows);
      carry = part.carry;
    }
    assert.deepEqual(rows, whole.rows, `batches of ${size}`);
    assert.deepEqual(carry, whole.carry);
  }
}

// Nothing to lay out.
assert.deepEqual(layoutGraph([]), { rows: [], carry: { lanes: [], next: 0 } });

// 25 branches open at once: every lane gets a column of its own, none is folded away.
{
  const tips = Array.from({ length: 25 }, (_, i) => [`t${i}`, "base"]);
  const { rows } = layoutGraph(commits(...tips, ["base"]));
  assert.deepEqual(rows.map((r) => r.lane).slice(0, 25), Array.from({ length: 25 }, (_, i) => i));
  assert.equal(rows[24].cols, 25);
  assert.equal(rows[25].lines.length, 25, "all 25 lanes run into the shared parent");
}

// The graph part's window: as wide as the widest row needs, never more than half the
// Commit list; what is left over scrolls, and the position stays inside it.
{
  // 30 lanes of 14px from 5px in = 430px; a 600px list gives the graph at most 300px.
  assert.deepEqual(graphWindow({ widest: 430, listWidth: 600, left: 0 }), { room: 300, left: 0, max: 130 });
  assert.deepEqual(graphWindow({ widest: 430, listWidth: 600, left: 500 }), { room: 300, left: 130, max: 130 });
  assert.deepEqual(graphWindow({ widest: 430, listWidth: 600, left: -20 }), { room: 300, left: 0, max: 130 });
  // Fits: nothing scrolls, and a position left from a wider list goes back to 0.
  assert.deepEqual(graphWindow({ widest: 80, listWidth: 600, left: 40 }), { room: 80, left: 0, max: 0 });
  // An odd width: whole pixels.
  assert.deepEqual(graphWindow({ widest: 430, listWidth: 601, left: 0 }), { room: 300, left: 0, max: 130 });
  // The row's other parts (padding, gaps, author and time) take 400px of 600: the graph
  // gets the 200 left, not half, so nothing is pushed out of the row; never below 0.
  assert.deepEqual(graphWindow({ widest: 430, listWidth: 600, others: 400, left: 0 }), { room: 200, left: 0, max: 230 });
  assert.deepEqual(graphWindow({ widest: 430, listWidth: 300, others: 400, left: 0 }), { room: 0, left: 0, max: 430 });
}

// A row's lines in a sideways window: only the ones that cross it, whichever way round
// their ends are, a long merge line whose both ends are outside it, none a long edge cut
// hides; in the order they are drawn, by their left end.
{
  const x = (lane) => 12 + lane * 20; // lanes 0..20 at 12, 32, … 412
  // Lane 5's dot: lines from lanes 0..20 first (passing, or into the dot), then the dot's own.
  const row = {
    lane: 5, color: 0, cols: 21,
    lines: [
      { from: 0, to: 0, color: 0 }, // 0: pass 0, at 12
      { from: 4, to: 4, color: 0 }, // 1: just left, at 92
      { from: 8, to: null, color: 0 }, // 2: into the dot, 172 → 112
      { from: 9, to: 9, color: 0 }, // 3: inside, at 192
      { from: 14, to: 14, color: 0 }, // 4: right edge, at 292
      { from: 15, to: 15, color: 0 }, // 5: just right, at 312
      { from: 20, to: 20, color: 0 }, // 6: far right, at 412
      { from: null, to: 5, color: 0 }, // 7: to the first parent, at 112
      { from: null, to: 0, color: 0 }, // 8: across to lane 0, 112 → 12
      { from: null, to: 19, color: 0 }, // 9: across to lane 19, 112 → 392
    ],
  };
  const reach = lineReach(row, x);
  assert.equal(reach, 280, "the widest line spans lanes 5 to 19");
  const pick = (from, to, hide) => linesIn(row, from, to, { x, reach, hide });
  assert.deepEqual(pick(100, 300), [8, 2, 7, 9, 3, 4], "by left end: 12 (8), the three at 112 as listed (2, 7, 9), 192, 292");
  assert.deepEqual(pick(0, 50), [0, 8]);
  assert.deepEqual(pick(500, 600), []);
  assert.deepEqual(pick(100, 300, [3, 8]), [2, 7, 9, 4], "a cut's hidden lines are left out");
  assert.deepEqual(linesIn({ lane: 0, lines: [] }, 0, 100, { x, reach: 0 }), []);
  // Lines into the dot from lanes outside the window on either side still cross it.
  const far = { lane: 10, color: 0, cols: 21, lines: [
    { from: 0, to: null, color: 0 }, { from: 3, to: 3, color: 0 }, { from: 20, to: null, color: 0 }, { from: null, to: 10, color: 0 },
  ] };
  assert.deepEqual(linesIn(far, 150, 250, { x, reach: lineReach(far, x) }), [0, 2, 3], "12 → 212, 212 → 412 and the dot's own at 212");
}

// The same over layoutGraph's own rows, against every line checked one by one: histories
// with merges and branches that fork and end at random, long edges cut, windows anywhere.
{
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const x = (lane) => 5 + lane * 14 + 7;
  for (let round = 0; round < 40; round++) {
    // Newest first, children before parents: commit i's parents are among i+1..
    const n = 60 + rnd(60), commits = [];
    for (let i = 0; i < n; i++) {
      const parents = [];
      if (i < n - 1 && rnd(6)) parents.push(`c${i + 1 + rnd(Math.min(4, n - i - 1))}`);
      if (i < n - 3 && !rnd(4)) parents.push(`c${i + 2 + rnd(n - i - 2)}`);
      commits.push({ hash: `c${i}`, parents, refs: [] });
    }
    const { rows } = layoutGraph(commits);
    const cuts = longEdges(rows, { long: 6, part: 1 });
    rows.forEach((row, r) => {
      const hide = cuts.get(r)?.hide ?? [];
      const reach = lineReach(row, x);
      for (let w = 0; w < 4; w++) {
        const from = rnd(row.cols * 14 + 40) - 20, to = from + rnd(120);
        const want = row.lines
          .map((l, i) => { const a = x(l.from ?? row.lane), b = x(l.to ?? row.lane); return { i, lo: Math.min(a, b), hi: Math.max(a, b) }; })
          .filter((e) => e.lo <= to && e.hi >= from && !hide.includes(e.i))
          .sort((a, b) => a.lo - b.lo || a.i - b.i)
          .map((e) => e.i);
        assert.deepEqual(linesIn(row, from, to, { x, reach, hide }), want, `round ${round} row ${r} window ${from}..${to}`);
      }
    });
  }
}

// Ref labels in the room a row leaves them: whole labels only, the rest counted as +N.
// A first label too long on its own loses its middle instead of being cut at an edge.
{
  // 6px a character, 12px of padding and border a label, 4px between: the widths below
  // are 144 ("origin & elsewhere/new"), 36 ("main"), 24 ("v1"); "+1" takes 4 + 12.
  const look = { char: 6, pad: 12, gap: 4, most: 3 };
  const labels = [{ text: "origin & elsewhere/new", kind: "local" }, { text: "main", kind: "local" }, { text: "v1", kind: "tag" }];
  const texts = (r) => ({ shown: r.shown.map((l) => l.text), rest: r.rest });
  assert.deepEqual(texts(fitLabels(labels, 400, look)), { shown: ["origin & elsewhere/new", "main", "v1"], rest: 0 });
  // 212 for all three; 184 for two plus 16 for "+1" is exactly 200.
  assert.deepEqual(texts(fitLabels(labels, 211, look)), { shown: ["origin & elsewhere/new", "main"], rest: 1 });
  assert.deepEqual(texts(fitLabels(labels, 200, look)), { shown: ["origin & elsewhere/new", "main"], rest: 1 });
  // 150: the first with "+2" needs 160. Its text gets 150 - 16 - 12 = 122px: 20 characters,
  // 10 from the front, the ellipsis, 9 from the end.
  assert.deepEqual(texts(fitLabels(labels, 150, look)), { shown: ["origin & e…where/new"], rest: 2 });
  assert.equal(fitLabels(labels, 150, look).shown[0].kind, "local", "a shortened label keeps its kind");
  // No room for even a short label: only the count.
  assert.deepEqual(texts(fitLabels(labels, 30, look)), { shown: [], rest: 3 });
  // The count needs its own room ("+3" is 12px): with less, nothing shows, not a cut "+".
  assert.deepEqual(texts(fitLabels(labels, 12, look)), { shown: [], rest: 3 });
  assert.deepEqual(texts(fitLabels(labels, 11, look)), { shown: [], rest: 0 });
  assert.deepEqual(texts(fitLabels(labels, 0, look)), { shown: [], rest: 0 });
  // At most `most` labels, whatever the room.
  const many = ["a", "b", "c", "d", "e"].map((text) => ({ text, kind: "local" }));
  assert.deepEqual(texts(fitLabels(many, 1000, look)), { shown: ["a", "b", "c"], rest: 2 });
  assert.deepEqual(fitLabels([], 100, look), { shown: [], rest: 0 });
}

// First parent: a merge draws only its first parent's line, so the merged branch's
// commits (listed as tips of their own) get a lane of their own and no line joins them
// to the merge.
{
  const list = commits(["m", "a", "b"], ["b", "c"], ["a", "c"], ["c"]);
  const { rows } = layoutGraph(list, null, { firstParent: true });
  assert.deepEqual(drawn(rows), [
    { lane: 0, color: 0, lines: [line(null, 0, 0)] },
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(null, 1, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, 1, 1), line(null, 0, 0)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, null, 1)] },
  ]);
}

// No merges: a merge left out of the list hands the lines waiting for it on to its
// first parent (`through`), in this batch and from a batch before (carry). A merge whose
// first parent is another merge left out is followed on.
{
  // c6 - m(c4, f2) - c4 ; f2 ; m left out
  const list = commits(["c6", "m"], ["f2", "c2"], ["c4", "c2"], ["c2"]);
  const { rows } = layoutGraph(list, null, { through: [["m", "c4"]] });
  assert.deepEqual(drawn(rows), [
    { lane: 0, color: 0, lines: [line(null, 0, 0)] },
    { lane: 1, color: 1, lines: [line(0, 0, 0), line(null, 1, 1)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, 1, 1), line(null, 0, 0)] },
    { lane: 0, color: 0, lines: [line(0, null, 0), line(1, null, 1)] },
  ]);
  const first = layoutGraph(commits(["c6", "m1"]), null);
  const second = layoutGraph(commits(["c4"]), first.carry, { through: [["m1", "m2"], ["m2", "c4"]] });
  assert.deepEqual(drawn(second.rows), [{ lane: 0, color: 0, lines: [line(0, null, 0)] }]);
  assert.deepEqual(second.carry.lanes, []);
}

// Collapse linear branches: a commit with one parent and one child and no Ref label is
// folded away; the line over it is marked folded, and its count is on the commit the
// line comes from. Branch tips, forks, merges and labelled commits stay.
{
  // main: c1 - c2 - c3 - c4 - m ; side: c2 - s1 - s2 - s3 (tip "side") merged into m
  const list = [
    { hash: "m", parents: ["c4", "s3"], refs: [{ name: "main", kind: "local", current: true }, { name: "HEAD", kind: "head" }] },
    { hash: "s3", parents: ["s2"], refs: [] },
    { hash: "c4", parents: ["c3"], refs: [] },
    { hash: "s2", parents: ["s1"], refs: [] },
    { hash: "c3", parents: ["c2"], refs: [{ name: "v1", kind: "tag" }] },
    { hash: "s1", parents: ["c2"], refs: [] },
    { hash: "c2", parents: ["c1"], refs: [] },
    { hash: "c1", parents: [], refs: [] },
  ];
  const folded = collapseLinear(list);
  assert.deepEqual(folded.map((c) => [c.hash, c.parents, c.folded ?? {}]), [
    ["m", ["c3", "c2"], { c3: 1, c2: 3 }],
    ["c3", ["c2"], {}],
    ["c2", ["c1"], {}],
    ["c1", [], {}],
  ]);
  assert.equal(list[0].parents.length, 2, "the commits handed in are not changed");
  const { rows } = layoutGraph(folded);
  assert.deepEqual(rows[0].lines, [{ from: null, to: 0, color: 0, folded: true }, { from: null, to: 1, color: 1, folded: true }]);
  assert.deepEqual(rows[1].lines, [{ from: 0, to: null, color: 0, folded: true }, { from: 1, to: 1, color: 1, folded: true }, line(null, 0, 0)]);
  assert.deepEqual(rows[2].lines, [line(0, null, 0), { from: 1, to: null, color: 1, folded: true }, line(null, 0, 0)]);
  // With the graph options: first parent folds the side branch off the merge too.
  assert.deepEqual(collapseLinear(list, { firstParent: true }).map((c) => c.hash), ["m", "s3", "c3", "c2", "c1"]);
  // A plain line keeps its tip and its root.
  assert.deepEqual(collapseLinear(commits(["a", "b"], ["b", "c"], ["c"])).map((c) => c.hash), ["a", "c"]);
}

// A merge stays a merge when its lines fold into one: both sides fold away into the
// fork, so the graph keeps one line, but merge: true says what git has. Only merges
// carry it, with first parent too.
{
  const list = commits(["m", "a", "b"], ["a", "x"], ["b", "x"], ["x"]);
  const folded = collapseLinear(list);
  assert.deepEqual(folded.map((c) => [c.hash, c.parents, Boolean(c.merge)]), [["m", ["x"], true], ["x", [], false]]);
  assert.equal(collapseLinear(list, { firstParent: true })[0].merge, true);
}

// The current branch: the commits HEAD reaches among those read, through the lines the
// graph draws (first parent only with that option, across merges left out).
{
  const list = commits(["t", "x"], ["h", "a", "b"], ["b", "x"], ["a", "x"], ["x"]);
  assert.deepEqual([...reachableFrom(list, "h")].sort(), ["a", "b", "h", "x"]);
  assert.deepEqual([...reachableFrom(list, "h", { firstParent: true })].sort(), ["a", "h", "x"]);
  assert.deepEqual([...reachableFrom(commits(["h", "m"], ["x"]), "h", { through: [["m", "x"]] })].sort(), ["h", "x"]);
  assert.equal(reachableFrom(list, null).size, 0);
}

// A tag mark without a name is counted as two characters wide.
{
  const look = { char: 6, pad: 10, gap: 4, most: 3 };
  const mark = { text: "", kind: "tag", names: ["v1", "v2"] };
  assert.deepEqual(fitLabels([mark], 22, look), { shown: [mark], rest: 0 });
  assert.deepEqual(fitLabels([mark], 21, look).shown.length, 0);
}

// Long edges off: a line that runs `long` rows or more between its two dots shows only
// `part` rows at each end, with an arrow where it is cut ("down" at the bottom of its top
// part, "up" at the top of its bottom part). A line still open below the rows read is cut
// once it is that long already. Shorter lines are left whole.
{
  // b's line to its parent c runs on lane 0 past x1..x5, which are on lane 1.
  const list = commits(["b", "c"], ["x1", "x2"], ["x2", "x3"], ["x3", "x4"], ["x4", "x5"], ["x5", "c"], ["c"]);
  const { rows } = layoutGraph(list);
  assert.deepEqual(rows.map((r) => r.lane), [0, 1, 1, 1, 1, 1, 0]);
  const cut = longEdges(rows, { long: 5, part: 1 });
  // b(row 0) → c(row 6) on lane 0 is 6 rows long: rows 2..4 hide its pass-through line.
  assert.deepEqual([...cut.keys()].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(cut.get(1), { hide: [], arrows: [{ lane: 0, dir: "down" }] });
  for (const r of [2, 3, 4]) assert.deepEqual(cut.get(r), { hide: [rows[r].lines.findIndex((l) => l.from === 0 && l.to === 0)], arrows: [] });
  assert.deepEqual(cut.get(5), { hide: [], arrows: [{ lane: 0, dir: "up" }] });
  assert.equal(longEdges(rows, { long: 7, part: 1 }).size, 0, "6 rows is not long at 7");
  // Open below what is read: cut after its top part.
  const open = layoutGraph(list.slice(0, 6)).rows;
  const openCut = longEdges(open, { long: 5, part: 1 });
  assert.deepEqual(openCut.get(1), { hide: [], arrows: [{ lane: 0, dir: "down" }] });
  assert.deepEqual([...openCut.keys()].sort(), [1, 2, 3, 4, 5]);
  assert.equal(openCut.get(5).arrows.length, 0);
  assert.equal(longEdges(open.slice(0, 3), { long: 5, part: 1 }).size, 0, "not long yet");
}

console.log("ok");
