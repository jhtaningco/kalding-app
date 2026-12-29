import { describe, expect, it } from "vitest";
import {
  calculateCustomTextScore,
  getCustomTextStats,
  normalizeCustomText,
  PRESET_CUSTOM_TEXTS,
} from "./customTyping";

describe("normalizeCustomText", () => {
  it("normalizes smart quotes and apostrophes to standard quotes", () => {
    const raw = `“Hello ‘world’!”`;
    const normalized = normalizeCustomText(raw);
    expect(normalized).toBe(`"Hello 'world'!"`);
  });

  it("normalizes em-dashes and en-dashes", () => {
    const raw = `Life—or something like it – isn't easy.`;
    const normalized = normalizeCustomText(raw);
    expect(normalized).toBe(`Life--or something like it - isn't easy.`);
  });

  it("replaces bullet points (•) and bullet variants with standard hyphens (-)", () => {
    const raw = "Key takeaways:\n• First point\n• Second point\n◦ Third point";
    const normalized = normalizeCustomText(raw);
    expect(normalized).toBe("Key takeaways:\n- First point\n- Second point\n- Third point");
  });

  it("preserves paragraph breaks while cleaning multiple newlines and spaces", () => {
    const raw = "Paragraph one.\n\nParagraph   two.\r\n\r\n   Paragraph three.";
    const normalized = normalizeCustomText(raw);
    expect(normalized).toBe("Paragraph one.\nParagraph two.\nParagraph three.");
  });

  it("flattens newlines when preserveParagraphs is false", () => {
    const raw = "Paragraph one.\n\nParagraph   two.\r\n   Paragraph three.";
    const normalized = normalizeCustomText(raw, { preserveParagraphs: false });
    expect(normalized).toBe("Paragraph one. Paragraph two. Paragraph three.");
  });

  it("collapses soft line breaks within a paragraph if double newlines are present", () => {
    const raw = "First sentence.\nSecond sentence.\n\nSecond paragraph.";
    const normalized = normalizeCustomText(raw);
    expect(normalized).toBe("First sentence. Second sentence.\nSecond paragraph.");
  });

  it("handles non-breaking spaces and ellipses", () => {
    const raw = "Wait…\u00A0Kalding is here.";
    const normalized = normalizeCustomText(raw);
    expect(normalized).toBe("Wait... Kalding is here.");
  });

  it("handles empty or whitespace-only strings gracefully", () => {
    expect(normalizeCustomText("")).toBe("");
    expect(normalizeCustomText("   \n\t  ")).toBe("");
  });
});

describe("getCustomTextStats", () => {
  it("returns zero metrics for empty string", () => {
    const stats = getCustomTextStats("");
    expect(stats.charCount).toBe(0);
    expect(stats.wordCount).toBe(0);
    expect(stats.estimatedSeconds).toBe(0);
  });

  it("calculates accurate word and character counts across multiple paragraphs", () => {
    const text = "The quick brown fox.\n\nJumps over the lazy dog.";
    const stats = getCustomTextStats(text);
    expect(stats.charCount).toBe(text.length);
    expect(stats.wordCount).toBe(9);
    expect(stats.estimatedSeconds).toBeGreaterThan(0);
  });
});

describe("calculateCustomTextScore", () => {
  it("calculates base points according to word count", () => {
    const score = calculateCustomTextScore({
      wordCount: 20,
      accuracy: 75,
      netWpm: 15,
      streakDays: 0,
    });
    // 20 * 1.5 = 30 base, 0 accuracy bonus, 0 speed bonus
    expect(score.basePoints).toBe(30);
    expect(score.accuracyBonus).toBe(0);
    expect(score.speedBonus).toBe(0);
    expect(score.streakMultiplier).toBe(1.0);
    expect(score.totalPoints).toBe(30);
  });

  it("awards high accuracy and high speed bonuses", () => {
    const score = calculateCustomTextScore({
      wordCount: 40,
      accuracy: 99,
      netWpm: 75,
      streakDays: 0,
    });
    // 40 * 1.5 = 60 base
    // accuracy 99 >= 98 -> +25
    // speed 75 >= 70 -> +25
    // subtotal = 110
    expect(score.basePoints).toBe(60);
    expect(score.accuracyBonus).toBe(25);
    expect(score.speedBonus).toBe(25);
    expect(score.totalPoints).toBe(110);
  });

  it("applies streak multiplier correctly", () => {
    const score = calculateCustomTextScore({
      wordCount: 40,
      accuracy: 99,
      netWpm: 75,
      streakDays: 7, // 7 days -> 1.25x streak multiplier
    });
    expect(score.streakMultiplier).toBe(1.25);
    // 110 * 1.25 = 137.5 -> rounded = 138
    expect(score.totalPoints).toBe(138);
  });

  it("respects minimum base points for very short texts", () => {
    const score = calculateCustomTextScore({
      wordCount: 2,
      accuracy: 90,
      netWpm: 25,
    });
    expect(score.basePoints).toBe(10);
    expect(score.accuracyBonus).toBe(10);
    expect(score.speedBonus).toBe(5);
    expect(score.totalPoints).toBe(25);
  });
});

