"use client";

import "@/components/campaigns/campaign.css";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { BRAND } from "@shared/brand";
import { CHRISTMAS_SLUG, type CampaignCalendarData } from "@shared/campaigns";
import { trpc } from "@/lib/trpc";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import { getMetaParams, generateMetaEventId } from "@/hooks/useMetaParams";
import { useGoogleAnalytics } from "@/hooks/useGoogleAnalytics";
import { CANDY_CANE_BACKGROUND, presentFor } from "@/components/campaigns/art";
import { CampaignCalendar, Countdown, todayDayNumber, useTicker } from "@/components/campaigns/CampaignCalendar";
import { Sleigh, Snow } from "@/components/campaigns/CampaignExtras";
import { isMuted, jingle, setMuted } from "@/components/campaigns/effects";
import { FormHoneypot } from "@/components/FormHoneypot";

function fmt(iso: string, tz: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts }).format(new Date(iso));
}

function ChristmasNextStep() {
  return (
    <section className="cmp-next" aria-labelledby="cmp-next-heading">
      <h2 id="cmp-next-heading">What&apos;s Next?</h2>
      <p>
        If you&apos;d like to start January with a simple, personal plan, book a free 30-minute
        conversation. It&apos;s a calm next step after the gifts — no pressure, just a chance to
        talk through where you are.
      </p>
      <a className="cmp-btn" href="/book">
        Book Your Free 30-Minute Reset Call
      </a>
      <p className="cmp-next-note">
        Watch your inbox for your invite to our free 5-Day Kickstart the week of Jan 17.
      </p>
    </section>
  );
}

function StatusLine({ data }: { data: CampaignCalendarData }) {
  const tz = data.campaign.timezone;
  if (data.campaign.status === "upcoming") {
    return <div className="cmp-status" aria-live="polite">The first gift unwraps <b>{fmt(data.campaign.startsAt, tz, { weekday: "long", month: "short", day: "numeric" })}</b></div>;
  }
  if (data.campaign.status === "ended") {
    return <div className="cmp-status" aria-live="polite">That's a wrap! <b>Every gift is still open for you</b></div>;
  }
  const today = todayDayNumber(data);
  return <div className="cmp-status" aria-live="polite">Today is <b>Day {today}</b>: catch the bouncing present!</div>;
}

