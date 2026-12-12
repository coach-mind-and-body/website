"use client";

import { useEffect, useRef, useState } from "react";
import { SLEIGH } from "./art";
import { jingle, reducedMotion } from "./effects";

/** Little bonuses when someone catches the flying sleigh (Christmas theme). */
const SLEIGH_SURPRISES = [
  "Rudolph's tip: drink a glass of water before the party. Thirst loves to dress up as hunger.",
  "Pair your cookie with a handful of nuts. A little protein and fat slows the sugar rush.",
  "Santa's secret: a 10-minute walk after dinner helps keep your energy steady.",
  "Comet says: you don't have to clean your plate to be polite. Better than perfect!",
  "What do reindeer say before telling a joke? 'This one's going to sleigh you.'",
  "Try 'and' instead of 'instead': cookies AND veggies. No food is on the naughty list.",
];

/** Gentle snowfall. Pure decoration: no taps, hidden for reduced motion. */
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let flakes: { x: number; y: number; r: number; s: number; d: number }[] = [];
    const size = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      const n = Math.round(Math.min(90, innerWidth / 14));
      flakes = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1.5 + Math.random() * 3, s: 0.3 + Math.random() * 0.9, d: Math.random() * 6 }));
    };
    size();
    addEventListener("resize", size);
    let raf = 0;
    const tick = () => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4;
        if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = "rgba(160,185,210,.55)";
        ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, []);
  return <canvas id="cmp-snow" ref={ref} aria-hidden="true" />;
}

/** A reindeer sleigh that flies past every 20 to 35 seconds. Tap it for a tip. */
export function Sleigh() {
  const ref = useRef<HTMLButtonElement>(null);
  const [tip, setTip] = useState<string | null>(null);
  const tipRef = useRef(tip);
  tipRef.current = tip;
  const caught = useRef(false);
  const next = useRef(Math.floor(Math.random() * SLEIGH_SURPRISES.length));

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let raf = 0;
    let timer = 0;
    const fly = () => {
      if (tipRef.current) { timer = window.setTimeout(fly, 4000); return; }
      const W = Math.round(Math.min(260, Math.max(170, innerWidth * 0.3)));
      el.style.setProperty("--w", `${W}px`);
      const baseY = innerHeight * (0.1 + Math.random() * 0.25);
      const dur = 8000 + Math.random() * 3000;
      const t0 = performance.now();
      caught.current = false;
      el.hidden = false;
      const move = (t: number) => {
        const k = (t - t0) / dur;
        if (k >= 1 || caught.current) {
          el.hidden = true;
          timer = window.setTimeout(fly, 20000 + Math.random() * 15000);
          return;
        }
        const x = -W + k * (innerWidth + W * 2);
        const y = baseY + Math.sin(k * Math.PI * 3) * 22;
        el.style.transform = `translate(${x}px,${y}px) rotate(${Math.cos(k * Math.PI * 3) * -4}deg)`;
        raf = requestAnimationFrame(move);
      };
      raf = requestAnimationFrame(move);
    };
    timer = window.setTimeout(fly, 7000);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(timer); };
  }, []);

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="cmp-sleigh"
        hidden
        aria-label="Catch the reindeer sleigh for a bonus tip"
        onClick={() => {
          caught.current = true;
          jingle(5);
          setTip(SLEIGH_SURPRISES[next.current++ % SLEIGH_SURPRISES.length]);
        }}
      >
        <img src={SLEIGH} alt="" />
      </button>
      {tip && (
        <div className="cmp-modal" role="dialog" aria-modal="true" aria-labelledby="cmp-sleigh-title" onClick={(e) => e.target === e.currentTarget && setTip(null)}>
          <div className="cmp-box">
            <button type="button" className="cmp-x" aria-label="Close" onClick={() => setTip(null)}>×</button>
            <img src={SLEIGH} alt="" style={{ width: 220, maxWidth: "80%" }} />
            <p className="d">Bonus tip</p>
            <h2 id="cmp-sleigh-title" className="cmp-serif">You caught the sleigh!</h2>
            <p>{tip}</p>
          </div>
        </div>
      )}
    </>
  );
}
