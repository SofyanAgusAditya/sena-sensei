import { BUNPO_LIST, KANJI_LIST, VOCAB_LIST } from '../data/chapters';
import type {
  LearningDataPool,
  SrsItemState,
  SrsItemType,
  SrsRating,
  SrsStoreMap,
} from '../types/learning';
import { getLocalDateString } from '../utils/storage';

export const SRS_STORAGE_KEY = 'nihongo_pwa_srs_v1';

export interface ResolvedFlashcard {
  itemId: string;
  itemType: SrsItemType;
  chapter?: number;
  badge: string;
  front: string;
  furigana?: string;
  speechText: string;
  meaning: string;
  detail?: string;
  example?: {
    japanese: string;
    furigana?: string;
    meaning: string;
  };
}

const DEFAULT_POOL: LearningDataPool = {
  vocab: VOCAB_LIST,
  kanji: KANJI_LIST,
  bunpo: BUNPO_LIST,
};

export function getTodayDate(): string {
  return getLocalDateString(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return getLocalDateString(dt);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function makeSrsKey(itemType: SrsItemType, itemId: string): string {
  return `${itemType}:${itemId}`;
}

export function createInitialSrsItem(
  itemId: string,
  itemType: SrsItemType,
  dueToday = true,
): SrsItemState {
  const today = getTodayDate();
  return {
    itemId,
    itemType,
    interval: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewDate: dueToday ? today : addDays(today, 1),
    wrongCount: 0,
  };
}

export function sanitizeSrsMap(raw: unknown): SrsStoreMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: SrsStoreMap = {};
  const today = getTodayDate();

  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const item = value as Record<string, unknown>;
    const itemId = typeof item.itemId === 'string' ? item.itemId : null;
    const itemType =
      item.itemType === 'vocab' ||
      item.itemType === 'kanji' ||
      item.itemType === 'bunpo'
        ? item.itemType
        : null;

    if (!itemId || !itemType) continue;

    const interval =
      typeof item.interval === 'number' && Number.isFinite(item.interval)
        ? Math.max(0, Math.round(item.interval))
        : 0;
    const easeFactor =
      typeof item.easeFactor === 'number' && Number.isFinite(item.easeFactor)
        ? Math.max(1.3, round2(item.easeFactor))
        : 2.5;
    const repetitions =
      typeof item.repetitions === 'number' && Number.isFinite(item.repetitions)
        ? Math.max(0, Math.floor(item.repetitions))
        : 0;
    const nextReviewDate =
      typeof item.nextReviewDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.nextReviewDate)
        ? item.nextReviewDate
        : today;
    const wrongCount =
      typeof item.wrongCount === 'number' && Number.isFinite(item.wrongCount)
        ? Math.max(0, Math.floor(item.wrongCount))
        : 0;

    result[key] = {
      itemId,
      itemType,
      interval,
      easeFactor,
      repetitions,
      nextReviewDate,
      wrongCount,
      lastReviewed:
        typeof item.lastReviewed === 'string' ? item.lastReviewed : undefined,
    };
  }

  return result;
}

export function loadSrsState(): SrsStoreMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SRS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeSrsMap(parsed);
  } catch {
    return {};
  }
}