export default function CampaignLandingClient({ slug }: { slug: string }) {
  const utils = trpc.useUtils();
  const calendar = trpc.seasonalCampaigns.getCalendar.useQuery({ slug }, { refetchOnWindowFocus: true });
  const signup = trpc.seasonalCampaigns.signup.useMutation();
  const meta = useMetaPixel();
  const ga = useGoogleAnalytics();
  const now = useTicker();
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [formStartedAt] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => setMutedState(isMuted()), []);

  const data = calendar.data;
  const refresh = useCallback(() => void calendar.refetch(), [calendar]);
  const christmas = data?.campaign.theme === "christmas";
  const style = (christmas ? { "--cmp-bg": `url("${CANDY_CANE_BACKGROUND}")` } : {}) as CSSProperties;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    try {
      const eventId = generateMetaEventId();
      const res = await signup.mutateAsync({
        slug,
        email: email.trim(),
        firstName: firstName.trim() || undefined,
        companyWebsite: companyWebsite || undefined,
        formStartedAt,
        eventSourceUrl: window.location.href.split("#")[0],
        eventId,
        ...getMetaParams(),
      });
      utils.seasonalCampaigns.getCalendar.setData({ slug }, res.calendar);
      if (res.isNew) {
        // Same eventId as the server-side CAPI Lead so Meta counts it once.
        meta.trackLead({ content_name: res.calendar.campaign.title, content_category: "Lead Generation" }, eventId);
        ga.trackLead({ category: "Lead Generation", label: res.calendar.campaign.title });
      }
      jingle(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  async function share() {
    const url = window.location.href.split("#")[0];
    const title = data?.campaign.title ?? "Mind and Body Reset";
    if (navigator.share) {
      try { await navigator.share({ title, text: `Unwrap a free gift every day: ${title} from Mind and Body Reset!`, url }); return; }
      catch (e) { if ((e as Error)?.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setToast("Link copied! Paste it to a friend. 🎁"); }
    catch { setToast(`Share this link: ${url}`); }
    window.setTimeout(() => setToast(null), 3500);
  }

  if (calendar.isLoading) {
    return <main className="cmp" style={style}><div className="cmp-wrap"><div className="cmp-body"><p className="cmp-fine">Wrapping your presents…</p></div></div></main>;
  }
  if (!data) {
    return <main className="cmp cmp-plain"><div className="cmp-wrap"><div className="cmp-body"><h2>This calendar isn't open right now.</h2></div></div></main>;
  }

  const tz = data.campaign.timezone;
  return (
    <main className={`cmp${christmas ? "" : " cmp-plain"}`} style={style}>
      <div className="cmp-wrap">
        <header className="cmp-hero">
          {christmas ? (
            <a className="cmp-seal" href="/" aria-label="Mind and Body Reset home">
              <img src="/campaigns/holiday-logo.jpg" alt="Mind and Body Reset holiday logo" width={120} height={120} />
            </a>
          ) : (
            <a className="cmp-logo" href="/">
              <img src={BRAND.logoUrl} alt="" width={34} height={34} />
              Mind and Body Reset
            </a>
          )}
          <h1>{data.campaign.title}</h1>
          <p className="cmp-lede">
            {data.campaign.subtitle ??
              "A little gift from us to you, every day. One present unwraps each day."}
          </p>
          {data.signedUp && (
            <>
              <StatusLine data={data} />
              <Countdown data={data} now={now} />
            </>
          )}
          <div className="cmp-tools">
            <button className="cmp-tool solid" type="button" onClick={share}>Share with a friend</button>
            {data.signedUp && (
              <button
                className="cmp-tool"
                type="button"
                aria-pressed={!muted}
                onClick={() => { setMuted(!muted); setMutedState(!muted); if (muted) jingle(3); }}
              >
                {muted ? "🔕 Sound off" : "🔔 Sound on"}
              </button>
            )}
          </div>
        </header>

        <div className="cmp-body">
          {data.signedUp ? (
            <CampaignCalendar data={data} onDueRefresh={refresh} />
          ) : (
            <form className="cmp-signup" onSubmit={onSubmit} noValidate>
              <FormHoneypot value={companyWebsite} onChange={setCompanyWebsite} />
              <h2>{data.campaign.dayCount} days, {data.campaign.dayCount} gifts</h2>
              <p>
                Every day from {fmt(data.campaign.startsAt, tz, { month: "long", day: "numeric" })}, a new present unwraps: cheat sheets, recipes
                and simple tools to enjoy the season and still feel like you. Enter your email to open your calendar.
              </p>
              <label className="cmp-field">
                First name <span className="opt">(optional)</span>
                <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" maxLength={120} />
              </label>
              <label className="cmp-field">
                Email
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" maxLength={320} />
              </label>
              <button className="cmp-btn" type="submit" disabled={signup.isPending}>
                {signup.isPending ? "Opening your calendar…" : "Open my calendar"}
              </button>
              {error && <p className="cmp-error" role="alert">{error}</p>}
              <p className="cmp-fine">Free. You'll also hear from Lee Anne by email now and then, and you can unsubscribe any time.</p>
              <div className="cmp-peek" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => <img key={i} src={presentFor(i + 1)} alt="" />)}
              </div>
            </form>
          )}
          {slug === CHRISTMAS_SLUG && <ChristmasNextStep />}
          <p className="cmp-foot">With love, Lee Anne &amp; Sara · Mind and Body Reset</p>
        </div>
      </div>
      {christmas && <Snow />}
      {christmas && data.signedUp && <Sleigh />}
      {toast && <div className="cmp-toast" role="status">{toast}</div>}
    </main>
  );
}
