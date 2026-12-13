"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { googleCalendarUrl, reminderPlan, type CampaignCalendarData, type CampaignDayView, type UnlockedDayView } from "@shared/campaigns";
import { absoluteUrl } from "@shared/brand";
import { presentFor } from "./art";
import { confetti, jingle, markOpened, readOpened, reducedMotion } from "./effects";

const RecipeMarkdown = dynamic(() => import("./RecipeMarkdown"), {
  ssr: false,
  loading: () => <p className="cmp-fine">Loading the recipe…</p>,
});

type Props = {
  data: CampaignCalendarData;
  /** Admin preview: fixed clock, no flying present, nothing saved to this browser. */
  previewNow?: Date;
  /** Called when the next door is due to open, so the server can hand out its gift. */
  onDueRefresh?: () => void;
};

function fmtDate(iso: string, tz: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts }).format(new Date(iso));
}

function countdownParts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Ticking clock. Starts as null so the server and browser render the same HTML. */
export function useTicker(previewNow?: Date): Date | null {
  const [now, setNow] = useState<Date | null>(previewNow ?? null);
  useEffect(() => {
    if (previewNow) {
      setNow(previewNow);
      return;
    }
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [previewNow]);
  return now;
}

/** The next door that hasn't opened yet (server data, not the browser's guess). */
export function nextLocked(days: CampaignDayView[]) {
  return days.filter((d) => !d.unlocked && !d.isBonus).sort((a, b) => a.dayNumber - b.dayNumber)[0] ?? null;
}

export function todayDayNumber(data: CampaignCalendarData): number | null {
  if (data.campaign.status !== "live") return null;
  const open = data.days.filter((d) => d.unlocked && !d.isBonus).map((d) => d.dayNumber);
  return open.length ? Math.max(...open) : null;
}

export function Countdown({ data, now }: { data: CampaignCalendarData; now: Date | null }) {
  const next = nextLocked(data.days);
  if (!next || !now) return null;
  const { d, h, m, s } = countdownParts(new Date(next.unlockAt).getTime() - now.getTime());
  const p = (v: number) => String(v).padStart(2, "0");
  return (
    <p className="cmp-clock" aria-live="off">
      Day {next.dayNumber} unwraps in {d > 0 && <span>{d}d</span>}
      <span>{p(h)}h</span>
      <span>{p(m)}m</span>
      <span>{p(s)}s</span>
    </p>
  );
}

export function CampaignCalendar({ data, previewNow, onDueRefresh }: Props) {
  const slug = data.campaign.slug;
  const tz = data.campaign.timezone;
  const preview = !!previewNow;
  const now = useTicker(previewNow);
  const regular = useMemo(() => data.days.filter((d) => !d.isBonus), [data.days]);
  const bonuses = useMemo(() => data.days.filter((d): d is UnlockedDayView => d.isBonus && d.unlocked), [data.days]);
  const today = todayDayNumber(data);
  const [opened, setOpened] = useState<Set<number>>(() => new Set());
  const [openDay, setOpenDay] = useState<UnlockedDayView | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!preview) setOpened(readOpened(slug));
  }, [preview, slug]);

  // Email links land here as ?day=N: scroll to that present and give it a glow.
  const [focusDay, setFocusDay] = useState<number | null>(null);
  useEffect(() => {
    if (preview) return;
    const n = Number(new URLSearchParams(window.location.search).get("day"));
    if (!Number.isInteger(n) || n < 1) return;
    setFocusDay(n);
    const id = window.setTimeout(() => {
      document.getElementById(`cmp-day-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 400);
    return () => window.clearTimeout(id);
  }, [preview]);

  // Ask the server again the moment the next door is due.
  const next = nextLocked(data.days);
  const dueAt = next ? new Date(next.unlockAt).getTime() : null;
  useEffect(() => {
    if (preview || !dueAt || !onDueRefresh) return;
    const wait = dueAt - Date.now() + 1500;
    if (wait > 2_147_000_000) return;
    const id = window.setTimeout(onDueRefresh, Math.max(0, wait));
    return () => window.clearTimeout(id);
  }, [dueAt, onDueRefresh, preview]);

  const say = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const open = useCallback(
    (day: CampaignDayView) => {
      if (!day.unlocked) {
        say(`No peeking! Day ${day.dayNumber} opens ${fmtDate(day.unlockAt, tz, { weekday: "long", month: "short", day: "numeric" })}.`);
        return;
      }
      setOpenDay(day);
      if (!preview && !day.isBonus) setOpened(markOpened(slug, day.dayNumber));
    },
    [preview, say, slug, tz]
  );

  const showBouncer = !preview && today !== null && !reducedMotionSafe();
  const lastDay = data.campaign.dayCount;

  return (
    <>
      <div className="cmp-collect">
        <h2>Your gift tags: {regular.filter((d) => opened.has(d.dayNumber)).length} of {lastDay}</h2>
        <p>Collect a tag each day you unwrap a gift.</p>
        <ul className="cmp-tags" aria-label="Gift tags collected">
          {regular.map((d) => (
            <li key={d.dayNumber} className={`cmp-tag ${opened.has(d.dayNumber) ? "got" : d.dayNumber === today ? "now" : ""}`} title={`Day ${d.dayNumber}`}>
              {d.dayNumber}
            </li>
          ))}
        </ul>
      </div>

      <ul className="cmp-grid">
        {regular.map((d) => {
          const art = presentFor(d.dayNumber);
          const date = fmtDate(d.unlockAt, tz, { month: "short", day: "numeric" });
          if (d.unlocked && d.dayNumber === today) {
            return (
              <li key={d.dayNumber} id={`cmp-day-${d.dayNumber}`} className={focusDay === d.dayNumber ? "cmp-focus" : undefined}>
                {showBouncer ? (
                  <button type="button" className="cmp-gift today" onClick={() => open(d)} aria-label={`Day ${d.dayNumber}: open today's gift`}>
                    <span className="spark">?</span>
                    <span className="hint">Day {d.dayNumber} is on the loose! Tap the bouncing present.</span>
                  </button>
                ) : (
                  <button type="button" className="cmp-gift today home" onClick={() => open(d)} aria-label={`Day ${d.dayNumber}: open today's gift`}>
                    <img src={art} alt="" />
                    <span className="cmp-day">Day {d.dayNumber}</span>
                    <span className="cmp-when">Tap to open!</span>
                  </button>
                )}
              </li>
            );
          }
          if (d.unlocked) {
            const seen = opened.has(d.dayNumber);
            return (
              <li key={d.dayNumber} id={`cmp-day-${d.dayNumber}`} className={focusDay === d.dayNumber ? "cmp-focus" : undefined}>
                <button type="button" className="cmp-gift open" onClick={() => open(d)} aria-label={`Day ${d.dayNumber}: ${d.title}`}>
                  <span className="cmp-badge">{seen ? "✓ Opened" : "Open me"}</span>
                  <img src={art} alt="" loading="lazy" />
                  <span className="cmp-day">Day {d.dayNumber}</span>
                  <span className="cmp-when">{d.title}</span>
                </button>
              </li>
            );
          }
          const left = countdownParts(new Date(d.unlockAt).getTime() - (now?.getTime() ?? 0));
          const soon = !!now && d.dayNumber === next?.dayNumber && left.d === 0;
          return (
            <li key={d.dayNumber} id={`cmp-day-${d.dayNumber}`} className={focusDay === d.dayNumber ? "cmp-focus" : undefined}>
              <button type="button" className="cmp-gift locked" aria-disabled="true" onClick={() => open(d)} aria-label={`Day ${d.dayNumber}, locked until ${date}`}>
                <span className="cmp-badge">🔒 {date}</span>
                <img src={art} alt="" loading="lazy" />
                <span className="cmp-day">Day {d.dayNumber}</span>
                <span className="cmp-when">{soon ? `Opens in ${left.h}h ${String(left.m).padStart(2, "0")}m` : d.teaser}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {bonuses.map((b) => (
        <button key={`bonus-${b.dayNumber}`} type="button" className="cmp-bonus" onClick={() => open(b)}>
          <img src={presentFor(12)} alt="" />
          <span>
            <b>Surprise! {b.title}</b>
            {b.description}
          </span>
        </button>
      ))}

      <p className="cmp-note">
        {data.campaign.status === "ended" ? (
          <>🎄 <strong>Every gift stays open for you.</strong> Come back any time.</>
        ) : today !== null && today < lastDay ? (
          <>🎄 <strong>Come back tomorrow</strong> to unwrap your next gift and collect another tag.</>
        ) : today === lastDay ? (
          <>🎄 <strong>Merry Christmas!</strong> From our family to yours.</>
        ) : (
          <>🎄 <strong>Mark your calendar!</strong> The first gift unwraps {fmtDate(data.campaign.startsAt, tz, { weekday: "long", month: "long", day: "numeric" })}.</>
        )}
        <CalendarLinks data={data} />
      </p>

      {showBouncer && today !== null && (
        <Bouncer art={presentFor(today)} paused={!!openDay} onTap={() => open(regular.find((d) => d.dayNumber === today)!)} />
      )}
      {openDay && <GiftModal day={openDay} data={data} today={today} onClose={() => setOpenDay(null)} />}
      {toast && <div className="cmp-toast" role="status">{toast}</div>}
    </>
  );
}

