import { useCallback, useEffect, useMemo, useState } from 'react';
import { BUNPO_LIST, KANJI_LIST, VOCAB_LIST } from '../data/chapters';
import {
  calculateNextSrsState,
  clearSrsState,
  enrollChapterItems,
  enrollSingleItem,
  loadSrsState,
  makeSrsKey,
  recordMistakeInSrs,
  recordQuizSuccessInSrs,
  removeSrsItem,
  sanitizeSrsMap,
  saveSrsState,
} from '../services/srsService';
import type {
  BunpoItem,
  CustomLearningData,
  KanjiItem,
  LearningDataPool,
  SrsItemType,
  SrsRating,
  SrsStoreMap,
  UserProgress,
  VocabItem,
} from '../types/learning';
import {
  clearCustomData,
  createEmptyCustomData,
  loadCustomData,
  sanitizeCustomData,
  saveCustomData,
} from '../utils/customDataStorage';
import {
  createDefaultProgress,
  getLocalDateString,
  loadProgress,
  saveProgress,
  validateAndParseBackup,
} from '../utils/storage';

const RATING_XP: Record<SrsRating, number> = {
  again: 1,
  hard: 3,
  good: 5,
  easy: 8,
};

function makeCustomId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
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

  const dataPool = useMemo<LearningDataPool>(
    () => ({
      vocab: [...VOCAB_LIST, ...customData.vocab],
      kanji: [...KANJI_LIST, ...customData.kanji],
      bunpo: [...BUNPO_LIST, ...customData.bunpo],
    }),
    [customData],
  );

  const toggleChapterComplete = useCallback(
    (chapter: number) => {
      const alreadyCompleted = progress.completedChapters.includes(chapter);

      setProgress((prev) => {
        const exists = prev.completedChapters.includes(chapter);
        const completedChapters = exists
          ? prev.completedChapters.filter((c) => c !== chapter)
          : [...prev.completedChapters, chapter].sort((a, b) => a - b);

        const xpDelta = exists ? -25 : 25;
        return {
          ...prev,
          completedChapters,
          xp: Math.max(0, prev.xp + xpDelta),
          lastActiveDate: getLocalDateString(),
        };
      });

      if (!alreadyCompleted) {
        setSrsMap((prev) => enrollChapterItems(prev, chapter, dataPool));
      }
    },
    [dataPool, progress.completedChapters],
  );

  const markChoukaiComplete = useCallback((id: string) => {
    setProgress((prev) => {
      if (prev.completedChoukaiIds.includes(id)) return prev;
      return {
        ...prev,
        completedChoukaiIds: [...prev.completedChoukaiIds, id],
        xp: prev.xp + 15,
        lastActiveDate: getLocalDateString(),
      };
    });
  }, []);

  const markDokkaiComplete = useCallback((id: string) => {
    setProgress((prev) => {
      if (prev.completedDokkaiIds.includes(id)) return prev;
      return {
        ...prev,
        completedDokkaiIds: [...prev.completedDokkaiIds, id],
        xp: prev.xp + 20,
        lastActiveDate: getLocalDateString(),
      };
    });
  }, []);

  const rateSrsCard = useCallback(
    (itemId: string, itemType: SrsItemType, rating: SrsRating) => {
      setSrsMap((prev) => {
        const key = makeSrsKey(itemType, itemId);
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

      setProgress((prev) => ({
        ...prev,
        xp: prev.xp + RATING_XP[rating],
        lastActiveDate: getLocalDateString(),
        reviewedItems: {
          ...prev.reviewedItems,
          [itemId]: {
            lastReviewed: getLocalDateString(),
            count: (prev.reviewedItems[itemId]?.count ?? 0) + 1,
            needsReview: rating === 'again',
          },
        },
      }));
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
      if (isCorrect) {
        setSrsMap((prev) => recordQuizSuccessInSrs(prev, itemId, itemType));
        if (xpEarned > 0) {
          setProgress((prev) => ({
            ...prev,
            xp: prev.xp + xpEarned,
            lastActiveDate: getLocalDateString(),
          }));
        }
      } else {
        setSrsMap((prev) => recordMistakeInSrs(prev, itemId, itemType));
      }
    },
    [],
  );

  const recordReview = useCallback((itemId: string, remembered: boolean) => {
    setProgress((prev) => {
      const existing = prev.reviewedItems[itemId];
      const count = (existing?.count ?? 0) + 1;
      return {
        ...prev,
        xp: prev.xp + (remembered ? 5 : 2),
        lastActiveDate: getLocalDateString(),
        reviewedItems: {
          ...prev.reviewedItems,
          [itemId]: {
            lastReviewed: getLocalDateString(),
            count,
            needsReview: !remembered,
          },
        },
      };
    });
  }, []);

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
        srs: srsMap,
        customData,
      },
      null,
      2,
    );
  }, [customData, progress, srsMap]);

  const importBackupJson = useCallback(
    (rawJson: string): { ok: true } | { ok: false; error: string } => {
      const parsed = validateAndParseBackup(rawJson);
      if (!parsed.ok) return parsed;
      setProgress(parsed.data);

      try {
        const rawObj = JSON.parse(rawJson) as Record<string, unknown>;
        if ('srs' in rawObj && rawObj.srs && typeof rawObj.srs === 'object') {
          setSrsMap(sanitizeSrsMap(rawObj.srs));
        }
        if (
          'customData' in rawObj &&
          rawObj.customData &&
          typeof rawObj.customData === 'object'
        ) {
          setCustomData(sanitizeCustomData(rawObj.customData));
        }
      } catch {
        // Ignore optional sections if absent in legacy backups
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
  }, []);

  return {
    progress,
    srsMap,
    customData,
    dataPool,
    toggleChapterComplete,
    markChoukaiComplete,
    markDokkaiComplete,
    rateSrsCard,
    recordQuizOutcome,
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
    setUserName,
    setAvatarDataUrl,
    exportBackupJson,
    importBackupJson,
    resetProgress,
  };
}