export function saveSrsState(map: SrsStoreMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSrsState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SRS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function calculateNextSrsState(
  existing: SrsItemState | undefined,
  itemId: string,
  itemType: SrsItemType,
  rating: SrsRating,
): SrsItemState {
  const today = getTodayDate();
  const base = existing ?? createInitialSrsItem(itemId, itemType, true);

  let interval = base.interval;
  let easeFactor = base.easeFactor || 2.5;
  let repetitions = base.repetitions;
  let wrongCount = base.wrongCount;

  if (rating === 'again') {
    repetitions = 0;
    interval = 1;
    easeFactor = Math.max(1.3, round2(easeFactor - 0.2));
    wrongCount = base.wrongCount + 1;
  } else if (rating === 'hard') {
    repetitions = base.repetitions === 0 ? 1 : base.repetitions;
    interval =
      base.interval <= 1 ? 1 : Math.max(1, Math.round(base.interval * 1.2));
    easeFactor = Math.max(1.3, round2(easeFactor - 0.15));
  } else if (rating === 'good') {
    repetitions = base.repetitions + 1;
    if (repetitions === 1) {
      interval = 1;
    } else if (repetitions === 2) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(base.interval * base.easeFactor));
    }
    easeFactor = Math.max(1.3, round2(easeFactor));
    wrongCount = Math.max(0, base.wrongCount - 1);
  } else {
    // 'easy'
    repetitions = base.repetitions + 1;
    if (repetitions === 1) {
      interval = 4;
    } else if (repetitions === 2) {
      interval = 10;
    } else {
      interval = Math.max(
        2,
        Math.round(base.interval * base.easeFactor * 1.3),
      );
    }
    easeFactor = Math.max(1.3, round2(easeFactor + 0.15));
    wrongCount = Math.max(0, base.wrongCount - 1);
  }

  return {
    itemId,
    itemType,
    interval,
    easeFactor,
    repetitions,
    nextReviewDate: addDays(today, interval),
    wrongCount,
    lastReviewed: today,
  };
}

export function previewIntervalLabel(
  existing: SrsItemState | undefined,
  rating: SrsRating,
): string {
  if (rating === 'again') return 'Ulangi (1 hr)';
  const next = calculateNextSrsState(
    existing,
    existing?.itemId ?? 'tmp',
    existing?.itemType ?? 'vocab',
    rating,
  );
  return `${next.interval} hari`;
}

export function enrollSingleItem(
  map: SrsStoreMap,
  itemId: string,
  itemType: SrsItemType,
): SrsStoreMap {
  const key = makeSrsKey(itemType, itemId);
  if (map[key]) return map;
  return {
    ...map,
    [key]: createInitialSrsItem(itemId, itemType, true),
  };
}

export function removeSrsItem(
  map: SrsStoreMap,
  itemId: string,
  itemType: SrsItemType,
): SrsStoreMap {
  const key = makeSrsKey(itemType, itemId);
  if (!map[key]) return map;
  const next = { ...map };
  delete next[key];
  return next;
}

export function enrollChapterItems(
  map: SrsStoreMap,
  chapter: number,
  pool: LearningDataPool = DEFAULT_POOL,
): SrsStoreMap {
  const next: SrsStoreMap = { ...map };

  pool.vocab
    .filter((v) => v.chapter === chapter)
    .forEach((v) => {
      const key = makeSrsKey('vocab', v.id);
      if (!next[key]) {
        next[key] = createInitialSrsItem(v.id, 'vocab', true);
      }
    });

  pool.kanji
    .filter((k) => k.chapter === chapter)
    .forEach((k) => {
      const key = makeSrsKey('kanji', k.id);
      if (!next[key]) {
        next[key] = createInitialSrsItem(k.id, 'kanji', true);
      }
    });

  pool.bunpo
    .filter((b) => b.chapter === chapter)
    .forEach((b) => {
      const key = makeSrsKey('bunpo', b.id);
      if (!next[key]) {
        next[key] = createInitialSrsItem(b.id, 'bunpo', true);
      }
    });

  return next;
}

export function recordMistakeInSrs(
  map: SrsStoreMap,
  itemId: string,
  itemType: SrsItemType,
): SrsStoreMap {
  const key = makeSrsKey(itemType, itemId);
  const today = getTodayDate();
  const base = map[key] ?? createInitialSrsItem(itemId, itemType, true);

  return {
    ...map,
    [key]: {
      ...base,
      repetitions: 0,
      interval: 1,
      easeFactor: Math.max(1.3, round2((base.easeFactor || 2.5) - 0.15)),
      wrongCount: base.wrongCount + 1,
      nextReviewDate: today,
      lastReviewed: today,
    },
  };
}

export function recordQuizSuccessInSrs(
  map: SrsStoreMap,
  itemId: string,
  itemType: SrsItemType,
): SrsStoreMap {
  const key = makeSrsKey(itemType, itemId);
  const existing = map[key];
  if (!existing || existing.wrongCount <= 0) return map;

  return {
    ...map,
    [key]: {
      ...existing,
      wrongCount: Math.max(0, existing.wrongCount - 1),
      lastReviewed: getTodayDate(),
    },
  };
}

