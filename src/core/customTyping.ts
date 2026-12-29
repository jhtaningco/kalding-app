import { getStreakMultiplier } from "./scoring";

export interface CustomCategory {
  id: string;
  label: string;
  isPreset: boolean;
}

export const PRESET_CATEGORIES: CustomCategory[] = [
  { id: "interview", label: "Interview", isPreset: true },
  { id: "prayers", label: "Prayers", isPreset: true },
  { id: "speech", label: "Speeches", isPreset: true },
  { id: "literature", label: "Literature", isPreset: true },
  { id: "philosophy", label: "Philosophy", isPreset: true },
  { id: "lore", label: "Kalding Lore", isPreset: true },
  { id: "other", label: "Other", isPreset: true },
];

export type PresetCategoryId =
  | "interview"
  | "prayers"
  | "speech"
  | "literature"
  | "philosophy"
  | "lore"
  | "other";

export interface CustomTextPreset {
  id: string;
  title: string;
  source: string;
  category: PresetCategoryId;
  text: string;
}

export const PRESET_CUSTOM_TEXTS: CustomTextPreset[] = [
  {
    id: "stay-hungry",
    title: "Stay Hungry, Stay Foolish",
    source: "Steve Jobs (Stanford Commencement)",
    category: "speech",
    text: "Your time is limited, so don't waste it living someone else's life. Don't be trapped by dogma, which is living with the results of other people's thinking.\n\nDon't let the noise of others' opinions drown out your own inner voice. And most important, have the courage to follow your heart and intuition.",
  },
  {
    id: "pale-blue-dot",
    title: "The Pale Blue Dot",
    source: "Carl Sagan (Cosmos)",
    category: "philosophy",
    text: "Look again at that dot. That's here. That's home. That's us. On it everyone you love, everyone you know, everyone you ever heard of, every human being who ever was, lived out their lives.\n\nThe aggregate of our joy and suffering, thousands of confident religions, ideologies, and economic doctrines, every hunter and forager lived there on a mote of dust suspended in a sunbeam.",
  },
  {
    id: "man-in-arena",
    title: "The Man in the Arena",
    source: "Theodore Roosevelt (Sorbonne Speech)",
    category: "speech",
    text: "It is not the critic who counts; not the man who points out how the strong man stumbles, or where the doer of deeds could have done them better.\n\nThe credit belongs to the man who is actually in the arena, whose face is marred by dust and sweat and blood; who strives valiantly; who errs, who comes short again and again.",
  },
  {
    id: "pride-prejudice",
    title: "Pride and Prejudice",
    source: "Jane Austen",
    category: "literature",
    text: "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.\n\nHowever little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families.",
  },
  {
    id: "great-gatsby",
    title: "So We Beat On",
    source: "F. Scott Fitzgerald (The Great Gatsby)",
    category: "literature",
    text: "Gatsby believed in the green light, the orgastic future that year by year recedes before us. It eluded us then, but that's no matter--to-morrow we will run faster, stretch out our arms farther.\n\nSo we beat on, boats against the current, borne back ceaselessly into the past.",
  },
  {
    id: "i-have-a-dream",
    title: "I Have a Dream",
    source: "Martin Luther King Jr. (March on Washington)",
    category: "speech",
    text: "I say to you today, my friends, though we face the difficulties of today and tomorrow, I still have a dream. It is a dream deeply rooted in the American dream.\n\nI have a dream that one day this nation will rise up, live out the true meaning of its creed: We hold these truths to be self-evident, that all men are created equal.",
  },
  {
    id: "meditations",
    title: "Morning Resolution",
    source: "Marcus Aurelius (Meditations)",
    category: "philosophy",
    text: "When you wake up in the morning, tell yourself: The people I deal with today will be meddling, ungrateful, arrogant, dishonest, jealous, and surly. They are like this because they cannot distinguish good from evil.\n\nBut I have seen the beauty of good, and the ugliness of evil, and have recognized that the wrongdoer has a nature related to my own.",
  },
  {
    id: "clean-code",
    title: "The Art of Simplicity",
    source: "Software Engineering Wisdom",
    category: "philosophy",
    text: "Simplicity is prerequisite for reliability. Any fool can write code that a computer can understand; good programmers write code that humans can understand.\n\nPrograms must be written for people to read, and only incidentally for machines to execute. Elegance is not an optional luxury, but a fundamental virtue.",
  },
  {
    id: "kalding-lore",
    title: "The Legend of Kalding",
    source: "Kalding Chronicles",
    category: "lore",
    text: "High up in the foggy mountains of the Cordilleras, there lived a legendary goat named Kalding. Unlike other goats who merely grazed on grass, Kalding possessed an insatiable hunger for English vocabulary and mechanical keyboards.\n\nEvery morning at sunrise, Kalding clattered keys across the cool mountain breeze, transcribing ancient literature while the misty peaks echoed with swift, flawless keystrokes.",
  },
  {
    id: "kalding-keycaps",
    title: "The Mechanical Keycaps",
    source: "Kalding Chronicles",
    category: "lore",
    text: "Kalding tapped the spacebar with one nimble hoof. The crisp, tactile click resonated across the mountain sanctuary like a wooden temple bell.\n\nWith every polished paragraph completed, a golden spark erupted from the keyboard, illuminating new vocabulary words in the starry night sky.",
  },
  {
    id: "serenity-prayer",
    title: "The Serenity Prayer",
    source: "Reinhold Niebuhr",
    category: "prayers",
    text: "God, grant me the serenity to accept the things I cannot change, courage to change the things I can, and wisdom to know the difference.\n\nLiving one day at a time, enjoying one moment at a time, accepting hardships as the pathway to peace.",
  },
  {
    id: "st-francis-prayer",
    title: "Prayer of St. Francis",
    source: "Traditional Prayer",
    category: "prayers",
    text: "Lord, make me an instrument of your peace: where there is hatred, let me sow love; where there is injury, pardon; where there is doubt, faith; where there is despair, hope; where there is darkness, light; where there is sadness, joy.",
  },
  {
    id: "interview-intro",
    title: "Tell Me About Yourself",
    source: "Interview Prep Template",
    category: "interview",
    text: "I am a software engineer with experience building reliable web applications and collaborating closely with product and design teams.\n\nIn my most recent role, I focused on improving performance and shipping user-facing features from concept to production, and I am excited to bring that same ownership here.",
  },
  {
    id: "interview-star",
    title: "STAR Story: Tough Bug",
    source: "Behavioral Interview Template",
    category: "interview",
    text: "In a previous project, our team faced a sudden drop in API reliability right before a major release. I took ownership of investigating the logs, isolated a race condition in our caching layer, and shipped a targeted fix with automated tests.\n\nAs a result, error rates dropped to zero and the launch went out on schedule.",
  },
];

