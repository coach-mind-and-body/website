"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { SCORECARD_PROMPTS, emptyScorecard, type Scorecard } from "@shared/bellyReset";
import {
  BELLY_CARD_BUTTON,
  BOOK_CALL_LABEL,
  CHALLENGE_JOIN_BUTTON,
  JOIN_CARD_BELLY,
  JOIN_CARD_PROGRAM,
  JOIN_OFFER_BELLY,
  JOIN_OFFER_PROGRAM,
  PROGRAM_CARD_BUTTON,
  PROGRAM_CARD_COPY,
  PROGRAM_DISPLAY_NAME,
  PROGRAM_JOIN_BUTTON,
  bellyResetJoinCardHidden,
  bookingCallHref,
  joinCardStorageKey,
  joinOfferFromCard,
  joinViewShowsBelly,
  joinViewShowsMemberHub,
  joinViewShowsProgram,
  programJoinCardHidden,
  type JoinOffer,
} from "@shared/challengeHub";
import { toast } from "sonner";
import { SIX_HABITS_JOIN_COPY } from "@shared/sixHabitsJoin";
import {
  KICKSTART_CHALLENGE_PRICE_COPY,
  KICKSTART_GENTLE_DEADLINE,
} from "@shared/kickstartEligibility";

const FOREST = "#2D3B2D";
const GOLD = "#C9A96E";
const CREAM = "#FAF5F5";
const BLUSH = "#F0E8E4";
const MUTED = "#6B7A6B";

export function ChallengeHomePrompts({
  userId,
  onOpen,
  audience,
}: {
  userId: number | string;
  onOpen: (offer?: JoinOffer) => void;
  audience: "member" | "join";
}) {
  const { data } = trpc.challengeHub.state.useQuery(undefined, { retry: false });
  const userKey = String(userId);
  const [bellyDismissed, setBellyDismissed] = useState<string | null>(null);
  const [programDismissed, setProgramDismissed] = useState(false);

  useEffect(() => {
    setBellyDismissed(localStorage.getItem(joinCardStorageKey(userKey, JOIN_CARD_BELLY)));
    setProgramDismissed(localStorage.getItem(joinCardStorageKey(userKey, JOIN_CARD_PROGRAM)) === "1");
  }, [userKey]);

  if (audience === "member") return data?.paid ? <BellyResetHomeCard onOpen={onOpen} /> : null;
  if (!data || data.paid) return null;

  const hideBelly = bellyResetJoinCardHidden(bellyDismissed, data?.startDate ?? "");
  const hideProgram = programJoinCardHidden(programDismissed);
  if (hideBelly && hideProgram) return null;

  return (
    <div className="space-y-2" data-join-cards="below-habits">
      {!hideBelly && (
        <CompactJoinCard
          title="The 5-Day Belly Reset"
          detail="A gentle five days with Lee Anne and Sara."
          actionLabel={BELLY_CARD_BUTTON}
          actionColor={FOREST}
          onOpen={() => onOpen(joinOfferFromCard(JOIN_CARD_BELLY))}
          onDismiss={() => {
            const start = data?.startDate ?? "";
            localStorage.setItem(joinCardStorageKey(userKey, JOIN_CARD_BELLY), start);
            setBellyDismissed(start);
          }}
        />
      )}
      {!hideProgram && (
        <CompactJoinCard
          title="6 Habits in 6 Weeks"
          detail={PROGRAM_CARD_COPY}
          actionLabel={PROGRAM_CARD_BUTTON}
          actionColor={GOLD}
          onOpen={() => onOpen(joinOfferFromCard(JOIN_CARD_PROGRAM))}
          onDismiss={() => {
            localStorage.setItem(joinCardStorageKey(userKey, JOIN_CARD_PROGRAM), "1");
            setProgramDismissed(true);
          }}
        />
      )}
    </div>
  );
}

