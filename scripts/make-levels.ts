// Builds the level list: each level is a printed sheet plus the look you must fold it into.
import { newSheet, options, fold, face, lookKey, fewest, type Layer } from "../src/paper.ts";
import { writeFileSync } from "node:fs";

let seed = 20261224;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

type Pat = (x: number, y: number, w: number, h: number) => number;
const FRONT: Pat[] = [
  (x, _y, w) => (x < w / 2 ? 0 : 1),
  (_x, y, _w, h) => (y < h / 2 ? 2 : 3),
  (x, y, w, h) => (x < w / 2 ? (y < h / 2 ? 0 : 1) : y < h / 2 ? 2 : 3),
  (x, y) => ((x + y) % 2 ? 0 : 3),
  (x) => x % 3 === 0 ? 1 : x % 3 === 1 ? 2 : 0,
  (x, y, w, h) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0),
  (x, y) => (x > y ? 2 : x === y ? 1 : 3),
  (_x, y) => y % 4,
];
const BACK: Pat[] = [
  () => 4,
  () => 5,
  (x, _y, w) => (x < w / 2 ? 4 : 6),
  (x, y) => ((x + y) % 2 ? 4 : 5),
  (_x, y, _w, h) => (y < h / 2 ? 6 : 5),
];

const SIZES: [number, number, number][] = [ // w, h, folds
  [2, 1, 1], [3, 1, 1], [2, 2, 1], [4, 1, 2], [3, 2, 2], [4, 2, 2], [3, 3, 2], [4, 3, 3],
  [4, 4, 2], [4, 4, 3], [4, 4, 3], [5, 3, 3], [5, 4, 3], [4, 4, 4], [5, 4, 4], [5, 5, 3],
  [6, 3, 4], [5, 5, 4], [6, 4, 4], [6, 4, 5],
];
const NAMES = ["Fan", "Boat", "Cup", "Hat", "Kite", "Leaf", "Frog", "Fox", "Tulip", "Star", "Heart", "Whale", "Butterfly", "Rabbit", "Lily", "Owl", "Dragonfly", "Koi", "Swan", "Crane"];
const EMOJI = ["🪭", "⛵", "🍵", "🎩", "🪁", "🍃", "🐸", "🦊", "🌷", "⭐", "💗", "🐋", "🦋", "🐇", "🪷", "🦉", "🪰", "🐟", "🦢", "🕊️"];

const levels = [];
for (let i = 0; i < SIZES.length; i++) {
  const [w, h, n] = SIZES[i];
  for (let tries = 0; tries < 3000; tries++) {
    const fp = i < 2 ? FRONT[0] : pick(FRONT), bp = i < 4 ? BACK[0] : pick(BACK);
    const front = [], back = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { front.push(fp(x, y, w, h)); back.push(bp(x, y, w, h)); }
    if (new Set(front).size < 2 && i > 1) continue;
    const colour = (l: Layer) => (l.up ? back[l.id] : front[l.id]);
    let s = newSheet(w, h);
    for (let k = 0; k < n; k++) { const o = options(s); if (!o.length) break; s = fold(s, pick(o)); }
    const target = lookKey(face(s), colour);
    const par = fewest(newSheet(w, h), target, colour, n);
    if (par !== n) continue; // the shortest answer must use every fold
    // the visible result should show at least two colours, so it reads as a pattern
    const tops = target.split(":")[1].replace(/_/g, "");
    if (tops.length < 2 && i > 0) continue;
    if (new Set(tops).size < 2 && i > 2) continue;
    if (i >= 5 && !(/[0-3]/.test(tops) && /[4-6]/.test(tops))) continue;
    levels.push({ name: NAMES[i], emoji: EMOJI[i], w, h, front, back, target, par });
    break;
  }
  if (levels.length !== i + 1) throw new Error(`no level for ${i}`);
}
writeFileSync(new URL("../src/levels.json", import.meta.url), JSON.stringify(levels));
console.log(levels.map((l) => `${l.name} ${l.w}x${l.h} par ${l.par} -> ${l.target}`).join("\n"));