describe("PRESET_CUSTOM_TEXTS", () => {
  it("provides valid presets with texts and titles", () => {
    expect(PRESET_CUSTOM_TEXTS.length).toBeGreaterThanOrEqual(8);
    for (const preset of PRESET_CUSTOM_TEXTS) {
      expect(preset.id).toBeTruthy();
      expect(preset.title).toBeTruthy();
      expect(preset.text.length).toBeGreaterThan(20);
      expect(preset.category).toBeTruthy();
    }
  });

  it("filters presets correctly by category", async () => {
    const { filterCustomPresets } = await import("./customTyping");
    const speeches = filterCustomPresets(PRESET_CUSTOM_TEXTS, "speech");
    expect(speeches.length).toBeGreaterThan(0);
    expect(speeches.every((p) => p.category === "speech")).toBe(true);

    const all = filterCustomPresets(PRESET_CUSTOM_TEXTS, "all");
    expect(all.length).toBe(PRESET_CUSTOM_TEXTS.length);
  });
});

describe("validateCustomText and createSavedCustomText", () => {
  it("validates that at least 3 words are provided", async () => {
    const { validateCustomText } = await import("./customTyping");
    expect(validateCustomText("Title", "one two").valid).toBe(false);
    expect(validateCustomText("Title", "one two three").valid).toBe(true);
  });

  it("rejects excessively long titles (> 80 chars)", async () => {
    const { validateCustomText } = await import("./customTyping");
    const longTitle = "a".repeat(85);
    expect(validateCustomText(longTitle, "one two three").valid).toBe(false);
  });

  it("creates a properly formatted SavedCustomText with fallback title", async () => {
    const { createSavedCustomText } = await import("./customTyping");
    const saved = createSavedCustomText("", "The quick brown fox jumps over the lazy dog.");
    expect(saved.id).toContain("custom-");
    expect(saved.title).toContain("Excerpt: The quick brown fox...");
    expect(saved.wordCount).toBe(9);
    expect(saved.createdAt).toBeGreaterThan(0);
    expect(saved.category).toBe("other");
  });

  it("creates a SavedCustomText with explicit title and source", async () => {
    const { createSavedCustomText } = await import("./customTyping");
    const saved = createSavedCustomText(
      "My Speech",
      "We will succeed, and we will never give up on our dreams.",
      { source: "Personal Notes", category: "speech" },
    );
    expect(saved.title).toBe("My Speech");
    expect(saved.source).toBe("Personal Notes");
    expect(saved.category).toBe("speech");
  });

  it("includes prayers and interview presets", async () => {
    const { filterCustomPresets } = await import("./customTyping");
    expect(filterCustomPresets(PRESET_CUSTOM_TEXTS, "prayers").length).toBeGreaterThan(0);
    expect(filterCustomPresets(PRESET_CUSTOM_TEXTS, "interview").length).toBeGreaterThan(0);
  });

  it("updates an existing SavedCustomText in place", async () => {
    const { createSavedCustomText, updateSavedCustomText } = await import("./customTyping");
    const original = createSavedCustomText("Draft Story", "First version of my interview story.", {
      category: "interview",
    });
    const updated = updateSavedCustomText(original, {
      title: "Polished STAR Story",
      text: "Updated version of my behavioral interview story with clear results.",
      category: "prayers",
    });
    expect(updated.id).toBe(original.id);
    expect(updated.title).toBe("Polished STAR Story");
    expect(updated.category).toBe("prayers");
    expect(updated.wordCount).toBe(10);
    expect(updated.updatedAt).toBeGreaterThan(0);
  });

  it("creates custom categories and rejects duplicates or overly long names", async () => {
    const { PRESET_CATEGORIES, createCustomCategory } = await import("./customTyping");
    const dup = createCustomCategory("interview", PRESET_CATEGORIES);
    expect(dup.error).toBeTruthy();

    const tooLong = createCustomCategory("a".repeat(40), PRESET_CATEGORIES);
    expect(tooLong.error).toBeTruthy();

    const created = createCustomCategory("Daily Affirmations", PRESET_CATEGORIES);
    expect(created.error).toBeUndefined();
    expect(created.category?.label).toBe("Daily Affirmations");
    expect(created.category?.isPreset).toBe(false);
    expect(created.category?.id).toBe("cat-daily-affirmations");
  });

  it("filters saved texts by category and search query, and tracks practice stats", async () => {
    const {
      createSavedCustomText,
      filterSavedTexts,
      recordSavedTextPractice,
      normalizeSavedCategory,
    } = await import("./customTyping");

    const story = createSavedCustomText("Leadership Story", "I led a cross functional team.", {
      category: "interview",
    });
    const prayer = createSavedCustomText("Morning Prayer", "Thank you for a brand new day.", {
      category: "prayers",
    });
    const legacy = { ...createSavedCustomText("Old Note", "Some legacy note here."), category: "custom" };

    expect(normalizeSavedCategory(legacy.category)).toBe("other");
    expect(filterSavedTexts([story, prayer, legacy], "interview")).toHaveLength(1);
    expect(filterSavedTexts([story, prayer, legacy], "other")).toHaveLength(1);
    expect(filterSavedTexts([story, prayer, legacy], "all", "morning")).toHaveLength(1);

    const practiced = recordSavedTextPractice(story, 64);
    expect(practiced.practiceCount).toBe(1);
    expect(practiced.bestWpm).toBe(64);
    const practicedAgain = recordSavedTextPractice(practiced, 58);
    expect(practicedAgain.practiceCount).toBe(2);
    expect(practicedAgain.bestWpm).toBe(64);
  });

  it("splits text into non-empty paragraphs for Paragraph Loop Mode", async () => {
    const { splitIntoParagraphs } = await import("./customTyping");
    expect(splitIntoParagraphs("")).toEqual([]);
    expect(
      splitIntoParagraphs("First paragraph.\n\n  Second paragraph.  \r\nThird."),
    ).toEqual(["First paragraph.", "Second paragraph.", "Third."]);
  });

  it("aggregates loop session repetition metrics", async () => {
    const { aggregateLoopSession } = await import("./customTyping");
    expect(aggregateLoopSession([]).totalReps).toBe(0);

    const totals = aggregateLoopSession([
      {
        paragraphIndex: 0,
        wordCount: 20,
        netWpm: 50,
        accuracy: 96,
        timeMs: 24000,
        errors: 2,
        typedText: "a".repeat(100),
      },
      {
        paragraphIndex: 0,
        wordCount: 20,
        netWpm: 60,
        accuracy: 100,
        timeMs: 20000,
        errors: 0,
        typedText: "a".repeat(100),
      },
    ]);

    expect(totals.totalReps).toBe(2);
    expect(totals.totalWords).toBe(40);
    expect(totals.averageNetWpm).toBe(55);
    expect(totals.averageAccuracy).toBe(98);
    expect(totals.totalTimeMs).toBe(44000);
    expect(totals.totalErrors).toBe(2);
  });

  it("hashes normalized text deterministically for ad-hoc repeat persistence", async () => {
    const { hashCustomText } = await import("./customTyping");
    const h1 = hashCustomText("Hello   world!\n\nSecond line.");
    const h2 = hashCustomText("Hello world!\nSecond line.");
    const h3 = hashCustomText("Different text altogether.");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1.startsWith("adhoc-")).toBe(true);
  });

  it("extracts punctuation-cleaned dictation words at cursor position", async () => {
    const { getDictationWordAtCursor } = await import("./customTyping");
    const text = `"Hello," world! (Test)`;

    expect(getDictationWordAtCursor(text, 0)).toEqual({
      wordIndex: 0,
      spokenWord: "Hello",
    });
    // At the space after "Hello," (length 8) -> advances to "world"
    expect(getDictationWordAtCursor(text, 8)).toEqual({
      wordIndex: 1,
      spokenWord: "world",
    });
    // Inside "world!" -> still word 1
    expect(getDictationWordAtCursor(text, 10)).toEqual({
      wordIndex: 1,
      spokenWord: "world",
    });
    // At the space after "world!" (index 15) -> advances to "Test" without parens
    expect(getDictationWordAtCursor(text, 15)).toEqual({
      wordIndex: 2,
      spokenWord: "Test",
    });
  });
});
