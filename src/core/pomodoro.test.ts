import { describe, expect, it } from "vitest";
import {
  DEFAULT_POMODORO_SETTINGS,
  advancePomodoroPhase,
  clampMinutes,
  createInitialPomodoroState,
  formatPomodoroTime,
  getNextPomodoroPhase,
  getPhaseDurationMs,
  getRemainingMs,
} from "./pomodoro";

describe("pomodoro core logic", () => {
  it("clamps durations safely between 1 and 120 minutes", () => {
    expect(clampMinutes(0)).toBe(1);
    expect(clampMinutes(-5)).toBe(1);
    expect(clampMinutes(25.4)).toBe(25);
    expect(clampMinutes(200)).toBe(120);
    expect(clampMinutes(Number.NaN, 15)).toBe(15);
  });

  it("computes phase durations in milliseconds", () => {
    expect(getPhaseDurationMs("focus", DEFAULT_POMODORO_SETTINGS)).toBe(
      25 * 60_000,
    );
    expect(getPhaseDurationMs("shortBreak", DEFAULT_POMODORO_SETTINGS)).toBe(
      5 * 60_000,
    );
    expect(getPhaseDurationMs("longBreak", DEFAULT_POMODORO_SETTINGS)).toBe(
      15 * 60_000,
    );
  });

  it("formats remaining milliseconds as MM:SS", () => {
    expect(formatPomodoroTime(25 * 60_000)).toBe("25:00");
    expect(formatPomodoroTime(61_000)).toBe("01:01");
    expect(formatPomodoroTime(500)).toBe("00:01");
    expect(formatPomodoroTime(0)).toBe("00:00");
  });

  it("calculates live remainingMs from endTimeMs when running", () => {
    const base = createInitialPomodoroState(DEFAULT_POMODORO_SETTINGS, "focus");
    const running = {
      ...base,
      isRunning: true,
      endTimeMs: 100_000,
    };
    expect(getRemainingMs(running, 40_000)).toBe(60_000);
    expect(getRemainingMs(running, 120_000)).toBe(0);

    const paused = { ...base, isRunning: false, remainingMs: 90_000 };
    expect(getRemainingMs(paused, 120_000)).toBe(90_000);
  });

  it("triggers a long break after every 4th completed focus session", () => {
    expect(getNextPomodoroPhase("focus", 0)).toEqual({
      nextPhase: "shortBreak",
      nextCompletedFocusCount: 1,
    });
    expect(getNextPomodoroPhase("focus", 2)).toEqual({
      nextPhase: "shortBreak",
      nextCompletedFocusCount: 3,
    });
    expect(getNextPomodoroPhase("focus", 3)).toEqual({
      nextPhase: "longBreak",
      nextCompletedFocusCount: 4,
    });
    expect(getNextPomodoroPhase("shortBreak", 2)).toEqual({
      nextPhase: "focus",
      nextCompletedFocusCount: 2,
    });
    expect(getNextPomodoroPhase("longBreak", 4)).toEqual({
      nextPhase: "focus",
      nextCompletedFocusCount: 4,
    });
  });

  it("advances phase and respects autoStartNext", () => {
    const initial = createInitialPomodoroState(
      DEFAULT_POMODORO_SETTINGS,
      "focus",
    );
    const manualNext = advancePomodoroPhase(initial, DEFAULT_POMODORO_SETTINGS, 10_000);
    expect(manualNext.phase).toBe("shortBreak");
    expect(manualNext.isRunning).toBe(false);
    expect(manualNext.endTimeMs).toBeNull();
    expect(manualNext.remainingMs).toBe(5 * 60_000);
    expect(manualNext.completedFocusCount).toBe(1);

    const autoNext = advancePomodoroPhase(
      initial,
      { ...DEFAULT_POMODORO_SETTINGS, autoStartNext: true },
      10_000,
    );
    expect(autoNext.phase).toBe("shortBreak");
    expect(autoNext.isRunning).toBe(true);
    expect(autoNext.endTimeMs).toBe(10_000 + 5 * 60_000);
  });
});