export interface SavedCustomText {
  id: string;
  title: string;
  text: string;
  source?: string;
  category?: string;
  createdAt: number;
  updatedAt?: number;
  wordCount: number;
  practiceCount?: number;
  bestWpm?: number;
  lastPracticedAt?: number;
}

/**
 * Validates custom text input for minimum words and reasonable title length.
 */
export function validateCustomText(
  title: string,
  text: string,
): { valid: boolean; error?: string } {
  const stats = getCustomTextStats(text);
  if (stats.wordCount < 3) {
    return {
      valid: false,
      error: "Please provide at least 3 words to practice typing.",
    };
  }

  if (title.trim().length > 80) {
    return {
      valid: false,
      error: "Title must be 80 characters or fewer.",
    };
  }

  return { valid: true };
}

/**
 * Normalizes legacy or empty category IDs to "other".
 */
export function normalizeSavedCategory(category?: string): string {
  if (!category || category === "custom") {
    return "other";
  }
  return category;
}

/**
 * Resolves a category's display label from the available category list.
 */
export function getCategoryLabel(
  categoryId: string | undefined,
  categories: CustomCategory[],
): string {
  const normalized = normalizeSavedCategory(categoryId);
  const found = categories.find((c) => c.id === normalized);
  return found ? found.label : "Other";
}

/**
 * Creates a new user-defined category with duplicate and length validation.
 */
