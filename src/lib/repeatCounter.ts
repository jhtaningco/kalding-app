const REPEAT_COUNTER_STORAGE_KEY = "kalding_show_repeat_counter";

export const REPEAT_COUNTER_EVENT = "kalding-repeat-counter-toggle";

export function isRepeatCounterEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(REPEAT_COUNTER_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setRepeatCounterEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      REPEAT_COUNTER_STORAGE_KEY,
      enabled ? "true" : "false",
    );
    window.dispatchEvent(
      new CustomEvent(REPEAT_COUNTER_EVENT, { detail: { enabled } }),
    );
  } catch {
    // Ignore storage errors
  }
}
