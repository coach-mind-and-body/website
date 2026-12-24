"use client";

import { useRef, useState } from "react";
import type { BellyTypeProfile } from "@shared/bellyQuiz";

const FOREST = "#305927";
const GOLD = "#ca9c4e";
const CREAM = "#FDFBF7";
const BLUSH = "#c47a6a";

export function BellyShareCard({
  profile,
  firstName,
}: {
  profile: BellyTypeProfile;
  firstName: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("");

  async function copyShare() {
    const text = `I got ${profile.name} on the Mind and Body Reset belly quiz. ${profile.emojiPair} What's Really Behind Your Belly? https://mindandbodyresetcoach.com/belly-quiz`;
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied — paste it anywhere.");
    } catch {
      setStatus("Copy didn't work. You can still download the card.");
    }
  }

  function downloadCard() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = FOREST;
    ctx.fillRect(0, 0, 1080, 180);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 180, 1080, 16);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 36px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Mind and Body Reset", 540, 80);
    ctx.font = "500 24px sans-serif";
    ctx.fillText("What's Really Behind Your Belly?", 540, 130);

    ctx.fillStyle = FOREST;
    ctx.font = "700 92px sans-serif";
    ctx.fillText(profile.emojiPair, 540, 360);

    ctx.font = "700 52px Georgia, serif";
    wrapText(ctx, profile.name, 540, 460, 860, 62);

    ctx.fillStyle = "#4a433c";
    ctx.font = "400 30px sans-serif";
    wrapText(ctx, profile.headline, 540, 620, 820, 40);

    ctx.fillStyle = BLUSH;
    ctx.font = "600 26px sans-serif";
    ctx.fillText(firstName ? `${firstName}'s Belly Type` : "My Belly Type", 540, 820);

    ctx.fillStyle = FOREST;
    ctx.font = "600 24px sans-serif";
    ctx.fillText("mindandbodyresetcoach.com/belly-quiz", 540, 980);

    const link = document.createElement("a");
    link.download = `${profile.tag}-card.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    setStatus("Card downloaded.");
  }

  return (
    <div className="mt-8">
      <div
        ref={cardRef}
        className="mx-auto aspect-square w-full max-w-sm rounded-3xl overflow-hidden shadow-lg"
        style={{ background: CREAM, border: `1px solid ${GOLD}` }}
      >
        <div className="px-6 py-5 text-center" style={{ background: FOREST, color: "white" }}>
          <p className="text-xs uppercase tracking-[0.2em]">Mind and Body Reset</p>
          <p className="text-sm mt-1" style={{ color: GOLD }}>
            What's Really Behind Your Belly?
          </p>
        </div>
        <div className="px-6 py-8 text-center">
          <p className="text-5xl mb-4" aria-hidden="true">
            {profile.emojiPair}
          </p>
          <h3
            className="font-bold mb-3"
            style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.8rem", color: FOREST }}
          >
            {profile.name}
          </h3>
          <p className="text-sm leading-relaxed" style={{ color: "#4a433c" }}>
            {profile.headline}
          </p>
          <p className="text-xs mt-6 font-semibold" style={{ color: BLUSH }}>
            {firstName ? `${firstName}'s Belly Type` : "My Belly Type"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-3 mt-4">
        <button
          type="button"
          onClick={copyShare}
          className="px-5 py-2.5 rounded-full text-sm font-bold"
          style={{ background: FOREST, color: "white" }}
        >
          Share your belly type
        </button>
        <button
          type="button"
          onClick={downloadCard}
          className="px-5 py-2.5 rounded-full text-sm font-bold"
          style={{ background: GOLD, color: "white" }}
        >
          Download card
        </button>
      </div>
      {status ? (
        <p className="text-center text-xs mt-2" style={{ color: "#6b625a" }}>
          {status}
        </p>
      ) : null}
    </div>
  );
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  let line = "";
  let cursor = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
}
