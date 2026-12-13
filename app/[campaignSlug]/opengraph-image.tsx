import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { CANDY_CANE_BACKGROUND, presentFor } from "@/components/campaigns/art";
import { campaignDayCount, dayUnlockAt, isCampaignSlug } from "@shared/campaigns";

/**
 * Branded share picture (Open Graph image) for each campaign page: what shows
 * when someone texts or posts the link. Generated from the campaign in admin,
 * so new campaigns get their own automatically. Never shows gift details or
 * the surprise bonus.
 */
export const runtime = "nodejs";
export const alt = "A free gift every day from Mind and Body Reset";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PINK = "#e8577e";
const DEEP = "#d9446d";
const GOLD = "#c99a3b";
const GREEN = "#1f7a5a";
const INK = "#2b2226";
const CARD = "#fffaf6";

let serifFont: Promise<ArrayBuffer | null> | null = null;

/** DM Serif Display for the title (same as the page). Falls back to the default font if Google Fonts is unreachable. */
function loadSerif(): Promise<ArrayBuffer | null> {
  serifFont ??= (async () => {
    try {
      const css = await fetch("https://fonts.googleapis.com/css2?family=DM+Serif+Display", {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 6.1) AppleWebKit/534.30 (KHTML, like Gecko) Safari/534.30" },
      }).then((r) => r.text());
      const url = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/)?.[1];
      if (!url) return null;
      return await fetch(url).then((r) => r.arrayBuffer());
    } catch {
      return null;
    }
  })();
  return serifFont;
}

async function loadLogo(): Promise<string | null> {
  try {
    const buf = await readFile(path.join(process.cwd(), "public", "logo-new.jpg"));
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function loadCampaign(slug: string) {
  if (!isCampaignSlug(slug)) return null;
  try {
    const { getDb } = await import("@/server/db");
    const { loadCampaignBySlug } = await import("@/server/campaigns");
    const db = await getDb();
    if (!db) return null;
    const loaded = await loadCampaignBySlug(db, slug);
    return loaded?.campaign.isActive ? loaded : null;
  } catch {
    return null;
  }
}

/** Satori treats commas in background-image as layer separators, so pass the SVG as base64. */
function asBase64(dataUri: string): string {
  const svg = decodeURIComponent(dataUri.slice(dataUri.indexOf(",") + 1));
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function fmt(d: Date, tz: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "short", day: "numeric" }).format(d);
}

export default async function Image({ params }: { params: Promise<{ campaignSlug: string }> }) {
  const { campaignSlug } = await params;
  const [loaded, serif, logo] = await Promise.all([loadCampaign(campaignSlug), loadSerif(), loadLogo()]);

  const title = loaded?.campaign.title ?? "12 Days of Christmas";
  const christmas = (loaded?.campaign.theme ?? "christmas") === "christmas";
  const dayCount = loaded ? campaignDayCount(loaded.days) || 12 : 12;
  const tz = loaded?.campaign.timezone ?? "America/Denver";
  const dates = loaded
    ? `${fmt(dayUnlockAt(loaded.campaign, 1), tz)} – ${fmt(dayUnlockAt(loaded.campaign, dayCount), tz)}`
    : "Dec 14 – Dec 25";
  const shown = Math.min(dayCount, 12);
  const cols = Math.min(shown, 4);
  // Only name the font when it loaded; an undefined fontFamily crashes the renderer.
  const serifStyle = serif ? { fontFamily: "DM Serif Display" } : {};

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#fff7f4",
          backgroundImage: christmas ? `url("${asBase64(CANDY_CANE_BACKGROUND)}")` : "none",
          backgroundSize: "240px 240px",
          backgroundRepeat: "repeat",
        }}
      >
        <div
          style={{
            width: 1110,
            height: 540,
            display: "flex",
            borderRadius: 40,
            overflow: "hidden",
            background: CARD,
            boxShadow: "0 24px 60px rgba(60,20,30,.25)",
          }}
        >
          {/* Left: brand + promise */}
          <div
            style={{
              width: 500,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "44px 44px 40px",
              background: `linear-gradient(160deg, ${PINK} 0%, ${DEEP} 100%)`,
              color: "#fff",
              borderRight: `10px solid ${GOLD}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {logo && (
                <img src={logo} width={58} height={58} style={{ borderRadius: 29, border: "3px solid rgba(255,255,255,.7)" }} />
              )}
              <span style={{ fontSize: 26, fontWeight: 700, color: "#f6e7c4" }}>Mind and Body Reset</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ ...serifStyle, fontSize: title.length > 22 ? 54 : 66, lineHeight: 1.02, letterSpacing: -0.5 }}>
                {title}
              </span>
              <span style={{ fontSize: 25, marginTop: 16, opacity: 0.95, lineHeight: 1.3 }}>
                A free gift from Lee Anne every day. One present unwraps each morning.
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span
                style={{
                  display: "flex",
                  background: "#fff",
                  color: DEEP,
                  fontSize: 24,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  padding: "10px 20px",
                  borderRadius: 999,
                }}
              >
                {dayCount} free gifts · {dates}
              </span>
            </div>
          </div>

          {/* Right: the calendar at a glance */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "28px 30px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", width: cols * 124 - 10, gap: 10 }}>
              {Array.from({ length: shown }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: 114,
                    height: 114,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#fff",
                    borderRadius: 22,
                    border: "2px solid #f3e3dd",
                  }}
                >
                  <img src={asBase64(presentFor(i + 1))} width={72} height={72} />
                  <span style={{ ...serifStyle, fontSize: 20, color: INK, marginTop: 2 }}>Day {i + 1}</span>
                </div>
              ))}
            </div>
            <span
              style={{
                display: "flex",
                marginTop: 20,
                fontSize: 25,
                fontWeight: 700,
                color: GREEN,
              }}
            >
              Sign up free at mindandbodyresetcoach.com
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: serif ? [{ name: "DM Serif Display", data: serif, style: "normal", weight: 400 }] : undefined,
    }
  );
}
