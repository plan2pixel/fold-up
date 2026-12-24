import { hapticise } from "./fx";
import { store } from "./store";

// Small synthesised blips. Nothing plays until the player has tapped once.
let ac: AudioContext | null = null;
let muted = store.get("muted", false);

export function unlockAudio() {
  if (ac) { if (ac.state === "suspended") void ac.resume(); return; }
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ac = new Ctor();
  } catch { ac = null; }
}
export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; store.set("muted", m); }

function tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.08, delay = 0, slide?: number) {
  if (!ac || muted) return;
  const t = ac.currentTime + Math.max(0, delay);
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  click() { tone(700, 0.04, "triangle", 0.035); },
  fold() { tone(240, 0.12, "triangle", 0.05, 0, 420); tone(1400, 0.03, "square", 0.01, 0.1); },
  unfold() { tone(420, 0.12, "triangle", 0.04, 0, 240); },
  solved() { [523, 659, 784, 988, 1175].forEach((f, i) => tone(f, 0.4, "sine", 0.06, i * 0.09)); },
  wrong() { tone(200, 0.15, "triangle", 0.04); },
};
hapticise(sfx as unknown as Record<string, unknown>);