export function getDueSrsItems(map: SrsStoreMap): SrsItemState[] {
  const today = getTodayDate();
  return Object.values(map)
    .filter((item) => item.nextReviewDate <= today)
    .sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.nextReviewDate.localeCompare(b.nextReviewDate);
    });
}

export function getWrongSrsItems(map: SrsStoreMap): SrsItemState[] {
  return Object.values(map)
    .filter((item) => item.wrongCount > 0)
    .sort((a, b) => b.wrongCount - a.wrongCount);
}

export function getDueCount(map: SrsStoreMap): number {
  return getDueSrsItems(map).length;
}

export function getWrongCount(map: SrsStoreMap): number {
  return getWrongSrsItems(map).length;
}

export function resolveFlashcardItem(
  itemId: string,
  itemType: SrsItemType,
  pool: LearningDataPool = DEFAULT_POOL,
): ResolvedFlashcard | null {
  if (itemType === 'vocab') {
    const v = pool.vocab.find((item) => item.id === itemId);
    if (!v) return null;
    return {
      itemId: v.id,
      itemType: 'vocab',
      chapter: v.chapter,
      badge: `Bab ${v.chapter} • ${v.category === 'main' ? 'Kosakata Utama' : 'Referensi'}`,
      front: v.japanese,
      furigana: v.furigana !== v.japanese ? v.furigana : undefined,
      speechText: v.japanese,
      meaning: v.meaning,
      detail: v.notes,
    };
  }

  if (itemType === 'kanji') {
    const k = pool.kanji.find((item) => item.id === itemId);
    if (!k) return null;
    const firstEx = k.examples[0];
    const yomiText = [
      k.onyomi.length > 0 ? `On: ${k.onyomi.join('・')}` : '',
      k.kunyomi.length > 0 ? `Kun: ${k.kunyomi.join('・')}` : '',
    ]
      .filter(Boolean)
      .join('  |  ');

    return {
      itemId: k.id,
      itemType: 'kanji',
      chapter: k.chapter,
      badge: `Kanji ${k.level}${k.chapter ? ` • Bab ${k.chapter}` : ''}`,
      front: k.character,
      furigana: yomiText || undefined,
      speechText: firstEx?.word ?? k.character,
      meaning: k.meaning,
      detail: k.mnemonic ? `${yomiText}\n${k.mnemonic}` : yomiText,
      example: firstEx
        ? {
            japanese: firstEx.word,
            furigana: firstEx.reading,
            meaning: firstEx.meaning,
          }
        : undefined,
    };
  }

  const b = pool.bunpo.find((item) => item.id === itemId);
  if (!b) return null;
  const firstEx = b.examples[0];
  return {
    itemId: b.id,
    itemType: 'bunpo',
    chapter: b.chapter,
    badge: `Bunpou • Bab ${b.chapter}`,
    front: b.pattern,
    speechText: firstEx?.japanese ?? b.pattern,
    meaning: b.meaning,
    detail: b.explanation,
    example: firstEx
      ? {
          japanese: firstEx.japanese,
          furigana: firstEx.furigana,
          meaning: firstEx.meaning,
        }
      : undefined,
  };
}

export function getStarterPracticeItems(
  pool: LearningDataPool = DEFAULT_POOL,
): {
  itemId: string;
  itemType: SrsItemType;
}[] {
  const vocabStarter = pool.vocab
    .filter((v) => v.category === 'main')
    .slice(0, 8)
    .map((v) => ({ itemId: v.id, itemType: 'vocab' as const }));
  const kanjiStarter = pool.kanji
    .filter((k) => k.level === 'N5')
    .slice(0, 4)
    .map((k) => ({
      itemId: k.id,
      itemType: 'kanji' as const,
    }));
  const bunpoStarter = pool.bunpo.slice(0, 2).map((b) => ({
    itemId: b.id,
    itemType: 'bunpo' as const,
  }));
  return [...vocabStarter, ...kanjiStarter, ...bunpoStarter];
}
