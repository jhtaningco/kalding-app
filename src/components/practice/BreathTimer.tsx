"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  isBreathTimerEnabled,
  BREATH_TIMER_EVENT,
} from "@/lib/breathTimer";
import { ClockIcon, RefreshIcon } from "@/components/ui/icons";

type BreathPhase = "inhale" | "exhale";

const BREATH_TIMER_OPEN_KEY = "kalding_breath_timer_open";

function readStoredOpen(): boolean {
  try {
    // Default to open unless the user explicitly closed it
    return localStorage.getItem(BREATH_TIMER_OPEN_KEY) !== "false";
  } catch {
    return true;
  }
}

function writeStoredOpen(open: boolean): void {
  try {
    localStorage.setItem(BREATH_TIMER_OPEN_KEY, open ? "true" : "false");
  } catch {
    // Ignore storage errors
  }
}

export function BreathTimer() {
  const [enabled, setEnabled] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [isHolding, setIsHolding] = useState(false);
  const [phase, setPhase] = useState<BreathPhase>("inhale");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [lastInhaleMs, setLastInhaleMs] = useState<number | null>(null);
  const [lastExhaleMs, setLastExhaleMs] = useState<number | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<BreathPhase>("inhale");

  const updateOpen = useCallback((open: boolean) => {
    setIsOpen(open);
    writeStoredOpen(open);
  }, []);

  // Sync enabled state from localStorage + settings toggle events
  useEffect(() => {
    const sync = () => setEnabled(isBreathTimerEnabled());
    // Read after mount in a microtask to avoid hydration mismatch & cascading-render lint errors
    queueMicrotask(() => {
      sync();
      setIsOpen(readStoredOpen());
    });

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") {
        setEnabled(detail.enabled);
        // Turning it on from Settings should always show the full timer
        if (detail.enabled) updateOpen(true);
      } else {
        sync();
      }
    };

    window.addEventListener(BREATH_TIMER_EVENT, handleCustomEvent);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BREATH_TIMER_EVENT, handleCustomEvent);
      window.removeEventListener("storage", sync);
    };
  }, [updateOpen]);

  const stopHold = useCallback(() => {
    if (startTimeRef.current === null) return;
    const finalMs = Math.max(0, performance.now() - startTimeRef.current);
    startTimeRef.current = null;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    setIsHolding(false);
    setElapsedMs(finalMs);

    if (phaseRef.current === "inhale") {
      setLastInhaleMs(finalMs);
      phaseRef.current = "exhale";
      setPhase("exhale");
    } else {
      setLastExhaleMs(finalMs);
      phaseRef.current = "inhale";
      setPhase("inhale");
    }
  }, []);

  // Ensure releasing anywhere on window stops the timer cleanly
  useEffect(() => {
    if (!isHolding) return;
    const handlePointerUp = () => stopHold();
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isHolding, stopHold]);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();

    startTimeRef.current = performance.now();
    setElapsedMs(0);
    setIsHolding(true);

    const tick = () => {
      if (startTimeRef.current === null) return;
      setElapsedMs(performance.now() - startTimeRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleReset = () => {
    setElapsedMs(0);
    setLastInhaleMs(null);
    setLastExhaleMs(null);
    phaseRef.current = "inhale";
    setPhase("inhale");
  };

  if (!enabled) return null;

  // Collapsed: small floating launcher in the same corner
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => updateOpen(true)}
        aria-label="Show breath timer"
        title="Show breath timer"
        className="border-border bg-card/95 text-primary hover:border-primary/60 fixed bottom-4 left-4 z-40 flex size-10 cursor-pointer items-center justify-center rounded-full border-2 shadow-lg backdrop-blur-md transition-colors select-none print:hidden"
      >
        <ClockIcon size={16} />
      </button>
    );
  }

  const formatSec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

  return (
    <aside
      aria-label="Inhale and Exhale Breath Timer"
      className="fixed bottom-4 left-4 z-40 select-none print:hidden"
    >
      <div className="border-border bg-card/95 text-foreground flex flex-col gap-2 rounded-3xl border-2 p-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-full">
              <ClockIcon size={13} />
            </span>
            <span className="text-xs font-black tracking-wide">
              Breath Timer
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const next = phase === "inhale" ? "exhale" : "inhale";
                phaseRef.current = next;
                setPhase(next);
              }}
              className="border-border/80 bg-background/80 text-muted hover:text-foreground rounded-full border px-2 py-0.5 text-[10px] font-black uppercase transition-colors"
              title="Switch next phase between Inhale and Exhale"
            >
              Next: {phase}
            </button>
            {(lastInhaleMs !== null || lastExhaleMs !== null || elapsedMs > 0) && (
              <button
                type="button"
                onClick={handleReset}
                className="text-muted hover:text-foreground flex size-5 items-center justify-center rounded-full transition-colors"
                title="Reset breath counts"
              >
                <RefreshIcon size={11} />
              </button>
            )}
            <button
              type="button"
              onClick={() => updateOpen(false)}
              className="text-muted hover:text-foreground flex size-5 items-center justify-center rounded-full transition-colors"
              aria-label="Close breath timer"
              title="Close (click the clock button to show again)"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>

        <button
          type="button"
          onPointerDown={handlePointerDown}
          className={`flex items-center justify-between gap-4 rounded-2xl border-2 px-4 py-2.5 text-left transition-all cursor-pointer touch-none ${
            isHolding
              ? "border-primary bg-primary/15 scale-[0.98] shadow-inner"
              : "border-border/80 bg-background/70 hover:border-primary/60"
          }`}
        >
          <div className="flex flex-col">
            <span className="text-muted text-[10px] font-black uppercase tracking-wider">
              {isHolding
                ? phase === "inhale"
                  ? "Inhaling..."
                  : "Exhaling..."
                : `Hold to ${phase}`}
            </span>
            <span className="text-foreground font-mono text-xl font-black tabular-nums">
              {formatSec(elapsedMs)}
            </span>
          </div>

          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${
              isHolding
                ? "bg-primary text-on-primary animate-pulse"
                : "bg-card border border-border text-muted"
            }`}
          >
            {isHolding ? "Release" : "Hold"}
          </span>
        </button>

        {(lastInhaleMs !== null || lastExhaleMs !== null) && (
          <div className="flex items-center justify-between gap-3 px-1 text-[11px] font-bold text-muted">
            <span>
              Inhale:{" "}
              <strong className="text-foreground font-mono">
                {lastInhaleMs !== null ? formatSec(lastInhaleMs) : "--"}
              </strong>
            </span>
            <span>
              Exhale:{" "}
              <strong className="text-foreground font-mono">
                {lastExhaleMs !== null ? formatSec(lastExhaleMs) : "--"}
              </strong>
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}