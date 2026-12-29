import {
  DEFAULT_POMODORO_SETTINGS,
  clampMinutes,
  createInitialPomodoroState,
  type PomodoroSettings,
  type PomodoroState,
} from "@/core/pomodoro";

const POMODORO_ENABLED_KEY = "kalding_pomodoro_enabled";
const POMODORO_SETTINGS_KEY = "kalding_pomodoro_settings";
const POMODORO_STATE_KEY = "kalding_pomodoro_state";

export const POMODORO_EVENT = "kalding-pomodoro-toggle";

export function isPomodoroEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(POMODORO_ENABLED_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setPomodoroEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(POMODORO_ENABLED_KEY, enabled ? "true" : "false");
    window.dispatchEvent(
      new CustomEvent(POMODORO_EVENT, { detail: { enabled } }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadPomodoroSettings(): PomodoroSettings {
  if (typeof window === "undefined") return DEFAULT_POMODORO_SETTINGS;
  try {
    const raw = localStorage.getItem(POMODORO_SETTINGS_KEY);
    if (!raw) return DEFAULT_POMODORO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PomodoroSettings>;
    return {
      focusMinutes: clampMinutes(
        parsed.focusMinutes ?? DEFAULT_POMODORO_SETTINGS.focusMinutes,
        DEFAULT_POMODORO_SETTINGS.focusMinutes,
      ),
      shortBreakMinutes: clampMinutes(
        parsed.shortBreakMinutes ?? DEFAULT_POMODORO_SETTINGS.shortBreakMinutes,
        DEFAULT_POMODORO_SETTINGS.shortBreakMinutes,
      ),
      longBreakMinutes: clampMinutes(
        parsed.longBreakMinutes ?? DEFAULT_POMODORO_SETTINGS.longBreakMinutes,
        DEFAULT_POMODORO_SETTINGS.longBreakMinutes,
      ),
      longBreakInterval: Math.max(
        1,
        Math.round(
          parsed.longBreakInterval ??
            DEFAULT_POMODORO_SETTINGS.longBreakInterval,
        ),
      ),
      autoStartNext: Boolean(parsed.autoStartNext),
    };
  } catch {
    return DEFAULT_POMODORO_SETTINGS;
  }
}

export function savePomodoroSettings(settings: PomodoroSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(POMODORO_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadPomodoroState(
  settings: PomodoroSettings,
): PomodoroState {
  if (typeof window === "undefined") {
    return createInitialPomodoroState(settings);
  }
  try {
    const raw = localStorage.getItem(POMODORO_STATE_KEY);
    if (!raw) return createInitialPomodoroState(settings);
    const parsed = JSON.parse(raw) as Partial<PomodoroState>;
    const phase =
      parsed.phase === "shortBreak" || parsed.phase === "longBreak"
        ? parsed.phase
        : "focus";
    return {
      phase,
      isRunning: Boolean(parsed.isRunning),
      endTimeMs: typeof parsed.endTimeMs === "number" ? parsed.endTimeMs : null,
      remainingMs:
        typeof parsed.remainingMs === "number"
          ? Math.max(0, parsed.remainingMs)
          : createInitialPomodoroState(settings, phase).remainingMs,
      completedFocusCount:
        typeof parsed.completedFocusCount === "number"
          ? Math.max(0, Math.round(parsed.completedFocusCount))
          : 0,
    };
  } catch {
    return createInitialPomodoroState(settings);
  }
}

export function savePomodoroState(state: PomodoroState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(POMODORO_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}
