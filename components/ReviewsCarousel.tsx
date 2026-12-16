"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

export type ClientStory = {
  name: string;
  date: string;
  initial: string;
  title: string;
  quote: string;
};

/** Snap points can land a few pixels off either end. */
const EDGE_PX = 8;

/** True when clamped text is actually taller than the visible box. */
export function quoteNeedsToggle(scrollHeight: number, clientHeight: number) {
  return scrollHeight - clientHeight > 1;
}

export function carouselEdges(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number
) {
  return {
    prevDisabled: scrollLeft <= EDGE_PX,
    nextDisabled: scrollLeft + clientWidth >= scrollWidth - EDGE_PX,
  };
}

/** Pull a scroll target that is only a few pixels from either end flush to that end. */
export function scrollDestination(rawLeft: number, maxLeft: number) {
  const max = Math.max(0, maxLeft);
  let left = Math.round(rawLeft);
  if (left <= EDGE_PX) left = 0;
  if (max - left <= EDGE_PX) left = max;
  return Math.min(max, Math.max(0, left));
}

/** Leftmost slide that has reached the snap position. */
export function activeSlideFromOffsets(scrollLeft: number, offsets: number[]) {
  let index = 0;
  for (let i = 0; i < offsets.length; i++) {
    if (offsets[i] <= scrollLeft + 8) index = i;
  }
  return index;
}

export function scrollBehaviorForMotion(reduceMotion: boolean): ScrollBehavior {
  return reduceMotion ? "auto" : "smooth";
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function measureQuoteClamp(el: HTMLElement) {
  const visible = el.clientHeight;
  if (quoteNeedsToggle(el.scrollHeight, visible)) return true;
  // Some engines report scrollHeight === clientHeight while line-clamp is on.
  if (!el.classList.contains("line-clamp-6")) return false;
  el.classList.remove("line-clamp-6");
  const full = el.scrollHeight;
  el.classList.add("line-clamp-6");
  return quoteNeedsToggle(full, visible);
}

function ReviewQuote({ quote }: { quote: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const quoteId = useId();
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    let cancelled = false;
    const measure = () => {
      if (!cancelled && ref.current) setClamped(measureQuoteClamp(ref.current));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [expanded, quote]);

  return (
    <>
      <p
        id={quoteId}
        ref={ref}
        className={
          expanded
            ? "text-sm leading-relaxed"
            : "text-sm leading-relaxed line-clamp-6"
        }
        style={{ color: "oklch(0.45 0.015 50)" }}
      >
        "{quote}"
      </p>
      {clamped ? (
        <button
          type="button"
          className="mt-2 self-start text-sm font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.42_0.09_140)]"
          style={{ color: "oklch(0.55 0.11 72)" }}
          aria-expanded={expanded}
          aria-controls={quoteId}
          onClick={() => setExpanded(open => !open)}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      ) : null}
    </>
  );
}

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.42_0.09_140)]";

