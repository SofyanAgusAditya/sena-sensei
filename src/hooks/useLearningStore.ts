import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUNPO_LIST, KANJI_LIST, VOCAB_LIST } from '../data/chapters';
import {
  clearKanaStats,
  loadKanaStats,
  sanitizeKanaStats,
  saveKanaStats,
} from '../data/kana';
import {
  calculateNextSrsState,
  clearSrsState,
  enrollChapterItems,
  enrollMultipleItems,
  enrollSingleItem,
  isNewSrsCard,
  loadSrsState,
  makeSrsKey,
  recordMistakeInSrs,
  recordQuizSuccessInSrs,
  removeSrsItem,
  sanitizeSrsMap,
  saveSrsState,
  setSrsItemSuspended,
  type SrsRateOptions,
} from '../services/srsService';
import type {
  ActivityCategory,
  BunpoItem,
  ConjugationStatsMap,
  CustomLearningData,
  KanaStatsMap,
  KanjiItem,
  LearningDataPool,
  SrsItemType,
  SrsRating,
  SrsStoreMap,
  UserProgress,
  VocabItem,
} from '../types/learning';
import {
  clearConjugationStats,
  loadConjugationStats,
  sanitizeConjugationStats,
  saveConjugationStats,
} from '../utils/conjugation';
import {
  clearCustomData,
  createEmptyCustomData,
  loadCustomData,
  sanitizeCustomData,
  saveCustomData,
} from '../utils/customDataStorage';
import { setPreferredJapaneseVoiceURI } from '../utils/speech';
import {
  createDefaultProgress,
  getLocalDateString,
  getPreviousDateString,
  loadProgress,
  recordDailyActivityEntry,
  saveProgress,
  validateAndParseBackup,
  type DailyActivityDelta,
} from '../utils/storage';

const RATING_XP: Record<SrsRating, number> = {
  again: 1,
  hard: 3,
  good: 5,
  easy: 8,
};

const MAX_ACTIVITY_GAP_MS = 10 * 60 * 1000;
const NEW_SESSION_CREDIT_MINUTES = 0.5;
const MIN_GAP_CREDIT_MINUTES = 0.05;

function makeCustomId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function removeItemReferencesFromProgress(
  prev: UserProgress,
  itemId: string,
): UserProgress {
  const hasBookmark = prev.bookmarkedVocabIds.includes(itemId);
  const hasReviewed = Object.prototype.hasOwnProperty.call(
    prev.reviewedItems,
    itemId,
  );
  if (!hasBookmark && !hasReviewed) {
    return prev;
  }

  const nextReviewedItems = hasReviewed
    ? (() => {
        const copy = { ...prev.reviewedItems };
        delete copy[itemId];
        return copy;
      })()
    : prev.reviewedItems;

  return {
    ...prev,
    ...(hasBookmark
      ? {
          bookmarkedVocabIds: prev.bookmarkedVocabIds.filter(
            (id) => id !== itemId,
          ),
        }
      : {}),
    reviewedItems: nextReviewedItems,
  };
}

function applyActivityToProgress(
  prev: UserProgress,
  delta?: DailyActivityDelta,
): UserProgress {
  const today = getLocalDateString();
  const alreadyActiveToday = prev.lastActiveDate === today && prev.streak > 0;
  const yesterday = getPreviousDateString(today);
  const nextStreak = alreadyActiveToday
    ? prev.streak
    : prev.lastActiveDate === yesterday
      ? prev.streak + 1
      : 1;
  const nextLastActiveDate = alreadyActiveToday ? prev.lastActiveDate : today;
  const nextLongestStreak = Math.max(prev.longestStreak, nextStreak);
  const nextDailyActivity = delta
    ? recordDailyActivityEntry(prev.dailyActivity, delta, today)
    : prev.dailyActivity;

  if (
    alreadyActiveToday &&
    !delta &&
    nextLongestStreak === prev.longestStreak
  ) {
    return prev;
  }

  return {
    ...prev,
    streak: nextStreak,
    longestStreak: nextLongestStreak,
    lastActiveDate: nextLastActiveDate,
    dailyActivity: nextDailyActivity,
  };
}

