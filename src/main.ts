import { newSheet, options, fold, face, lookKey, nextStep, type Sheet, type Fold, type Layer, type Face } from "./paper";
import LEVELS from "./levels.json";
import { store } from "./store";
import { sfx, unlockAudio, isMuted, setMuted } from "./sound";
import { buzz } from "./fx";

type Level = { name: string; emoji: string; w: number; h: number; front: number[]; back: number[]; target: string; par: number };
const levels = LEVELS as Level[];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $("cv") as HTMLCanvasElement, g = cv.getContext("2d")!;
const tv = $("tv") as HTMLCanvasElement, tg = tv.getContext("2d")!;

// Washi prints: four fronts with a motif each, three plain backs.
const COLOURS = ["#2b4a7e", "#d9472b", "#7a9a4a", "#f0a3b5", "#f3ead6", "#d8b25a", "#9cc3d8"];
const MOTIF = ["#6f8fc4", "#f08a6a", "#b5cc7f", "#fbd3dd", "#e5d8bb", "#ecd28f", "#c9e0ec"];

let best: Record<number, number> = store.get("best", {});
let idx = 0;
let L: Level = levels[0];
let sheet: Sheet = newSheet(1, 1);
let history: Sheet[] = [];
let folds = 0;
let hinted = false;
let mode: "menu" | "play" | "paused" | "won" = "menu";
let anim: { from: Sheet; f: Fold; t0: number } | null = null;
let hintFold: Fold | null = null;

const colour = (l: Layer) => (l.up ? L.back[l.id] : L.front[l.id]);
const unlocked = () => Math.min(levels.length - 1, Math.max(-1, ...Object.keys(best).map(Number)) + 1);
const totalStars = () => Object.values(best).reduce((a, b) => a + b, 0);
function show(id: "start" | "game" | "list") { for (const s of ["start", "game", "list"]) $(s).hidden = s !== id; }

function load(i: number) {
  idx = i; L = levels[i];
  sheet = newSheet(L.w, L.h);
  history = []; folds = 0; hinted = false; anim = null; hintFold = null;
  mode = "play";
  $("win").hidden = true; $("pause").hidden = true;
  $("h-name").textContent = `${i + 1}. ${L.name}`;
  $("h-sub").textContent = `${L.w} × ${L.h} sheet · printed both sides`;
  $("c-par").textContent = String(L.par);
  paintCount();
  show("game");
  resize();
  drawTarget();
}

function paintCount() {
  $("c-folds").textContent = String(folds);
  ($("btn-undo") as HTMLButtonElement).disabled = !history.length || mode !== "play";
}

function doFold(f: Fold) {
  if (mode !== "play" || anim) return;
  unlockAudio();
  history.push(sheet);
  anim = { from: sheet, f, t0: performance.now() };
  sheet = fold(sheet, f);
  folds++;
  hintFold = null;
  sfx.fold();
  paintCount();
  setTimeout(afterFold, 380);
}

function afterFold() {
  anim = null;
  if (lookKey(face(sheet), colour) === L.target) return win();
  if (!options(sheet).length) { toast("No creases left. Unfold and try another order."); sfx.wrong(); buzz([40, 30, 40]); }
}

function undo() {
  if (mode !== "play" || anim || !history.length) return;
  sheet = history.pop()!;
  sfx.unfold();
  hintFold = null;
  paintCount();
}

function hint() {
  if (mode !== "play" || anim) return;
  unlockAudio();
  const f = nextStep(sheet, L.target, colour, L.par + 2);
  if (!f) { toast("This way won't work. Unfold a step."); sfx.wrong(); return; }
  hinted = true; hintFold = f; sfx.click();
  toast("Try the glowing tab");
}

function win() {
  mode = "won";
  const s = hinted ? Math.min(2, folds === L.par ? 3 : 2) : folds === L.par ? 3 : folds <= L.par + 2 ? 2 : 1;
  const first = best[idx] === undefined;
  if (!best[idx] || s > best[idx]) { best[idx] = s; store.set("best", best); }
  sfx.solved(); buzz([20, 40, 30, 40, 60]);
  $("w-emoji").textContent = L.emoji;
  $("w-title").textContent = `${L.name} folded`;
  $("w-stars").textContent = "★".repeat(s) + "☆".repeat(3 - s);
  $("w-line").textContent = `${folds} folds · best is ${L.par}${hinted ? " · used a hint" : ""}${first && idx < levels.length - 1 ? " · next sheet unlocked" : ""}`;
  ($("btn-next") as HTMLButtonElement).hidden = idx >= levels.length - 1;
  paintCount();
  setTimeout(() => { if (mode === "won") $("win").hidden = false; }, 450);
}

