// A sheet of paper on a grid. Every cell holds a stack of layers, bottom first.
// A layer remembers which original square it is and which side is facing up.
export type Layer = { id: number; up: 0 | 1 }; // up 0 = front print, 1 = back print
export type Sheet = { x0: number; y0: number; x1: number; y1: number; cells: Map<string, Layer[]> };
export type Fold = { axis: "x" | "y"; at: number; from: -1 | 1 }; // from -1: the low side folds over; 1: the high side folds over

const key = (x: number, y: number) => `${x},${y}`;

export function newSheet(w: number, h: number): Sheet {
  const cells = new Map<string, Layer[]>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.set(key(x, y), [{ id: y * w + x, up: 0 }]);
  return { x0: 0, y0: 0, x1: w, y1: h, cells };
}

// Which folds can you make? Any inner grid line, folding the smaller side over (either side when equal).
export function options(s: Sheet): Fold[] {
  const out: Fold[] = [];
  for (let c = s.x0 + 1; c < s.x1; c++) {
    const lo = c - s.x0, hi = s.x1 - c;
    if (lo <= hi) out.push({ axis: "x", at: c, from: -1 });
    if (hi <= lo) out.push({ axis: "x", at: c, from: 1 });
  }
  for (let c = s.y0 + 1; c < s.y1; c++) {
    const lo = c - s.y0, hi = s.y1 - c;
    if (lo <= hi) out.push({ axis: "y", at: c, from: -1 });
    if (hi <= lo) out.push({ axis: "y", at: c, from: 1 });
  }
  return out;
}

export function fold(s: Sheet, f: Fold): Sheet {
  const cells = new Map<string, Layer[]>();
  const moving: [number, number, Layer[]][] = [];
  for (const [k, stack] of s.cells) {
    const [x, y] = k.split(",").map(Number);
    const v = f.axis === "x" ? x : y;
    const isMoving = f.from === -1 ? v < f.at : v >= f.at;
    if (isMoving) moving.push([x, y, stack]);
    else cells.set(k, stack.slice());
  }
  for (const [x, y, stack] of moving) {
    const nx = f.axis === "x" ? 2 * f.at - 1 - x : x;
    const ny = f.axis === "y" ? 2 * f.at - 1 - y : y;
    const flipped = stack.slice().reverse().map((l) => ({ id: l.id, up: (1 - l.up) as 0 | 1 }));
    const k = key(nx, ny);
    cells.set(k, (cells.get(k) ?? []).concat(flipped));
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of cells.keys()) { const [x, y] = k.split(",").map(Number); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  return { x0, y0, x1, y1, cells };
}

// What you see from above: the top layer of every cell, as a grid starting at the top-left of the paper.
export type Face = { w: number; h: number; tops: (Layer | null)[] };
export function face(s: Sheet): Face {
  const w = s.x1 - s.x0, h = s.y1 - s.y0;
  const tops: (Layer | null)[] = [];
  for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) { const st = s.cells.get(key(x, y)); tops.push(st ? st[st.length - 1] : null); }
  return { w, h, tops };
}

// Two faces match when they have the same shape and show the same colours in the same places.
export function sameLook(a: Face, b: Face, colour: (l: Layer) => number) {
  if (a.w !== b.w || a.h !== b.h) return false;
  for (let i = 0; i < a.tops.length; i++) {
    const p = a.tops[i], q = b.tops[i];
    if (!p !== !q) return false;
    if (p && q && colour(p) !== colour(q)) return false;
  }
  return true;
}

export function lookKey(f: Face, colour: (l: Layer) => number) {
  return `${f.w}x${f.h}:` + f.tops.map((t) => (t ? colour(t) : "_")).join("");
}

// Fewest folds that reach the target look (breadth-first search over everything you can do).
export function fewest(start: Sheet, target: string, colour: (l: Layer) => number, max = 6) {
  let frontier: Sheet[] = [start];
  const seen = new Set<string>([sheetKey(start)]);
  for (let d = 0; d <= max; d++) {
    for (const s of frontier) if (lookKey(face(s), colour) === target) return d;
    const next: Sheet[] = [];
    for (const s of frontier) for (const f of options(s)) {
      const n = fold(s, f);
      const k = sheetKey(n);
      if (!seen.has(k)) { seen.add(k); next.push(n); }
    }
    frontier = next;
  }
  return -1;
}
function sheetKey(s: Sheet) {
  return [...s.cells.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, st]) => k + ":" + st.map((l) => l.id * 2 + l.up).join(".")).join("|");
}

// The first fold of a shortest route from here to the target, for the hint button.
export function nextStep(start: Sheet, target: string, colour: (l: Layer) => number, max = 6): Fold | null {
  type N = { s: Sheet; first: Fold | null };
  let frontier: N[] = [{ s: start, first: null }];
  const seen = new Set<string>([sheetKey(start)]);
  for (let d = 0; d <= max; d++) {
    for (const n of frontier) if (lookKey(face(n.s), colour) === target) return n.first;
    const next: N[] = [];
    for (const n of frontier) for (const f of options(n.s)) {
      const s = fold(n.s, f);
      const k = sheetKey(s);
      if (!seen.has(k)) { seen.add(k); next.push({ s, first: n.first ?? f }); }
    }
    frontier = next;
  }
  return null;
}