export function useLearningStore() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [srsMap, setSrsMap] = useState<SrsStoreMap>(() => loadSrsState());
  const [customData, setCustomData] = useState<CustomLearningData>(() =>
    loadCustomData(),
  );

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveSrsState(srsMap);
  }, [srsMap]);

  useEffect(() => {
    saveCustomData(customData);
  }, [customData]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', progress.darkMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        progress.darkMode ? '#0F172A' : '#00BFA6',
      );
    }
  }, [progress.darkMode]);

  useEffect(() => {
    setPreferredJapaneseVoiceURI(progress.preferredVoiceURI);
  }, [progress.preferredVoiceURI]);

  const lastActivityAtRef = useRef<number | null>(null);

  const consumeStudyMinutesDelta = useCallback((): number => {
    const now = Date.now();
    const prev = lastActivityAtRef.current;
    lastActivityAtRef.current = now;
    if (prev === null) return NEW_SESSION_CREDIT_MINUTES;
    const diffMs = now - prev;
    if (diffMs < 0 || diffMs > MAX_ACTIVITY_GAP_MS) {
      return NEW_SESSION_CREDIT_MINUTES;
    }
    return Math.max(MIN_GAP_CREDIT_MINUTES, Math.min(10, diffMs / 60_000));
  }, []);

  const dataPool = useMemo<LearningDataPool>(
    () => ({
      vocab: [...VOCAB_LIST, ...customData.vocab],
      kanji: [...KANJI_LIST, ...customData.kanji],
      bunpo: [...BUNPO_LIST, ...customData.bunpo],
    }),
    [customData],
  );

  const registerActivity = useCallback(() => {
    const studyMinutesDelta = consumeStudyMinutesDelta();
    setProgress((prev) =>
      applyActivityToProgress(prev, { studyMinutesDelta }),
    );
  }, [consumeStudyMinutesDelta]);

  const toggleChapterComplete = useCallback(
    (chapter: number) => {
      const alreadyCompleted = progress.completedChapters.includes(chapter);
      const studyMinutesDelta = !alreadyCompleted
        ? consumeStudyMinutesDelta()
        : 0;

      setProgress((prev) => {
        const exists = prev.completedChapters.includes(chapter);
        const completedChapters = exists
          ? prev.completedChapters.filter((c) => c !== chapter)
          : [...prev.completedChapters, chapter].sort((a, b) => a - b);

        const xpDelta = exists ? -25 : 25;
        const nextBase: UserProgress = {
          ...prev,
          completedChapters,
          xp: Math.max(0, prev.xp + xpDelta),
        };
        return !exists
          ? applyActivityToProgress(nextBase, { studyMinutesDelta })
          : nextBase;
      });

      if (!alreadyCompleted) {
        setSrsMap((prev) => enrollChapterItems(prev, chapter, dataPool));
      }
    },
    [consumeStudyMinutesDelta, dataPool, progress.completedChapters],
  );

  const markChoukaiComplete = useCallback(
    (id: string) => {
      const studyMinutesDelta = consumeStudyMinutesDelta();
      setProgress((prev) => {
        if (prev.completedChoukaiIds.includes(id)) return prev;
        return applyActivityToProgress(
          {
            ...prev,
            completedChoukaiIds: [...prev.completedChoukaiIds, id],
            xp: prev.xp + 15,
          },
          { studyMinutesDelta },
        );
      });
    },
    [consumeStudyMinutesDelta],
  );

  const markDokkaiComplete = useCallback(
    (id: string) => {
      const studyMinutesDelta = consumeStudyMinutesDelta();
      setProgress((prev) => {
        if (prev.completedDokkaiIds.includes(id)) return prev;
        return applyActivityToProgress(
          {
            ...prev,
            completedDokkaiIds: [...prev.completedDokkaiIds, id],
            xp: prev.xp + 20,
          },
          { studyMinutesDelta },
        );
      });
    },
    [consumeStudyMinutesDelta],
  );

  const rateSrsCard = useCallback(
    (
      itemId: string,
      itemType: SrsItemType,
      rating: SrsRating,
      options?: SrsRateOptions,
    ) => {
      if (options?.isRequeued) {
        return;
      }
      const key = makeSrsKey(itemType, itemId);
      const existing = srsMap[key];
      const wasNewCard = !existing || isNewSrsCard(existing);
      const today = getLocalDateString();
      const studyMinutesDelta = consumeStudyMinutesDelta();

      setSrsMap((prev) => {
        const nextState = calculateNextSrsState(
          prev[key],
          itemId,
          itemType,
          rating,
        );
        return {
          ...prev,
          [key]: nextState,
        };
      });

      setProgress((prev) => {
        const currentTodayCount =
          prev.newCardsTodayDate === today ? prev.newCardsTodayCount : 0;
        const nextBase: UserProgress = {
          ...prev,
          xp: prev.xp + RATING_XP[rating],
          ...(wasNewCard
            ? {
                newCardsTodayCount: currentTodayCount + 1,
                newCardsTodayDate: today,
              }
            : {}),
          reviewedItems: {
            ...prev.reviewedItems,
            [itemId]: {
              lastReviewed: today,
              count: (prev.reviewedItems[itemId]?.count ?? 0) + 1,
              needsReview: rating === 'again',
            },
          },
        };
        return applyActivityToProgress(nextBase, {
          cardsReviewed: 1,
          category: itemType,
          categoryCorrect: rating !== 'again',
          studyMinutesDelta,
        });
      });
    },
    [consumeStudyMinutesDelta, srsMap],
  );

  const enrollSrsItem = useCallback(
    (itemId: string, itemType: SrsItemType) => {
      setSrsMap((prev) => enrollSingleItem(prev, itemId, itemType));
    },
    [],
  );

  const enrollSrsItems = useCallback(
    (itemIds: string[], itemType: SrsItemType) => {
      if (itemIds.length === 0) return;
      setSrsMap((prev) => enrollMultipleItems(prev, itemIds, itemType));
    },
    [],
  );

  const suspendSrsCard = useCallback(
    (itemId: string, itemType: SrsItemType) => {
      setSrsMap((prev) => setSrsItemSuspended(prev, itemId, itemType, true));
    },
    [],
  );

  const unsuspendSrsCard = useCallback(
    (itemId: string, itemType: SrsItemType) => {
      setSrsMap((prev) => setSrsItemSuspended(prev, itemId, itemType, false));
    },
    [],
  );

  const removeSrsCard = useCallback(
    (itemId: string, itemType: SrsItemType) => {
      setSrsMap((prev) => removeSrsItem(prev, itemId, itemType));
    },
    [],
  );

  const recordQuizOutcome = useCallback(
    (
      itemId: string,
      itemType: SrsItemType,
      isCorrect: boolean,
      xpEarned: number,
    ) => {
      const studyMinutesDelta = consumeStudyMinutesDelta();
      if (isCorrect) {
        setSrsMap((prev) => recordQuizSuccessInSrs(prev, itemId, itemType));
      } else {
        setSrsMap((prev) => recordMistakeInSrs(prev, itemId, itemType));
      }
      setProgress((prev) =>
        applyActivityToProgress(
          xpEarned > 0 ? { ...prev, xp: prev.xp + xpEarned } : prev,
          {
            quizAnswered: 1,
            quizCorrect: isCorrect ? 1 : 0,
            category: itemType,
            categoryCorrect: isCorrect,
            studyMinutesDelta,
          },
        ),
      );
    },
    [consumeStudyMinutesDelta],
  );

  const recordPracticeAnswer = useCallback(
    (category: ActivityCategory, isCorrect: boolean, xpEarned = 0) => {
      const studyMinutesDelta = consumeStudyMinutesDelta();
      setProgress((prev) =>
        applyActivityToProgress(
          xpEarned > 0 ? { ...prev, xp: prev.xp + xpEarned } : prev,
          {
            quizAnswered: 1,
            quizCorrect: isCorrect ? 1 : 0,
            category,
            categoryCorrect: isCorrect,
            studyMinutesDelta,
          },
        ),
      );
    },
    [consumeStudyMinutesDelta],
  );

  const awardPracticeXp = useCallback(
    (xpEarned: number) => {
      const studyMinutesDelta = consumeStudyMinutesDelta();
      setProgress((prev) =>
        applyActivityToProgress(
          xpEarned > 0 ? { ...prev, xp: prev.xp + xpEarned } : prev,
          { studyMinutesDelta },
        ),
      );
    },
    [consumeStudyMinutesDelta],
  );

  const recordReview = useCallback(
    (itemId: string, remembered: boolean) => {
      const studyMinutesDelta = consumeStudyMinutesDelta();
      setProgress((prev) => {
        const existing = prev.reviewedItems[itemId];
        const count = (existing?.count ?? 0) + 1;
        return applyActivityToProgress(
          {
            ...prev,
            xp: prev.xp + (remembered ? 5 : 2),
            reviewedItems: {
              ...prev.reviewedItems,
              [itemId]: {
                lastReviewed: getLocalDateString(),
                count,
                needsReview: !remembered,
              },
            },
          },
          { cardsReviewed: 1, studyMinutesDelta },
        );
      });
    },
    [consumeStudyMinutesDelta],
  );

  const toggleBookmarkVocab = useCallback((vocabId: string) => {
    setProgress((prev) => {
      const exists = prev.bookmarkedVocabIds.includes(vocabId);
      const bookmarkedVocabIds = exists
        ? prev.bookmarkedVocabIds.filter((id) => id !== vocabId)
        : [...prev.bookmarkedVocabIds, vocabId];
      return { ...prev, bookmarkedVocabIds };
    });
  }, []);

  // Custom Material CRUD + SRS integration
  const addCustomVocab = useCallback(
    (item: Omit<VocabItem, 'id' | 'isCustom'>) => {
      const id = makeCustomId('vc-custom');
      const created: VocabItem = {
        ...item,
        id,
        furigana: item.furigana.trim() || item.japanese.trim(),
        isCustom: true,
      };
      setCustomData((prev) => ({
        ...prev,
        vocab: [created, ...prev.vocab],
      }));
      setSrsMap((prev) => enrollSingleItem(prev, id, 'vocab'));
    },
    [],
  );

  const deleteCustomVocab = useCallback((id: string) => {
    setCustomData((prev) => ({
      ...prev,
      vocab: prev.vocab.filter((v) => v.id !== id),
    }));
    setSrsMap((prev) => removeSrsItem(prev, id, 'vocab'));
    setProgress((prev) => removeItemReferencesFromProgress(prev, id));
  }, []);

  const addCustomKanji = useCallback(
    (item: Omit<KanjiItem, 'id' | 'isCustom'>) => {
      const id = makeCustomId('kj-custom');
      const created: KanjiItem = {
        ...item,
        id,
        isCustom: true,
      };
      setCustomData((prev) => ({
        ...prev,
        kanji: [created, ...prev.kanji],
      }));
      setSrsMap((prev) => enrollSingleItem(prev, id, 'kanji'));
    },
    [],
  );

  const deleteCustomKanji = useCallback((id: string) => {
    setCustomData((prev) => ({
      ...prev,
      kanji: prev.kanji.filter((k) => k.id !== id),
    }));
    setSrsMap((prev) => removeSrsItem(prev, id, 'kanji'));
    setProgress((prev) => removeItemReferencesFromProgress(prev, id));
  }, []);

  const addCustomBunpo = useCallback(
    (item: Omit<BunpoItem, 'id' | 'isCustom'>) => {
      const id = makeCustomId('bp-custom');
      const created: BunpoItem = {
        ...item,
        id,
        isCustom: true,
      };
      setCustomData((prev) => ({
        ...prev,
        bunpo: [created, ...prev.bunpo],
      }));
      setSrsMap((prev) => enrollSingleItem(prev, id, 'bunpo'));
    },
    [],
  );

  const deleteCustomBunpo = useCallback((id: string) => {
    setCustomData((prev) => ({
      ...prev,
      bunpo: prev.bunpo.filter((b) => b.id !== id),
    }));
    setSrsMap((prev) => removeSrsItem(prev, id, 'bunpo'));
    setProgress((prev) => removeItemReferencesFromProgress(prev, id));
  }, []);

  const setDarkMode = useCallback((darkMode: boolean) => {
    setProgress((prev) => ({ ...prev, darkMode }));
  }, []);

  const setShowFurigana = useCallback((showFurigana: boolean) => {
    setProgress((prev) => ({ ...prev, showFurigana }));
  }, []);

  const setSpeechRate = useCallback((speechRate: number) => {
    setProgress((prev) => ({ ...prev, speechRate }));
  }, []);

  const setPreferredVoiceURI = useCallback((preferredVoiceURI?: string) => {
    const trimmed = preferredVoiceURI?.trim();
    const normalized = trimmed && trimmed.length > 0 ? trimmed : undefined;
    setPreferredJapaneseVoiceURI(normalized);
    setProgress((prev) => {
      if (!normalized) {
        const next = { ...prev };
        delete next.preferredVoiceURI;
        return next;
      }
      return { ...prev, preferredVoiceURI: normalized };
    });
  }, []);

  const setHapticEnabled = useCallback((hapticEnabled: boolean) => {
    setProgress((prev) => ({ ...prev, hapticEnabled }));
  }, []);

  const markBackupCompleted = useCallback(() => {
    const today = getLocalDateString();
    setProgress((prev) => ({ ...prev, lastBackupDate: today }));
  }, []);

  const setDailyNewCardLimit = useCallback(
    (dailyNewCardLimit: number | null) => {
      setProgress((prev) => ({ ...prev, dailyNewCardLimit }));
    },
    [],
  );

  const setMaxReviewPerSession = useCallback(
    (maxReviewPerSession: number | null) => {
      setProgress((prev) => ({ ...prev, maxReviewPerSession }));
    },
    [],
  );

  const setUserName = useCallback((userName: string) => {
    const trimmed = userName.trim();
    setProgress((prev) => ({
      ...prev,
      userName: trimmed.length > 0 ? trimmed.slice(0, 40) : 'Pelajar Nihongo',
    }));
  }, []);

  const setAvatarDataUrl = useCallback((avatarDataUrl?: string) => {
    setProgress((prev) => {
      if (!avatarDataUrl) {
        const next = { ...prev };
        delete next.avatarDataUrl;
        return next;
      }
      return { ...prev, avatarDataUrl };
    });
  }, []);

  const exportBackupJson = useCallback((): string => {
    return JSON.stringify(
      {
        ...progress,
        lastBackupDate: getLocalDateString(),
        srs: srsMap,
        customData,
        kanaStats: loadKanaStats(),
        conjugationStats: loadConjugationStats(),
      },
      null,
      2,
    );
  }, [customData, progress, srsMap]);

  const importBackupJson = useCallback(
    (rawJson: string): { ok: true } | { ok: false; error: string } => {
      const parsed = validateAndParseBackup(rawJson);
      if (!parsed.ok) return parsed;

      const rawObj = parsed.raw;
      const nextSrs: SrsStoreMap =
        'srs' in rawObj &&
        rawObj.srs &&
        typeof rawObj.srs === 'object' &&
        !Array.isArray(rawObj.srs)
          ? sanitizeSrsMap(rawObj.srs)
          : {};

      const nextCustomData: CustomLearningData =
        'customData' in rawObj &&
        rawObj.customData &&
        typeof rawObj.customData === 'object' &&
        !Array.isArray(rawObj.customData)
          ? sanitizeCustomData(rawObj.customData)
          : createEmptyCustomData();

      const nextKanaStats: KanaStatsMap =
        'kanaStats' in rawObj &&
        rawObj.kanaStats &&
        typeof rawObj.kanaStats === 'object' &&
        !Array.isArray(rawObj.kanaStats)
          ? sanitizeKanaStats(rawObj.kanaStats)
          : {};

      const nextConjugationStats: ConjugationStatsMap =
        'conjugationStats' in rawObj &&
        rawObj.conjugationStats &&
        typeof rawObj.conjugationStats === 'object' &&
        !Array.isArray(rawObj.conjugationStats)
          ? sanitizeConjugationStats(rawObj.conjugationStats)
          : {};

      setProgress(parsed.data);
      setSrsMap(nextSrs);
      setCustomData(nextCustomData);

      if (Object.keys(nextKanaStats).length > 0) {
        saveKanaStats(nextKanaStats);
      } else {
        clearKanaStats();
      }

      if (Object.keys(nextConjugationStats).length > 0) {
        saveConjugationStats(nextConjugationStats);
      } else {
        clearConjugationStats();
      }

      return { ok: true };
    },
    [],
  );

  const resetProgress = useCallback(() => {
    const fresh = createDefaultProgress();
    setProgress(fresh);
    setSrsMap({});
    setCustomData(createEmptyCustomData());
    clearSrsState();
    clearCustomData();
    clearKanaStats();
    clearConjugationStats();
  }, []);

  return {
    progress,
    srsMap,
    customData,
    dataPool,
    registerActivity,
    toggleChapterComplete,
    markChoukaiComplete,
    markDokkaiComplete,
    rateSrsCard,
    enrollSrsItem,
    enrollSrsItems,
    suspendSrsCard,
    unsuspendSrsCard,
    removeSrsCard,
    recordQuizOutcome,
    recordPracticeAnswer,
    awardPracticeXp,
    recordReview,
    toggleBookmarkVocab,
    addCustomVocab,
    deleteCustomVocab,
    addCustomKanji,
    deleteCustomKanji,
    addCustomBunpo,
    deleteCustomBunpo,
    setDarkMode,
    setShowFurigana,
    setSpeechRate,
    setPreferredVoiceURI,
    setHapticEnabled,
    markBackupCompleted,
    setDailyNewCardLimit,
    setMaxReviewPerSession,
    setUserName,
    setAvatarDataUrl,
    exportBackupJson,
    importBackupJson,
    resetProgress,
  };
}
