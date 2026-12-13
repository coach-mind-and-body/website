/**
 * Inline newsletter buttons.
 * The editor stores an empty marker div. The email HTML replaces each marker
 * with a table-based gold button. Invalid links are dropped.
 */
import { escapeHtml } from "../lib/htmlEscape";

/** Same gold pill as the bottom-of-email button. */
export const GOLD_BUTTON_STYLE =
  "display:inline-block;background:#c9a96e;color:#ffffff;padding:14px 32px;border-radius:9999px;text-decoration:none;font-size:16px;font-weight:700;";

const MARKER_RE =
  /<div\b([^>]*\bdata-nl-button\b[^>]*)>([\s\S]*?)<\/div>/gi;

const MERGE_TAG = /\{\{\s*(?:firstName|name)\s*\}\}/gi;

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity) => {
    const lower = entity.toLowerCase();
    if (lower === "&amp;") return "&";
    if (lower === "&lt;") return "<";
    if (lower === "&gt;") return ">";
    if (lower === "&quot;") return '"';
    if (lower === "&#39;" || lower === "&apos;") return "'";
    if (lower.startsWith("&#x")) {
      const code = Number.parseInt(entity.slice(3, -1), 16);
      return codePoint(code, entity);
    }
    if (lower.startsWith("&#")) {
      const code = Number.parseInt(entity.slice(2, -1), 10);
      return codePoint(code, entity);
    }
    return entity;
  });
}

function codePoint(code: number, fallback: string): string {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return fallback;
  try {
    return String.fromCodePoint(code);
  } catch {
    return fallback;
  }
}

function readAttr(attrs: string, name: string): string {
  const match = attrs.match(
    new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i")
  );
  if (!match) return "";
  return decodeHtmlEntities(match[2] ?? match[3] ?? "");
}

/** Absolute https URL. Merge tags are allowed; anything that can break HTML is not. */
export function isAbsoluteHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (/[\s<>"'\\`]/.test(trimmed)) return false;
  if (!/^https:\/\//i.test(trimmed)) return false;
  const probe = trimmed.replace(MERGE_TAG, "friend");
  try {
    const url = new URL(probe);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    return /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname);
  } catch {
    return false;
  }
}

/** Bulletproof gold button, or null when the link is not a safe https URL. */
export function renderInlineNewsletterButton(
  label: string,
  href: string
): string | null {
  const text = label.trim();
  const url = href.trim();
  if (!text || !isAbsoluteHttpsUrl(url)) return null;
  const safeLabel = escapeHtml(text);
  const safeHref = escapeHtml(url);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="width:auto;margin:28px auto;border:none;border-collapse:separate;"><tbody><tr><td align="center" valign="middle" bgcolor="#c9a96e" style="border:none;border-radius:9999px;background:#c9a96e;color:#ffffff;text-align:center;mso-padding-alt:14px 32px;"><a href="${safeHref}" target="_blank" style="${GOLD_BUTTON_STYLE}font-family:'Nunito Sans',Arial,sans-serif;mso-padding-alt:0px;">${safeLabel}</a></td></tr></tbody></table>`;
}

/** Replace editor markers with email buttons. Other HTML is left as-is. */
export function expandNewsletterButtons(html: string): string {
  if (!html || !html.toLowerCase().includes("data-nl-button")) return html;
  return html.replace(MARKER_RE, (full, attrs: string, inner: string) => {
    if (inner.trim()) return "";
    return (
      renderInlineNewsletterButton(
        readAttr(attrs, "data-label"),
        readAttr(attrs, "data-href")
      ) ?? ""
    );
  });
}
