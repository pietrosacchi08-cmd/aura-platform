import { useEffect, useRef, useState } from "react";

/**
 * AURA — luxury boot preloader (presentation only).
 *
 * A full-bleed midnight overlay with the gold "A" monogram, the wordmark, a
 * 0 → 100% counter and a hairline progress bar. It is shown once per browser
 * session (sessionStorage flag), then fades out and unmounts itself, leaving no
 * overlay behind. It reads and writes no business data and makes no requests.
 */

const SESSION_KEY = "aura_preloader_shown";

const COUNT_MS = 1300; // 0% → 100%
const HOLD_MS = 120; // pause on 100% before the fade
const FADE_MS = 320; // opacity transition
const SAFETY_MS = 2000; // hard close, whatever happens

const GOLD = "#D4AF37";
const BACKDROP = "#0A0A0A";
const WORDMARK = "#EADFC4";

type Phase = "idle" | "active" | "fading" | "done";

function hasBeenShown(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return false;
  }
}

function markAsShown(): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* storage blocked: the overlay still closes on its own timers */
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function LuxuryPreloader() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const frameRef = useRef<number | null>(null);
  const holdRef = useRef<number | null>(null);

  // Decide once, after mount: show it or stay away entirely.
  useEffect(() => {
    if (hasBeenShown()) {
      setPhase("done");
      return;
    }
    markAsShown();
    setPhase("active");
  }, []);

  // Safety net: never let the overlay outlive its welcome.
  useEffect(() => {
    const timer = window.setTimeout(() => setPhase("done"), SAFETY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Count 0 → 100, then hand over to the fade.
  useEffect(() => {
    if (phase !== "active") return;

    if (prefersReducedMotion()) {
      setProgress(100);
      const quick = window.setTimeout(() => setPhase("fading"), 120);
      return () => window.clearTimeout(quick);
    }

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - Math.pow(1 - elapsed, 2.2);
      setProgress(Math.round(eased * 100));
      if (elapsed < 1) {
        frameRef.current = requestAnimationFrame(tick);
        return;
      }
      frameRef.current = null;
      setProgress(100);
      holdRef.current = window.setTimeout(() => setPhase("fading"), HOLD_MS);
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      if (holdRef.current !== null) window.clearTimeout(holdRef.current);
      holdRef.current = null;
    };
  }, [phase]);

  // Fade out, then unmount.
  useEffect(() => {
    if (phase !== "fading") return;
    const timer = window.setTimeout(() => setPhase("done"), FADE_MS + 40);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "idle" || phase === "done") return null;

  const fading = phase === "fading";

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{ backgroundColor: BACKDROP, transitionDuration: `${FADE_MS}ms` }}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-24 w-24 md:h-28 md:w-28"
        fill="none"
        stroke={GOLD}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M60 22 L26 96" />
        <path d="M60 22 L94 96" />
        <path d="M36.1 74 L83.9 74" />
      </svg>

      <p
        className="mt-8 pl-[0.5em] text-[11px] font-light uppercase tracking-[0.5em]"
        style={{ color: WORDMARK }}
      >
        AURA
      </p>

      <div className="mt-10 flex w-44 flex-col items-center gap-3 md:w-52">
        <span
          className="text-[10px] font-light tabular-nums tracking-[0.35em]"
          style={{ color: GOLD }}
        >
          {progress}%
        </span>
        <div
          className="h-[1.5px] w-full overflow-hidden"
          style={{ backgroundColor: "rgba(212, 175, 55, 0.16)" }}
        >
          <div
            className="h-full"
            style={{ width: `${progress}%`, backgroundColor: GOLD }}
          />
        </div>
      </div>
    </div>
  );
}

export default LuxuryPreloader;
