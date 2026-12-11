import { getWrongSrsItems, makeVocabPairKey } from '../services/srsService';
import { resolveSpeechText } from './speech';
import type {
  BunpoItem,
  KanjiItem,
  KanjiLevel,
  LearningDataPool,
  QuizCategory,
  QuizSourceMode,
  SrsItemType,
  SrsStoreMap,
  TypingVocabFilter,
  VocabItem,
} from '../types/learning';

export const MIN_QUIZ_QUESTION_COUNT = 1;
export const MAX_QUIZ_QUESTION_COUNT = 100;

export function clampQuizQuestionCount(
  count: number,
  maxAvailable?: number,
): number {
  const normalized = Number.isFinite(count)
    ? Math.floor(count)
    : MIN_QUIZ_QUESTION_COUNT;
  const clamped = Math.min(
    MAX_QUIZ_QUESTION_COUNT,
    Math.max(MIN_QUIZ_QUESTION_COUNT, normalized),
  );
  if (maxAvailable === undefined) return clamped;
  if (maxAvailable <= 0) return 0;
  return Math.min(clamped, Math.floor(maxAvailable));
}

export interface QuizOption {
  id: string;
  mainText: string;
  subText?: string;
}

export interface QuizQuestion {
  id: string;
  itemId: string;
  itemType: SrsItemType;
  chapter?: number;
  categoryLabel: string;
  promptPrefix: string;
  promptHighlight: string;
  promptSuffix: string;
  audioText?: string;
  options: QuizOption[];
  correctOptionId: string;
  hint: string;
  explanation: string;
  correctLabel: string;
  correctReading?: string;
  correctMeaning: string;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeMeaningTokens(meaning: string): Set<string> {
  const normalized = meaning.trim().toLowerCase();
  if (!normalized) return new Set();
  return new Set(
    normalized
      .split(/[\/,]/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0),
  );
}

function hasMeaningOverlap(
  tokensA: Set<string>,
  tokensB: Set<string>,
): boolean {
  for (const token of tokensA) {
    if (tokensB.has(token)) return true;
  }
  return false;
}

function deduplicateVocabByPair(items: VocabItem[]): VocabItem[] {
  const seen = new Set<string>();
  const result: VocabItem[] = [];
  for (const item of items) {
    const pairKey = makeVocabPairKey(item.japanese, item.furigana);
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);
    result.push(item);
  }
  return result;
}

function filterUniqueWrongSrsItems(
  srsMap: SrsStoreMap,
  pool: LearningDataPool,
) {
  const vocabById = new Map(pool.vocab.map((v) => [v.id, v]));
  const kanjiIds = new Set(pool.kanji.map((k) => k.id));
  const bunpoIds = new Set(pool.bunpo.map((b) => b.id));
  const seenVocabPairs = new Set<string>();

  return getWrongSrsItems(srsMap).filter((item) => {
    if (item.itemType === 'vocab') {
      const vocab = vocabById.get(item.itemId);
      if (!vocab) return false;
      const pairKey = makeVocabPairKey(vocab.japanese, vocab.furigana);
      if (seenVocabPairs.has(pairKey)) return false;
      seenVocabPairs.add(pairKey);
      return true;
    }
    if (item.itemType === 'kanji') return kanjiIds.has(item.itemId);
    return bunpoIds.has(item.itemId);
  });
}

function pickDistinctDistractors<T extends { id: string }>(
  target: T,
  preferredPool: T[],
  fallbackPool: T[],
  getMainText: (item: T) => string,
  getMeaning: (item: T) => string,
  count: number,
): T[] {
  const usedIds = new Set<string>([target.id]);
  const usedTexts = new Set<string>([getMainText(target).trim()]);
  const usedMeaningTokens = new Set<string>(
    normalizeMeaningTokens(getMeaning(target)),
  );
  const chosen: T[] = [];

  for (const candidatePool of [preferredPool, fallbackPool]) {
    if (chosen.length >= count) break;
    for (const candidate of shuffleArray(candidatePool)) {
      if (chosen.length >= count) break;
      const text = getMainText(candidate).trim();
      const candidateMeaningTokens = normalizeMeaningTokens(
        getMeaning(candidate),
      );
      if (
        usedIds.has(candidate.id) ||
        usedTexts.has(text) ||
        hasMeaningOverlap(usedMeaningTokens, candidateMeaningTokens)
      ) {
        continue;
      }
      usedIds.add(candidate.id);
      usedTexts.add(text);
      for (const token of candidateMeaningTokens) {
        usedMeaningTokens.add(token);
      }
      chosen.push(candidate);
    }
  }

  return chosen;
}