export function CompactJoinCard({
  title,
  detail,
  actionLabel,
  actionColor,
  onOpen,
  onDismiss,
}: {
  title: string;
  detail: string;
  actionLabel: string;
  actionColor: string;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className="relative rounded-2xl bg-white px-4 py-3 pr-10 cursor-pointer transition-shadow hover:shadow-md active:shadow-sm"
      style={{ border: "1px solid #f0e8e4" }}
      data-join-card={title}
    >
      <button
        type="button"
        onClick={onOpen}
        className="w-full text-left rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ outlineColor: FOREST }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold" style={{ color: FOREST }}>{title}</p>
            <p className="text-xs mt-0.5" style={{ color: "#5c6758" }}>{detail}</p>
          </div>
          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" style={{ color: actionColor }} aria-hidden />
        </div>
        <span
          className="mt-2 inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 active:opacity-80"
          style={{ background: actionColor }}
        >
          {actionLabel}
        </span>
      </button>
      <button
        type="button"
        aria-label={`Hide ${title}`}
        onClick={(event) => {
          event.stopPropagation();
          onDismiss();
        }}
        className="absolute top-2 right-2 h-7 w-7 rounded-full text-sm font-bold hover:bg-[#faf6f1] active:opacity-70"
        style={{ color: "#8a9a8a" }}
      >
        ×
      </button>
    </div>
  );
}

export function BellyResetHomeCard({ onOpen }: { onOpen: () => void }) {
  const { data } = trpc.challengeHub.state.useQuery(undefined, { retry: false });
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left rounded-3xl overflow-hidden mb-4"
      style={{ background: "white", border: "1px solid #f0e8e4" }}
    >
      <img src="/photos/lee-anne-sara.jpg" alt="Lee Anne Chapman and Sara Graham" className="w-full h-36 object-cover" />
      <div className="p-5">
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: GOLD }}>
          With Lee Anne and Sara
        </p>
        <h3 className="text-2xl mt-1" style={{ fontFamily: "'Cormorant Garamond', serif", color: FOREST }}>
          {data?.paid ? "Today’s reset is ready" : "Come walk into January with us"}
        </h3>
        <p className="text-sm mt-1" style={{ color: "#5c6758" }}>
          A warm place for today’s myth, your Daily 3, and the women walking this with you.
        </p>
      </div>
    </button>
  );
}