let toastT = 0;
function toast(m: string) { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastT); toastT = window.setTimeout(() => t.classList.remove("show"), 2200); }

// ---------- Drawing ----------
let W = 0, H = 0, dpr = 1;
function resize() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = r.width; H = r.height;
  cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
  const tr = tv.getBoundingClientRect();
  tv.width = Math.round(tr.width * dpr); tv.height = Math.round(tr.height * dpr);
  drawTarget();
}
addEventListener("resize", resize);
new ResizeObserver(resize).observe(cv);

function cellArt(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: number) {
  c.fillStyle = COLOURS[col]; c.fillRect(x, y, s, s);
  c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip();
  c.strokeStyle = MOTIF[col]; c.fillStyle = MOTIF[col]; c.lineWidth = Math.max(1, s / 26);
  if (col === 0) { // waves
    for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const cx = x + i * s / 3 + (j % 2) * s / 6, cy = y + j * s / 3.2 + s / 5; for (let r = 1; r <= 2; r++) { c.beginPath(); c.arc(cx, cy, r * s / 12, Math.PI, 0); c.stroke(); } }
  } else if (col === 1) { // dots
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + (i + 0.5 + (j % 2) * 0.5) * s / 4, y + (j + 0.5) * s / 4, s / 22, 0, 7); c.fill(); }
  } else if (col === 2) { // stripes
    for (let i = -4; i < 8; i++) { c.beginPath(); c.moveTo(x + i * s / 5, y); c.lineTo(x + i * s / 5 + s, y + s); c.stroke(); }
  } else if (col === 3) { // blossoms
    for (const [u, v] of [[0.28, 0.3], [0.72, 0.62], [0.3, 0.8]]) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; c.beginPath(); c.arc(x + u * s + Math.cos(a) * s / 16, y + v * s + Math.sin(a) * s / 16, s / 22, 0, 7); c.fill(); }
  } else { // plain backs with a little fibre
    for (let k = 0; k < 5; k++) { c.beginPath(); const a = x + ((k * 37) % 17) / 17 * s, b = y + ((k * 53) % 19) / 19 * s; c.moveTo(a, b); c.lineTo(a + s / 6, b + s / 14); c.stroke(); }
  }
  c.restore();
}

function drawFace(c: CanvasRenderingContext2D, f: Face, ox: number, oy: number, s: number) {
  c.fillStyle = "rgba(80,60,30,0.18)";
  for (let i = 0; i < f.tops.length; i++) if (f.tops[i]) c.fillRect(ox + (i % f.w) * s + 3, oy + Math.floor(i / f.w) * s + 4, s, s);
  for (let i = 0; i < f.tops.length; i++) { const l = f.tops[i]; if (l) cellArt(c, ox + (i % f.w) * s, oy + Math.floor(i / f.w) * s, s, colour(l)); }
  c.strokeStyle = "rgba(42,38,34,0.12)"; c.lineWidth = 1;
  for (let i = 0; i < f.tops.length; i++) if (f.tops[i]) c.strokeRect(ox + (i % f.w) * s + 0.5, oy + Math.floor(i / f.w) * s + 0.5, s - 1, s - 1);
}

function drawTarget() {
  if (!tv.width) return;
  tg.setTransform(1, 0, 0, 1, 0, 0);
  tg.clearRect(0, 0, tv.width, tv.height);
  const [dim, cols] = L.target.split(":");
  const [w, h] = dim.split("x").map(Number);
  const s = Math.min(tv.width / w, tv.height / h) * 0.9;
  const ox = (tv.width - s * w) / 2, oy = (tv.height - s * h) / 2;
  for (let i = 0; i < cols.length; i++) if (cols[i] !== "_") cellArt(tg, ox + (i % w) * s, oy + Math.floor(i / w) * s, s, Number(cols[i]));
  tg.strokeStyle = "rgba(42,38,34,0.25)"; tg.lineWidth = 1;
  for (let i = 0; i < cols.length; i++) if (cols[i] !== "_") tg.strokeRect(ox + (i % w) * s + 0.5, oy + Math.floor(i / w) * s + 0.5, s - 1, s - 1);
}

// Where everything sits on screen. The cell size stays fixed for the level so folds don't jump.
function layout() {
  const pad = 52;
  const s = Math.floor(Math.min((W - pad * 2) / L.w, (H - pad * 2) / L.h, 110));
  const ox = (W - s * L.w) / 2, oy = (H - s * L.h) / 2;
  return { s, ox, oy };
}

