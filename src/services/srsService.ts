import {
  BUNPO_LIST,
  KANJI_LIST,
  SESSIONS_DATA,
  VOCAB_LIST,
} from '../data/chapters';
import type {
  LearningDataPool,
  SrsItemState,
  SrsItemType,
  SrsRating,
  SrsStoreMap,
  VocabItem,
} from '../types/learning';
import { resolveSpeechText } from '../utils/speech';
import { getLocalDateString, safeLocalStorageSetItem } from '../utils/storage';

export const SRS_STORAGE_KEY = 'nihongo_pwa_srs_v1';
export const LEECH_WRONG_THRESHOLD = 4;

const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export interface FlashcardExample {
  japanese: string;
  furigana?: string;
  meaning: string;
}

export interface RelatedKanjiHint {
  character: string;
  meaning: string;
  mnemonic?: string;
}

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
  mnemonic?: string;
  notes?: string;
  example?: FlashcardExample;
  extraExamples?: FlashcardExample[];
  relatedKanjiHints?: RelatedKanjiHint[];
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

export function makeVocabPairKey(japanese: string, furigana: string): string {
  return `${japanese.trim()}||${furigana.trim()}`;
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
        typeof item.lastReviewed === 'string' &&
        item.lastReviewed.trim().length > 0
          ? item.lastReviewed.trim()
          : undefined,
      ...(item.suspended === true ? { suspended: true } : {}),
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
  safeLocalStorageSetItem(SRS_STORAGE_KEY, JSON.stringify(map));
}

export function clearSrsState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SRS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export interface SrsRateOptions {
  isRequeued?: boolean;
}

export function calculateNextSrsState(
  existing: SrsItemState | undefined,
  itemId: string,
  itemType: SrsItemType,
  rating: SrsRating,
  options?: SrsRateOptions,
): SrsItemState {
  const today = getTodayDate();
  const base = existing ?? createInitialSrsItem(itemId, itemType, true);
  if (options?.isRequeued) {
    return base;
  }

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
    ...(base.suspended ? { suspended: true } : {}),
  };
}

export function previewIntervalLabel(
  existing: SrsItemState | undefined,
  rating: SrsRating,
  options?: SrsRateOptions,
): string {
  if (rating === 'again') return 'Ulangi sesi';
  if (options?.isRequeued) return 'Selesai sesi';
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

/**
 * Enroll multiple items of the same type in a single immutable update
 * without overwriting any existing SRS progress.
 */
export function enrollMultipleItems(
  map: SrsStoreMap,
  itemIds: string[],
  itemType: SrsItemType,
): SrsStoreMap {
  if (itemIds.length === 0) return map;
  let next: SrsStoreMap | null = null;

  for (const itemId of itemIds) {
    const key = makeSrsKey(itemType, itemId);
    const current = next ?? map;
    if (!current[key]) {
      if (!next) {
        next = { ...map };
      }
      next[key] = createInitialSrsItem(itemId, itemType, true);
    }
  }

  return next ?? map;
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
  const vocabById = new Map<string, VocabItem>(
    pool.vocab.map((v) => [v.id, v]),
  );
  const enrolledVocabKeys = new Set<string>();

  for (const item of Object.values(next)) {
    if (item.itemType !== 'vocab') continue;
    const existing = vocabById.get(item.itemId);
    if (existing) {
      enrolledVocabKeys.add(
        makeVocabPairKey(existing.japanese, existing.furigana),
      );
    }
  }

  pool.vocab
    .filter((v) => v.chapter === chapter)
    .forEach((v) => {
      const key = makeSrsKey('vocab', v.id);
      const pairKey = makeVocabPairKey(v.japanese, v.furigana);
      if (!next[key] && !enrolledVocabKeys.has(pairKey)) {
        next[key] = createInitialSrsItem(v.id, 'vocab', true);
        enrolledVocabKeys.add(pairKey);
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

export interface SrsSessionOptions {
  dailyNewCardLimit: number | null;
  maxReviewPerSession: number | null;
  newCardsIntroducedToday: number;
}

export interface TodaySrsSummary {
  dueReviewTotal: number;
  sessionReviewCount: number;
  totalNewAvailable: number;
  newQuotaRemaining: number | null;
  todayNewCount: number;
  waitingNewCount: number;
  todayTotalCount: number;
  nextSessionTotalCount: number;
}

export interface SessionQueueEntry {
  itemId: string;
  itemType: SrsItemType;
  isNew: boolean;
}

export function isNewSrsCard(item: SrsItemState): boolean {
  return !item.lastReviewed;
}

export function isSuspendedSrsCard(item: SrsItemState | undefined): boolean {
  return Boolean(item?.suspended);
}

export function isLeech(item: SrsItemState | undefined): boolean {
  return Boolean(
    item && !item.suspended && item.wrongCount >= LEECH_WRONG_THRESHOLD,
  );
}

export function setSrsItemSuspended(
  map: SrsStoreMap,
  itemId: string,
  itemType: SrsItemType,
  suspended: boolean,
): SrsStoreMap {
  const key = makeSrsKey(itemType, itemId);
  const existing = map[key];
  if (!existing) return map;

  if (suspended) {
    if (existing.suspended) return map;
    return {
      ...map,
      [key]: {
        ...existing,
        suspended: true,
      },
    };
  }

  if (!existing.suspended) return map;
  const { suspended: _removed, ...rest } = existing;
  return {
    ...map,
    [key]: rest,
  };
}

export function getLeechSrsItems(map: SrsStoreMap): SrsItemState[] {
  return Object.values(map)
    .filter((item) => isLeech(item))
    .sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.nextReviewDate.localeCompare(b.nextReviewDate);
    });
}

export function getSuspendedSrsItems(map: SrsStoreMap): SrsItemState[] {
  return Object.values(map)
    .filter((item) => isSuspendedSrsCard(item))
    .sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.itemId.localeCompare(b.itemId);
    });
}

export function buildLeechReviewQueue(map: SrsStoreMap): SessionQueueEntry[] {
  return getLeechSrsItems(map).map((item) => ({
    itemId: item.itemId,
    itemType: item.itemType,
    isNew: isNewSrsCard(item),
  }));
}

export function getDueReviewItems(
  map: SrsStoreMap,
  today: string = getTodayDate(),
): SrsItemState[] {
  return Object.values(map)
    .filter(
      (item) =>
        !item.suspended && !isNewSrsCard(item) && item.nextReviewDate <= today,
    )
    .sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.nextReviewDate.localeCompare(b.nextReviewDate);
    });
}

