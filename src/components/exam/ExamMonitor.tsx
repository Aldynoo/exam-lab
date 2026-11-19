"use client";

import { useEffect, useRef } from "react";

type Props = {
  enabled: boolean;
  requireSeb: boolean;
  onViolation: (reason: string, details?: string) => void;
};

function isSeb(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /SEB/i.test(ua) || !!(window as unknown as { seb?: unknown }).seb;
}

export default function ExamMonitor({
  enabled,
  requireSeb,
  onViolation,
}: Props) {
  const fired = useRef(false);
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;

  useEffect(() => {
    if (!enabled) return;

    if (requireSeb && !isSeb()) {
      if (!fired.current) {
        fired.current = true;
        onViolationRef.current(
          "seb_required",
          "Safe Exam Browser is required for this test.",
        );
      }
      return;
    }

    const violate = (reason: string, details?: string) => {
      if (fired.current) return;
      fired.current = true;
      onViolationRef.current(reason, details);
    };

    const onVisibility = () => {
      if (document.hidden) {
        violate("tab_switch", "Student left the exam tab.");
      }
    };
    const onBlur = () => {
      violate("focus_loss", "Exam window lost focus.");
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
      violate("leave_attempt", "Student attempted to leave the page.");
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [enabled, requireSeb]);

  return null;
}
