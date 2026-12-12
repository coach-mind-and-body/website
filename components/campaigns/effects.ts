"use client";

/** Small, dependency-free effects for campaign pages: bells, confetti. */

const MUTE_KEY = "mbr-campaign-muted";
const store = {
  get(k: string) {
    try { return window.localStorage.getItem(k); } catch { return null; }
  },
  set(k: string, v: string) {
    try { window.localStorage.setItem(k, v); } catch { /* private mode */ }
  },
};

export function isMuted(): boolean {
  return typeof window !== "undefined" && store.get(MUTE_KEY) === "1";
}
export function setMuted(muted: boolean) {
  store.set(MUTE_KEY, muted ? "1" : "0");
}

export function readOpened(slug: string): Set<number> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = JSON.parse(store.get(`mbr-campaign-opened:${slug}`) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((n) => typeof n === "number") : []);
  } catch {
    return new Set();
  }
}
export function markOpened(slug: string, day: number): Set<number> {
  const set = readOpened(slug);
  set.add(day);
  store.set(`mbr-campaign-opened:${slug}`, JSON.stringify([...set]));
  return set;
}

let actx: AudioContext | null = null;
function bell(t: number, f: number, vol: number) {
  if (!actx) return;
  [1, 2.76, 5.4].forEach((m, k) => {
    const o = actx!.createOscillator();
    const g = actx!.createGain();
    o.type = "sine";
    o.frequency.value = f * m;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol / (k + 1), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6 / (k + 1));
    o.connect(g).connect(actx!.destination);
    o.start(t);
    o.stop(t + 0.7);
  });
}

/** Sleigh bells made in the browser (no audio files). Call only from a tap. */
export function jingle(count = 6) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    actx = actx || new Ctor();
    if (actx.state === "suspended") void actx.resume();
    const notes = [1318, 1568, 1760, 2093, 1976];
    const t0 = actx.currentTime + 0.02;
    for (let i = 0; i < count; i++) bell(t0 + i * 0.07 + Math.random() * 0.03, notes[(Math.random() * notes.length) | 0], 0.12);
  } catch {
    /* audio not available */
  }
}

export function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type Bit = { x: number; y: number; vx: number; vy: number; r: number; vr: number; w: number; h: number; c: string; life: number };
let bits: Bit[] = [];
let running = false;

export function confetti() {
  if (typeof window === "undefined" || reducedMotion()) return;
  let canvas = document.getElementById("cmp-confetti") as HTMLCanvasElement | null;
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "cmp-confetti";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  const cols = ["#e8577e", "#c99a3b", "#1f7a5a", "#3fb7b0", "#f4c95d", "#ffffff"];
  const ox = innerWidth / 2;
  const oy = innerHeight * 0.38;
  for (let i = 0; i < 140; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 4 + Math.random() * 9;
    bits.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, c: cols[i % cols.length], life: 0 });
  }
  if (running) return;
  running = true;
  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter((b) => b.life < 170 && b.y < innerHeight + 30);
    for (const b of bits) {
      b.life++; b.vy += 0.22; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.fillStyle = b.c;
      ctx.globalAlpha = Math.min(1, (170 - b.life) / 40);
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.life / 6)));
      ctx.restore();
    }
    if (bits.length) requestAnimationFrame(draw);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  };
  requestAnimationFrame(draw);
}
