import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { STREAK } from "@/core/config";
import { calculateStreak } from "@/core/streak";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 1. Fetch user total XP from attempts
    const { data: attempts } = await supabase
      .from("attempts")
      .select("points_earned")
      .eq("user_id", user.id);

    const totalXp = attempts
      ? attempts.reduce((acc, a) => acc + (a.points_earned || 0), 0)
      : 0;

    if (totalXp < STREAK.freezeCostXp) {
      return NextResponse.json(
        {
          error: `Insufficient XP. You need ${STREAK.freezeCostXp} XP to use a Streak Freeze (you currently have ${totalXp} XP).`,
        },
        { status: 400 },
      );
    }

    // 2. Fetch daily_stats to evaluate current streak & missed dates
    const { data: dailyStatsData } = await supabase
      .from("daily_stats")
      .select("date, points, words_practiced")
      .eq("user_id", user.id);

    const activeDates: string[] = [];
    if (dailyStatsData) {
      for (const entry of dailyStatsData) {
        if ((entry.words_practiced || 0) > 0 || (entry.points || 0) > 0) {
          activeDates.push(entry.date);
        }
      }
    }

    // Parse target date from body (or default to yesterday)
    let targetDate: string | null = null;
    try {
      const body = await request.json();
      if (body && typeof body.targetDate === "string") {
        targetDate = body.targetDate.slice(0, 10);
      }
    } catch {
      // Body is optional
    }

    const todayStr = new Date().toISOString().split("T")[0];
    const streakResult = calculateStreak(activeDates, todayStr);

    if (!targetDate) {
      targetDate = streakResult.missedYesterdayDateStr;
    }

    // Check if targetDate is already active
    if (activeDates.includes(targetDate)) {
      return NextResponse.json(
        { error: `${targetDate} is already marked as active!` },
        { status: 400 },
      );
    }

    // 3. Insert / upsert into daily_stats for targetDate
    const { error: dailyError } = await supabase.from("daily_stats").upsert(
      {
        user_id: user.id,
        date: targetDate,
        language: "en",
        points: 0,
        words_practiced: 1, // Marks day as active
        goal_met: false,
      },
      { onConflict: "user_id,date" },
    );

    if (dailyError) {
      return NextResponse.json(
        { error: `Failed to update daily stats: ${dailyError.message}` },
        { status: 500 },
      );
    }

    // 4. Deduct XP by recording an attempt with mode 'streak_freeze'
    const { data: firstWord } = await supabase
      .from("words")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (firstWord?.id) {
      await supabase.from("attempts").insert({
        user_id: user.id,
        word_id: firstWord.id,
        mode: "streak_freeze",
        correct: true,
        typed_text: `Streak Freeze applied for ${targetDate}`,
        time_ms: 0,
        accuracy: 1.0,
        points_earned: -STREAK.freezeCostXp,
        language: "en",
      });
    }

    // Recompute streak with repaired date included
    const updatedActiveDates = [...activeDates, targetDate];
    const newStreak = calculateStreak(updatedActiveDates, todayStr);

    return NextResponse.json({
      success: true,
      message: `Streak freeze applied for ${targetDate}!`,
      repairedDate: targetDate,
      costXp: STREAK.freezeCostXp,
      newStreak: newStreak.currentStreak,
      remainingXp: totalXp - STREAK.freezeCostXp,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
