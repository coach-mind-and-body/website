import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children?: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => createElement("img", { alt: alt ?? "" }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => undefined, replace: () => undefined, prefetch: () => undefined }),
}));

function queryResult() {
  return {
    data: undefined,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: async () => undefined,
  };
}

function mutationResult() {
  return {
    mutate: () => undefined,
    mutateAsync: async () => undefined,
    isPending: false,
    isLoading: false,
  };
}

function trpcProxy(): unknown {
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === "useQuery") return () => queryResult();
        if (prop === "useMutation") return () => mutationResult();
        if (prop === "useUtils") return () => trpcProxy();
        if (prop === "invalidate") return async () => undefined;
        return trpcProxy();
      },
    }
  );
}

vi.mock("@/lib/trpc", () => ({ trpc: trpcProxy() }));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    loading: false,
    logout: () => undefined,
  }),
}));

vi.mock("@/hooks/useMetaPixel", () => ({
  useMetaPixel: () => ({
    trackViewContent: () => undefined,
    trackSchedule: () => undefined,
    trackLead: () => undefined,
    trackInitiateCheckout: () => undefined,
  }),
}));

vi.mock("@/hooks/useGoogleAnalytics", () => ({
  useGoogleAnalytics: () => ({
    trackViewContent: () => undefined,
    trackEvent: () => undefined,
  }),
}));

vi.mock("@/hooks/useMetaParams", () => ({
  getMetaParams: () => ({}),
  generateMetaEventId: () => "evt_test",
  captureFbclidFromUrl: () => undefined,
}));

vi.mock("sonner", () => ({
  toast: { success: () => undefined, error: () => undefined },
}));

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

describe("public pages no longer say reclaim in visible body text", () => {
  it("renders /, /reclaim, /enroll, /book, /belly-reset, and /about without reclaim", async () => {
    const pages = [
      ["/", (await import("../app/HomeClient")).default],
      ["/reclaim", (await import("../app/reclaim/ReclaimClient")).default],
      ["/enroll", (await import("../app/enroll/EnrollClient")).default],
      ["/book", (await import("../app/book/BookClient")).default],
      ["/belly-reset", (await import("../app/belly-reset/BellyResetClient")).default],
      ["/about", (await import("../app/about/AboutClient")).default],
    ] as const;

    for (const [path, Page] of pages) {
      const html = renderToStaticMarkup(createElement(Page));
      const text = visibleText(html);
      expect(text.length, `${path} should render visible text`).toBeGreaterThan(40);
      expect(text, `${path} visible body`).not.toMatch(/reclaim/i);
      expect(text, `${path} visible body`).not.toMatch(/R\.E\.C\.L\.A\.I\.M/i);
    }
  });
});
