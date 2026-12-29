"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { recordCustomTextAttempt } from "@/lib/srs/recordAttempt";
import { playWrongSound, playLevelUpSound } from "@/lib/sounds";
import { speak } from "@/lib/tts";
import {
  isRepeatCounterEnabled,
  REPEAT_COUNTER_EVENT,
} from "@/lib/repeatCounter";
import { calculateWpm } from "@/core/wpm";
import {
  PRESET_CUSTOM_TEXTS,
  PRESET_CATEGORIES,
  normalizeCustomText,
  getCustomTextStats,
  calculateCustomTextScore,
  createSavedCustomText,
  updateSavedCustomText,
  createCustomCategory,
  normalizeSavedCategory,
  getCategoryLabel,
  filterCustomPresets,
  filterSavedTexts,
  splitIntoParagraphs,
  aggregateLoopSession,
  getDictationWordAtCursor,
  type CustomCategory,
  type CustomTextPreset,
  type SavedCustomText,
  type CustomTextScoreResult,
  type LoopRepRecord,
} from "@/core/customTyping";
import { Kalding, type KaldingMood } from "@/components/kalding/Kalding";
import { SpeechBubble } from "@/components/kalding/SpeechBubble";
import { TopBar } from "@/components/layout/TopBar";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Button, ButtonLink } from "@/components/ui/Button";
import { SentenceTypingArea } from "@/components/practice/SentenceTypingArea";
import {
  SpeakerIcon,
  FlameIcon,
  StarIcon,
  RefreshIcon,
  ClipboardIcon,
  BookmarkIcon,
  TrashIcon,
  CheckIcon,
  PencilIcon,
  PlusIcon,
  TagIcon,
  XIcon,
  RepeatIcon,
} from "@/components/ui/icons";

const STORAGE_KEY_SAVED_TEXTS = "kalding_saved_custom_texts";
const STORAGE_KEY_CUSTOM_CATEGORIES = "kalding_custom_categories";

export interface CustomTextEngineProps {
  initialPoints?: number;
  initialStreak?: number;
  userId?: string;
}

type ModeStep = "setup" | "typing" | "summary";