export function getPendingNewItems(
  map: SrsStoreMap,
  today: string = getTodayDate(),
): SrsItemState[] {
  return Object.values(map).filter(
    (item) =>
      !item.suspended && isNewSrsCard(item) && item.nextReviewDate <= today,
  );
}

function getRemainingNewQuota(options: SrsSessionOptions): number | null {
  if (options.dailyNewCardLimit === null) return null;
  return Math.max(
    0,
    options.dailyNewCardLimit - options.newCardsIntroducedToday,
  );
}

export function getTodaySrsSummary(
  map: SrsStoreMap,
  options: SrsSessionOptions,
  today: string = getTodayDate(),
): TodaySrsSummary {
  const dueReviews = getDueReviewItems(map, today);
  const pendingNew = getPendingNewItems(map, today);
  const dueReviewTotal = dueReviews.length;
  const sessionReviewCount =
    options.maxReviewPerSession === null
      ? dueReviewTotal
      : Math.min(dueReviewTotal, options.maxReviewPerSession);
  const totalNewAvailable = pendingNew.length;
  const newQuotaRemaining = getRemainingNewQuota(options);
  const todayNewCount =
    newQuotaRemaining === null
      ? totalNewAvailable
      : Math.min(totalNewAvailable, newQuotaRemaining);
  const waitingNewCount = Math.max(0, totalNewAvailable - todayNewCount);

  return {
    dueReviewTotal,
    sessionReviewCount,
    totalNewAvailable,
    newQuotaRemaining,
    todayNewCount,
    waitingNewCount,
    todayTotalCount: dueReviewTotal + todayNewCount,
    nextSessionTotalCount: sessionReviewCount + todayNewCount,
  };
}

