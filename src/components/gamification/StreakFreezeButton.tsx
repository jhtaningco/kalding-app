"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SnowflakeIcon } from "@/components/ui/icons";
import { STREAK } from "@/core/config";

export interface StreakFreezeButtonProps {
  repairedStreakDays: number;
  missedDateStr: string;
  totalXp?: number;
  className?: string;
  compact?: boolean;
}

export function StreakFreezeButton({
  repairedStreakDays,
  missedDateStr,
  totalXp = 0,
  className = "",
  compact = false,
}: StreakFreezeButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const cost = STREAK.freezeCostXp;
  const canAfford = totalXp >= cost;

  const handleActivateFreeze = async () => {
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/streak/freeze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetDate: missedDateStr }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to activate Streak Freeze.");
      }

      setSuccess(true);
      setTimeout(() => {
        router.refresh();
      }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setErrorMsg(msg);
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-cyan-500/40 bg-cyan-500/10 p-3 text-cyan-500 animate-in fade-in zoom-in-95">
        <SnowflakeIcon size={18} className="animate-spin text-cyan-400" />
        <span className="text-xs font-black uppercase tracking-wider">
          Streak Freeze Applied! Restored {repairedStreakDays}-Day Streak 🔥
        </span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group flex items-center justify-between gap-3 rounded-2xl border-2 border-cyan-500/40 bg-gradient-to-r from-cyan-500/15 via-blue-500/10 to-cyan-500/15 px-3.5 py-2.5 text-left transition-all hover:border-cyan-400 hover:shadow-md active:scale-[0.99]"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex size-7 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-500">
              <SnowflakeIcon size={16} />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-black text-cyan-600 dark:text-cyan-300">
                Streak Freeze Available
              </span>
              <span className="text-[11px] font-semibold text-muted">
                Restore {repairedStreakDays}-day streak for {missedDateStr}
              </span>
            </div>
          </div>
          <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-xs font-black text-cyan-600 dark:text-cyan-300">
            -{cost} XP
          </span>
        </button>

        {isOpen && (
          <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-cyan-500/50 bg-card p-3.5 shadow-lg">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-300">
              <SnowflakeIcon size={18} />
              <h4 className="text-sm font-black uppercase tracking-wide">
                Use Streak Freeze?
              </h4>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Spend <strong className="text-foreground">{cost} XP</strong> to retroactively protect your missed day (<strong>{missedDateStr}</strong>) and restore your{" "}
              <strong className="text-amber-500">{repairedStreakDays}-day streak</strong>!
            </p>
            {errorMsg && (
              <p className="text-xs font-bold text-danger-fg">{errorMsg}</p>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isLoading}
                className="rounded-xl px-3 py-1.5 text-xs font-bold text-muted hover:bg-border/40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleActivateFreeze}
                disabled={isLoading || !canAfford}
                className="flex items-center gap-1.5 rounded-xl border border-cyan-500 bg-cyan-500 px-3.5 py-1.5 text-xs font-black text-white shadow-sm hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Restoring...</span>
                ) : (
                  <>
                    <SnowflakeIcon size={14} />
                    <span>Confirm (-{cost} XP)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-3 rounded-2xl border-2 border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 via-card to-blue-500/10 p-4 shadow-sm ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/20 text-cyan-500 shadow-inner">
            <SnowflakeIcon size={20} />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Streak Freeze Available
              </span>
            </div>
            <h4 className="text-sm font-black text-foreground">
              Restore your {repairedStreakDays}-day streak!
            </h4>
          </div>
        </div>

        <span className="flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-1 text-xs font-black text-cyan-600 dark:text-cyan-300">
          -{cost} XP
        </span>
      </div>

      <p className="text-xs text-muted leading-relaxed">
        You forgot to practice on <strong className="text-foreground">{missedDateStr}</strong>. Protect your hard-earned progress and bring back your{" "}
        <strong className="text-amber-500">{repairedStreakDays}-day streak</strong> using Kalding&apos;s magical Streak Freeze.
      </p>

      {errorMsg && (
        <div className="rounded-xl border border-danger-border bg-danger-bg p-2 text-xs font-bold text-danger-fg">
          {errorMsg}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-cyan-500/20 pt-2.5">
        <span className="text-[11px] font-bold text-muted">
          Your balance: <strong className="text-foreground">{totalXp} XP</strong>
        </span>

        {isOpen ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              disabled={isLoading}
              className="rounded-xl px-3 py-1.5 text-xs font-bold text-muted hover:bg-border/40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleActivateFreeze}
              disabled={isLoading || !canAfford}
              className="flex items-center gap-1.5 rounded-xl border border-cyan-500 bg-cyan-500 px-4 py-1.5 text-xs font-black text-white shadow-sm hover:brightness-110 active:scale-95 disabled:opacity-50"
            >
              {isLoading ? (
                <span>Freezing...</span>
              ) : (
                <>
                  <SnowflakeIcon size={14} />
                  <span>Spend {cost} XP</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            disabled={!canAfford}
            className="flex items-center gap-1.5 rounded-xl border-2 border-cyan-500/60 bg-cyan-500/20 px-3.5 py-1.5 text-xs font-black text-cyan-600 dark:text-cyan-300 transition-all hover:bg-cyan-500 hover:text-white active:scale-95 disabled:opacity-50"
          >
            <SnowflakeIcon size={14} />
            <span>Use Streak Freeze</span>
          </button>
        )}
      </div>
    </div>
  );
}
