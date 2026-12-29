"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useTheme } from "@/hooks/useTheme";
import {
  isSoundEnabled as getSoundEnabled,
  setSoundEnabled as saveSoundEnabled,
} from "@/lib/sounds";
import {
  isVoiceEnabled as getVoiceEnabled,
  setVoiceEnabled as saveVoiceEnabled,
} from "@/lib/tts";
import {
  isBreathTimerEnabled as getBreathTimerEnabled,
  setBreathTimerEnabled as saveBreathTimerEnabled,
} from "@/lib/breathTimer";
import {
  isRepeatCounterEnabled as getRepeatCounterEnabled,
  setRepeatCounterEnabled as saveRepeatCounterEnabled,
} from "@/lib/repeatCounter";
import {
  isPomodoroEnabled as getPomodoroEnabled,
  setPomodoroEnabled as savePomodoroEnabled,
} from "@/lib/pomodoro";
import {
  GearIcon,
  XIcon,
  SunIcon,
  MoonIcon,
  SpeakerIcon,
  ClockIcon,
  RefreshIcon,
} from "@/components/ui/icons";

export function SettingsModalButton() {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [breathTimerEnabled, setBreathTimerEnabled] = useState(false);
  const [repeatCounterEnabled, setRepeatCounterEnabled] = useState(true);
  const [pomodoroEnabled, setPomodoroEnabled] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      setSoundEnabled(getSoundEnabled());
      setVoiceEnabled(getVoiceEnabled());
      setBreathTimerEnabled(getBreathTimerEnabled());
      setRepeatCounterEnabled(getRepeatCounterEnabled());
      setPomodoroEnabled(getPomodoroEnabled());
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Quick Settings"
        title="Quick Settings"
        className="text-muted hover:bg-border/40 hover:text-foreground inline-flex size-9 items-center justify-center rounded-xl transition-colors"
      >
        <GearIcon size={18} />
      </button>

      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setIsOpen(false)}
          >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Settings"
            onClick={(e) => e.stopPropagation()}
            className="border-border bg-card text-foreground flex w-full max-w-md flex-col gap-4 rounded-3xl border-2 p-5 shadow-2xl animate-pop"
          >
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="bg-primary/15 text-primary flex size-7 items-center justify-center rounded-xl">
                  <GearIcon size={16} />
                </span>
                <h2 className="text-base font-black">Quick Settings</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close settings"
                className="text-muted hover:bg-border/60 hover:text-foreground flex size-8 items-center justify-center rounded-xl transition-colors"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {/* Theme */}
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Color Theme</span>
                  <span className="text-muted text-xs">Light or dark mode</span>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="border-border hover:border-primary/50 text-foreground flex items-center gap-2 rounded-xl border-2 bg-background px-3 py-1.5 text-xs font-black transition-colors"
                >
                  {theme === "dark" ? (
                    <>
                      <MoonIcon size={14} /> Dark
                    </>
                  ) : (
                    <>
                      <SunIcon size={14} /> Light
                    </>
                  )}
                </button>
              </div>

              {/* Sound Effects */}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Typing Sound Effects</span>
                  <span className="text-muted text-xs">Chimes &amp; error cues</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    saveSoundEnabled(next);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors ${
                    soundEnabled
                      ? "border-success-border bg-success-bg text-success-fg"
                      : "border-border bg-background text-muted"
                  }`}
                >
                  <SpeakerIcon size={14} />
                  {soundEnabled ? "Enabled" : "Muted"}
                </button>
              </div>

              {/* Voice Pronunciation */}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Voice Pronunciation</span>
                  <span className="text-muted text-xs">Text-to-speech audio</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !voiceEnabled;
                    setVoiceEnabled(next);
                    saveVoiceEnabled(next);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors ${
                    voiceEnabled
                      ? "border-success-border bg-success-bg text-success-fg"
                      : "border-border bg-background text-muted"
                  }`}
                >
                  <SpeakerIcon size={14} />
                  {voiceEnabled ? "Enabled" : "Muted"}
                </button>
              </div>

              {/* Floating Breath Timer */}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Floating Breath Timer</span>
                  <span className="text-muted text-xs">Hold-to-time inhale &amp; exhale</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !breathTimerEnabled;
                    setBreathTimerEnabled(next);
                    saveBreathTimerEnabled(next);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors ${
                    breathTimerEnabled
                      ? "border-success-border bg-success-bg text-success-fg"
                      : "border-border bg-background text-muted"
                  }`}
                >
                  <ClockIcon size={14} />
                  {breathTimerEnabled ? "Shown" : "Hidden"}
                </button>
              </div>

              {/* Show Repeat Counter */}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Show Repeat Counter</span>
                  <span className="text-muted text-xs">Display Repeated: Nx in Paste &amp; Type</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !repeatCounterEnabled;
                    setRepeatCounterEnabled(next);
                    saveRepeatCounterEnabled(next);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors ${
                    repeatCounterEnabled
                      ? "border-success-border bg-success-bg text-success-fg"
                      : "border-border bg-background text-muted"
                  }`}
                >
                  <RefreshIcon size={14} />
                  {repeatCounterEnabled ? "Shown" : "Hidden"}
                </button>
              </div>

              {/* Show Pomodoro Timer */}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Pomodoro Timer</span>
                  <span className="text-muted text-xs">Floating focus &amp; break countdown</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !pomodoroEnabled;
                    setPomodoroEnabled(next);
                    savePomodoroEnabled(next);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors ${
                    pomodoroEnabled
                      ? "border-success-border bg-success-bg text-success-fg"
                      : "border-border bg-background text-muted"
                  }`}
                >
                  <ClockIcon size={14} />
                  {pomodoroEnabled ? "Shown" : "Hidden"}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border/80 pt-3">
              <Link
                href="/settings"
                onClick={() => setIsOpen(false)}
                className="text-primary text-xs font-black hover:underline underline-offset-4"
              >
                Full Profile &amp; Goal Settings →
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="bg-primary text-on-primary hover:bg-primary/90 rounded-xl px-4 py-1.5 text-xs font-black transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