export function buildReviewSessionQueue(
  map: SrsStoreMap,
  options: SrsSessionOptions,
  today: string = getTodayDate(),
): SessionQueueEntry[] {
  const dueReviews = getDueReviewItems(map, today);
  const reviewBatch =
    options.maxReviewPerSession === null
      ? dueReviews
      : dueReviews.slice(0, options.maxReviewPerSession);

  const pendingNew = getPendingNewItems(map, today);
  const newQuotaRemaining = getRemainingNewQuota(options);
  const newBatch =
    newQuotaRemaining === null
      ? pendingNew
      : pendingNew.slice(0, newQuotaRemaining);

  return [
    ...reviewBatch.map((item) => ({
      itemId: item.itemId,
      itemType: item.itemType,
      isNew: false,
    })),
    ...newBatch.map((item) => ({
      itemId: item.itemId,
      itemType: item.itemType,
      isNew: true,
    })),
  ];
}

export function getDueSrsItems(map: SrsStoreMap): SrsItemState[] {
  const today = getTodayDate();
  return Object.values(map)
    .filter((item) => !item.suspended && item.nextReviewDate <= today)
    .sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.nextReviewDate.localeCompare(b.nextReviewDate);
    });
}

export function getWrongSrsItems(map: SrsStoreMap): SrsItemState[] {
  return Object.values(map)
    .filter((item) => !item.suspended && item.wrongCount > 0)
    .sort((a, b) => b.wrongCount - a.wrongCount);
}

export function getDueCount(map: SrsStoreMap): number {
  return getDueSrsItems(map).length;
}

export function getWrongCount(map: SrsStoreMap): number {
  return getWrongSrsItems(map).length;
}

export interface SrsStageDistribution {
  newCount: number;
  learningCount: number;
  growingCount: number;
  matureCount: number;
  suspendedCount: number;
  totalActive: number;
  totalAll: number;
}

export function getSrsStageDistribution(
  map: SrsStoreMap,
): SrsStageDistribution {
  let newCount = 0;
  let learningCount = 0;
  let growingCount = 0;
  let matureCount = 0;
  let suspendedCount = 0;

  for (const item of Object.values(map)) {
    if (item.suspended) {
      suspendedCount++;
      continue;
    }
    if (isNewSrsCard(item)) {
      newCount++;
    } else if (item.interval < 7) {
      learningCount++;
    } else if (item.interval <= 20) {
      growingCount++;
    } else {
      matureCount++;
    }
  }

  const totalActive = newCount + learningCount + growingCount + matureCount;
  return {
    newCount,
    learningCount,
    growingCount,
    matureCount,
    suspendedCount,
    totalActive,
    totalAll: totalActive + suspendedCount,
  };
}

export interface ReviewForecastDay {
  date: string;
  dayOffset: number;
  shortLabel: string;
  dateLabel: string;
  count: number;
}

export function getReviewForecast7Days(
  map: SrsStoreMap,
  today: string = getTodayDate(),
): ReviewForecastDay[] {
  const activeReviewed = Object.values(map).filter(
    (item) => !item.suspended && !isNewSrsCard(item),
  );

  const days: ReviewForecastDay[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const date = addDays(today, offset);
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const shortLabel =
      offset === 0
        ? 'Hari ini'
        : offset === 1
          ? 'Besok'
          : DAY_NAMES_ID[dt.getDay()] ?? '';
    const dateLabel = `${d}/${m}`;

    const count = activeReviewed.filter((item) =>
      offset === 0 ? item.nextReviewDate <= today : item.nextReviewDate === date,
    ).length;

    days.push({
      date,
      dayOffset: offset,
      shortLabel,
      dateLabel,
      count,
    });
  }

  return days;
}