export function createCustomCategory(
  label: string,
  existingCategories: CustomCategory[],
): { category?: CustomCategory; error?: string } {
  const trimmed = label.trim();
  if (!trimmed) {
    return { error: "Category name cannot be empty." };
  }
  if (trimmed.length > 32) {
    return { error: "Category name must be 32 characters or fewer." };
  }
  const duplicate = existingCategories.some(
    (c) => c.label.toLowerCase() === trimmed.toLowerCase(),
  );
  if (duplicate) {
    return { error: "A category with this name already exists." };
  }

  const baseSlug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  let id = `cat-${baseSlug || "custom"}`;
  if (existingCategories.some((c) => c.id === id)) {
    id = `${id}-${Math.random().toString(36).substring(2, 6)}`;
  }

  return {
    category: {
      id,
      label: trimmed,
      isPreset: false,
    },
  };
}

/**
 * Creates a normalized SavedCustomText entity for storage.
 */
export function createSavedCustomText(
  title: string,
  text: string,
  options?: { source?: string; category?: string },
): SavedCustomText {
  const cleanedText = normalizeCustomText(text);
  const stats = getCustomTextStats(cleanedText);

  let cleanTitle = title.trim();
  if (!cleanTitle) {
    // Generate fallback title from first few words
    const firstWords = cleanedText.split(/\s+/).slice(0, 4).join(" ");
    cleanTitle = firstWords ? `Excerpt: ${firstWords}...` : "Saved Excerpt";
  }

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: cleanTitle,
    text: cleanedText,
    source: options?.source?.trim() || "User Saved",
    category: normalizeSavedCategory(options?.category),
    createdAt: Date.now(),
    wordCount: stats.wordCount,
    practiceCount: 0,
  };
}

/**
 * Updates an existing SavedCustomText entry in place.
 */
export function updateSavedCustomText(
  existing: SavedCustomText,
  updates: { title?: string; text?: string; category?: string; source?: string },
): SavedCustomText {
  const nextText =
    updates.text !== undefined ? normalizeCustomText(updates.text) : existing.text;
  const stats = getCustomTextStats(nextText);

  let nextTitle =
    updates.title !== undefined ? updates.title.trim() : existing.title;
  if (!nextTitle) {
    const firstWords = nextText.split(/\s+/).slice(0, 4).join(" ");
    nextTitle = firstWords ? `Excerpt: ${firstWords}...` : "Saved Excerpt";
  }

  return {
    ...existing,
    title: nextTitle,
    text: nextText,
    source:
      updates.source !== undefined
        ? updates.source.trim() || "User Saved"
        : existing.source,
    category:
      updates.category !== undefined
        ? normalizeSavedCategory(updates.category)
        : normalizeSavedCategory(existing.category),
    updatedAt: Date.now(),
    wordCount: stats.wordCount,
  };
}

/**
 * Records a completed typing run on a saved excerpt for memorization tracking.
 */
export function recordSavedTextPractice(
  existing: SavedCustomText,
  netWpm: number,
): SavedCustomText {
  return {
    ...existing,
    practiceCount: (existing.practiceCount ?? 0) + 1,
    bestWpm: Math.max(existing.bestWpm ?? 0, Math.round(netWpm)),
    lastPracticedAt: Date.now(),
  };
}

/**
 * Filters saved custom texts by category ID and optional search query.
 */
export function filterSavedTexts(
  texts: SavedCustomText[],
  category: string,
  searchQuery = "",
): SavedCustomText[] {
  const query = searchQuery.trim().toLowerCase();
  return texts.filter((item) => {
    const matchesCategory =
      !category ||
      category === "all" ||
      normalizeSavedCategory(item.category) === category;
    if (!matchesCategory) return false;
    if (!query) return true;
    return (
      item.title.toLowerCase().includes(query) ||
      item.text.toLowerCase().includes(query) ||
      (item.source?.toLowerCase().includes(query) ?? false)
    );
  });
}

/**
 * Filters presets by category.
 */
export function filterCustomPresets(
  presets: CustomTextPreset[],
  category: string,
): CustomTextPreset[] {
  if (!category || category === "all") {
    return presets;
  }
  return presets.filter((p) => p.category === category);
}

export interface NormalizationOptions {
  normalizeQuotes?: boolean;
  normalizeDashes?: boolean;
  normalizeBullets?: boolean;
  normalizeWhitespace?: boolean;
  preserveParagraphs?: boolean;
}