/** "Add to Apple Calendar / Google Calendar": a 7:00 AM reminder for each day still to come. */
function CalendarLinks({ data }: { data: CampaignCalendarData }) {
  const plan = reminderPlan(data);
  if (!plan) return null;
  const slug = data.campaign.slug;
  const pageUrl = absoluteUrl(`/${slug}`);
  return (
    <span className="cmp-cal">
      <span className="cmp-cal-label">{data.campaign.status === "upcoming" ? "Add a daily reminder:" : "Get a daily reminder:"}</span>
      <a className="cmp-cal-btn" href={`/${slug}/calendar.ics`}>Apple Calendar (iCal)</a>
      <a className="cmp-cal-btn" href={googleCalendarUrl(data.campaign.title, pageUrl, plan)} target="_blank" rel="noopener">
        Google Calendar
      </a>
    </span>
  );
}

function reducedMotionSafe() {
  return typeof window !== "undefined" && reducedMotion();
}

/** Today's present, bouncing around the screen so people know to tap it. */
function Bouncer({ art, paused, onTap }: { art: string; paused: boolean; onTap: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const size = () => Math.round(Math.min(130, Math.max(90, innerWidth * 0.22)));
    let S = size();
    el.style.setProperty("--s", `${S}px`);
    let x = Math.random() * Math.max(1, innerWidth - S);
    let y = innerHeight * 0.3;
    let vx = 140;
    let vy = 110;
    let last = performance.now();
    let raf = 0;
    const onResize = () => { S = size(); el.style.setProperty("--s", `${S}px`); };
    addEventListener("resize", onResize);
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!pausedRef.current) {
        x += vx * dt; y += vy * dt;
        const maxX = innerWidth - S;
        const maxY = innerHeight - S - 14;
        if (x <= 0) { x = 0; vx = Math.abs(vx); } else if (x >= maxX) { x = maxX; vx = -Math.abs(vx); }
        if (y <= 0) { y = 0; vy = Math.abs(vy); } else if (y >= maxY) { y = maxY; vy = -Math.abs(vy); }
        el.style.transform = `translate(${x}px,${y}px)`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", onResize); };
  }, []);
  return (
    <button ref={ref} type="button" className="cmp-bouncer" aria-label="Open today's present" onClick={onTap}>
      <img src={art} alt="" />
      <span className="tap">Tap me!</span>
    </button>
  );
}