export function CustomTextEngine({
  initialPoints = 0,
  initialStreak = 0,
  userId,
}: CustomTextEngineProps) {
  const supabase = createClient();

  const [step, setStep] = useState<ModeStep>("setup");
  const [inputText, setInputText] = useState("");
  const [inputTitle, setInputTitle] = useState("");
  const [inputCategory, setInputCategory] = useState<string>("other");
  const [activeTitle, setActiveTitle] = useState("Custom Paragraph");
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [editingSavedId, setEditingSavedId] = useState<string | null>(null);
  const [autoClean, setAutoClean] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("saved");
  const [savedSearchQuery, setSavedSearchQuery] = useState("");
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  // User-saved custom excerpts stored in localStorage
  const [savedTexts, setSavedTexts] = useState<SavedCustomText[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SAVED_TEXTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // User-created custom categories stored in localStorage
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_CATEGORIES);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Session-only global repeat counter (resets to 0 on page refresh or when changing text)
  const [globalRepeatCount, setGlobalRepeatCount] = useState(0);
  const [showRepeatCounter, setShowRepeatCounter] = useState(true);
  const loopGlobalCountedRef = useRef(false);

  useEffect(() => {
    const sync = () => setShowRepeatCounter(isRepeatCounterEnabled());
    queueMicrotask(sync);

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") {
        setShowRepeatCounter(detail.enabled);
      } else {
        sync();
      }
    };

    window.addEventListener(REPEAT_COUNTER_EVENT, handleCustomEvent);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(REPEAT_COUNTER_EVENT, handleCustomEvent);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const allCategories: CustomCategory[] = [...PRESET_CATEGORIES, ...customCategories];

  // Save texts to localStorage whenever updated
  const persistSavedTexts = useCallback((newTexts: SavedCustomText[]) => {
    setSavedTexts(newTexts);
    try {
      localStorage.setItem(STORAGE_KEY_SAVED_TEXTS, JSON.stringify(newTexts));
    } catch (e) {
      console.error("Failed to save custom texts to localStorage:", e);
    }
  }, []);

  // Save custom categories to localStorage whenever updated
  const persistCustomCategories = useCallback((newCategories: CustomCategory[]) => {
    setCustomCategories(newCategories);
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_CATEGORIES, JSON.stringify(newCategories));
    } catch (e) {
      console.error("Failed to save custom categories to localStorage:", e);
    }
  }, []);

  // Live typing state
  const [targetText, setTargetText] = useState("");
  const [typedText, setTypedText] = useState("");
  const startTimeRef = useRef<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);

  // Paragraph-by-paragraph loop mode state
  const [paragraphLoopMode, setParagraphLoopMode] = useState(false);
  const [loopParagraphs, setLoopParagraphs] = useState<string[]>([]);
  const [currentParagraphIndex, setCurrentParagraphIndex] = useState(0);
  const [loopReps, setLoopReps] = useState<LoopRepRecord[]>([]);
  const [lastRepFeedback, setLastRepFeedback] = useState<{
    repNumber: number;
    netWpm: number;
    accuracy: number;
  } | null>(null);

  // Gamification state
  const [currentPoints, setCurrentPoints] = useState(initialPoints);
  const [currentStreak, setCurrentStreak] = useState(initialStreak);
  const [scoreResult, setScoreResult] = useState<CustomTextScoreResult | null>(null);
  const [finalWpm, setFinalWpm] = useState<{ netWpm: number; grossWpm: number; accuracy: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [dictationMode, setDictationMode] = useState(false);
  const lastSpokenWordIndexRef = useRef(-1);

  const speakWordAt = useCallback((text: string, cursor: number) => {
    const info = getDictationWordAtCursor(text, cursor);
    if (!info) return;
    lastSpokenWordIndexRef.current = info.wordIndex;
    speak(info.spokenWord, { rate: 0.95 });
  }, []);

  // Live stats during typing
  const [liveWpm, setLiveWpm] = useState(0);
  const wpmIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Text stats for setup screen
  const textStats = getCustomTextStats(inputText);
  const hasEnoughWords = textStats.wordCount >= 3;
  const detectedParagraphs = splitIntoParagraphs(
    autoClean
      ? normalizeCustomText(inputText)
      : inputText.replace(/[\u2022\u25E6\u2023\u2043\u2219\u25CF]/g, "-").trim(),
  );
  const savedFilterCategory =
    selectedCategory === "saved" ? "all" : selectedCategory;
  const filteredSavedTexts =
    selectedCategory === "curated"
      ? []
      : filterSavedTexts(savedTexts, savedFilterCategory, savedSearchQuery);
  const matchingCuratedPresets =
    selectedCategory === "saved"
      ? []
      : selectedCategory === "curated"
        ? PRESET_CUSTOM_TEXTS
        : filterCustomPresets(PRESET_CUSTOM_TEXTS, selectedCategory);

  // Handle Preset Selection
  const handleSelectPreset = (preset: CustomTextPreset) => {
    setEditingSavedId(null);
    setSelectedPresetId(preset.id);
    setGlobalRepeatCount(0);
    setActiveTitle(preset.title);
    setInputTitle(preset.title);
    setInputCategory(preset.category);
    setInputText(preset.text);
  };

  // Handle Saved Text Selection (loads for typing or editing)
  const handleSelectSavedText = (saved: SavedCustomText) => {
    setEditingSavedId(saved.id);
    setSelectedPresetId(saved.id);
    setGlobalRepeatCount(0);
    setActiveTitle(saved.title);
    setInputTitle(saved.title);
    setInputCategory(normalizeSavedCategory(saved.category));
    setInputText(saved.text);
  };

  const showToast = (message: string) => {
    setSaveToast(message);
    setTimeout(() => setSaveToast(null), 2500);
  };

  // Handle Save or Update in Library
  const handleSaveToLibrary = (saveAsNew = false) => {
    if (!hasEnoughWords) return;
    const finalTitle = inputTitle.trim() || activeTitle || "Custom Excerpt";

    if (!saveAsNew && editingSavedId) {
      const existingIndex = savedTexts.findIndex((s) => s.id === editingSavedId);
      if (existingIndex >= 0) {
        const updatedItem = updateSavedCustomText(savedTexts[existingIndex], {
          title: finalTitle,
          text: inputText,
          category: inputCategory,
        });
        const updated = [...savedTexts];
        updated[existingIndex] = updatedItem;
        persistSavedTexts(updated);
        setActiveTitle(updatedItem.title);
        setInputTitle(updatedItem.title);
        showToast("Changes saved!");
        return;
      }
    }

    const newEntry = createSavedCustomText(finalTitle, inputText, {
      category: inputCategory,
    });
    const updated = [newEntry, ...savedTexts];
    persistSavedTexts(updated);
    setEditingSavedId(newEntry.id);
    setSelectedPresetId(newEntry.id);
    setActiveTitle(newEntry.title);
    setInputTitle(newEntry.title);
    showToast(saveAsNew ? "Saved as new excerpt!" : "Saved to library!");
  };

  // Handle Cancel Edit
  const handleCancelEdit = () => {
    setEditingSavedId(null);
    setSelectedPresetId(null);
    setGlobalRepeatCount(0);
    setActiveTitle("Custom Paragraph");
    setInputTitle("");
    setInputText("");
    setInputCategory("other");
  };

  // Handle Delete Saved Text
  const handleDeleteSavedText = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedTexts.filter((s) => s.id !== id);
    persistSavedTexts(updated);
    if (selectedPresetId === id || editingSavedId === id) {
      setEditingSavedId(null);
      setSelectedPresetId(null);
      setActiveTitle("Custom Paragraph");
      setInputTitle("");
    }
  };

  // Handle Add Custom Category
  const handleAddCategory = () => {
    const result = createCustomCategory(newCategoryName, allCategories);
    if (result.error || !result.category) {
      setCategoryError(result.error || "Invalid category name.");
      return;
    }
    const updated = [...customCategories, result.category];
    persistCustomCategories(updated);
    setInputCategory(result.category.id);
    setNewCategoryName("");
    setCategoryError(null);
    setShowAddCategory(false);
    showToast(`Added "${result.category.label}" category!`);
  };

  // Handle Delete Custom Category
  const handleDeleteCustomCategory = (catId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedCats = customCategories.filter((c) => c.id !== catId);
    persistCustomCategories(updatedCats);

    // Reassign any saved texts in this category to "other"
    const hasAffectedTexts = savedTexts.some(
      (t) => normalizeSavedCategory(t.category) === catId,
    );
    if (hasAffectedTexts) {
      const updatedTexts = savedTexts.map((t) =>
        normalizeSavedCategory(t.category) === catId
          ? { ...t, category: "other" }
          : t,
      );
      persistSavedTexts(updatedTexts);
    }

    if (inputCategory === catId) setInputCategory("other");
    if (selectedCategory === catId) setSelectedCategory("saved");
  };

  // Start Typing
  const handleStartTyping = () => {
    if (!hasEnoughWords) return;

    const preparedText = autoClean
      ? normalizeCustomText(inputText)
      : inputText.replace(/[\u2022\u25E6\u2023\u2043\u2219\u25CF]/g, "-").trim();

    if (paragraphLoopMode) {
      const paragraphs = splitIntoParagraphs(preparedText);
      const safeParagraphs = paragraphs.length > 0 ? paragraphs : [preparedText];
      setLoopParagraphs(safeParagraphs);
      setCurrentParagraphIndex(0);
      setLoopReps([]);
      setLastRepFeedback(null);
      setTargetText(safeParagraphs[0]);
    } else {
      setLoopParagraphs([]);
      setCurrentParagraphIndex(0);
      setLoopReps([]);
      setLastRepFeedback(null);
      setTargetText(preparedText);
    }

    setTypedText("");
    setMistakeCount(0);
    startTimeRef.current = null;
    loopGlobalCountedRef.current = false;
    setElapsedSeconds(0);
    setLiveWpm(0);
    setScoreResult(null);
    setFinalWpm(null);
    lastSpokenWordIndexRef.current = -1;
    setStep("typing");
    if (dictationMode) {
      const firstTarget = paragraphLoopMode
        ? (splitIntoParagraphs(preparedText)[0] ?? preparedText)
        : preparedText;
      speakWordAt(firstTarget, 0);
    }
  };

  // Increment session-only global repeat counter (resets on page refresh)
  const recordGlobalExcerptRepeat = useCallback(() => {
    setGlobalRepeatCount((prev) => prev + 1);
  }, []);

  // Finalize session, calculate XP, and persist stats
  const finalizeSession = useCallback(
    async (params: {
      wordCount: number;
      netWpm: number;
      grossWpm: number;
      accuracy: number;
      elapsedMs: number;
      errors: number;
      typedTextForAttempt: string;
      skipRepeatIncrement?: boolean;
    }) => {
      const finalSec = Math.max(1, Math.round(params.elapsedMs / 1000));
      setElapsedSeconds(finalSec);
      setMistakeCount(params.errors);
      setFinalWpm({
        netWpm: params.netWpm,
        grossWpm: params.grossWpm,
        accuracy: params.accuracy,
      });

      const score = calculateCustomTextScore({
        wordCount: params.wordCount,
        accuracy: params.accuracy,
        netWpm: params.netWpm,
        streakDays: currentStreak,
      });
      setScoreResult(score);

      playLevelUpSound();
      setStep("summary");

      // Record global repeat count (session-only; resets on refresh)
      if (!params.skipRepeatIncrement) {
        recordGlobalExcerptRepeat();
      }

      // Save to database & update gamification if user is logged in
      if (userId) {
        setIsSaving(true);
        try {
          await recordCustomTextAttempt({
            supabase,
            userId,
            pointsEarned: score.totalPoints,
            wordCount: params.wordCount,
            accuracy: params.accuracy,
            timeMs: params.elapsedMs,
            typedText: params.typedTextForAttempt,
          });

          const newPoints = currentPoints + score.totalPoints;
          setCurrentPoints(newPoints);
          if (currentStreak === 0) {
            setCurrentStreak(1);
          }

          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("kalding-points-update", {
                detail: { points: newPoints },
              }),
            );
          }
        } catch (err) {
          console.error("Failed to record custom text attempt:", err);
        } finally {
          setIsSaving(false);
        }
      }
    },
    [currentPoints, currentStreak, recordGlobalExcerptRepeat, supabase, userId],
  );

  // Switch paragraph in Paragraph Loop Mode
  const handleSwitchParagraph = (nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= loopParagraphs.length) return;
    if (wpmIntervalRef.current) {
      clearInterval(wpmIntervalRef.current);
    }
    setCurrentParagraphIndex(nextIndex);
    setTargetText(loopParagraphs[nextIndex]);
    setTypedText("");
    setMistakeCount(0);
    startTimeRef.current = null;
    loopGlobalCountedRef.current = false;
    setElapsedSeconds(0);
    setLiveWpm(0);
    setLastRepFeedback(null);
    lastSpokenWordIndexRef.current = -1;
    if (dictationMode) {
      speakWordAt(loopParagraphs[nextIndex], 0);
    }
  };

  // Finish Paragraph Loop Mode session whenever the user decides
  const handleFinishLoopSession = async () => {
    if (wpmIntervalRef.current) {
      clearInterval(wpmIntervalRef.current);
    }
    if (loopReps.length === 0) {
      setStep("setup");
      return;
    }
    const totals = aggregateLoopSession(loopReps);
    await finalizeSession({
      wordCount: totals.totalWords,
      netWpm: totals.averageNetWpm,
      grossWpm: totals.averageNetWpm,
      accuracy: totals.averageAccuracy,
      elapsedMs: totals.totalTimeMs,
      errors: totals.totalErrors,
      typedTextForAttempt: loopReps[loopReps.length - 1].typedText,
      skipRepeatIncrement: loopGlobalCountedRef.current,
    });
  };

  // Handle Mistake
  const handleMistake = useCallback(() => {
    setMistakeCount((prev) => prev + 1);
    playWrongSound();
  }, []);

  // Complete Run (or complete 1 rep in Paragraph Loop Mode)
  const handleComplete = useCallback(
    async (completedTypedText: string) => {
      const now = Date.now();
      if (wpmIntervalRef.current) {
        clearInterval(wpmIntervalRef.current);
      }

      const elapsedMs = startTimeRef.current
        ? Math.max(1000, now - startTimeRef.current)
        : 1000;

      const metrics = calculateWpm({
        charactersTyped: completedTypedText.length,
        errors: mistakeCount,
        timeMs: elapsedMs,
      });
      const words = targetText.split(/\s+/).filter(Boolean).length;

      if (paragraphLoopMode) {
        const repRecord: LoopRepRecord = {
          paragraphIndex: currentParagraphIndex,
          wordCount: words,
          netWpm: metrics.netWpm,
          accuracy: metrics.accuracy,
          timeMs: elapsedMs,
          errors: mistakeCount,
          typedText: completedTypedText,
        };
        const nextReps = [...loopReps, repRecord];
        const countForThisPara = nextReps.filter(
          (r) => r.paragraphIndex === currentParagraphIndex,
        ).length;
        setLoopReps(nextReps);
        setLastRepFeedback({
          repNumber: countForThisPara,
          netWpm: metrics.netWpm,
          accuracy: metrics.accuracy,
        });

        // Immediately persist global excerpt repeat if 1-paragraph excerpt or completing the final paragraph
        if (
          loopParagraphs.length <= 1 ||
          currentParagraphIndex >= loopParagraphs.length - 1
        ) {
          recordGlobalExcerptRepeat();
          loopGlobalCountedRef.current = true;
        }

        playLevelUpSound();
        // Reset typing state immediately so the user can repeat right away
        setTypedText("");
        setMistakeCount(0);
        startTimeRef.current = null;
        setElapsedSeconds(0);
        setLiveWpm(0);
        lastSpokenWordIndexRef.current = -1;
        if (dictationMode) {
          speakWordAt(targetText, 0);
        }
        return;
      }

      await finalizeSession({
        wordCount: words,
        netWpm: metrics.netWpm,
        grossWpm: metrics.grossWpm,
        accuracy: metrics.accuracy,
        elapsedMs,
        errors: mistakeCount,
        typedTextForAttempt: completedTypedText,
      });
    },
    [
      currentParagraphIndex,
      finalizeSession,
      loopParagraphs.length,
      loopReps,
      mistakeCount,
      paragraphLoopMode,
      recordGlobalExcerptRepeat,
      targetText,
    ],
  );

  // Handle Live Typing Change
  const handleTypingChange = (value: string) => {
    // Record start time on first keystroke without causing re-render
    if (startTimeRef.current === null && value.length > 0) {
      startTimeRef.current = Date.now();
    }

    setTypedText(value);

    // If completed typing the whole paragraph
    if (value.length >= targetText.length && targetText.length > 0) {
      handleComplete(value);
      return;
    }

    if (dictationMode) {
      const info = getDictationWordAtCursor(targetText, value.length);
      if (info && info.wordIndex !== lastSpokenWordIndexRef.current) {
        lastSpokenWordIndexRef.current = info.wordIndex;
        speak(info.spokenWord, { rate: 0.95 });
      }
    }
  };

  // Calculate live WPM interval
  useEffect(() => {
    if (step === "typing") {
      wpmIntervalRef.current = setInterval(() => {
        if (startTimeRef.current) {
          const elapsedMs = Date.now() - startTimeRef.current;
          setElapsedSeconds(Math.max(1, Math.round(elapsedMs / 1000)));
          const metrics = calculateWpm({
            charactersTyped: typedText.length,
            errors: mistakeCount,
            timeMs: elapsedMs,
          });
          setLiveWpm(metrics.netWpm);
        }
      }, 500);
    }

    return () => {
      if (wpmIntervalRef.current) {
        clearInterval(wpmIntervalRef.current);
      }
    };
  }, [step, typedText.length, mistakeCount]);

  // Listen / TTS Audio
  const handleSpeakText = () => {
    if (isSpeaking) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      return;
    }

    const textToRead = step === "setup" ? inputText : targetText;
    if (!textToRead) return;

    setIsSpeaking(true);
    speak(textToRead, { rate: 0.92 });

    // Reset speaking state when finished
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const checkInterval = setInterval(() => {
        if (!window.speechSynthesis.speaking) {
          setIsSpeaking(false);
          clearInterval(checkInterval);
        }
      }, 500);
    }
  };

  // Monkeytype-style Tab + Enter shortcut to restart test / type again
  const tabPressedRef = useRef(false);
  const tabTimestampRef = useRef(0);
  const [tabRestartHint, setTabRestartHint] = useState(false);

  // Restart Current Text (or restart current paragraph / loop session)
  const handleRestart = useCallback(() => {
    setTypedText("");
    setMistakeCount(0);
    startTimeRef.current = null;
    loopGlobalCountedRef.current = false;
    setElapsedSeconds(0);
    setLiveWpm(0);
    setScoreResult(null);
    setFinalWpm(null);
    setTabRestartHint(false);
    tabPressedRef.current = false;
    lastSpokenWordIndexRef.current = -1;
    let nextTarget = targetText;
    if (step === "summary" && paragraphLoopMode && loopParagraphs.length > 0) {
      setCurrentParagraphIndex(0);
      setLoopReps([]);
      setLastRepFeedback(null);
      nextTarget = loopParagraphs[0];
      setTargetText(nextTarget);
    }
    setStep("typing");
    if (dictationMode) {
      speakWordAt(nextTarget, 0);
    }
  }, [dictationMode, loopParagraphs, paragraphLoopMode, speakWordAt, step, targetText]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in form inputs on setup screen
      if (step === "setup") return;

      if (step === "typing" && dictationMode && e.ctrlKey && e.code === "Space") {
        e.preventDefault();
        speakWordAt(targetText, typedText.length);
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        tabPressedRef.current = true;
        tabTimestampRef.current = Date.now();
        setTabRestartHint(true);
        return;
      }

      if (e.key === "Enter") {
        const now = Date.now();
        const isTabCombo =
          tabPressedRef.current || now - tabTimestampRef.current < 2500;

        if (isTabCombo) {
          e.preventDefault();
          tabPressedRef.current = false;
          setTabRestartHint(false);
          handleRestart();
          return;
        }

        // On summary screen, pressing Enter when no other button has specific focus also restarts
        if (step === "summary") {
          const activeEl = document.activeElement;
          const isAnotherInteractive =
            activeEl &&
            (activeEl.tagName === "A" ||
              (activeEl.tagName === "BUTTON" &&
                !activeEl.getAttribute("data-type-again")));
          if (!isAnotherInteractive) {
            e.preventDefault();
            handleRestart();
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        // Keep active for a comfortable window so sequential Tab -> Enter triggers restart
        setTimeout(() => {
          if (Date.now() - tabTimestampRef.current >= 2000) {
            tabPressedRef.current = false;
            setTabRestartHint(false);
          }
        }, 2000);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [step, handleRestart]);

  // Dynamic Kalding Mood & Feedback
  let kaldingMood: KaldingMood = "happy";
  let kaldingSpeech = "Paste your text below or pick one of the sample excerpts to start typing!";

  if (step === "typing") {
    if (liveWpm >= 60) {
      kaldingMood = "celebrate";
      kaldingSpeech = `Blazing fast! ${liveWpm} WPM! Keep those fingers dancing!`;
    } else if (liveWpm >= 35) {
      kaldingMood = "happy";
      kaldingSpeech = `Smooth rhythm! Steady at ${liveWpm} WPM.`;
    } else if (mistakeCount > 3) {
      kaldingMood = "thinking";
      kaldingSpeech = "Take a breath and find your cadence. Accuracy builds real speed!";
    } else {
      kaldingMood = "happy";
      kaldingSpeech = "Transcribe the paragraph character-by-character. You got this!";
    }
  } else if (step === "summary") {
    kaldingMood = "celebrate";
    kaldingSpeech = `Magnificent work! You transcribed ${textStats.wordCount} words and earned ${scoreResult?.totalPoints ?? 0} XP!`;
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-background text-foreground">
      {/* TopBar during active typing or summary */}
      {step !== "setup" ? (
        <TopBar
          exitHref="/practice"
          progress={{
            value: Math.min(typedText.length, targetText.length),
            max: Math.max(1, targetText.length),
          }}
          streak={currentStreak}
          points={currentPoints}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <ButtonLink href="/practice" variant="ghost" size="sm">
            ← Back to Practice Hub
          </ButtonLink>
          <div className="flex items-center gap-3">
            <span className="border-border/80 bg-card text-muted flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold">
              <FlameIcon size={14} className="text-accent" />
              {currentStreak} Day Streak
            </span>
            <span className="border-border/80 bg-card text-muted flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold">
              <StarIcon size={14} className="text-primary" />
              {currentPoints} XP
            </span>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6">
        {/* Mascot & Speech */}
        <div className="mb-6 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Kalding mood={kaldingMood} size={90} title="Kalding Mascot" />
          <SpeechBubble tail="left" className="text-base sm:text-lg">
            {kaldingSpeech}
          </SpeechBubble>
        </div>

        {/* STEP 1: SETUP SCREEN */}
        {step === "setup" && (
          <div className="flex w-full flex-col gap-6">
            <Card className="flex flex-col gap-5 p-6 sm:p-8">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="border-primary/40 bg-primary/10 text-primary flex size-8 items-center justify-center rounded-xl border">
                      <ClipboardIcon size={18} />
                    </div>
                    <h1 className="text-foreground text-xl font-black sm:text-2xl">
                      Paste & Type
                    </h1>
                  </div>
                  <Chip variant="mode" className="text-xs uppercase font-bold">
                    Custom Paragraph
                  </Chip>
                </div>
                <p className="text-muted text-sm leading-relaxed">
                  Paste any English article, essay, or speech to train your typing muscle memory on your own materials.
                  {activeTitle !== "Custom Paragraph" && (
                    <span className="text-primary font-bold ml-1">
                      (Selected: {activeTitle})
                    </span>
                  )}
                </p>
              </div>

              {/* Unified Category Filter & Library */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-2 border-b border-border/80 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-muted text-xs font-black uppercase tracking-wider">
                    Browse Excerpts Library:
                  </span>
                  {selectedCategory !== "curated" && savedTexts.length > 0 && (
                    <input
                      type="search"
                      value={savedSearchQuery}
                      onChange={(e) => setSavedSearchQuery(e.target.value)}
                      placeholder="Search saved..."
                      className="border-border bg-background text-foreground placeholder:text-muted/60 focus:border-primary rounded-xl border px-2.5 py-1 text-xs font-bold focus:outline-none sm:w-48"
                    />
                  )}
                </div>

                {/* Single unified top category bar (My Saved + all preset & custom categories + All Curated) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("saved")}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${
                      selectedCategory === "saved"
                        ? "border-primary bg-primary/15 text-primary shadow-xs"
                        : "border-border/80 bg-background/60 text-muted hover:border-primary/50 hover:text-foreground"
                    }`}
                  >
                    <BookmarkIcon size={12} />
                    <span>My Saved ({savedTexts.length})</span>
                  </button>

                  {allCategories.map((cat) => {
                    const count = savedTexts.filter(
                      (t) => normalizeSavedCategory(t.category) === cat.id,
                    ).length;
                    const isActive = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${
                          isActive
                            ? "border-primary bg-primary/15 text-primary shadow-xs"
                            : "border-border/80 bg-background/60 text-muted hover:border-primary/50 hover:text-foreground"
                        }`}
                      >
                        <span>{cat.label}</span>
                        {count > 0 && (
                          <span className="opacity-75">({count})</span>
                        )}
                        {!cat.isPreset && (
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => handleDeleteCustomCategory(cat.id, e)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleDeleteCustomCategory(
                                  cat.id,
                                  e as unknown as React.MouseEvent,
                                );
                              }
                            }}
                            className="ml-0.5 rounded-full p-0.5 hover:bg-danger/20 hover:text-danger-fg"
                            title={`Delete "${cat.label}" category`}
                          >
                            <XIcon size={10} />
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setSelectedCategory("curated")}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${
                      selectedCategory === "curated"
                        ? "border-primary bg-primary/15 text-primary shadow-xs"
                        : "border-border/80 bg-background/60 text-muted hover:border-primary/50 hover:text-foreground"
                    }`}
                  >
                    <span>All Curated</span>
                  </button>
                </div>

                {/* Library Content */}
                <div className="flex flex-col gap-3">
                  {/* Saved Excerpts Grid */}
                  {selectedCategory !== "curated" && (
                    savedTexts.length === 0 && selectedCategory === "saved" ? (
                      <div className="border-border/80 bg-background/50 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center">
                        <BookmarkIcon size={24} className="text-muted mb-2" />
                        <p className="text-foreground text-sm font-bold">
                          No saved excerpts yet
                        </p>
                        <p className="text-muted text-xs max-w-sm mt-1">
                          Paste your interview stories, prayers, or notes below, pick a category, and click &ldquo;Save to Library&rdquo;.
                        </p>
                      </div>
                    ) : filteredSavedTexts.length === 0 ? (
                      matchingCuratedPresets.length === 0 && (
                        <div className="border-border/80 bg-background/50 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center">
                          <p className="text-foreground text-xs font-bold">
                            {savedSearchQuery.trim()
                              ? "No saved excerpts match this search"
                              : "No saved excerpts in this category yet"}
                          </p>
                          {savedSearchQuery.trim() && (
                            <button
                              type="button"
                              onClick={() => setSavedSearchQuery("")}
                              className="text-primary mt-1 text-xs font-bold underline underline-offset-2"
                            >
                              Clear search
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 max-h-60 overflow-y-auto pr-1">
                        {filteredSavedTexts.map((saved) => {
                          const isSelected = editingSavedId === saved.id;
                          const catLabel = getCategoryLabel(
                            saved.category,
                            allCategories,
                          );
                          return (
                            <div
                              key={saved.id}
                              onClick={() => handleSelectSavedText(saved)}
                              className={`group relative flex flex-col justify-between gap-2 rounded-2xl border-2 p-3 text-left transition-all cursor-pointer ${
                                isSelected
                                  ? "border-primary bg-primary/10 shadow-sm"
                                  : "border-border/80 bg-background/60 hover:border-primary/60 hover:bg-card"
                              }`}
                            >
                              <div className="flex flex-col gap-1 pr-12">
                                <span className="text-foreground text-xs font-black line-clamp-1">
                                  {saved.title}
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="border-border/80 bg-card text-muted inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold">
                                    <TagIcon size={9} />
                                    {catLabel}
                                  </span>
                                  <span className="text-muted text-[10px] font-bold">
                                    {saved.wordCount}w
                                  </span>
                                </div>
                              </div>
                              <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectSavedText(saved);
                                    titleInputRef.current?.focus();
                                    titleInputRef.current?.scrollIntoView({
                                      behavior: "smooth",
                                      block: "center",
                                    });
                                  }}
                                  className="text-muted hover:text-primary flex size-6 items-center justify-center rounded-lg hover:bg-primary/10 transition-colors"
                                  title="Edit saved excerpt"
                                >
                                  <PencilIcon size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSavedText(saved.id, e)}
                                  className="text-muted hover:text-danger-fg flex size-6 items-center justify-center rounded-lg hover:bg-danger/10 transition-colors"
                                  title="Delete saved excerpt"
                                >
                                  <TrashIcon size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  )}

                  {/* Curated Presets Grid (when viewing All Curated or a category with curated samples) */}
                  {matchingCuratedPresets.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {selectedCategory !== "curated" && filteredSavedTexts.length > 0 && (
                        <span className="text-muted text-[10px] font-black uppercase tracking-wider">
                          Curated Samples
                        </span>
                      )}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 max-h-56 overflow-y-auto pr-1">
                        {matchingCuratedPresets.map((preset) => {
                          const isSelected = selectedPresetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleSelectPreset(preset)}
                              className={`flex flex-col gap-1 rounded-2xl border-2 p-3 text-left transition-all ${
                                isSelected
                                  ? "border-primary bg-primary/10 shadow-sm"
                                  : "border-border/80 bg-background/60 hover:border-primary/60 hover:bg-card"
                              }`}
                            >
                              <span className="text-foreground text-xs font-black line-clamp-1">
                                {preset.title}
                              </span>
                              <span className="text-muted text-[10px] font-bold line-clamp-1">
                                {preset.source}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Textarea Input & Title */}
              <div className="flex flex-col gap-2.5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-muted text-xs font-black uppercase tracking-wider">
                      {editingSavedId
                        ? "Editing Saved Excerpt:"
                        : "Or Paste & Save Your Own Paragraph:"}
                    </span>
                    {editingSavedId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="text-muted hover:text-foreground text-xs font-bold underline underline-offset-2"
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                  {saveToast && (
                    <span className="text-success-fg flex items-center gap-1 text-xs font-bold animate-pulse">
                      <CheckIcon size={14} />
                      {saveToast}
                    </span>
                  )}
                </div>

                <input
                  ref={titleInputRef}
                  type="text"
                  value={inputTitle}
                  onChange={(e) => {
                    setInputTitle(e.target.value);
                    setActiveTitle(e.target.value || "Custom Paragraph");
                  }}
                  placeholder="Give your excerpt a title (e.g. STAR Leadership Story, Morning Prayer)..."
                  className="border-border bg-background text-foreground placeholder:text-muted/60 focus:border-primary focus:ring-primary/20 w-full rounded-xl border-2 px-3.5 py-2 text-xs font-bold focus:outline-none focus:ring-2 transition-all"
                />

                {/* Category Selector & Add Custom Category */}
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted mr-1 flex items-center gap-1 text-[11px] font-black uppercase tracking-wider">
                      <TagIcon size={12} />
                      Category:
                    </span>
                    {allCategories.map((cat) => {
                      const isActive = inputCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setInputCategory(cat.id)}
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold transition-all ${
                            isActive
                              ? "border-primary bg-primary/15 text-primary shadow-xs"
                              : "border-border/80 bg-background/60 text-muted hover:border-primary/50 hover:text-foreground"
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddCategory((prev) => !prev);
                        setCategoryError(null);
                      }}
                      className="border-border/80 bg-card hover:border-primary/60 text-foreground flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs font-bold transition-all"
                    >
                      <PlusIcon size={12} />
                      <span>New Category</span>
                    </button>
                  </div>

                  {showAddCategory && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => {
                            setNewCategoryName(e.target.value);
                            setCategoryError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCategory();
                            }
                          }}
                          placeholder="Category name (e.g. Affirmations, Tech Pitch)..."
                          maxLength={32}
                          className="border-border bg-background text-foreground placeholder:text-muted/60 focus:border-primary flex-1 rounded-xl border-2 px-3 py-1.5 text-xs font-bold focus:outline-none sm:max-w-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddCategory}
                        >
                          Add
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setShowAddCategory(false);
                            setNewCategoryName("");
                            setCategoryError(null);
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                      {categoryError && (
                        <span className="text-danger-fg text-xs font-bold">
                          {categoryError}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <label htmlFor="custom-text-input" className="sr-only">
                  Paste English text here
                </label>
                <textarea
                  id="custom-text-input"
                  rows={6}
                  value={inputText}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text");
                    if (pasted && /[\u2022\u25E6\u2023\u2043\u2219\u25CF]/.test(pasted)) {
                      e.preventDefault();
                      const cleaned = pasted.replace(/[\u2022\u25E6\u2023\u2043\u2219\u25CF]/g, "-");
                      const target = e.currentTarget;
                      const start = target.selectionStart;
                      const end = target.selectionEnd;
                      const current = target.value;
                      const nextVal = current.substring(0, start) + cleaned + current.substring(end);
                      if (!editingSavedId) {
                        setSelectedPresetId(null);
                      }
                      if (!inputTitle) {
                        setActiveTitle("Custom Paragraph");
                      }
                      setInputText(nextVal);
                      setTimeout(() => {
                        target.selectionStart = target.selectionEnd = start + cleaned.length;
                      }, 0);
                    }
                  }}
                  onChange={(e) => {
                    if (!editingSavedId) {
                      setSelectedPresetId(null);
                    }
                    if (!inputTitle) {
                      setActiveTitle("Custom Paragraph");
                    }
                    const val = e.target.value.replace(/[\u2022\u25E6\u2023\u2043\u2219\u25CF]/g, "-");
                    setInputText(val);
                  }}
                  placeholder="Paste your English paragraph, interview story, prayer, or notes here..."
                  className="border-border focus:border-primary/80 focus:ring-primary/20 w-full rounded-2xl border-2 bg-background p-4 font-mono text-sm leading-relaxed text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-4 transition-all"
                />

                {/* Stats Bar & Options */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-muted">
                  <div className="flex items-center gap-4">
                    <span>{textStats.wordCount} words</span>
                    <span>•</span>
                    <span>{textStats.charCount} characters</span>
                    {textStats.wordCount > 0 && (
                      <>
                        <span>•</span>
                        <span>~{textStats.estimatedSeconds}s typing time</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-muted hover:text-foreground">
                      <input
                        type="checkbox"
                        checked={paragraphLoopMode}
                        onChange={(e) => setParagraphLoopMode(e.target.checked)}
                        className="accent-primary size-4 rounded"
                      />
                      <span className="flex items-center gap-1">
                        <RepeatIcon size={13} className={paragraphLoopMode ? "text-primary" : ""} />
                        <span>
                          Paragraph Loop Mode
                          {detectedParagraphs.length > 0
                            ? ` (${detectedParagraphs.length} ${detectedParagraphs.length === 1 ? "paragraph" : "paragraphs"})`
                            : ""}
                        </span>
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none text-muted hover:text-foreground">
                      <input
                        type="checkbox"
                        checked={autoClean}
                        onChange={(e) => setAutoClean(e.target.checked)}
                        className="accent-primary size-4 rounded"
                      />
                      <span>Auto-clean quotes, bullets (• → -) & paragraphs</span>
                    </label>

                    {inputText && (
                      <button
                        type="button"
                        onClick={handleSpeakText}
                        className="border-border bg-card hover:bg-card-hover flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold text-foreground transition-colors"
                        title="Listen to text"
                      >
                        <SpeakerIcon size={14} className={isSpeaking ? "text-primary animate-pulse" : ""} />
                        <span>{isSpeaking ? "Speaking..." : "Listen"}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div>
                  {inputText && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      onClick={handleCancelEdit}
                    >
                      Clear Text
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {editingSavedId ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        disabled={!hasEnoughWords}
                        onClick={() => handleSaveToLibrary(false)}
                        title="Update this saved excerpt"
                        className="flex items-center gap-1.5"
                      >
                        <CheckIcon size={15} />
                        <span>Save Changes</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        disabled={!hasEnoughWords}
                        onClick={() => handleSaveToLibrary(true)}
                        title="Save as a separate new excerpt"
                        className="flex items-center gap-1.5"
                      >
                        <BookmarkIcon size={15} />
                        <span>Save as New</span>
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={!hasEnoughWords}
                      onClick={() => handleSaveToLibrary(false)}
                      title="Save this paragraph to My Saved Excerpts"
                      className="flex items-center gap-1.5"
                    >
                      <BookmarkIcon size={15} />
                      <span>Save to Library</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="lg"
                    disabled={!hasEnoughWords}
                    onClick={handleStartTyping}
                    className="w-full sm:w-auto"
                  >
                    Start Typing {textStats.wordCount > 0 ? `(${textStats.wordCount} words)` : ""}
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* STEP 2: ACTIVE TYPING ARENA */}
        {step === "typing" && (
          <div className="flex w-full flex-col gap-6">
            {/* Paragraph Loop Mode Banner & Repetition Counter */}
            {paragraphLoopMode && loopParagraphs.length > 0 && (
              <div className="border-primary/40 bg-primary/5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 px-5 py-3.5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="bg-primary/15 text-primary flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black">
                    <RepeatIcon size={13} />
                    <span>
                      Paragraph {currentParagraphIndex + 1} of {loopParagraphs.length}
                    </span>
                  </span>

                  {showRepeatCounter && (
                    <span className="border-border/80 bg-card text-foreground rounded-full border px-3 py-1 text-xs font-black">
                      Excerpt Repeated: {globalRepeatCount}x
                    </span>
                  )}

                  {lastRepFeedback && (
                    <span className="text-success-fg bg-success/10 rounded-full px-2.5 py-0.5 text-xs font-bold">
                      Done! {lastRepFeedback.netWpm} WPM • {lastRepFeedback.accuracy}%
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {loopParagraphs.length > 1 && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={currentParagraphIndex === 0}
                        onClick={() => handleSwitchParagraph(currentParagraphIndex - 1)}
                      >
                        ← Prev
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={currentParagraphIndex >= loopParagraphs.length - 1}
                        onClick={() => handleSwitchParagraph(currentParagraphIndex + 1)}
                      >
                        Next Paragraph →
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleFinishLoopSession}
                  >
                    {loopReps.length > 0 ? "Finish Session" : "Exit Loop"}
                  </Button>
                </div>
              </div>
            )}

            {/* Live Metrics Header Card */}
            <div className="border-border bg-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 px-6 py-4 shadow-sm">
              <div className="flex items-center gap-6">
                <div className="flex flex-col">
                  <span className="text-muted text-[10px] font-black uppercase tracking-wider">
                    Speed
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-foreground text-2xl font-black">{liveWpm}</span>
                    <span className="text-muted text-xs font-bold">WPM</span>
                  </div>
                </div>

                <div className="border-border h-8 w-[1px] border-r" />

                <div className="flex flex-col">
                  <span className="text-muted text-[10px] font-black uppercase tracking-wider">
                    Mistakes
                  </span>
                  <span className="text-foreground text-2xl font-black">
                    {mistakeCount}
                  </span>
                </div>

                <div className="border-border h-8 w-[1px] border-r" />

                <div className="flex flex-col">
                  <span className="text-muted text-[10px] font-black uppercase tracking-wider">
                    Progress
                  </span>
                  <span className="text-foreground text-2xl font-black">
                    {Math.round(
                      (Math.min(typedText.length, targetText.length) /
                        Math.max(1, targetText.length)) *
                        100,
                    )}
                    %
                  </span>
                </div>

                {showRepeatCounter && (
                  <>
                    <div className="border-border h-8 w-[1px] border-r" />

                    <div className="flex flex-col">
                      <span className="text-muted text-[10px] font-black uppercase tracking-wider">
                        Repeated
                      </span>
                      <span className="text-primary text-2xl font-black">
                        {globalRepeatCount}x
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant={dictationMode ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => {
                    const next = !dictationMode;
                    setDictationMode(next);
                    if (next) {
                      speakWordAt(targetText, typedText.length);
                    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                  }}
                  title="Word-by-word dictation mode (speaks next word as you type)"
                  className={`flex items-center gap-1.5 ${
                    dictationMode ? "border-primary/60 text-primary" : ""
                  }`}
                >
                  <SpeakerIcon size={15} className={dictationMode ? "text-primary" : ""} />
                  <span>{dictationMode ? "Dictation: On" : "Dictation"}</span>
                </Button>

                {dictationMode && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => speakWordAt(targetText, typedText.length)}
                    title="Replay current word (Ctrl + Space)"
                    className="text-xs"
                  >
                    Replay
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleSpeakText}
                  title="Listen to full text"
                  className="flex items-center gap-1.5"
                >
                  <SpeakerIcon size={16} className={isSpeaking ? "text-primary animate-pulse" : ""} />
                  <span>{isSpeaking ? "Pause" : "Listen"}</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRestart}
                  title="Restart test"
                >
                  <RefreshIcon size={16} />
                </Button>
              </div>
            </div>

            {/* Transcription Typing Area */}
            <SentenceTypingArea
              targetText={targetText}
              typedText={typedText}
              onChange={handleTypingChange}
              onMistake={handleMistake}
            />

            {/* Tab + Enter quick restart hint banner */}
            {tabRestartHint && (
              <div className="border-primary/50 bg-primary/10 text-primary flex items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-xs font-bold animate-pulse shadow-md">
                <span className="flex items-center gap-1.5">
                  <RefreshIcon size={14} />
                  <span>Restart paragraph?</span>
                </span>
                <span className="border-primary/60 bg-primary/20 text-foreground rounded px-2 py-0.5 font-mono text-xs font-black">
                  Press Enter ↵
                </span>
              </div>
            )}

            {/* Quick helper footer */}
            <div className="flex items-center justify-between text-xs font-bold text-muted px-2">
              <span className="flex items-center gap-1.5">
                <span>Spacebar advances words.</span>
                <span className="border-border/80 bg-card rounded px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                  Tab + Enter
                </span>
                <span>restarts.</span>
              </span>
              <button
                type="button"
                onClick={() => setStep("setup")}
                className="hover:text-foreground underline underline-offset-4"
              >
                Change Text
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: SUMMARY SCREEN */}
        {step === "summary" && scoreResult && finalWpm && (
          <div className="flex w-full flex-col gap-6">
            <Card className="flex flex-col items-center gap-6 p-6 text-center sm:p-10">
              <div className="flex flex-col items-center gap-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="border-primary/40 bg-primary/10 text-primary rounded-full border px-3 py-0.5 text-xs font-black uppercase tracking-wider">
                    Transcription Complete
                  </span>
                  {showRepeatCounter && (
                    <span className="border-border/80 bg-background/80 text-foreground rounded-full border px-3 py-0.5 text-xs font-black">
                      Total Repeats: {globalRepeatCount}x
                    </span>
                  )}
                </div>
                <h2 className="text-foreground text-2xl font-black sm:text-3xl">
                  Splendid Typing Session!
                </h2>
                <p className="text-muted text-sm max-w-md">
                  {paragraphLoopMode && loopReps.length > 0 ? (
                    <>
                      You completed{" "}
                      <strong className="text-foreground">
                        {loopReps.length} {loopReps.length === 1 ? "repetition" : "repetitions"}
                      </strong>{" "}
                      across{" "}
                      <strong className="text-foreground">
                        {loopParagraphs.length} {loopParagraphs.length === 1 ? "paragraph" : "paragraphs"}
                      </strong>{" "}
                      ({aggregateLoopSession(loopReps).totalWords} total words).
                    </>
                  ) : (
                    <>
                      You successfully transcribed{" "}
                      <strong className="text-foreground">{textStats.wordCount} words</strong>{" "}
                      with high precision and speed.
                    </>
                  )}
                </p>
                {paragraphLoopMode && loopParagraphs.length > 1 && loopReps.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                    {loopParagraphs.map((_, idx) => {
                      const count = loopReps.filter((r) => r.paragraphIndex === idx).length;
                      return (
                        <span
                          key={idx}
                          className="border-border/80 bg-background/80 text-muted rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                        >
                          P{idx + 1}: {count}x
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Stats Highlights Grid */}
              <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="border-border/80 bg-background/80 flex flex-col items-center justify-center rounded-2xl border p-4">
                  <span className="text-muted text-xs font-black uppercase">Net Speed</span>
                  <span className="text-primary text-3xl font-black mt-1">
                    {finalWpm.netWpm}
                  </span>
                  <span className="text-muted text-[10px] font-bold">WPM</span>
                </div>

                <div className="border-border/80 bg-background/80 flex flex-col items-center justify-center rounded-2xl border p-4">
                  <span className="text-muted text-xs font-black uppercase">Accuracy</span>
                  <span className="text-foreground text-3xl font-black mt-1">
                    {finalWpm.accuracy}%
                  </span>
                  <span className="text-muted text-[10px] font-bold">
                    {mistakeCount} {mistakeCount === 1 ? "error" : "errors"}
                  </span>
                </div>

                <div className="border-border/80 bg-background/80 flex flex-col items-center justify-center rounded-2xl border p-4">
                  <span className="text-muted text-xs font-black uppercase">Time</span>
                  <span className="text-foreground text-3xl font-black mt-1">
                    {elapsedSeconds}s
                  </span>
                  <span className="text-muted text-[10px] font-bold">elapsed</span>
                </div>

                <div className="border-primary/60 bg-primary/10 flex flex-col items-center justify-center rounded-2xl border p-4 shadow-sm">
                  <span className="text-primary text-xs font-black uppercase">XP Earned</span>
                  <span className="text-primary text-3xl font-black mt-1">
                    +{scoreResult.totalPoints}
                  </span>
                  <span className="text-primary/80 text-[10px] font-bold">
                    {scoreResult.streakMultiplier > 1 ? `${scoreResult.streakMultiplier}x Boost` : "Points"}
                  </span>
                </div>
              </div>

              {/* XP Breakdown Card */}
              <div className="border-border bg-card w-full rounded-2xl border p-4 text-left">
                <span className="text-muted text-xs font-black uppercase tracking-wider block mb-2">
                  XP Rewards Breakdown
                </span>
                <div className="flex flex-col gap-1.5 text-xs font-bold text-muted">
                  <div className="flex justify-between">
                    <span>
                      Base XP (
                      {paragraphLoopMode && loopReps.length > 0
                        ? aggregateLoopSession(loopReps).totalWords
                        : textStats.wordCount}{" "}
                      words):
                    </span>
                    <span className="text-foreground">+{scoreResult.basePoints} XP</span>
                  </div>
                  {scoreResult.accuracyBonus > 0 && (
                    <div className="flex justify-between">
                      <span>High Accuracy Bonus ({finalWpm.accuracy}%):</span>
                      <span className="text-success-fg">+{scoreResult.accuracyBonus} XP</span>
                    </div>
                  )}
                  {scoreResult.speedBonus > 0 && (
                    <div className="flex justify-between">
                      <span>Speed Demon Bonus ({finalWpm.netWpm} WPM):</span>
                      <span className="text-accent">+{scoreResult.speedBonus} XP</span>
                    </div>
                  )}
                  {scoreResult.streakMultiplier > 1 && (
                    <div className="flex justify-between border-t border-border pt-1">
                      <span>Streak Multiplier:</span>
                      <span className="text-primary">{scoreResult.streakMultiplier}x</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Message */}
              {isSaving && (
                <span className="text-muted text-xs animate-pulse font-bold">
                  Saving your score and protecting your streak...
                </span>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
                <Button
                  type="button"
                  data-type-again="true"
                  variant={tabRestartHint ? "primary" : "secondary"}
                  size="lg"
                  onClick={handleRestart}
                  className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 transition-all ${
                    tabRestartHint ? "ring-4 ring-primary/40 scale-105" : ""
                  }`}
                  title="Restart test (Tab + Enter)"
                >
                  <span>Type Again</span>
                  <span className="border-border/80 bg-background/80 text-muted rounded px-1.5 py-0.5 text-[10px] font-mono font-bold tracking-tight">
                    Tab + Enter
                  </span>
                </Button>

                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    handleCancelEdit();
                    setStep("setup");
                  }}
                  className="flex-1 sm:flex-initial"
                >
                  Browse / Paste Text
                </Button>

                <ButtonLink
                  href="/practice"
                  variant="ghost"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  Practice Hub
                </ButtonLink>
              </div>

              {tabRestartHint && (
                <div className="text-primary text-xs font-black animate-pulse">
                  Press Enter ↵ to restart immediately!
                </div>
              )}
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