/**
 * Normalizes pasted text so it is fluidly typeable on standard QWERTY keyboards:
 * - Replaces typographic curly quotes (“ ” ‘ ’) with standard straight quotes (" ')
 * - Replaces em-dashes and en-dashes (— –) with standard dashes (-- -)
 * - Replaces bullet points (•, ◦, ‣, ⁃, ∙, ●) with standard hyphens (-)
 * - Converts non-breaking spaces (\u00A0) and consecutive whitespace to a single space
 * - When preserveParagraphs is true (default): preserves clean paragraph breaks (\n)
 *   while removing redundant blank lines and soft linebreaks.
 * - Trims leading and trailing spaces
 */
export function normalizeCustomText(
  rawText: string,
  options: NormalizationOptions = {},
): string {
  const {
    normalizeQuotes = true,
    normalizeDashes = true,
    normalizeBullets = true,
    normalizeWhitespace = true,
    preserveParagraphs = true,
  } = options;

  let text = rawText || "";

  // Replace non-breaking spaces
  text = text.replace(/\u00A0/g, " ");

  if (normalizeBullets) {
    // Replace bullet points (•, ◦, ‣, ⁃, ∙, ●) with standard hyphen (-)
    text = text.replace(/[\u2022\u25E6\u2023\u2043\u2219\u25CF]/g, "-");
  }

  if (normalizeQuotes) {
    text = text
      .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
      .replace(/[\u2018\u2019\u201A\u201B]/g, "'");
  }

  if (normalizeDashes) {
    text = text.replace(/\u2014/g, "--").replace(/\u2013/g, "-");
  }

  // Ellipsis
  text = text.replace(/\u2026/g, "...");

  // Standardize CRLF and CR to LF
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (preserveParagraphs) {
    const hasDoubleNewlines = /\n\s*\n/.test(text);

    let paragraphs: string[];
    if (hasDoubleNewlines) {
      // Split by double newlines; inside each paragraph, collapse soft linebreaks
      paragraphs = text.split(/\n\s*\n+/).map((p) => {
        let cleanP = p.replace(/\n+/g, " ");
        if (normalizeWhitespace) {
          cleanP = cleanP.replace(/[ \t]+/g, " ");
        }
        return cleanP.trim();
      });
    } else {
      // If only single newlines exist, treat each non-empty line as a paragraph/line
      paragraphs = text.split(/\n+/).map((p) => {
        let cleanP = p;
        if (normalizeWhitespace) {
          cleanP = cleanP.replace(/[ \t]+/g, " ");
        }
        return cleanP.trim();
      });
    }

    return paragraphs.filter(Boolean).join("\n");
  } else {
    // Flatten all newlines into single spaces
    text = text.replace(/[\r\n]+/g, " ");
    if (normalizeWhitespace) {
      text = text.replace(/[ \t]+/g, " ");
    }
    return text.trim();
  }
}

/**
 * Returns the word index and punctuation-cleaned spoken word at a given cursor position
 * in targetText, for word-by-word dictation mode.
 */
export function getDictationWordAtCursor(
  targetText: string,
  cursorIndex: number,
): { wordIndex: number; spokenWord: string } | null {
  if (!targetText || cursorIndex >= targetText.length) return null;

  const matches = Array.from(targetText.matchAll(/\S+/g));
  if (matches.length === 0) return null;

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (cursorIndex <= end) {
      // If cursor is right at the end of a word (on the space after it), advance to next word
      const targetIdx =
        cursorIndex === end && i + 1 < matches.length ? i + 1 : i;
      const rawWord = matches[targetIdx][0];
      const cleaned = rawWord.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, "");
      return {
        wordIndex: targetIdx,
        spokenWord: cleaned || rawWord,
      };
    }
  }

  return null;
}

/**
 * Generates a short deterministic hash key for normalized custom text
 * so ad-hoc pasted excerpts can persist their repeat counts across refreshes.
 */
export function hashCustomText(text: string): string {
  const normalized = normalizeCustomText(text);
  let hash = 5381;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) + hash + normalized.charCodeAt(i)) | 0;
  }
  return `adhoc-${(hash >>> 0).toString(36)}`;
}