type Tab = { f: Fold; x: number; y: number; ax: number; ay: number; bx: number; by: number };
function tabs(): Tab[] {
  const { s, ox, oy } = layout();
  return options(sheet).map((f) => {
    if (f.axis === "x") {
      const x = ox + f.at * s;
      const y = f.from === -1 ? oy + sheet.y0 * s - 26 : oy + sheet.y1 * s + 26;
      return { f, x, y, ax: x, ay: oy + sheet.y0 * s, bx: x, by: oy + sheet.y1 * s };
    }
    const y = oy + f.at * s;
    const x = f.from === -1 ? ox + sheet.x0 * s - 26 : ox + sheet.x1 * s + 26;
    return { f, x, y, ax: ox + sheet.x0 * s, ay: y, bx: ox + sheet.x1 * s, by: y };
  });
}

let hoverTab: Tab | null = null;
function frame(now: number) {
  if (!$("game").hidden) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const { s, ox, oy } = layout();
    if (anim) {
      const p = Math.min(1, (now - anim.t0) / 360);
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      drawFolding(anim.from, anim.f, e, s, ox, oy);
    } else {
      const f = face(sheet);
      drawFace(g, f, ox + sheet.x0 * s, oy + sheet.y0 * s, s);
      if (mode === "play") {
        for (const t of tabs()) {
          const hot = hintFold && hintFold.axis === t.f.axis && hintFold.at === t.f.at && hintFold.from === t.f.from;
          const over = hoverTab === t || (hoverTab && hoverTab.f.axis === t.f.axis && hoverTab.f.at === t.f.at && hoverTab.f.from === t.f.from);
          // crease line
          g.setLineDash([4, 4]); g.lineWidth = over || hot ? 2.5 : 1.5;
          g.strokeStyle = hot ? "#c23a24" : over ? "#23395d" : "rgba(35,57,93,0.55)";
          g.beginPath(); g.moveTo(t.ax, t.ay); g.lineTo(t.bx, t.by); g.stroke(); g.setLineDash([]);
          // shade the flap that will move
          if (over || hot) {
            g.fillStyle = hot ? "rgba(194,58,36,0.14)" : "rgba(35,57,93,0.12)";
            if (t.f.axis === "x") { const a = t.f.from === -1 ? ox + sheet.x0 * s : t.ax; const b = t.f.from === -1 ? t.ax : ox + sheet.x1 * s; g.fillRect(a, oy + sheet.y0 * s, b - a, (sheet.y1 - sheet.y0) * s); }
            else { const a = t.f.from === -1 ? oy + sheet.y0 * s : t.ay; const b = t.f.from === -1 ? t.ay : oy + sheet.y1 * s; g.fillRect(ox + sheet.x0 * s, a, (sheet.x1 - sheet.x0) * s, b - a); }
          }
          // the tab you tap
          const pulse = hot ? 1 + Math.sin(now / 160) * 0.12 : 1;
          g.beginPath(); g.arc(t.x, t.y, 17 * pulse, 0, Math.PI * 2);
          g.fillStyle = hot ? "#c23a24" : over ? "#23395d" : "#fbf7ee"; g.fill();
          g.lineWidth = 1.5; g.strokeStyle = hot ? "#c23a24" : "#23395d"; g.stroke();
          g.fillStyle = hot || over ? "#fbf7ee" : "#23395d";
          g.font = "700 15px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
          const arrow = t.f.axis === "x" ? (t.f.from === -1 ? "→" : "←") : t.f.from === -1 ? "↓" : "↑";
          g.fillText(arrow, t.x, t.y + 1);
        }
      }
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// The flap swings over the crease: its width shrinks to nothing, then it opens out showing its back.
function drawFolding(from: Sheet, f: Fold, e: number, s: number, ox: number, oy: number) {
  const stay: Sheet = { ...from, cells: new Map() };
  const move: [number, number, Layer[]][] = [];
  for (const [k, st] of from.cells) {
    const [x, y] = k.split(",").map(Number);
    const v = f.axis === "x" ? x : y;
    const m = f.from === -1 ? v < f.at : v >= f.at;
    if (m) move.push([x, y, st]); else stay.cells.set(k, st);
  }
  // static part
  for (const [k, st] of stay.cells) { const [x, y] = k.split(",").map(Number); cellArt(g, ox + x * s, oy + y * s, s, colour(st[st.length - 1])); }
  const cosA = Math.cos(e * Math.PI);
  const line = ox + f.at * s, lineY = oy + f.at * s;
  for (const [x, y, st] of move) {
    const l = cosA > 0 ? st[st.length - 1] : { id: st[0].id, up: (1 - st[0].up) as 0 | 1 };
    let cx: number, cy: number, w: number, h: number;
    if (f.axis === "x") { const a = line + (ox + x * s - line) * cosA, b = line + (ox + (x + 1) * s - line) * cosA; cx = Math.min(a, b); w = Math.abs(b - a); cy = oy + y * s; h = s; }
    else { const a = lineY + (oy + y * s - lineY) * cosA, b = lineY + (oy + (y + 1) * s - lineY) * cosA; cy = Math.min(a, b); h = Math.abs(b - a); cx = ox + x * s; w = s; }
    if (w < 0.5 || h < 0.5) continue;
    g.save(); g.translate(cx, cy); g.scale(w / s, h / s);
    cellArt(g, 0, 0, s, colour(l));
    g.restore();
    g.fillStyle = `rgba(42,38,34,${0.25 * (1 - Math.abs(cosA))})`; g.fillRect(cx, cy, w, h);
  }
}

// ---------- Input ----------
function tabAt(x: number, y: number) {
  let bestT: Tab | null = null, d = 30;
  for (const t of tabs()) { const dd = Math.hypot(t.x - x, t.y - y); if (dd < d) { d = dd; bestT = t; } }
  if (bestT) return bestT;
  // tapping right on a crease line also works
  for (const t of tabs()) {
    const onLine = t.f.axis === "x" ? Math.abs(x - t.ax) < 10 && y > t.ay && y < t.by : Math.abs(y - t.ay) < 10 && x > t.ax && x < t.bx;
    if (onLine) return t;
  }
  return null;
}
const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
cv.addEventListener("pointermove", (e) => { if (mode === "play") { hoverTab = tabAt(...pos(e)); cv.style.cursor = hoverTab ? "pointer" : "default"; } });
cv.addEventListener("pointerdown", (e) => { if (mode !== "play") return; const t = tabAt(...pos(e)); hoverTab = t; if (t) doFold(t.f); });
cv.addEventListener("pointerleave", () => { hoverTab = null; });

$("btn-undo").onclick = undo;
$("btn-hint").onclick = hint;
addEventListener("keydown", (e) => {
  if (e.key === "p" || e.key === "P" || e.key === "Escape") { if (mode === "play") pause(true); else if (mode === "paused") pause(false); }
  if ((e.key === "z" || e.key === "Backspace") && mode === "play") undo();
});

function pause(on: boolean) {
  if (on && mode === "play") { mode = "paused"; $("pause").hidden = false; $("p-line").textContent = `${L.name} · ${folds} folds so far · best is ${L.par}`; }
  else if (!on && mode === "paused") { mode = "play"; $("pause").hidden = true; }
}
$("btn-pause").onclick = () => pause(true);
$("btn-resume").onclick = () => pause(false);
$("btn-restart").onclick = () => load(idx);
$("btn-quit").onclick = () => openList();
$("btn-levels").onclick = () => openList();
$("btn-next").onclick = () => { sfx.click(); load(Math.min(idx + 1, levels.length - 1)); };
$("btn-again").onclick = () => { sfx.click(); load(idx); };
$("btn-list").onclick = () => openList();
$("btn-play").onclick = () => { unlockAudio(); load(unlocked()); };
$("btn-open-list").onclick = () => { unlockAudio(); openList(); };
$("btn-list-back").onclick = () => { mode = "menu"; show("start"); note(); };
addEventListener("blur", () => pause(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });

function openList() {
  mode = "menu"; $("pause").hidden = true;
  const grid = $("list-grid"); grid.innerHTML = "";
  levels.forEach((lv, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sheet-btn";
    const locked = i > unlocked();
    b.disabled = locked;
    b.innerHTML = `<span class="e">${best[i] ? lv.emoji : locked ? "🔒" : "📄"}</span><b>${i + 1}. ${lv.name}</b><small>${best[i] ? "★".repeat(best[i]) + "☆".repeat(3 - best[i]) : `${lv.w}×${lv.h}`}</small>`;
    b.onclick = () => { sfx.click(); load(i); };
    grid.appendChild(b);
  });
  $("list-stars").textContent = `★ ${totalStars()} / ${levels.length * 3}`;
  show("list");
}

const mutes = document.querySelectorAll<HTMLButtonElement>(".mute");
const paintMute = () => mutes.forEach((m) => { m.textContent = isMuted() ? "🔇" : "🔊"; m.setAttribute("aria-label", isMuted() ? "Sound off" : "Sound on"); });
mutes.forEach((m) => (m.onclick = () => { unlockAudio(); setMuted(!isMuted()); paintMute(); }));
paintMute();
function note() { $("play-note").textContent = Object.keys(best).length ? `· Sheet ${unlocked() + 1}` : ""; }
note();

declare global { interface Window { __game: unknown } }
window.__game = {
  get mode() { return mode; }, get folds() { return folds; }, load,
  async solve() { for (let k = 0; k < 8 && mode === "play"; k++) { const f = nextStep(sheet, L.target, colour, 8); if (!f) return false; doFold(f); await new Promise((r) => setTimeout(r, 450)); } return mode === "won"; },
  tabs: () => tabs().map((t) => [t.x, t.y]),
};
