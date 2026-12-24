import { SITE_URL } from "@shared/brand";
import { escapeHtml } from "../lib/htmlEscape";
import { buildNewsletterHtml } from "./emails/newsletterShell";

export const DAY42_MS = 42 * 24 * 60 * 60 * 1000;

export type Day42EnrollmentStatus = "pending" | "active" | "completed" | "cancelled";

export function day42DueAt(input: {
  enrolledAt: Date | string;
  completedAt?: Date | string | null;
}): Date {
  if (input.completedAt) return new Date(input.completedAt);
  return new Date(new Date(input.enrolledAt).getTime() + DAY42_MS);
}

export function parseEnabledAt(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Day-42 post-RECLAIM graduation: completed, or 42 days after enrollment.
 * Default-off automation, plus enabledAt, keeps historical graduates from
 * getting a blast the moment the toggle flips on.
 */
export function isDay42Eligible(input: {
  program: string;
  status: Day42EnrollmentStatus | string;
  enrolledAt: Date | string;
  completedAt?: Date | string | null;
  enabled: boolean;
  enabledAt: Date | null;
  alreadySent: boolean;
  now?: Date;
}): boolean {
  if (!input.enabled) return false;
  if (input.alreadySent) return false;
  if (input.program !== "reclaim") return false;
  if (input.status !== "active" && input.status !== "completed") return false;
  const now = input.now ?? new Date();
  const due = day42DueAt(input);
  if (due.getTime() > now.getTime()) return false;
  if (input.enabledAt && due.getTime() < input.enabledAt.getTime()) return false;
  return true;
}

export function buildDay42ReviewEmail(firstName: string) {
  const name = firstName.trim() || "friend";
  const membershipUrl = `${SITE_URL}/membership`;
  const bellyQuizUrl = `${SITE_URL}/belly-quiz`;
  const bookUrl = `${SITE_URL}/book`;
  const googleReviewUrl =
    "https://www.google.com/search?q=Mind+and+Body+Reset+Coaching+Lee+Anne+Chapman+reviews";
  const siteStoriesUrl = `${SITE_URL}/#stories`;

  const bodyHtml = `
    <p>You did it. Six weeks of showing up for yourself — quieter food noise, steadier habits, and a kinder way of living in your body.</p>
    <p>If the last six weeks helped, would you leave a quick note? A Google review or a short testimonial for the site helps another woman over 40 find this work.</p>
    <p>
      <a href="${escapeHtml(googleReviewUrl)}">Leave a Google review</a>
      ·
      <a href="${escapeHtml(siteStoriesUrl)}">Share a story for the site</a>
    </p>
    <p>And if someone you love is stuck in the same loop, send them the belly quiz or the free call. No pressure — just a door if they want it.</p>
    <p>
      <a href="${escapeHtml(bellyQuizUrl)}">mindandbodyresetcoach.com/belly-quiz</a>
      ·
      <a href="${escapeHtml(bookUrl)}">mindandbodyresetcoach.com/book</a>
    </p>
    <p>Want to keep the app, the follow-along workouts, and a monthly live Q&amp;A with us? Alumni Continuity is $29/month, billed on the web.</p>
  `;

  const html = buildNewsletterHtml({
    firstName: name,
    previewText: "Six weeks in — we'd love a quick note, and a friend who might need this too.",
    headline: "You finished 6 weeks. We're proud of you.",
    subheadline: "A small ask, a share, and a way to stay close.",
    greetingTemplate: "Hi {{firstName}},",
    signOffClosing: "With love,",
    signOffName: "Lee Anne Chapman & Sara Graham",
    signOffTitle: "Mind and Body Reset Coaching",
    bodyHtml,
    ctaLabel: "Join Alumni Continuity — $29/month",
    ctaUrl: membershipUrl,
  });

  const text = [
    `Hi ${name},`,
    "",
    "You did it. Six weeks of showing up for yourself.",
    "",
    "If the last six weeks helped, would you leave a quick Google review or a short testimonial for the site?",
    googleReviewUrl,
    siteStoriesUrl,
    "",
    "If a friend is stuck in the same loop, send them:",
    bellyQuizUrl,
    bookUrl,
    "",
    "Alumni Continuity is $29/month, billed on the web:",
    membershipUrl,
    "",
    "With love,",
    "Lee Anne Chapman & Sara Graham",
  ].join("\n");

  return {
    subject: "You did 6 weeks — can we ask a small favor?",
    html,
    text,
  };
}