/**
 * Splits normalized custom text into non-empty paragraphs for Paragraph Loop Mode.
 */
export function splitIntoParagraphs(text: string): string[] {
  if (!text) return [];
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export interface LoopRepRecord {
  paragraphIndex: number;
  wordCount: number;
  netWpm: number;
  accuracy: number;
  timeMs: number;
  errors: number;
  typedText: string;
}

export interface LoopSessionTotals {
  totalReps: number;
  totalWords: number;
  averageNetWpm: number;
  averageAccuracy: number;
  totalTimeMs: number;
  totalErrors: number;
}

/**
 * Aggregates completed repetitions across paragraphs into overall session metrics.
 */
export function aggregateLoopSession(reps: LoopRepRecord[]): LoopSessionTotals {
  if (reps.length === 0) {
    return {
      totalReps: 0,
      totalWords: 0,
      averageNetWpm: 0,
      averageAccuracy: 0,
      totalTimeMs: 0,
      totalErrors: 0,
    };
  }

  let totalWords = 0;
  let totalTimeMs = 0;
  let totalErrors = 0;
  let sumWpm = 0;
  let sumAccuracy = 0;

  for (const rep of reps) {
    totalWords += rep.wordCount;
    totalTimeMs += rep.timeMs;
    totalErrors += rep.errors;
    sumWpm += rep.netWpm;
    sumAccuracy += rep.accuracy;
  }

  return {
    totalReps: reps.length,
    totalWords,
    averageNetWpm: Math.round(sumWpm / reps.length),
    averageAccuracy: Math.round(sumAccuracy / reps.length),
    totalTimeMs,
    totalErrors,
  };
}

export interface CustomTextStats {
  charCount: number;
  wordCount: number;
  estimatedSeconds: number;
}

/**
 * Calculates character count, word count, and estimated typing time (~40 WPM).
 */
export function getCustomTextStats(text: string): CustomTextStats {
  const trimmed = text.trim();
  const charCount = trimmed.length;
  if (charCount === 0) {
    return { charCount: 0, wordCount: 0, estimatedSeconds: 0 };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  // Estimated seconds assuming ~40 words per minute
  const estimatedSeconds = Math.max(1, Math.round((wordCount / 40) * 60));

  return { charCount, wordCount, estimatedSeconds };
}

export interface CustomTextScoreParams {
  wordCount: number;
  accuracy: number;
  netWpm: number;
  streakDays?: number;
}

export interface CustomTextScoreResult {
  basePoints: number;
  accuracyBonus: number;
  speedBonus: number;
  streakMultiplier: number;
  subtotal: number;
  totalPoints: number;
}

/**
 * Calculates XP score for custom text transcription based on word count,
 * accuracy percentage, typing speed (WPM), and streak multiplier.
 */
export function calculateCustomTextScore({
  wordCount,
  accuracy,
  netWpm,
  streakDays = 0,
}: CustomTextScoreParams): CustomTextScoreResult {
  // Minimum 10 points base, scales with paragraph length (capped at 250)
  const basePoints = Math.max(10, Math.min(250, Math.round(wordCount * 1.5)));

  let accuracyBonus = 0;
  if (accuracy >= 98) {
    accuracyBonus = 25;
  } else if (accuracy >= 95) {
    accuracyBonus = 15;
  } else if (accuracy >= 90) {
    accuracyBonus = 10;
  } else if (accuracy >= 80) {
    accuracyBonus = 5;
  }

  let speedBonus = 0;
  if (netWpm >= 70) {
    speedBonus = 25;
  } else if (netWpm >= 50) {
    speedBonus = 15;
  } else if (netWpm >= 35) {
    speedBonus = 10;
  } else if (netWpm >= 20) {
    speedBonus = 5;
  }

  const streakMultiplier = getStreakMultiplier(streakDays);
  const subtotal = basePoints + accuracyBonus + speedBonus;
  const totalPoints = Math.round(subtotal * streakMultiplier);

  return {
    basePoints,
    accuracyBonus,
    speedBonus,
    streakMultiplier,
    subtotal,
    totalPoints,
  };
}