export default function ReviewsCarousel({
  reviews,
}: {
  reviews: ClientStory[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const count = reviews.length;
  const [index, setIndex] = useState(0);
  const [prevDisabled, setPrevDisabled] = useState(true);
  const [nextDisabled, setNextDisabled] = useState(count <= 1);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const sync = () => {
      const slides = [...el.querySelectorAll<HTMLElement>("[data-slide]")];
      const scrollerLeft = el.getBoundingClientRect().left;
      const offsets = slides.map(
        slide =>
          el.scrollLeft + (slide.getBoundingClientRect().left - scrollerLeft)
      );
      const nextIndex = activeSlideFromOffsets(el.scrollLeft, offsets);
      const edges = carouselEdges(
        el.scrollLeft,
        el.clientWidth,
        el.scrollWidth
      );
      setIndex(current => (current === nextIndex ? current : nextIndex));
      setPrevDisabled(current =>
        current === edges.prevDisabled ? current : edges.prevDisabled
      );
      setNextDisabled(current =>
        current === edges.nextDisabled ? current : edges.nextDisabled
      );
    };

    sync();
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      el.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [count]);

  function scrollToIndex(target: number) {
    const el = scrollerRef.current;
    if (!el) return;
    const slide = el.querySelectorAll<HTMLElement>("[data-slide]")[target];
    if (!slide) return;
    const raw =
      el.scrollLeft +
      (slide.getBoundingClientRect().left - el.getBoundingClientRect().left);
    el.scrollTo({
      left: scrollDestination(raw, el.scrollWidth - el.clientWidth),
      behavior: scrollBehaviorForMotion(prefersReducedMotion()),
    });
  }

  function scrollByDir(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const edges = carouselEdges(el.scrollLeft, el.clientWidth, el.scrollWidth);
    if ((dir < 0 && edges.prevDisabled) || (dir > 0 && edges.nextDisabled))
      return;
    const slides = [...el.querySelectorAll<HTMLElement>("[data-slide]")];
    const scrollerLeft = el.getBoundingClientRect().left;
    const offsets = slides.map(
      slide =>
        el.scrollLeft + (slide.getBoundingClientRect().left - scrollerLeft)
    );
    const current = activeSlideFromOffsets(el.scrollLeft, offsets);
    const target = Math.min(count - 1, Math.max(0, current + dir));
    scrollToIndex(target);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    scrollByDir(event.key === "ArrowRight" ? 1 : -1);
  }

  return (
    <section
      className="py-20"
      style={{ background: "oklch(1 0 0)" }}
      aria-roledescription="carousel"
      aria-label="Client stories"
      onKeyDown={onKeyDown}
    >
      <div className="container">
        <div className="text-center mb-12 fade-up">
          <span className="badge-gold mb-3 inline-block">Client Stories</span>
          <h2
            className="font-bold"
            style={{
              fontFamily: "'Cormorant Garamond', serif",
              fontSize: "clamp(1.8rem, 3.5vw, 2.8rem)",
              color: "oklch(0.20 0.015 50)",
            }}
          >
            What Women Just Like You Are Saying
          </h2>
        </div>

        <div className="fade-up">
          <div className="relative min-w-0 px-12">
            <div
              ref={scrollerRef}
              tabIndex={0}
              className={`client-stories-scroller flex w-full min-w-0 items-stretch gap-6 overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-mandatory outline-none ${focusRing}`}
            >
              {reviews.map((story, storyIndex) => (
                <div
                  key={story.name}
                  data-slide
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${storyIndex + 1} of ${count}`}
                  className="flex w-full shrink-0 snap-start flex-col md:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)]"
                >
                  <div className="card-brand rounded-2xl p-6 flex flex-col w-full flex-1">
                    <div className="flex items-center gap-3 mb-4">
                      <div
                        className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0"
                        style={{
                          background: "oklch(0.93 0.06 78)",
                          color: "oklch(0.45 0.12 72)",
                        }}
                      >
                        {story.initial}
                      </div>
                      <div>
                        <p
                          className="font-bold text-sm"
                          style={{ color: "oklch(0.20 0.015 50)" }}
                        >
                          {story.name}
                        </p>
                        {story.date ? (
                          <p
                            className="text-xs"
                            style={{ color: "oklch(0.52 0.015 50)" }}
                          >
                            {story.date}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex gap-0.5 mb-3" aria-hidden="true">
                      {[...Array(5)].map((_, star) => (
                        <Star
                          key={star}
                          size={13}
                          className="star-gold"
                          fill="currentColor"
                        />
                      ))}
                    </div>
                    <p
                      className="text-sm font-bold mb-2"
                      style={{ color: "oklch(0.55 0.11 72)" }}
                    >
                      {story.title}
                    </p>
                    <ReviewQuote quote={story.quote} />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              aria-label="Previous client story"
              disabled={prevDisabled}
              onClick={() => scrollByDir(-1)}
              className={`absolute left-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border disabled:opacity-40 ${focusRing}`}
              style={{
                background: "oklch(0.93 0.06 78)",
                color: "oklch(0.45 0.12 72)",
                borderColor: "oklch(0.90 0.015 80)",
              }}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next client story"
              disabled={nextDisabled}
              onClick={() => scrollByDir(1)}
              className={`absolute right-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border disabled:opacity-40 ${focusRing}`}
              style={{
                background: "oklch(0.93 0.06 78)",
                color: "oklch(0.45 0.12 72)",
                borderColor: "oklch(0.90 0.015 80)",
              }}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          <div
            className="mt-6 flex items-center justify-center gap-2"
            role="group"
            aria-label="Choose a client story"
          >
            {reviews.map((story, storyIndex) => {
              const current = storyIndex === index;
              return (
                <button
                  key={story.name}
                  type="button"
                  aria-label={`Show story ${storyIndex + 1} of ${count}`}
                  aria-current={current ? "true" : undefined}
                  onClick={() => scrollToIndex(storyIndex)}
                  className={`h-2.5 rounded-full ${focusRing}`}
                  style={{
                    width: current ? "1.5rem" : "0.625rem",
                    background: current
                      ? "oklch(0.55 0.11 72)"
                      : "oklch(0.90 0.015 80)",
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <style>{`
        .client-stories-scroller { scrollbar-width: none; -ms-overflow-style: none; }
        .client-stories-scroller::-webkit-scrollbar { display: none; }
      `}</style>
    </section>
  );
}
