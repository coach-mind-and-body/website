import { describe, expect, it } from "vitest";
import {
  GOLD_BUTTON_STYLE,
  renderInlineNewsletterButton,
} from "@shared/newsletterButton";
import {
  buildBroadcastHtml,
  buildNewsletterHtml,
  prepareBodyHtmlForEmail,
  RESEND_FIRST_NAME_TAG,
  RESEND_UNSUBSCRIBE_TAG,
} from "./newsletterShell";

function marker(label: string, href: string): string {
  return `<div data-nl-button="true" data-label="${label}" data-href="${href}"></div>`;
}

describe("newsletterShell", () => {
  it("wraps body with logo, greeting, and unsub marker", () => {
    const html = buildNewsletterHtml({
      firstName: "Sarah",
      headline: "This week’s tip",
      bodyHtml: "<p>Stay consistent.</p>",
      ctaLabel: "Learn more",
      ctaUrl: "https://mindandbodyresetcoach.com/reclaim",
    });
    expect(html).toContain("Hi Sarah,");
    expect(html).toContain("This week’s tip");
    expect(html).toContain("Stay consistent.");
    expect(html).toContain("Learn more");
    expect(html).toContain("logo-horizontal.jpg");
    expect(html).not.toContain("Don't have the app yet?");
    expect(html).toContain("<!--UNSUB_FOOTER-->");
    expect(html).toContain("Lee Anne");
  });

  it("renders a note under the button when one is passed", () => {
    const html = buildNewsletterHtml({
      firstName: "Sarah",
      bodyHtml: "<p>Stay consistent.</p>",
      ctaLabel: "Open your program",
      ctaUrl: "https://mindandbodyresetcoach.com/portal/hub",
      ctaNoteHtml:
        '<p>Don\'t have the app yet? <a href="https://apps.apple.com/app/mind-body-reset/id6809038480">Get it on the App Store.</a></p>',
    });
    const buttonAt = html.indexOf("Open your program");
    const noteAt = html.indexOf("Don't have the app yet?");
    expect(buttonAt).toBeGreaterThan(-1);
    expect(noteAt).toBeGreaterThan(buttonAt);
    expect(html).toContain("https://mindandbodyresetcoach.com/portal/hub");
  });

  it("supports custom greeting and sign-off", () => {
    const html = buildNewsletterHtml({
      firstName: "Mia",
      greetingTemplate: "Hey {{firstName}}!",
      signOffClosing: "Hugs,",
      signOffName: "Coach L",
      signOffTitle: "Your coach",
      bodyHtml: "<p>Body</p>",
    });
    expect(html).toContain("Hey Mia!");
    expect(html).toContain("Hugs,");
    expect(html).toContain("Coach L");
    expect(html).toContain("Your coach");
  });

  it("uses a custom header logo when one is passed", () => {
    const html = buildNewsletterHtml({
      firstName: "Ada",
      bodyHtml: "<p>Hello</p>",
      logoUrl: "https://mindandbodyresetcoach.com/logo-holiday.jpg",
      logoWidth: 200,
      logoBarColor: "#fccdbd",
    });
    expect(html).toContain("https://mindandbodyresetcoach.com/logo-holiday.jpg");
    expect(html).toContain('width="200"');
    expect(html).toContain("background:#fccdbd");
    expect(html).not.toContain("logo-horizontal");
  });

  it("personalizes {{firstName}} placeholders", () => {
    const html = buildNewsletterHtml({
      firstName: "Mia",
      bodyHtml: "<p>Keep going, {{firstName}}!</p>",
    });
    expect(html).toContain("Keep going, Mia!");
  });

  it("leaves Resend merge tags in a broadcast", () => {
    const html = buildBroadcastHtml({
      headline: "{{firstName}}, a note",
      bodyHtml: "<p>Keep going, {{firstName}}.</p>",
      reasonLine: "You're receiving this because you joined our list.",
    });
    expect(html).toContain(`Hi ${RESEND_FIRST_NAME_TAG},`);
    expect(html).toContain(`Keep going, ${RESEND_FIRST_NAME_TAG}.`);
    expect(html).toContain(`${RESEND_FIRST_NAME_TAG}, a note`);
    expect(html).toContain(RESEND_UNSUBSCRIBE_TAG);
    expect(html).not.toContain("<!--UNSUB_FOOTER-->");
  });

  it("personalizes plain-text subjects", async () => {
    const { personalizeNewsletterText } = await import("./newsletterShell");
    expect(personalizeNewsletterText("{{firstName}}, hello", "Sarah")).toBe("Sarah, hello");
  });

  it("renders inline gold buttons between paragraphs and keeps the bottom button", () => {
    const html = buildNewsletterHtml({
      firstName: "Sam",
      bodyHtml: `<p>Before</p>${marker("First", "https://example.com/one")}<p>Middle</p>${marker("Second", "https://example.com/two")}<p>After</p>`,
      ctaLabel: "Bottom",
      ctaUrl: "https://mindandbodyresetcoach.com/reclaim",
    });
    expect(html.match(/role="presentation"/g)).toHaveLength(2);
    expect(html.indexOf("Before")).toBeLessThan(html.indexOf(">First</a>"));
    expect(html.indexOf(">First</a>")).toBeLessThan(html.indexOf("Middle"));
    expect(html.indexOf("Middle")).toBeLessThan(html.indexOf(">Second</a>"));
    expect(html.indexOf(">Second</a>")).toBeLessThan(html.indexOf("After"));
    expect(html.indexOf("After")).toBeLessThan(html.indexOf(">Bottom</a>"));
    expect(html).toContain('bgcolor="#c9a96e"');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain("https://example.com/one");
    expect(html).toContain("https://example.com/two");
    expect(html).not.toContain("data-nl-button");

    const table = html.slice(
      html.indexOf('<table role="presentation"'),
      html.indexOf("</table>") + "</table>".length
    );
    expect(table).toContain(GOLD_BUTTON_STYLE);
    expect(table).not.toMatch(/\sclass=/);
    expect(table).not.toContain("<script");

    expect(html).toContain('<div style="text-align:center;margin:28px 0;">');
    expect(html).toContain(
      `href="https://mindandbodyresetcoach.com/reclaim" style="${GOLD_BUTTON_STYLE}"`
    );
  });

  it("escapes inline button text and urls", () => {
    const html = buildNewsletterHtml({
      firstName: "<Ann>",
      bodyHtml: `${marker("Hi {{firstName}}", "https://example.com/ok?a=1&amp;b=2")}${marker("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;", "https://example.com/go")}`,
    });
    expect(html).toContain(">Hi &lt;Ann&gt;</a>");
    expect(html).not.toContain("<Ann>");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).toContain("https://example.com/ok?a=1&amp;b=2");
    expect(html).not.toContain("a=1&b=2");
  });

  it("rejects inline buttons with unsafe urls", () => {
    for (const href of [
      "javascript:alert(1)",
      "http://example.com/path",
      "/relative",
      "data:text/html,hi",
      "",
    ]) {
      const html = prepareBodyHtmlForEmail(`<p>Keep</p>${marker("Click", href)}`);
      expect(html).toContain("<p>Keep</p>");
      expect(html).not.toContain('role="presentation"');
      expect(html).not.toContain("Click");
      if (href) expect(html).not.toContain(href);
    }

    expect(
      renderInlineNewsletterButton("Click", 'https://example.com/" onclick="alert(1)')
    ).toBeNull();

    const broken = prepareBodyHtmlForEmail(
      `<div data-nl-button="true" data-label="Click" data-href="https://example.com/&quot; onclick=&quot;alert(1)"></div>`
    );
    expect(broken).not.toContain("onclick");
    expect(broken).not.toContain("alert");
    expect(broken).not.toContain('role="presentation"');

    const injected = prepareBodyHtmlForEmail(
      `<div data-nl-button="true" data-label="Ok" data-href="https://example.com"><img src=x onerror=alert(1)></div>`
    );
    expect(injected).not.toContain("<img");
    expect(injected).not.toContain("onerror");
    expect(injected).not.toContain('role="presentation"');
  });

  it("leaves saved newsletters without inline buttons unchanged", () => {
    const body =
      '<p>Stay consistent.</p><p>See you <a href="https://mindandbodyresetcoach.com/reclaim">tomorrow</a>.</p>';
    expect(prepareBodyHtmlForEmail(body)).toBe(body);
    expect(prepareBodyHtmlForEmail("<div>Hello</div><p>Hi</p>")).toBe(
      "<div>Hello</div><p>Hi</p>"
    );

    const html = buildNewsletterHtml({
      firstName: "Sarah",
      bodyHtml: body,
      ctaLabel: "Learn more",
      ctaUrl: "https://mindandbodyresetcoach.com/reclaim",
    });
    expect(html).toContain(body);
    expect(html).not.toContain('role="presentation"');
    expect(html).toContain('<div style="text-align:center;margin:28px 0;">');
    expect(html).toContain(
      `href="https://mindandbodyresetcoach.com/reclaim" style="${GOLD_BUTTON_STYLE}"`
    );
    expect(html).toContain(">Learn more</a>");
  });

  it("converts YouTube iframes to thumbnail links", () => {
    const out = prepareBodyHtmlForEmail(
      `<div data-youtube-video><iframe src="https://www.youtube.com/watch?v=dQw4w9WgXcQ"></iframe></div>`
    );
    expect(out).toContain("youtube.com/watch?v=dQw4w9WgXcQ");
    expect(out).toContain("img.youtube.com/vi/dQw4w9WgXcQ");
    expect(out).not.toContain("<iframe");
  });
});