function giftCta(day: UnlockedDayView): string | null {
  if (!day.giftUrl) return null;
  if (day.giftType === "video") return "Watch my gift";
  if (day.giftType === "link") return "Open my gift";
  return "Get my freebie";
}

function GiftModal({ day, data, today, onClose }: { day: UnlockedDayView; data: CampaignCalendarData; today: number | null; onClose: () => void }) {
  const tz = data.campaign.timezone;
  const [phase, setPhase] = useState<"shake" | "pop" | "done">(reducedMotionSafe() ? "done" : "shake");
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    jingle(5);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    let a: number | undefined;
    let b: number | undefined;
    if (phase !== "done") {
      a = window.setTimeout(() => { setPhase("pop"); confetti(); jingle(8); }, 750);
      b = window.setTimeout(() => setPhase("done"), 1150);
    }
    return () => { window.clearTimeout(a); window.clearTimeout(b); removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const n = day.dayNumber;
  const nextDay = data.days.find((d) => !d.isBonus && d.dayNumber === n + 1);
  const cta = giftCta(day);
  const cls = `cmp-modal ${phase === "shake" ? "shake hidecontent" : phase === "pop" ? "pop hidecontent" : "pop"}`;
  return (
    <div className={cls} role="dialog" aria-modal="true" aria-labelledby="cmp-gift-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmp-box">
        <button ref={closeRef} type="button" className="cmp-x" aria-label="Close" onClick={onClose}>×</button>
        <div className="cmp-stage">
          <img src={presentFor(day.isBonus ? 12 : n, "box")} alt="" />
          <img className="lid" src={presentFor(day.isBonus ? 12 : n, "lid")} alt="" />
        </div>
        <div className="cmp-content">
          <p className="d">
            {day.isBonus ? "Surprise bonus" : `Day ${n} of ${data.campaign.dayCount}`} · {fmtDate(day.unlockAt, tz, { month: "short", day: "numeric" })}
          </p>
          <h2 id="cmp-gift-title" className="cmp-serif">{day.title}</h2>
          {day.imageUrl && <img className="cmp-img" src={day.imageUrl} alt="" />}
          {day.description && <p>{day.description}</p>}
          {cta && (
            <a className="cmp-btn" href={day.giftUrl!} target="_blank" rel="noopener">
              {cta}
            </a>
          )}
          {day.recipeBody && <RecipeMarkdown body={day.recipeBody} />}
          {!day.isBonus && n === today && nextDay && (
            <p className="tmrw">🎁 Come back tomorrow ({fmtDate(nextDay.unlockAt, tz, { month: "short", day: "numeric" })}) to unwrap Day {n + 1}!</p>
          )}
          {day.isBonus && <p className="tmrw">🎄 Merry Christmas from LeeAnne &amp; Sara.</p>}
        </div>
      </div>
    </div>
  );
}
