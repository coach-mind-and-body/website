"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ChatProvider } from "@/contexts/ChatContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
const ChatWidget = dynamic(() => import("@/components/ChatWidget"), { ssr: false });
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { getLoginUrl } from "@/lib/const";

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;
  if (
    process.env.NODE_ENV !== "production" &&
    new URLSearchParams(window.location.search).get("preview") === "1"
  ) {
    return;
  }

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;
  if (!isUnauthorized) return;

  window.location.href = getLoginUrl();
};

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const client = new QueryClient();
    client.getQueryCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "error") {
        redirectToLoginIfUnauthorized(event.query.state.error);
        console.error("[API Query Error]", event.query.state.error);
      }
    });
    client.getMutationCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "error") {
        redirectToLoginIfUnauthorized(event.mutation.state.error);
        console.error("[API Mutation Error]", event.mutation.state.error);
      }
    });
    return client;
  });

  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");
  // Habit tracker PWA: no site chatbot (FAB / nav conflict).
  // /holiday is a paid-ad page — skip the chat bundle so the form paints first.
  const isHabitTrackerRoute = pathname?.startsWith("/habit-tracker");
  const isHolidayRoute = pathname === "/holiday" || pathname?.startsWith("/holiday/");
  const isClientIntakeRoute = pathname === "/client-intake" || pathname?.startsWith("/client-intake/");
  const isProgramIntakeRoute = pathname === "/intake" || pathname?.startsWith("/intake/");
  // /book needs the full mobile viewport for the calendar; the chat FAB covers time slots.
  const isBookRoute = pathname === "/book" || pathname?.startsWith("/book/");

  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        httpBatchLink({
          url: "/api/trpc",
          transformer: superjson,
          fetch(input, init) {
            return globalThis.fetch(input, {
              ...(init ?? {}),
              credentials: "include",
            });
          },
        }),
      ],
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="light">
          <ChatProvider>
            <TooltipProvider>
              {children}
              <Toaster />
              {!isAdminRoute && !isHabitTrackerRoute && !isHolidayRoute && !isClientIntakeRoute && !isProgramIntakeRoute && !isBookRoute && <ChatWidget />}
            </TooltipProvider>
          </ChatProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
