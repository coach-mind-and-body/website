"use client";

import { useEffect, useRef, useState } from "react";
import {
  CAST_WORKOUT_NAMESPACE,
  castReceiverAppId,
  parseWorkoutChapters,
} from "@/lib/workoutChapters";

declare global {
  interface Window {
    __onGCastApiAvailable?: (available: boolean) => void;
    cast?: any;
    chrome?: any;
  }
}

type Props = {
  hlsUrl: string;
  title: string;
  intervalsJson?: string | null;
};

const CAST_SCRIPT = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1";

function loadCastScript() {
  if (document.querySelector(`script[src="${CAST_SCRIPT}"]`)) return;
  const script = document.createElement("script");
  script.src = CAST_SCRIPT;
  script.async = true;
  document.head.appendChild(script);
}

export default function WorkoutCastButton({ hlsUrl, title, intervalsJson }: Props) {
  const [visible, setVisible] = useState(false);
  const loadedUrl = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const appId = castReceiverAppId(process.env.NEXT_PUBLIC_CAST_APP_ID);

    const syncVisibility = () => {
      const context = window.cast?.framework?.CastContext?.getInstance?.();
      if (!context) {
        setVisible(false);
        return;
      }
      const state = context.getCastState?.();
      const CastState = window.cast?.framework?.CastState;
      setVisible(Boolean(state && CastState && state !== CastState.NO_DEVICES_AVAILABLE));
    };

    const sendWorkoutPayload = () => {
      const session = window.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
      if (!session) return;
      const payload = {
        type: "workout",
        title,
        intervals: parseWorkoutChapters(intervalsJson),
      };
      try {
        session.sendMessage(CAST_WORKOUT_NAMESPACE, payload);
      } catch {
        // Default receivers ignore the custom namespace.
      }
    };

    const loadMediaIfConnected = async () => {
      const context = window.cast?.framework?.CastContext?.getInstance?.();
      const session = context?.getCurrentSession?.();
      if (!session || !hlsUrl) return;
      if (loadedUrl.current === hlsUrl) {
        sendWorkoutPayload();
        return;
      }
      const mediaInfo = new window.chrome.cast.media.MediaInfo(hlsUrl, "application/x-mpegURL");
      mediaInfo.metadata = new window.chrome.cast.media.GenericMediaMetadata();
      mediaInfo.metadata.title = title;
      mediaInfo.streamType = window.chrome.cast.media.StreamType.BUFFERED;
      const request = new window.chrome.cast.media.LoadRequest(mediaInfo);
      await session.loadMedia(request);
      loadedUrl.current = hlsUrl;
      sendWorkoutPayload();
    };

    window.__onGCastApiAvailable = (available: boolean) => {
      if (!available || cancelled) {
        setVisible(false);
        return;
      }
      const context = window.cast.framework.CastContext.getInstance();
      context.setOptions({
        receiverApplicationId: appId,
        autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
      });
      context.addEventListener(
        window.cast.framework.CastContextEventType.CAST_STATE_CHANGED,
        syncVisibility
      );
      context.addEventListener(
        window.cast.framework.CastContextEventType.SESSION_STATE_CHANGED,
        () => {
          void loadMediaIfConnected();
        }
      );
      syncVisibility();
      void loadMediaIfConnected();
    };

    loadCastScript();
    if (window.cast?.framework) {
      window.__onGCastApiAvailable(true);
    }

    return () => {
      cancelled = true;
    };
  }, [hlsUrl, title, intervalsJson]);

  if (!visible) return null;

  return (
    <div className="absolute top-3 right-3 z-10 rounded-full bg-black/45 p-1.5">
      {/* @ts-expect-error Google Cast launcher is a custom element */}
      <google-cast-launcher style={{ width: 28, height: 28, color: "#FAF5F5" }} />
    </div>
  );
}