function findVocabExtraExamples(
  vocab: VocabItem,
  pool: LearningDataPool,
  limit = 2,
): FlashcardExample[] {
  const cleanedTerm = vocab.japanese
    .replace(/[〜～~]/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();

  const isSingleKanji =
    cleanedTerm.length === 1 && /[\u4e00-\u9faf]/.test(cleanedTerm);
  if (cleanedTerm.length < 2 && !isSingleKanji) return [];

  const results: FlashcardExample[] = [];
  const seen = new Set<string>();

  for (const b of pool.bunpo) {
    for (const ex of b.examples) {
      if (ex.japanese.includes(cleanedTerm) && !seen.has(ex.japanese)) {
        seen.add(ex.japanese);
        results.push({
          japanese: ex.japanese,
          furigana: ex.furigana,
          meaning: ex.meaning,
        });
        if (results.length >= limit) return results;
      }
    }
  }

  for (const doc of SESSIONS_DATA.dokkai) {
    for (const s of doc.sentences) {
      if (s.japanese.includes(cleanedTerm) && !seen.has(s.japanese)) {
        seen.add(s.japanese);
        results.push({
          japanese: s.japanese,
          furigana: s.furigana,
          meaning: s.meaning,
        });
        if (results.length >= limit) return results;
      }
    }
  }

  return results;
}

function findRelatedKanjiHints(
  japanese: string,
  pool: LearningDataPool,
): RelatedKanjiHint[] {
  const matches = japanese.match(/[\u4e00-\u9faf]/g);
  if (!matches || matches.length === 0) return [];
  const uniqueChars = Array.from(new Set(matches));
  const kanjiByChar = new Map(pool.kanji.map((k) => [k.character, k]));

  const hints: RelatedKanjiHint[] = [];
  for (const ch of uniqueChars) {
    const found = kanjiByChar.get(ch);
    if (found) {
      hints.push({
        character: found.character,
        meaning: found.meaning,
        mnemonic: found.mnemonic,
      });
    }
  }
  return hints;
}

export function resolveFlashcardItem(
  itemId: string,
  itemType: SrsItemType,
  pool: LearningDataPool = DEFAULT_POOL,
  includeExtraHelp = false,
): ResolvedFlashcard | null {
  if (itemType === 'vocab') {
    const v = pool.vocab.find((item) => item.id === itemId);
    if (!v) return null;
    const extraExamples = includeExtraHelp
      ? findVocabExtraExamples(v, pool, 2)
      : undefined;
    const relatedKanjiHints = includeExtraHelp
      ? findRelatedKanjiHints(v.japanese, pool)
      : undefined;

    return {
      itemId: v.id,
      itemType: 'vocab',
      chapter: v.chapter,
      badge: `Bab ${v.chapter} • ${v.category === 'main' ? 'Kosakata Utama' : 'Referensi'}`,
      front: v.japanese,
      furigana: v.furigana !== v.japanese ? v.furigana : undefined,
      speechText: resolveSpeechText(v.furigana, v.japanese),
      meaning: v.meaning,
      detail: v.notes,
      notes: v.notes,
      ...(extraExamples && extraExamples.length > 0 ? { extraExamples } : {}),
      ...(relatedKanjiHints && relatedKanjiHints.length > 0
        ? { relatedKanjiHints }
        : {}),
    };
  }

  if (itemType === 'kanji') {
    const k = pool.kanji.find((item) => item.id === itemId);
    if (!k) return null;
    const firstEx = k.examples[0];
    const extraExamples =
      includeExtraHelp && k.examples.length > 1
        ? k.examples.slice(1, 4).map((ex) => ({
            japanese: ex.word,
            furigana: ex.reading,
            meaning: ex.meaning,
          }))
        : undefined;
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
      speechText: firstEx
        ? resolveSpeechText(firstEx.reading, firstEx.word)
        : resolveSpeechText(
            k.kunyomi[0]?.replace(/[()（）]/g, '') ?? k.onyomi[0],
            k.character,
          ),
      meaning: k.meaning,
      detail: k.mnemonic ? `${yomiText}\n${k.mnemonic}` : yomiText,
      mnemonic: k.mnemonic,
      example: firstEx
        ? {
            japanese: firstEx.word,
            furigana: firstEx.reading,
            meaning: firstEx.meaning,
          }
        : undefined,
      ...(extraExamples && extraExamples.length > 0 ? { extraExamples } : {}),
    };
  }

  const b = pool.bunpo.find((item) => item.id === itemId);
  if (!b) return null;
  const firstEx = b.examples[0];
  const extraExamples =
    includeExtraHelp && b.examples.length > 1
      ? b.examples.slice(1, 3).map((ex) => ({
          japanese: ex.japanese,
          furigana: ex.furigana,
          meaning: ex.meaning,
        }))
      : undefined;

  return {
    itemId: b.id,
    itemType: 'bunpo',
    chapter: b.chapter,
    badge: `Bunpou • Bab ${b.chapter}`,
    front: b.pattern,
    speechText: firstEx
      ? resolveSpeechText(firstEx.furigana, firstEx.japanese)
      : b.pattern,
    meaning: b.meaning,
    detail: b.explanation,
    notes: b.explanation,
    example: firstEx
      ? {
          japanese: firstEx.japanese,
          furigana: firstEx.furigana,
          meaning: firstEx.meaning,
        }
      : undefined,
    ...(extraExamples && extraExamples.length > 0 ? { extraExamples } : {}),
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