function buildVocabQuestion(
  target: VocabItem,
  chapterPool: VocabItem[],
  allVocab: VocabItem[],
): QuizQuestion {
  const sameCategoryPool = chapterPool.filter(
    (v) => v.category === target.category,
  );
  const distractors = pickDistinctDistractors(
    target,
    sameCategoryPool.length >= 4 ? sameCategoryPool : chapterPool,
    allVocab,
    (v) => v.japanese,
    (v) => v.meaning,
    3,
  );

  const options: QuizOption[] = shuffleArray([target, ...distractors]).map(
    (v) => ({
      id: v.id,
      mainText: v.japanese,
      subText: v.furigana !== v.japanese ? v.furigana : undefined,
    }),
  );

  const readingNote =
    target.furigana && target.furigana !== target.japanese
      ? `Cara baca: ${target.furigana}`
      : `Kana: ${target.japanese}`;
  const hint = target.notes ? `${readingNote} • ${target.notes}` : readingNote;

  return {
    id: `q-vocab-${target.id}-${Math.random().toString(36).slice(2, 7)}`,
    itemId: target.id,
    itemType: 'vocab',
    chapter: target.chapter,
    categoryLabel:
      target.category === 'main' ? 'Kosakata Utama' : 'Kata Referensi',
    promptPrefix: 'Manakah bahasa Jepang yang berarti ',
    promptHighlight: target.meaning,
    promptSuffix: '?',
    audioText: resolveSpeechText(target.furigana, target.japanese),
    options,
    correctOptionId: target.id,
    hint,
    explanation:
      target.notes ??
      `"${target.japanese}" (${target.furigana}) berarti "${target.meaning}".`,
    correctLabel: target.japanese,
    correctReading: target.furigana,
    correctMeaning: target.meaning,
  };
}

function buildKanjiQuestion(
  target: KanjiItem,
  preferredPool: KanjiItem[],
  allKanji: KanjiItem[],
): QuizQuestion {
  const distractors = pickDistinctDistractors(
    target,
    preferredPool.length >= 4 ? preferredPool : allKanji,
    allKanji,
    (k) => k.character,
    (k) => k.meaning,
    3,
  );

  const options: QuizOption[] = shuffleArray([target, ...distractors]).map(
    (k) => ({
      id: k.id,
      mainText: k.character,
      subText: k.kunyomi[0] ?? k.onyomi[0],
    }),
  );

  const firstEx = target.examples[0];
  const hintParts = [
    target.onyomi.length > 0 ? `On: ${target.onyomi.join('・')}` : '',
    target.kunyomi.length > 0 ? `Kun: ${target.kunyomi.join('・')}` : '',
    firstEx ? `Contoh: ${firstEx.word} (${firstEx.reading})` : '',
    target.mnemonic ? `Ingat: ${target.mnemonic}` : '',
  ].filter(Boolean);

  const readingSummary = [
    target.kunyomi.length > 0 ? `Kun: ${target.kunyomi.join('・')}` : '',
    target.onyomi.length > 0 ? `On: ${target.onyomi.join('・')}` : '',
  ]
    .filter(Boolean)
    .join(' / ');

  return {
    id: `q-kanji-${target.id}-${Math.random().toString(36).slice(2, 7)}`,
    itemId: target.id,
    itemType: 'kanji',
    chapter: target.chapter,
    categoryLabel: `Kanji ${target.level}`,
    promptPrefix: 'Pilihlah huruf Kanji yang bermakna ',
    promptHighlight: target.meaning,
    promptSuffix: '?',
    audioText: firstEx
      ? resolveSpeechText(firstEx.reading, firstEx.word)
      : resolveSpeechText(
          target.kunyomi[0]?.replace(/[()（）]/g, '') ?? target.onyomi[0],
          target.character,
        ),
    options,
    correctOptionId: target.id,
    hint: hintParts.join(' • '),
    explanation: `Kanji「${target.character}」berarti "${target.meaning}"${
      readingSummary ? ` (${readingSummary})` : ''
    }.`,
    correctLabel: target.character,
    correctReading: target.kunyomi[0] ?? target.onyomi[0],
    correctMeaning: target.meaning,
  };
}

