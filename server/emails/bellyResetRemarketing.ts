import { escapeHtml } from "../../lib/htmlEscape";
import {
  ctaUrlForKind,
  emailImageUrl,
  fillMergeTags,
  omitEmptyOptionalSentences,
  remarketingDefaultByStep,
  type RemarketingCtaKind,
  type RemarketingEmailDefault,
  type RemarketingMergeValues,
} from "@shared/bellyResetRemarketing";
import { buildNewsletterHtml } from "./newsletterShell";

export type StoredRemarketingEmail = {
  emailKey: string;
  step: number;
  subject: string;
  preview: string;
  body: string;
  ctaLabel: string;
  ctaKind: RemarketingCtaKind;
  secondaryCtaLabel: string | null;
  secondaryCtaKind: RemarketingCtaKind | null;
  imageFile: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
};

function inlineMarkdown(text: string): string {
  const escaped = escapeHtml(text);
  return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

export function remarketingBodyToHtml(body: string): string {
  const blocks = body.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const html: string[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.length > 0);
    if (lines.length === 0) continue;
    if (lines.every((line) => line.startsWith("- "))) {
      html.push(`<ul>${lines.map((line) => `<li>${inlineMarkdown(line.slice(2))}</li>`).join("")}</ul>`);
      continue;
    }
    html.push(`<p>${lines.map((line) => inlineMarkdown(line)).join("<br/>")}</p>`);
  }
  return html.join("\n");
}

function headerImageHtml(email: StoredRemarketingEmail): string {
  const src = emailImageUrl(email.imageFile);
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(email.imageAlt)}" width="${email.imageWidth}" height="${email.imageHeight}" style="width:100%;max-width:560px;height:auto;display:block;margin:0 auto 20px;border-radius:10px;" />`;
}

export function storedFromDefault(def: RemarketingEmailDefault): StoredRemarketingEmail {
  return {
    emailKey: def.emailKey,
    step: def.step,
    subject: def.subject,
    preview: def.preview,
    body: def.body,
    ctaLabel: def.ctaLabel,
    ctaKind: def.ctaKind,
    secondaryCtaLabel: def.secondaryCtaLabel,
    secondaryCtaKind: def.secondaryCtaKind,
    imageFile: def.imageFile,
    imageAlt: def.imageAlt,
    imageWidth: def.imageWidth,
    imageHeight: def.imageHeight,
  };
}

export function renderRemarketingEmail(opts: {
  email: StoredRemarketingEmail;
  values: RemarketingMergeValues;
}): { subject: string; previewText: string; html: string; text: string } {
  const filledBody = fillMergeTags(omitEmptyOptionalSentences(opts.email.body, opts.values), opts.values);
  const subject = fillMergeTags(opts.email.subject, opts.values);
  const previewText = fillMergeTags(opts.email.preview, opts.values);
  const ctaUrl = ctaUrlForKind(opts.email.ctaKind, opts.values);
  const secondaryUrl =
    opts.email.secondaryCtaKind && opts.email.secondaryCtaLabel
      ? ctaUrlForKind(opts.email.secondaryCtaKind, opts.values)
      : "";
  const secondaryHtml =
    secondaryUrl && opts.email.secondaryCtaLabel
      ? `<p><a href="${escapeHtml(secondaryUrl)}">${escapeHtml(opts.email.secondaryCtaLabel)}</a></p>`
      : "";
  const html = buildNewsletterHtml({
    firstName: opts.values.first_name,
    previewText,
    headline: subject,
    bodyHtml: `${headerImageHtml(opts.email)}\n${remarketingBodyToHtml(filledBody)}\n${secondaryHtml}`,
    ctaLabel: opts.email.ctaLabel,
    ctaUrl,
    greetingTemplate: "",
    signOffClosing: "",
    signOffName: "",
    signOffTitle: "",
  });
  const text = [
    filledBody,
    "",
    `${opts.email.ctaLabel}: ${ctaUrl}`,
    opts.email.secondaryCtaLabel && secondaryUrl ? `${opts.email.secondaryCtaLabel}: ${secondaryUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, previewText, html, text };
}

export function renderDefaultRemarketingEmail(step: number, values: RemarketingMergeValues) {
  return renderRemarketingEmail({ email: storedFromDefault(remarketingDefaultByStep(step)), values });
}

export const REMARKETING_REASON_LINE =
  "You're receiving this because you signed up for 12 Days of Christmas at mindandbodyresetcoach.com.";
