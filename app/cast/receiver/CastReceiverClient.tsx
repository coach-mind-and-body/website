"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CAST_WORKOUT_NAMESPACE,
  chapterAtTime,
  chapterCountdownSeconds,
  DEMO_WORKOUT_CHAPTERS,
  formatChapterCountdown,
  parseWorkoutChapters,
  type WorkoutChapter,
} from "@/lib/workoutChapters";

declare global {
  interface Window {
    cast?: any;
  }
}

const RECEIVER_SCRIPT = "https://www.gstatic.com/cv/js/receiver/v1/cast_receiver_framework.js";

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function CastReceiverClient({ demo = false }: { demo?: boolean }) {
  const [title, setTitle] = useState(demo ? "Gentle strength" : "Mind & Body Reset");
  const [chapters, setChapters] = useState<WorkoutChapter[]>(demo ? DEMO_WORKOUT_CHAPTERS : []);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!demo) return;
    const started = Date.now();
    const id = window.setInterval(() => {
      const elapsed = ((Date.now() - started) / 1000) % 280;
      setSeconds(elapsed);
    }, 200);
    return () => window.clearInterval(id);
  }, [demo]);

  useEffect(() => {
    if (demo) return;

    const startReceiver = () => {
      const framework = window.cast?.framework;
      if (!framework) return;
      const context = framework.CastReceiverContext.getInstance();
      const playerManager = context.getPlayerManager();

      context.addCustomMessageListener(CAST_WORKOUT_NAMESPACE, (event: { data?: unknown }) => {
        const data = typeof event.data === "string" ? safeParse(event.data) : event.data;
        if (!data || typeof data !== "object") return;
        const payload = data as { title?: string; intervals?: unknown; intervalsJson?: string };
        if (payload.title) setTitle(payload.title);
        if (Array.isArray(payload.intervals)) {
          setChapters(parseWorkoutChapters(JSON.stringify(payload.intervals)));
        } else if (typeof payload.intervalsJson === "string") {
          setChapters(parseWorkoutChapters(payload.intervalsJson));
        }
      });

      playerManager.addEventListener(framework.events.EventType.TIME_UPDATE, () => {
        const current = playerManager.getCurrentTimeSec?.() ?? 0;
        setSeconds(current);
      });

      context.start({ disableIdleTimeout: true });
    };

    if (window.cast?.framework) {
      startReceiver();
      return;
    }
    const script = document.createElement("script");
    script.src = RECEIVER_SCRIPT;
    script.async = true;
    script.onload = startReceiver;
    document.body.appendChild(script);
  }, [demo]);

  const chapter = useMemo(() => chapterAtTime(chapters, seconds), [chapters, seconds]);
  const countdown = formatChapterCountdown(chapterCountdownSeconds(chapter, seconds));

  return (
    <div className="cast-receiver">
      <style>{`
        html, body { margin: 0; background: #2D3B2D; }
        .cast-receiver {
          min-height: 100vh;
          background: #2D3B2D;
          color: #FAF5F5;
          font-family: "Nunito Sans", "Avenir Next", sans-serif;
          position: relative;
          overflow: hidden;
        }
        .cast-receiver cast-media-player {
          --background-color: #2D3B2D;
          --theme-hue: 42;
          width: 100%;
          height: 100vh;
        }
        .cast-demo-stage {
          height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background:
            radial-gradient(circle at 20% 20%, rgba(201,169,110,0.18), transparent 40%),
            linear-gradient(180deg, #305927 0%, #2D3B2D 100%);
        }
        .cast-demo-card { text-align: center; padding: 2rem; }
        .cast-demo-kicker {
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: #C9A96E;
          font-size: 0.85rem;
          font-weight: 700;
        }
        .cast-demo-title {
          font-family: "Cormorant Garamond", Georgia, serif;
          font-size: clamp(2.4rem, 6vw, 4.5rem);
          margin: 0.4rem 0 0;
        }
        .cast-chapter-bar {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.5rem;
          padding: 1.1rem 2rem 1.4rem;
          background: linear-gradient(180deg, rgba(45,59,45,0) 0%, rgba(45,59,45,0.92) 38%, #2D3B2D 100%);
          pointer-events: none;
        }
        .cast-chapter-copy { min-width: 0; flex: 1; }
        .cast-chapter-label {
          color: #C9A96E;
          font-size: 0.78rem;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
        }
        .cast-chapter-title {
          margin: 0.15rem 0 0;
          font-family: "Cormorant Garamond", Georgia, serif;
          font-size: clamp(1.4rem, 3vw, 2.2rem);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cast-chapter-timer {
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
          font-feature-settings: "tnum" 1;
          font-size: clamp(2rem, 4vw, 3.2rem);
          font-weight: 700;
          color: #FAF5F5;
          white-space: nowrap;
          background: rgba(240,232,228,0.12);
          border: 1px solid rgba(201,169,110,0.45);
          border-radius: 999px;
          padding: 0.35rem 1.1rem;
        }
      `}</style>

      {demo ? (
        <div className="cast-demo-stage">
          <div className="cast-demo-card">
            <div className="cast-demo-kicker">Preview</div>
            <h1 className="cast-demo-title">{title}</h1>
          </div>
        </div>
      ) : (
        // @ts-expect-error Cast receiver element
        <cast-media-player id="player" />
      )}

      <div className="cast-chapter-bar">
        <div className="cast-chapter-copy">
          <div className="cast-chapter-label">Now</div>
          <p className="cast-chapter-title">{chapter?.title ?? title}</p>
        </div>
        <div className="cast-chapter-timer">{countdown}</div>
      </div>
    </div>
  );
}
