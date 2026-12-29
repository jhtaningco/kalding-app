"use client";

import { useState, useEffect, useCallback } from "react";
import {
  DEFAULT_POMODORO_SETTINGS,
  POMODORO_PRESETS,
  advancePomodoroPhase,
  clampMinutes,
  createInitialPomodoroState,
  formatPomodoroTime,
  getPhaseDurationMs,
  getPomodoroPhaseLabel,
  getRemainingMs,
  type PomodoroPhase,
  type PomodoroSettings,
  type PomodoroState,
} from "@/core/pomodoro";
import {
  POMODORO_EVENT,
  isPomodoroEnabled,
  loadPomodoroSettings,
  loadPomodoroState,
  savePomodoroSettings,
  savePomodoroState,
} from "@/lib/pomodoro";
import { playCorrectSound, playLevelUpSound } from "@/lib/sounds";
import {
  ClockIcon,
  GearIcon,
  RefreshIcon,
  XIcon,
} from "@/components/ui/icons";

export function PomodoroTimer() {
  const [enabled, setEnabled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [settings, setSettings] = useState<PomodoroSettings>(
    DEFAULT_POMODORO_SETTINGS,
  );
  const [state, setState] = useState<PomodoroState>(() =>
    createInitialPomodoroState(DEFAULT_POMODORO_SETTINGS),
  );
  const [displayMs, setDisplayMs] = useState(
    DEFAULT_POMODORO_SETTINGS.focusMinutes * 60_000,
  );

  // Hydrate enabled flag, settings, and active countdown after mount
  useEffect(() => {
    const syncAll = () => {
      const nextEnabled = isPomodoroEnabled();
      const loadedSettings = loadPomodoroSettings();
      let loadedState = loadPomodoroState(loadedSettings);

      const now = Date.now();
      if (loadedState.isRunning && loadedState.endTimeMs !== null) {
        const left = getRemainingMs(loadedState, now);
        if (left <= 0) {
          loadedState = advancePomodoroPhase(loadedState, loadedSettings, now, {
            countAsCompleted: true,
            autoStart: false,
          });
          savePomodoroState(loadedState);
        }
      }

      setEnabled(nextEnabled);
      setSettings(loadedSettings);
      setState(loadedState);
      setDisplayMs(getRemainingMs(loadedState, now));
    };

    queueMicrotask(syncAll);

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") {
        setEnabled(detail.enabled);
      } else {
        setEnabled(isPomodoroEnabled());
      }
    };

    window.addEventListener(POMODORO_EVENT, handleCustomEvent);
    window.addEventListener("storage", syncAll);
    return () => {
      window.removeEventListener(POMODORO_EVENT, handleCustomEvent);
      window.removeEventListener("storage", syncAll);
    };
  }, []);

  const commitState = useCallback((next: PomodoroState) => {
    setState(next);
    setDisplayMs(getRemainingMs(next, Date.now()));
    savePomodoroState(next);
  }, []);

  // Tick every second only while running
  useEffect(() => {
    if (!state.isRunning) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = getRemainingMs(state, now);
      if (remaining <= 0) {
        if (state.phase === "focus") {
          playLevelUpSound();
        } else {
          playCorrectSound();
        }
        const nextState = advancePomodoroPhase(state, settings, now, {
          countAsCompleted: true,
        });
        commitState(nextState);
      } else {
        setDisplayMs(remaining);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [commitState, settings, state]);

  const handleToggleRun = () => {
    const now = Date.now();
    if (state.isRunning) {
      const remaining = getRemainingMs(state, now);
      commitState({
        ...state,
        isRunning: false,
        endTimeMs: null,
        remainingMs: remaining,
      });
    } else {
      const baseMs =
        state.remainingMs > 0
          ? state.remainingMs
          : getPhaseDurationMs(state.phase, settings);
      commitState({
        ...state,
        isRunning: true,
        endTimeMs: now + baseMs,
        remainingMs: baseMs,
      });
    }
  };

  const handleReset = () => {
    const duration = getPhaseDurationMs(state.phase, settings);
    commitState({
      ...state,
      isRunning: false,
      endTimeMs: null,
      remainingMs: duration,
    });
  };

  const handleSelectPhase = (phase: PomodoroPhase) => {
    const duration = getPhaseDurationMs(phase, settings);
    commitState({
      ...state,
      phase,
      isRunning: false,
      endTimeMs: null,
      remainingMs: duration,
    });
  };

  const handleSkipPhase = () => {
    const nextState = advancePomodoroPhase(state, settings, Date.now(), {
      countAsCompleted: false,
      autoStart: false,
    });
    commitState(nextState);
  };

  const handleUpdateSettings = (partial: Partial<PomodoroSettings>) => {
    const nextSettings: PomodoroSettings = {
      ...settings,
      ...partial,
      focusMinutes: clampMinutes(
        partial.focusMinutes ?? settings.focusMinutes,
        settings.focusMinutes,
      ),
      shortBreakMinutes: clampMinutes(
        partial.shortBreakMinutes ?? settings.shortBreakMinutes,
        settings.shortBreakMinutes,
      ),
      longBreakMinutes: clampMinutes(
        partial.longBreakMinutes ?? settings.longBreakMinutes,
        settings.longBreakMinutes,
      ),
    };
    setSettings(nextSettings);
    savePomodoroSettings(nextSettings);

    // If timer is paused at full duration or stopped, update remainingMs to match new duration
    if (!state.isRunning) {
      const nextDuration = getPhaseDurationMs(state.phase, nextSettings);
      commitState({
        ...state,
        remainingMs: nextDuration,
        endTimeMs: null,
      });
    }
  };

  if (!enabled) return null;

  const totalPhaseMs = Math.max(1, getPhaseDurationMs(state.phase, settings));
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((totalPhaseMs - displayMs) / totalPhaseMs) * 100)),
  );
  const formattedTime = formatPomodoroTime(displayMs);
  const cycleMod =
    state.completedFocusCount % Math.max(1, settings.longBreakInterval);

  return (
    <aside
      aria-label="Pomodoro Focus Timer"
      className="fixed top-20 right-4 z-40 select-none print:hidden"
    >
      {/* Collapsed Pill */}
      {!isOpen && (
        <div className="border-border bg-card/95 text-foreground flex items-center gap-1.5 rounded-full border-2 py-1.5 pl-3 pr-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="flex items-center gap-2 text-left transition-opacity hover:opacity-85"
            title="Open Pomodoro Timer"
          >
            <span
              className={`size-2 rounded-full ${
                state.isRunning
                  ? state.phase === "focus"
                    ? "bg-primary animate-pulse"
                    : "bg-success-fg animate-pulse"
                  : "bg-muted"
              }`}
            />
            <span className="text-muted text-[10px] font-black uppercase tracking-wider">
              {state.phase === "focus" ? "Focus" : "Break"}
            </span>
            <span className="font-mono text-xs font-black tabular-nums">
              {formattedTime}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleRun}
            className={`rounded-full px-2.5 py-1 text-[10px] font-black transition-colors ${
              state.isRunning
                ? "bg-border/60 text-foreground hover:bg-border"
                : "bg-primary text-on-primary hover:bg-primary/90"
            }`}
            title={state.isRunning ? "Pause timer" : "Start timer"}
          >
            {state.isRunning ? "Pause" : "Start"}
          </button>
        </div>
      )}

      {/* Expanded Card */}
      {isOpen && (
        <div className="border-border bg-card/95 text-foreground flex w-72 flex-col gap-3 rounded-3xl border-2 p-4 shadow-2xl backdrop-blur-md sm:w-80 animate-pop">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="bg-primary/15 text-primary flex size-7 items-center justify-center rounded-xl">
                <ClockIcon size={15} />
              </span>
              <div className="flex flex-col">
                <span className="text-xs font-black">Pomodoro Timer</span>
                <span className="text-muted text-[10px] font-bold">
                  {getPomodoroPhaseLabel(state.phase)} • {state.completedFocusCount} done
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowConfig((prev) => !prev)}
                className={`flex size-7 items-center justify-center rounded-xl transition-colors ${
                  showConfig
                    ? "bg-primary/15 text-primary"
                    : "text-muted hover:bg-border/60 hover:text-foreground"
                }`}
                title="Customize durations"
              >
                <GearIcon size={15} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-muted hover:bg-border/60 hover:text-foreground flex size-7 items-center justify-center rounded-xl transition-colors"
                title="Minimize Pomodoro"
              >
                <XIcon size={15} />
              </button>
            </div>
          </div>

          {/* Phase Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-background/70 p-1">
            {(
              [
                { id: "focus", label: "Focus" },
                { id: "shortBreak", label: "Short" },
                { id: "longBreak", label: "Long" },
              ] as const
            ).map((tab) => {
              const active = state.phase === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectPhase(tab.id)}
                  className={`rounded-xl py-1 text-[11px] font-black transition-all ${
                    active
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Countdown & Progress Bar */}
          <div className="flex flex-col items-center gap-2 py-1">
            <span className="font-mono text-4xl font-black tracking-tight tabular-nums">
              {formattedTime}
            </span>
            <div className="bg-border/60 h-2 w-full overflow-hidden rounded-full">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  state.phase === "focus" ? "bg-primary" : "bg-success-fg"
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Focus Cycle Dots */}
            <div className="flex items-center gap-1.5 pt-0.5">
              {Array.from({ length: settings.longBreakInterval }).map((_, i) => {
                const filled =
                  i <
                  (cycleMod === 0 &&
                  state.completedFocusCount > 0 &&
                  state.phase === "longBreak"
                    ? settings.longBreakInterval
                    : cycleMod);
                return (
                  <span
                    key={i}
                    className={`size-2 rounded-full transition-colors ${
                      filled ? "bg-primary" : "bg-border"
                    }`}
                    title={`Focus ${i + 1} of ${settings.longBreakInterval}`}
                  />
                );
              })}
              <span className="text-muted ml-1 text-[10px] font-bold">
                until long break
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleRun}
              className="bg-primary text-on-primary hover:bg-primary/90 flex-1 rounded-2xl py-2 text-xs font-black transition-colors"
            >
              {state.isRunning ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="border-border bg-background hover:bg-card-hover text-foreground flex size-9 items-center justify-center rounded-2xl border transition-colors"
              title="Reset phase"
            >
              <RefreshIcon size={14} />
            </button>
            <button
              type="button"
              onClick={handleSkipPhase}
              className="border-border bg-background hover:bg-card-hover text-muted hover:text-foreground rounded-2xl border px-3 py-2 text-xs font-bold transition-colors"
              title="Skip to next phase"
            >
              Skip →
            </button>
          </div>

          {/* Inline Duration Settings */}
          {showConfig && (
            <div className="border-border/80 bg-background/80 flex flex-col gap-2.5 rounded-2xl border p-3">
              <div className="flex flex-wrap gap-1">
                {POMODORO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      handleUpdateSettings({
                        focusMinutes: preset.focusMinutes,
                        shortBreakMinutes: preset.shortBreakMinutes,
                        longBreakMinutes: preset.longBreakMinutes,
                      })
                    }
                    className="border-border/80 bg-card hover:border-primary/60 text-muted hover:text-foreground rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-muted text-[10px] font-bold">
                    Focus (m)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={settings.focusMinutes}
                    onChange={(e) =>
                      handleUpdateSettings({
                        focusMinutes: Number(e.target.value),
                      })
                    }
                    className="border-border bg-card text-foreground rounded-xl border px-2 py-1 text-xs font-bold focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted text-[10px] font-bold">
                    Short (m)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={settings.shortBreakMinutes}
                    onChange={(e) =>
                      handleUpdateSettings({
                        shortBreakMinutes: Number(e.target.value),
                      })
                    }
                    className="border-border bg-card text-foreground rounded-xl border px-2 py-1 text-xs font-bold focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted text-[10px] font-bold">
                    Long (m)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={settings.longBreakMinutes}
                    onChange={(e) =>
                      handleUpdateSettings({
                        longBreakMinutes: Number(e.target.value),
                      })
                    }
                    className="border-border bg-card text-foreground rounded-xl border px-2 py-1 text-xs font-bold focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] font-bold text-muted hover:text-foreground">
                <input
                  type="checkbox"
                  checked={settings.autoStartNext}
                  onChange={(e) =>
                    handleUpdateSettings({ autoStartNext: e.target.checked })
                  }
                  className="accent-primary size-3.5 rounded"
                />
                <span>Auto-start next phase</span>
              </label>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
