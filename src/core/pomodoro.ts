/**
 * Pure TypeScript Pomodoro timer logic.
 * No React, Next.js, or browser dependencies.
 */

export type PomodoroPhase = "focus" | "shortBreak" | "longBreak";

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number; // default 4 focus sessions
  autoStartNext: boolean;
}

export const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartNext: false,
};

export interface PomodoroPreset {
  id: string;
  label: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
}

export const POMODORO_PRESETS: PomodoroPreset[] = [
  {
    id: "classic",
    label: "25 / 5 / 15",
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
  },
  {
    id: "deep",
    label: "50 / 10 / 20",
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
  },
  {
    id: "sprint",
    label: "15 / 3 / 10",
    focusMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
  },
];

export interface PomodoroState {
  phase: PomodoroPhase;
  isRunning: boolean;
  endTimeMs: number | null;
  remainingMs: number;
  completedFocusCount: number;
}

/**
 * Clamps a duration in minutes to a safe positive integer range [1, 120].
 */
export function clampMinutes(minutes: number, fallback = 25): number {
  if (!Number.isFinite(minutes)) return fallback;
  return Math.min(120, Math.max(1, Math.round(minutes)));
}

/**
 * Returns the duration in milliseconds for a given phase and settings.
 */
export function getPhaseDurationMs(
  phase: PomodoroPhase,
  settings: PomodoroSettings = DEFAULT_POMODORO_SETTINGS,
): number {
  switch (phase) {
    case "focus":
      return clampMinutes(settings.focusMinutes, 25) * 60_000;
    case "shortBreak":
      return clampMinutes(settings.shortBreakMinutes, 5) * 60_000;
    case "longBreak":
      return clampMinutes(settings.longBreakMinutes, 15) * 60_000;
  }
}

/**
 * Creates the initial Pomodoro state for a given phase.
 */
export function createInitialPomodoroState(
  settings: PomodoroSettings = DEFAULT_POMODORO_SETTINGS,
  phase: PomodoroPhase = "focus",
): PomodoroState {
  return {
    phase,
    isRunning: false,
    endTimeMs: null,
    remainingMs: getPhaseDurationMs(phase, settings),
    completedFocusCount: 0,
  };
}

/**
 * Computes live remaining milliseconds using endTimeMs when running.
 */
export function getRemainingMs(state: PomodoroState, nowMs: number): number {
  if (!state.isRunning || state.endTimeMs === null) {
    return Math.max(0, state.remainingMs);
  }
  return Math.max(0, state.endTimeMs - nowMs);
}

/**
 * Formats milliseconds as MM:SS (rounding up to the nearest second while > 0).
 */
export function formatPomodoroTime(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Determines the next phase and updated focus count after completing a phase.
 */
export function getNextPomodoroPhase(
  currentPhase: PomodoroPhase,
  completedFocusCount: number,
  settings: PomodoroSettings = DEFAULT_POMODORO_SETTINGS,
): { nextPhase: PomodoroPhase; nextCompletedFocusCount: number } {
  if (currentPhase === "focus") {
    const nextCount = completedFocusCount + 1;
    const interval = Math.max(1, settings.longBreakInterval || 4);
    const isLongBreak = nextCount % interval === 0;
    return {
      nextPhase: isLongBreak ? "longBreak" : "shortBreak",
      nextCompletedFocusCount: nextCount,
    };
  }

  return {
    nextPhase: "focus",
    nextCompletedFocusCount: completedFocusCount,
  };
}

/**
 * Transitions the Pomodoro state to the next phase when a phase completes or is skipped.
 */
export function advancePomodoroPhase(
  state: PomodoroState,
  settings: PomodoroSettings,
  nowMs: number,
  options?: { countAsCompleted?: boolean; autoStart?: boolean },
): PomodoroState {
  const countAsCompleted = options?.countAsCompleted ?? true;
  const autoStart = options?.autoStart ?? settings.autoStartNext;

  const { nextPhase, nextCompletedFocusCount } = countAsCompleted
    ? getNextPomodoroPhase(state.phase, state.completedFocusCount, settings)
    : {
        nextPhase:
          state.phase === "focus" ? ("shortBreak" as const) : ("focus" as const),
        nextCompletedFocusCount: state.completedFocusCount,
      };

  const nextDurationMs = getPhaseDurationMs(nextPhase, settings);

  return {
    phase: nextPhase,
    isRunning: autoStart,
    endTimeMs: autoStart ? nowMs + nextDurationMs : null,
    remainingMs: nextDurationMs,
    completedFocusCount: nextCompletedFocusCount,
  };
}

/**
 * Returns a human-friendly label for a Pomodoro phase.
 */
export function getPomodoroPhaseLabel(phase: PomodoroPhase): string {
  switch (phase) {
    case "focus":
      return "Focus";
    case "shortBreak":
      return "Short Break";
    case "longBreak":
      return "Long Break";
  }
}