function buildBunpoQuestion(
  target: BunpoItem,
  chapterPool: BunpoItem[],
  allBunpo: BunpoItem[],
): QuizQuestion {
  const distractors = pickDistinctDistractors(
    target,
    chapterPool.length >= 4 ? chapterPool : allBunpo,
    allBunpo,
    (b) => b.pattern,
    (b) => b.meaning,
    3,
  );

  const options: QuizOption[] = shuffleArray([target, ...distractors]).map(
    (b) => ({
      id: b.id,
      mainText: b.pattern,
      subText: b.examples[0]?.furigana,
    }),
  );

  const firstEx = target.examples[0];

  return {
    id: `q-bunpo-${target.id}-${Math.random().toString(36).slice(2, 7)}`,
    itemId: target.id,
    itemType: 'bunpo',
    chapter: target.chapter,
    categoryLabel: 'Bunpou',
    promptPrefix: 'Pola kalimat manakah yang berarti ',
    promptHighlight: target.meaning,
    promptSuffix: '?',
    audioText: firstEx
      ? resolveSpeechText(firstEx.furigana, firstEx.japanese)
      : undefined,
    options,
    correctOptionId: target.id,
    hint: firstEx
      ? `Contoh: ${firstEx.japanese}${firstEx.furigana ? ` (${firstEx.furigana})` : ''}`
      : target.explanation,
    explanation: target.explanation,
    correctLabel: target.pattern,
    correctReading: firstEx?.japanese,
    correctMeaning: target.meaning,
  };
}

export function buildQuestionForItem(
  itemId: string,
  itemType: SrsItemType,
  pool: LearningDataPool,
): QuizQuestion | null {
  if (itemType === 'vocab') {
    const target = pool.vocab.find((v) => v.id === itemId);
    if (!target) return null;
    return buildVocabQuestion(target, pool.vocab, pool.vocab);
  }
  if (itemType === 'kanji') {
    const target = pool.kanji.find((k) => k.id === itemId);
    if (!target) return null;
    const sameLevel = pool.kanji.filter((k) => k.level === target.level);
    return buildKanjiQuestion(target, sameLevel, pool.kanji);
  }
  const target = pool.bunpo.find((b) => b.id === itemId);
  if (!target) return null;
  return buildBunpoQuestion(target, pool.bunpo, pool.bunpo);
}

export function getAvailableQuestionPoolSize(
  sourceMode: QuizSourceMode,
  chapters: number[],
  category: QuizCategory,
  srsMap: SrsStoreMap,
  pool: LearningDataPool,
  kanjiLevelFilter: 'ALL' | KanjiLevel = 'ALL',
): number {
  if (sourceMode === 'wrong') {
    return filterUniqueWrongSrsItems(srsMap, pool).length;
  }

  if (category === 'kanji') {
    return pool.kanji.filter(
      (k) => kanjiLevelFilter === 'ALL' || k.level === kanjiLevelFilter,
    ).length;
  }

  const chapterSet = new Set(chapters);
  const vocabInChapters = pool.vocab.filter((v) => chapterSet.has(v.chapter));
  const vocabMain = deduplicateVocabByPair(
    vocabInChapters.filter((v) => v.category === 'main'),
  ).length;
  const vocabRef = deduplicateVocabByPair(
    vocabInChapters.filter((v) => v.category === 'reference'),
  ).length;
  const vocabMixed = deduplicateVocabByPair(vocabInChapters).length;
  const kanjiCount = pool.kanji.filter(
    (k) => k.chapter !== undefined && chapterSet.has(k.chapter),
  ).length;
  const bunpoCount = pool.bunpo.filter((b) => chapterSet.has(b.chapter)).length;

  switch (category) {
    case 'vocab_main':
      return vocabMain;
    case 'vocab_reference':
      return vocabRef;
    case 'bunpo':
      return bunpoCount;
    case 'mixed':
      return vocabMixed + kanjiCount + bunpoCount;
  }
}