export default function BellyResetHub({
  onClose,
  offer = JOIN_OFFER_BELLY,
}: {
  onClose: () => void;
  offer?: JoinOffer;
}) {
  const utils = trpc.useUtils();
  const state = trpc.challengeHub.state.useQuery(undefined, { refetchOnWindowFocus: true });
  const challengeCheckout = trpc.challengeHub.createChallengeCheckout.useMutation();
  const programCheckout = trpc.challengeHub.createProgramCheckout.useMutation();
  const [justJoined, setJustJoined] = useState(false);
  const wasPaid = useMemo(() => ({ current: false }), []);
  const forms = trpc.forms.listMine.useQuery();
  const [groupId, setGroupId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [commentDraft, setCommentDraft] = useState<Record<number, string>>({});
  const [score, setScore] = useState<Scorecard>(emptyScorecard());
  const feed = trpc.challengeHub.feed.useQuery(
    { groupId: groupId ?? 0 },
    { enabled: !!groupId }
  );

  const refresh = () => {
    void utils.challengeHub.state.invalidate();
    void utils.challengeHub.feed.invalidate();
  };

  const joinRamp = trpc.challengeHub.joinRamp.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const saveDaily3 = trpc.challengeHub.saveDaily3.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const saveScore = trpc.challengeHub.saveScorecard.useMutation({ onSuccess: () => { toast.success("Saved. Thank you for noticing."); refresh(); }, onError: (e) => toast.error(e.message) });
  const joinGroup = trpc.challengeHub.joinGroup.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const checkOff = trpc.challengeHub.checkOff.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const post = trpc.challengeHub.post.useMutation({
    onSuccess: () => {
      setDraft("");
      toast.success("Shared with the group. You’re in today’s drawing.");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const like = trpc.challengeHub.like.useMutation({ onSuccess: refresh });
  const comment = trpc.challengeHub.comment.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const report = trpc.challengeHub.report.useMutation({ onSuccess: () => toast.success("Thank you. We’ll take a look."), onError: (e) => toast.error(e.message) });
  const upload = trpc.challengeHub.uploadPhoto.useMutation();

  const data = state.data;
  const selectedGroup = data?.groups.find((group) => group.id === groupId) ?? data?.groups.find((group) => group.joined) ?? null;
  const activeGroupId = groupId ?? selectedGroup?.id ?? null;
  const dayChecks = data?.dayNumber ? data.checkins.days[data.dayNumber - 1] : null;
  const beforeAfter = data?.scorecard;
  const formRows = useMemo(() => forms.data ?? [], [forms.data]);

  useEffect(() => {
    const refresh = () => {
      void state.refetch();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [state]);

  useEffect(() => {
    if (data?.paid && !wasPaid.current) setJustJoined(true);
    if (data?.paid) wasPaid.current = true;
  }, [data?.paid, wasPaid]);

  if (state.isLoading) {
    return <div className="p-6" style={{ background: CREAM }}>Gathering today’s notes for you…</div>;
  }
  if (state.error) {
    return (
      <div className="p-6" style={{ background: CREAM }}>
        <p>Sign in with the email you used when you joined, and we’ll open your place here.</p>
        <button type="button" className="mt-3 font-bold" onClick={onClose}>Close</button>
      </div>
    );
  }

  const paid = !!data?.paid;
  const showMemberHub = joinViewShowsMemberHub(offer, paid);
  const showBellyJoin = joinViewShowsBelly(offer, paid);
  const showProgramJoin = joinViewShowsProgram(offer, paid) && offer === JOIN_OFFER_PROGRAM;
  const heading = offer === JOIN_OFFER_PROGRAM
    ? PROGRAM_DISPLAY_NAME
    : showMemberHub
      ? "Your reset"
      : "The 5-Day Belly Reset";

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto" style={{ background: CREAM }} data-join-offer={offer}>
      <div className="max-w-xl mx-auto p-4 pb-28">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-3xl" style={{ fontFamily: "'Cormorant Garamond', serif", color: FOREST }}>{heading}</h2>
          <button type="button" onClick={onClose} className="text-sm font-bold" style={{ color: FOREST }}>Close</button>
        </div>

        {justJoined && data?.paid && offer !== JOIN_OFFER_PROGRAM && (
          <section className="rounded-3xl p-4 mb-4 text-white" style={{ background: FOREST }}>
            <h3 className="text-2xl" style={{ fontFamily: "'Cormorant Garamond', serif" }}>You’re in!</h3>
            <p className="text-sm mt-1">Welcome. Today’s notes and the group are open for you.</p>
          </section>
        )}

        {showBellyJoin ? (
          <BellyJoinView
            data={data}
            joining={challengeCheckout.isPending}
            onJoinChallenge={async () => {
              const session = await challengeCheckout.mutateAsync();
              if (session.url) window.location.href = session.url;
            }}
            onJoinRamp={() => joinRamp.mutate()}
          />
        ) : showProgramJoin ? (
          <ProgramJoinView
            data={data}
            joining={programCheckout.isPending}
            onJoinProgram={async () => {
              const session = await programCheckout.mutateAsync();
              if (session.url) window.location.href = session.url;
            }}
          />
        ) : showMemberHub ? (
        <section className="rounded-3xl overflow-hidden bg-white mb-4" style={{ border: "1px solid #f0e8e4" }}>
          <img src="/photos/lee-anne-sara.jpg" alt="Lee Anne Chapman and Sara Graham" className="w-full h-40 object-cover" />
          <div className="p-4">
            <p className="text-sm" style={{ color: "#5c6758" }}>
              We’re so glad you’re here. Today’s notes and the group are ready when you are.
            </p>
            {data?.facebookGroupUrl && (
              <a href={data.facebookGroupUrl} className="block mt-3 text-sm font-bold" style={{ color: FOREST }}>
                Join our Facebook group
              </a>
            )}
          </div>
        </section>
        ) : null}

        {showMemberHub && data?.todayContent && data.dayNumber && (
          <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
            <p className="text-xs font-bold uppercase" style={{ color: GOLD }}>Day {data.dayNumber}</p>
            <h3 className="text-xl mt-1" style={{ color: FOREST }}>{data.todayContent.truth}</h3>
            <p className="text-sm mt-1">A myth we can set down: {data.todayContent.myth}</p>
            <p className="text-sm mt-2">{data.todayContent.action}</p>
            {data.todayContent.videoUrl ? (
              <a href={data.todayContent.videoUrl} className="block mt-2 text-sm font-bold" style={{ color: FOREST }}>Watch today’s video</a>
            ) : (
              <p className="text-sm mt-2" style={{ color: "#5c6758" }}>Today’s video is coming soon.</p>
            )}
            <p className="text-sm mt-2">{data.todayContent.liveTime}</p>
            {data.todayContent.liveUrl ? (
              <a href={data.todayContent.liveUrl} className="block text-sm font-bold" style={{ color: FOREST }}>Join us live</a>
            ) : (
              <p className="text-sm" style={{ color: "#5c6758" }}>The live link will be here when it’s time.</p>
            )}
            <div className="mt-3 space-y-2">
              {(["fuel", "move", "reset"] as const).map((key) => {
                const open = data.unlocked[key];
                return (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      disabled={!open || !data.paid}
                      checked={!!dayChecks?.[key]}
                      onChange={(e) => saveDaily3.mutate({ dayNumber: data.dayNumber!, key, value: e.target.checked })}
                    />
                    <span style={{ opacity: open ? 1 : 0.55 }}>
                      {key === "fuel" ? "Fuel" : key === "move" ? "Move" : "Reset"}
                      {!open ? " · opens on its day" : ""}
                      {" · "}
                      {data.todayContent?.[key]}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {showMemberHub && <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
          <h3 className="font-bold" style={{ color: FOREST }}>This week, together</h3>
          {data?.rampDay && data.rampGoals.find((goal) => goal.dayIndex === data.rampDay) && (
            <p className="text-sm mt-2">{data.rampGoals.find((goal) => goal.dayIndex === data.rampDay)?.weekChallenge}</p>
          )}
          <div className="mt-3 space-y-2">
            {data?.groups.map((group) => {
              const progress = data.progress.find((row) => row.groupId === group.id);
              return (
                <div key={group.id} className="rounded-2xl p-3" style={{ background: CREAM }}>
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-semibold" style={{ color: FOREST }}>{group.title}</p>
                      <p className="text-xs" style={{ color: "#5c6758" }}>{group.dailyGoal || group.description}</p>
                    </div>
                    {!group.joined ? (
                      <button type="button" className="text-xs font-bold" onClick={() => joinGroup.mutate({ groupId: group.id })}>Join us</button>
                    ) : (
                      <button type="button" className="text-xs font-bold" onClick={() => checkOff.mutate({ groupId: group.id })}>
                        {progress?.checkedToday ? "Done for today" : "I did today’s promise"}
                      </button>
                    )}
                  </div>
                  {group.joined && (
                    <button type="button" className="text-xs mt-2 font-bold" style={{ color: GOLD }} onClick={() => setGroupId(group.id)}>
                      See the group
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>}

        {showMemberHub && <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
          <h3 className="font-bold" style={{ color: FOREST }}>How you’re feeling</h3>
          <p className="text-xs mt-1" style={{ color: "#5c6758" }}>A quiet 1 to 10, just for you. This is education, not medical advice.</p>
          {SCORECARD_PROMPTS.map((item) => (
            <label key={item.key} className="flex items-center justify-between text-sm mt-2">
              {item.label}
              <input
                type="number"
                min={1}
                max={10}
                value={score[item.key]}
                onChange={(e) => setScore({ ...score, [item.key]: Number(e.target.value) })}
                className="w-16 h-9 border rounded-lg px-2"
              />
            </label>
          ))}
          <div className="flex gap-2 mt-3">
            <button type="button" className="text-sm font-bold" onClick={() => saveScore.mutate({ which: data?.dayNumber ? "scoreDay1" : "scoreDay0", score })}>Save how I feel today</button>
            <button type="button" className="text-sm font-bold" onClick={() => saveScore.mutate({ which: "scoreDay5", score })}>Save my Day 5 notes</button>
          </div>
          {beforeAfter && (
            <div className="mt-3 text-sm">
              <p className="font-semibold" style={{ color: FOREST }}>Before and after</p>
              {beforeAfter.rows.map((row) => (
                <p key={row.key}>{labelFor(row.key)}: {row.before ?? "—"} then {row.after ?? "—"}</p>
              ))}
            </div>
          )}
        </section>}

        {showMemberHub && <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
          <h3 className="font-bold" style={{ color: FOREST }}>Little celebrations</h3>
          <p className="text-sm mt-1">
            {data?.giveawayEntries
              ? `You have ${data.giveawayEntries} ${data.giveawayEntries === 1 ? "entry" : "entries"} so far. Share with the group and you’re in.`
              : "Share with the group and you’re in today’s drawing."}
          </p>
          {data?.announcedWinners.length ? data.announcedWinners.map((winner) => (
            <p key={`${winner.dayDate}-${winner.winnerName}`} className="text-sm">Congratulations, {winner.winnerName}.</p>
          )) : (
            <p className="text-sm mt-1" style={{ color: "#5c6758" }}>Winners will be celebrated here.</p>
          )}
          {data?.referralLink && (
            <p className="text-sm mt-2 break-all">Invite a friend with your link: {data.referralLink}. Friends who joined: {data.paidReferrals}.</p>
          )}
        </section>}

        {showMemberHub && formRows.length > 0 && (
          <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
            <h3 className="font-bold" style={{ color: FOREST }}>A few notes for you</h3>
            {formRows.map((form) => (
              <p key={form.id} className="text-sm mt-1">{form.title}</p>
            ))}
            <p className="text-xs mt-2" style={{ color: "#5c6758" }}>You can fill these in from Programs, whenever you’re ready.</p>
          </section>
        )}

        {showMemberHub && data?.programOffer && (
          <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
            <h3 className="font-bold" style={{ color: FOREST }}>{data.programName}</h3>
            {data.programOffer.kind === "kickstart" ? (
              <div className="mt-1">
                <p className="text-lg font-bold" style={{ color: FOREST }}>
                  {data.programOffer.priceLabel}{" "}
                  <span className="text-sm font-normal line-through" style={{ color: MUTED }}>
                    {data.programOffer.listPriceLabel ?? "$1,200"}
                  </span>
                </p>
                <p className="text-sm mt-1" style={{ color: FOREST }}>
                  {data.programOffer.challengePriceCopy ?? KICKSTART_CHALLENGE_PRICE_COPY}
                </p>
                <p className="text-xs mt-1" style={{ color: MUTED }}>
                  {data.programOffer.gentleDeadline ?? KICKSTART_GENTLE_DEADLINE}
                </p>
              </div>
            ) : (
              <p className="text-sm mt-1">
                {PROGRAM_CARD_COPY} {data.programOffer.priceLabel}.
              </p>
            )}
            <button
              type="button"
              className="mt-3 rounded-full px-4 py-2 text-white text-sm font-bold"
              style={{ background: GOLD }}
              onClick={async () => {
                const session = await programCheckout.mutateAsync();
                if (session.url) window.location.href = session.url;
              }}
            >
              Join 6 Habits in 6 Weeks
            </button>
          </section>
        )}

        {showMemberHub && activeGroupId && (
          <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: "1px solid #f0e8e4" }}>
            <h3 className="font-bold" style={{ color: FOREST }}>Our group</h3>
            {data?.facebookGroupUrl && (
              <a href={data.facebookGroupUrl} className="block text-sm font-bold mt-1" style={{ color: FOREST }}>Join our Facebook group</a>
            )}
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="w-full mt-3 min-h-[80px] border rounded-xl p-2" placeholder="What did you notice today?" />
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                className="rounded-full px-4 py-2 text-white text-sm font-bold"
                style={{ background: GOLD }}
                onClick={() => activeGroupId && post.mutate({ groupId: activeGroupId, body: draft })}
              >
                Share
              </button>
              <label className="text-sm font-bold self-center">
                Add a photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || !activeGroupId) return;
                    const base64Data = await fileToBase64(file);
                    const uploaded = await upload.mutateAsync({ mimeType: file.type === "image/png" ? "image/png" : "image/jpeg", base64Data });
                    post.mutate({ groupId: activeGroupId, body: draft || "A little photo from today", photoUrl: uploaded.url });
                  }}
                />
              </label>
            </div>
            <div className="mt-4 space-y-3">
              {(feed.data?.length ?? 0) === 0 && (
                <p className="text-sm" style={{ color: "#5c6758" }}>Be the first to say hello. We’re right here with you.</p>
              )}
              {feed.data?.map((item) => (
                <article key={item.id} className="rounded-2xl p-3" style={{ background: CREAM }}>
                  <p className="text-xs font-bold" style={{ color: GOLD }}>{item.pinned ? "From Lee Anne and Sara · " : ""}{item.displayName}</p>
                  <p className="text-sm mt-1">{item.body}</p>
                  {item.photoUrl && <img src={item.photoUrl} alt="" className="mt-2 rounded-xl max-h-56" />}
                  <div className="flex gap-3 mt-2 text-xs font-bold">
                    <button type="button" onClick={() => like.mutate({ postId: item.id })}>{item.likedByMe ? "Loved" : "Love"} · {item.likeCount}</button>
                    <button type="button" onClick={() => report.mutate({ postId: item.id, reason: "Please review this post" })}>Let us know</button>
                  </div>
                  {item.comments.map((row) => (
                    <p key={row.id} className="text-xs mt-1">{row.displayName}: {row.body}</p>
                  ))}
                  <div className="flex gap-2 mt-2">
                    <input
                      value={commentDraft[item.id] ?? ""}
                      onChange={(e) => setCommentDraft({ ...commentDraft, [item.id]: e.target.value })}
                      className="flex-1 h-9 border rounded-lg px-2 text-sm"
                      placeholder="Add a kind word"
                    />
                    <button type="button" className="text-xs font-bold" onClick={() => comment.mutate({ postId: item.id, body: commentDraft[item.id] ?? "" })}>Send</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <p className="text-xs" style={{ color: "#5c6758" }}>{data?.medical}</p>
      </div>
    </div>
  );
}

export function BellyJoinView({
  data,
  joining,
  onJoinChallenge,
  onJoinRamp,
}: {
  data: {
    challengeRange?: string;
    priceUsd?: number;
    rampJoined?: boolean;
    facebookGroupUrl?: string | null;
    joinMyths?: { dayNumber: number; myth: string }[];
  } | undefined;
  joining: boolean;
  onJoinChallenge: () => void;
  onJoinRamp: () => void;
}) {
  return (
    <section className="rounded-3xl overflow-hidden bg-white mb-4" style={{ border: "1px solid #f0e8e4" }} data-join-view="belly-reset">
      <img src="/belly-reset/belly-reset-hero-lifestyle.webp" alt="" className="w-full h-40 object-cover" />
      <div className="p-4">
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: GOLD }}>With Lee Anne and Sara</p>
        <h3 className="text-2xl mt-1" style={{ fontFamily: "'Cormorant Garamond', serif", color: FOREST }}>The 5-Day Belly Reset</h3>
        <p className="text-sm mt-2" style={{ color: "#5c6758" }}>
          Five days with Lee Anne Chapman and Sara Graham. One myth a day, one small step, and a group of women walking it with you.
        </p>
        <p className="text-sm mt-2" style={{ color: FOREST }}>{data?.challengeRange} · ${data?.priceUsd ?? 9.99}</p>
        <div className="mt-4 space-y-2">
          {data?.joinMyths?.map((day) => (
            <div key={day.dayNumber} className="rounded-2xl p-3" style={{ background: CREAM }}>
              <p className="text-xs font-bold" style={{ color: GOLD }}>Day {day.dayNumber}</p>
              <p className="text-sm mt-1" style={{ color: FOREST }}>“{day.myth}”</p>
              <p className="text-xs mt-1" style={{ color: "#5c6758" }}>Join now to unlock</p>
            </div>
          ))}
        </div>
        {!data?.rampJoined && (
          <button type="button" className="mt-4 text-sm font-bold" style={{ color: FOREST }} onClick={onJoinRamp}>
            Begin the two gentle weeks first
          </button>
        )}
        <button
          type="button"
          disabled={joining}
          className="mt-3 w-full rounded-full px-4 py-3 text-white font-bold hover:opacity-90 active:opacity-80"
          style={{ background: FOREST }}
          onClick={onJoinChallenge}
        >
          {CHALLENGE_JOIN_BUTTON}
        </button>
        {data?.facebookGroupUrl && (
          <a href={data.facebookGroupUrl} className="block mt-3 text-sm font-bold" style={{ color: FOREST }}>
            Join our Facebook group
          </a>
        )}
      </div>
    </section>
  );
}

export function ProgramJoinView({
  data,
  joining,
  onJoinProgram,
}: {
  data: {
    programName?: string;
    programOffer?: {
      kind: "list" | "kickstart";
      priceLabel: string;
      listPriceLabel?: string;
      deadlineLabel: string | null;
      challengePriceCopy?: string | null;
      gentleDeadline?: string | null;
    };
  } | undefined;
  joining: boolean;
  onJoinProgram: () => void;
}) {
  const bookHref = bookingCallHref();
  const copy = SIX_HABITS_JOIN_COPY;
  const kickstart = data?.programOffer?.kind === "kickstart";
  return (
    <section className="rounded-3xl bg-white p-4 mb-4" style={{ border: `1px solid ${BLUSH}` }} data-join-view="six-habits">
      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: GOLD }}>With Lee Anne Chapman and Sara Graham</p>
      <h3 className="text-2xl mt-1" style={{ fontFamily: "'Cormorant Garamond', serif", color: FOREST }}>{copy.title}</h3>
      <p className="text-sm mt-2" style={{ color: MUTED }}>{copy.intro}</p>
      <p className="text-sm mt-2" style={{ color: MUTED }}>{copy.coaches}</p>

      <div className="mt-3">
        {kickstart ? (
          <>
            <p className="text-2xl font-bold" style={{ fontFamily: "'Cormorant Garamond', serif", color: FOREST }}>
              {data?.programOffer?.priceLabel ?? "$597"}{" "}
              <span className="text-base font-normal line-through" style={{ color: MUTED }}>
                {data?.programOffer?.listPriceLabel ?? "$1,200"}
              </span>
            </p>
            <p className="text-sm mt-1 font-semibold" style={{ color: FOREST }}>
              {data?.programOffer?.challengePriceCopy ?? KICKSTART_CHALLENGE_PRICE_COPY}
            </p>
            <p className="text-xs mt-1" style={{ color: MUTED }}>
              {data?.programOffer?.gentleDeadline ?? KICKSTART_GENTLE_DEADLINE}
            </p>
          </>
        ) : (
          <p className="text-sm font-semibold" style={{ color: FOREST }}>
            {data?.programOffer?.priceLabel ?? "$1,200"}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={joining}
        className="mt-3 w-full rounded-full px-4 py-3 text-white font-bold hover:opacity-90 active:opacity-80"
        style={{ background: GOLD }}
        onClick={onJoinProgram}
      >
        {PROGRAM_JOIN_BUTTON}
      </button>
      {bookHref && (
        <a href={bookHref} className="mt-3 block text-center text-sm font-bold" style={{ color: FOREST }}>
          {BOOK_CALL_LABEL}
        </a>
      )}

      <h4 className="mt-5 text-sm font-bold" style={{ color: FOREST }}>{copy.habitsHeading}</h4>
      <div className="mt-2 space-y-2">
        {copy.habits.map((item) => (
          <div key={item.word} className="rounded-2xl p-3" style={{ background: CREAM }}>
            <p className="text-sm font-bold" style={{ color: FOREST }}>{item.word}</p>
            <p className="text-sm mt-1" style={{ color: MUTED }}>{item.desc}</p>
          </div>
        ))}
      </div>

      <h4 className="mt-5 text-sm font-bold" style={{ color: FOREST }}>{copy.weeksHeading}</h4>
      <div className="mt-2 space-y-2">
        {copy.weeks.map((item) => (
          <p key={item.week} className="text-sm" style={{ color: FOREST }}>
            Week {item.week}: {item.title}
          </p>
        ))}
      </div>

      <h4 className="mt-5 text-sm font-bold" style={{ color: FOREST }}>{copy.includedHeading}</h4>
      <ul className="mt-2 space-y-1">
        {copy.included.map((item) => (
          <li key={item} className="text-sm" style={{ color: MUTED }}>{item}</li>
        ))}
      </ul>

      <h4 className="mt-5 text-sm font-bold" style={{ color: FOREST }}>{copy.forYouHeading}</h4>
      {copy.forYou.map((item) => (
        <p key={item} className="text-sm mt-2" style={{ color: MUTED }}>{item}</p>
      ))}

      <h4 className="mt-5 text-sm font-bold" style={{ color: FOREST }}>{copy.faqHeading}</h4>
      {copy.faq.map((item) => (
        <div key={item.q} className="mt-3">
          <p className="text-sm font-bold" style={{ color: FOREST }}>{item.q}</p>
          <p className="text-sm mt-1" style={{ color: MUTED }}>{item.a}</p>
        </div>
      ))}

      <button
        type="button"
        disabled={joining}
        className="mt-5 w-full rounded-full px-4 py-3 text-white font-bold hover:opacity-90 active:opacity-80"
        style={{ background: GOLD }}
        onClick={onJoinProgram}
      >
        {PROGRAM_JOIN_BUTTON}
      </button>
      {bookHref && (
        <a href={bookHref} className="mt-3 mb-1 block text-center text-sm font-bold" style={{ color: FOREST }}>
          {BOOK_CALL_LABEL}
        </a>
      )}
    </section>
  );
}

function labelFor(key: string) {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
