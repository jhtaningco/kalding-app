const BREATH_TIMER_STORAGE_KEY = "kalding_breath_timer_enabled";

export const BREATH_TIMER_EVENT = "kalding-breath-timer-toggle";

export function isBreathTimerEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(BREATH_TIMER_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setBreathTimerEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BREATH_TIMER_STORAGE_KEY, enabled ? "true" : "false");
    window.dispatchEvent(
      new CustomEvent(BREATH_TIMER_EVENT, { detail: { enabled } }),
    );
  } catch {
    // Ignore storage errors
  }
}