export function generateQuizQuestions(params: {
  sourceMode: QuizSourceMode;
  chapters: number[];
  category: QuizCategory;
  count: number;
  srsMap: SrsStoreMap;
  pool: LearningDataPool;
  kanjiLevelFilter?: 'ALL' | KanjiLevel;
}): QuizQuestion[] {
  const {
    sourceMode,
    chapters,
    category,
    count,
    srsMap,
    pool,
    kanjiLevelFilter = 'ALL',
  } = params;

  const requested = Number.isFinite(count) ? Math.floor(count) : 0;
  if (requested <= 0) return [];
  const safeCount = Math.min(MAX_QUIZ_QUESTION_COUNT, requested);

  if (sourceMode === 'wrong') {
    const wrongItems = filterUniqueWrongSrsItems(srsMap, pool);
    const questions = wrongItems
      .map((item) => buildQuestionForItem(item.itemId, item.itemType, pool))
      .filter((q): q is QuizQuestion => q !== null);
    return shuffleArray(questions).slice(0, safeCount);
  }

  if (category === 'kanji') {
    const filteredKanji = pool.kanji.filter(
      (k) => kanjiLevelFilter === 'ALL' || k.level === kanjiLevelFilter,
    );
    return shuffleArray(filteredKanji)
      .slice(0, safeCount)
      .map((k) => buildKanjiQuestion(k, filteredKanji, pool.kanji));
  }

  const chapterSet = new Set(chapters);
  const vocabPool = pool.vocab.filter((v) => chapterSet.has(v.chapter));
  const kanjiPool = pool.kanji.filter(
    (k) => k.chapter !== undefined && chapterSet.has(k.chapter),
  );
  const bunpoPool = pool.bunpo.filter((b) => chapterSet.has(b.chapter));

  const generated: QuizQuestion[] = [];

  if (
    category === 'vocab_main' ||
    category === 'vocab_reference' ||
    category === 'mixed'
  ) {
    const candidateVocab =
      category === 'vocab_main'
        ? vocabPool.filter((v) => v.category === 'main')
        : category === 'vocab_reference'
          ? vocabPool.filter((v) => v.category === 'reference')
          : vocabPool;

    deduplicateVocabByPair(shuffleArray(candidateVocab)).forEach((v) =>
      generated.push(buildVocabQuestion(v, vocabPool, pool.vocab)),
    );
  }

  if (category === 'mixed') {
    kanjiPool.forEach((k) =>
      generated.push(buildKanjiQuestion(k, kanjiPool, pool.kanji)),
    );
  }

  if (category === 'bunpo' || category === 'mixed') {
    bunpoPool.forEach((b) =>
      generated.push(buildBunpoQuestion(b, bunpoPool, pool.bunpo)),
    );
  }

  return shuffleArray(generated).slice(0, safeCount);
}

export interface TypingQuizQuestion {
  id: string;
  mode: 'typing' | 'dictation';
  itemId: string;
  itemType: 'vocab';
  chapter: number;
  categoryLabel: string;
  japanese: string;
  furigana: string;
  meaning: string;
  notes?: string;
  audioText: string;
  hint: string;
}

