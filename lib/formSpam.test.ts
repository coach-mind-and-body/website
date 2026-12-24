import { describe, expect, it } from "vitest";
import {
  decidePublicFormSpam,
  isFormHoneypot,
  looksLikeSpamLead,
  submittedTooFast,
} from "@shared/formSpam";
import { enforcePublicFormGuard } from "./formSpam";
import { resetRateLimitForTests } from "./rateLimit";

describe("public form spam checks", () => {
  it("treats a URL honeypot as a bot and ignores a blank field", () => {
    expect(isFormHoneypot("https://spam.example")).toBe(true);
    expect(isFormHoneypot("www.spam.example")).toBe(true);
    expect(isFormHoneypot("")).toBe(false);
    expect(isFormHoneypot("Lee Anne")).toBe(false);
  });

  it("drops a submit that arrives faster than a person can type", () => {
    const now = 1_000_000;
    expect(submittedTooFast(now - 200, now)).toBe(true);
    expect(submittedTooFast(now - 5_000, now)).toBe(false);
    expect(submittedTooFast(undefined, now)).toBe(false);
  });

  it("flags names and notes stuffed with links", () => {
    expect(looksLikeSpamLead({ name: "https://spam.example", email: "a@b.co" })).toBe(true);
    expect(looksLikeSpamLead({ name: "Ava", notes: "see https://a.example and https://b.example" })).toBe(true);
    expect(looksLikeSpamLead({ name: "Ava Chen", email: "ava@example.com", notes: "Evenings work" })).toBe(false);
  });

  it("lets a normal contact through and silently drops a bot", () => {
    expect(
      decidePublicFormSpam({
        honeypot: "",
        formStartedAt: Date.now() - 8_000,
        name: "Ava",
        email: "ava@example.com",
      })
    ).toBe("allow");
    expect(decidePublicFormSpam({ honeypot: "https://spam.example", name: "Ava" })).toBe("drop");
  });

  it("rate-limits repeated posts from the same connection", () => {
    resetRateLimitForTests();
    const req = new Request("https://mindandbodyresetcoach.com/book", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });
    for (let i = 0; i < 30; i++) {
      expect(enforcePublicFormGuard({ req, bucket: "test-form", spam: { email: "ava@example.com" } })).toBe("allow");
    }
    expect(() =>
      enforcePublicFormGuard({ req, bucket: "test-form", spam: { email: "ava@example.com" } })
    ).toThrow(/Too many tries/);
  });
});