function getVocabTypingHint(target: VocabItem): string {
  const baseReading = (target.furigana || target.japanese)
    .replace(/[〜～~]/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  const firstChar = baseReading[0] ?? target.japanese[0] ?? '';
  const lengthTip =
    baseReading.length > 0
      ? `Diawali "${firstChar}..." (${baseReading.length} huruf kana)`
      : '';
  return [lengthTip, target.notes].filter(Boolean).join(' • ');
}

function buildTypingQuestion(
  target: VocabItem,
  mode: 'typing' | 'dictation',
): TypingQuizQuestion {
  const audioText = resolveSpeechText(target.furigana, target.japanese);
  const hint =
    mode === 'typing'
      ? getVocabTypingHint(target)
      : [`Arti: "${target.meaning}"`, target.notes].filter(Boolean).join(' • ');

  return {
    id: `q-${mode}-${target.id}-${Math.random().toString(36).slice(2, 7)}`,
    mode,
    itemId: target.id,
    itemType: 'vocab',
    chapter: target.chapter,
    categoryLabel:
      target.category === 'main' ? 'Kosakata Utama' : 'Kata Referensi',
    japanese: target.japanese,
    furigana: target.furigana,
    meaning: target.meaning,
    notes: target.notes,
    audioText,
    hint,
  };
}

function filterTypingWrongVocab(
  srsMap: SrsStoreMap,
  pool: LearningDataPool,
): VocabItem[] {
  const vocabById = new Map(pool.vocab.map((v) => [v.id, v]));
  const seenPairs = new Set<string>();
  const result: VocabItem[] = [];

  for (const item of getWrongSrsItems(srsMap)) {
    if (item.itemType !== 'vocab') continue;
    const vocab = vocabById.get(item.itemId);
    if (!vocab) continue;
    const pairKey = makeVocabPairKey(vocab.japanese, vocab.furigana);
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    result.push(vocab);
  }
  return result;
}

function filterChapterTypingVocab(
  chapters: number[],
  vocabFilter: TypingVocabFilter,
  pool: LearningDataPool,
): VocabItem[] {
  const chapterSet = new Set(chapters);
  const filtered = pool.vocab.filter((v) => {
    if (!chapterSet.has(v.chapter)) return false;
    if (vocabFilter === 'main') return v.category === 'main';
    if (vocabFilter === 'reference') return v.category === 'reference';
    return true;
  });
  return deduplicateVocabByPair(filtered);
}

export function getAvailableTypingPoolSize(
  sourceMode: QuizSourceMode,
  chapters: number[],
  vocabFilter: TypingVocabFilter,
  srsMap: SrsStoreMap,
  pool: LearningDataPool,
): number {
  if (sourceMode === 'wrong') {
    return filterTypingWrongVocab(srsMap, pool).length;
  }
  return filterChapterTypingVocab(chapters, vocabFilter, pool).length;
}

export function buildTypingQuestionForItem(
  itemId: string,
  mode: 'typing' | 'dictation',
  pool: LearningDataPool,
): TypingQuizQuestion | null {
  const target = pool.vocab.find((v) => v.id === itemId);
  if (!target) return null;
  return buildTypingQuestion(target, mode);
}

export function generateTypingQuizQuestions(params: {
  mode: 'typing' | 'dictation';
  sourceMode: QuizSourceMode;
  chapters: number[];
  vocabFilter: TypingVocabFilter;
  count: number;
  srsMap: SrsStoreMap;
  pool: LearningDataPool;
}): TypingQuizQuestion[] {
  const { mode, sourceMode, chapters, vocabFilter, count, srsMap, pool } =
    params;

  const requested = Number.isFinite(count) ? Math.floor(count) : 0;
  if (requested <= 0) return [];
  const safeCount = Math.min(MAX_QUIZ_QUESTION_COUNT, requested);

  const candidates =
    sourceMode === 'wrong'
      ? filterTypingWrongVocab(srsMap, pool)
      : filterChapterTypingVocab(chapters, vocabFilter, pool);

  return shuffleArray(candidates)
    .slice(0, safeCount)
    .map((vocab) => buildTypingQuestion(vocab, mode));
}
