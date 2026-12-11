import type {
  BunpoExample,
  BunpoItem,
  CustomLearningData,
  KanjiExample,
  KanjiItem,
  KanjiLevel,
  MinnaLevel,
  VocabCategory,
  VocabItem,
} from '../types/learning';

export const CUSTOM_DATA_STORAGE_KEY = 'nihongo_pwa_custom_data_v1';

export function createEmptyCustomData(): CustomLearningData {
  return {
    vocab: [],
    kanji: [],
    bunpo: [],
  };
}

function sanitizeMinnaLevel(val: unknown, chapter: number): MinnaLevel {
  if (val === 1 || val === 2) return val;
  return chapter > 25 ? 2 : 1;
}

function sanitizeChapter(val: unknown): number {
  if (typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 50) {
    return val;
  }
  return 1;
}

function sanitizeVocab(raw: unknown): VocabItem[] {
  if (!Array.isArray(raw)) return [];
  const out: VocabItem[] = [];
  const seenIds = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
    const japanese =
      typeof obj.japanese === 'string' && obj.japanese.trim()
        ? obj.japanese.trim()
        : null;
    const meaning =
      typeof obj.meaning === 'string' && obj.meaning.trim()
        ? obj.meaning.trim()
        : null;
    if (!id || !japanese || !meaning || seenIds.has(id)) continue;

    const chapter = sanitizeChapter(obj.chapter);
    const minnaLevel = sanitizeMinnaLevel(obj.minnaLevel, chapter);
    const category: VocabCategory =
      obj.category === 'reference' ? 'reference' : 'main';
    const furigana =
      typeof obj.furigana === 'string' && obj.furigana.trim()
        ? obj.furigana.trim()
        : japanese;
    const notes =
      typeof obj.notes === 'string' && obj.notes.trim()
        ? obj.notes.trim()
        : undefined;

    seenIds.add(id);
    out.push({
      id,
      minnaLevel,
      chapter,
      category,
      japanese,
      furigana,
      meaning,
      ...(notes ? { notes } : {}),
      isCustom: true,
    });
  }
  return out;
}

function sanitizeKanji(raw: unknown): KanjiItem[] {
  if (!Array.isArray(raw)) return [];
  const out: KanjiItem[] = [];
  const seenIds = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
    const character =
      typeof obj.character === 'string' && obj.character.trim()
        ? obj.character.trim()
        : null;
    const meaning =
      typeof obj.meaning === 'string' && obj.meaning.trim()
        ? obj.meaning.trim()
        : null;
    if (!id || !character || !meaning || seenIds.has(id)) continue;

    const level: KanjiLevel =
      obj.level === 'N4' || obj.level === 'N3' ? obj.level : 'N5';
    const onyomi = Array.isArray(obj.onyomi)
      ? obj.onyomi.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : [];
    const kunyomi = Array.isArray(obj.kunyomi)
      ? obj.kunyomi.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : [];
    const examples: KanjiExample[] = Array.isArray(obj.examples)
      ? obj.examples
          .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
          .map((ex) => ({
            word: typeof ex.word === 'string' ? ex.word.trim() : '',
            reading: typeof ex.reading === 'string' ? ex.reading.trim() : '',
            meaning: typeof ex.meaning === 'string' ? ex.meaning.trim() : '',
          }))
          .filter((ex) => ex.word.length > 0 && ex.meaning.length > 0)
      : [];

    const chapter =
      typeof obj.chapter === 'number' &&
      Number.isInteger(obj.chapter) &&
      obj.chapter >= 1 &&
      obj.chapter <= 50
        ? obj.chapter
        : undefined;
    const mnemonic =
      typeof obj.mnemonic === 'string' && obj.mnemonic.trim()
        ? obj.mnemonic.trim()
        : undefined;

    seenIds.add(id);
    out.push({
      id,
      character,
      level,
      meaning,
      onyomi,
      kunyomi,
      examples,
      ...(chapter !== undefined ? { chapter } : {}),
      ...(mnemonic ? { mnemonic } : {}),
      isCustom: true,
    });
  }
  return out;
}

function sanitizeBunpo(raw: unknown): BunpoItem[] {
  if (!Array.isArray(raw)) return [];
  const out: BunpoItem[] = [];
  const seenIds = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
    const pattern =
      typeof obj.pattern === 'string' && obj.pattern.trim()
        ? obj.pattern.trim()
        : null;
    const meaning =
      typeof obj.meaning === 'string' && obj.meaning.trim()
        ? obj.meaning.trim()
        : null;
    const explanation =
      typeof obj.explanation === 'string' && obj.explanation.trim()
        ? obj.explanation.trim()
        : null;
    if (!id || !pattern || !meaning || !explanation || seenIds.has(id)) {
      continue;
    }

    const chapter = sanitizeChapter(obj.chapter);
    const minnaLevel = sanitizeMinnaLevel(obj.minnaLevel, chapter);
    const examples: BunpoExample[] = Array.isArray(obj.examples)
      ? obj.examples
          .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
          .map((ex) => ({
            japanese: typeof ex.japanese === 'string' ? ex.japanese.trim() : '',
            furigana: typeof ex.furigana === 'string' ? ex.furigana.trim() : '',
            meaning: typeof ex.meaning === 'string' ? ex.meaning.trim() : '',
          }))
          .filter((ex) => ex.japanese.length > 0 && ex.meaning.length > 0)
      : [];

    seenIds.add(id);
    out.push({
      id,
      minnaLevel,
      chapter,
      pattern,
      meaning,
      explanation,
      examples,
      isCustom: true,
    });
  }
  return out;
}

export function sanitizeCustomData(raw: unknown): CustomLearningData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyCustomData();
  }
  const obj = raw as Record<string, unknown>;
  return {
    vocab: sanitizeVocab(obj.vocab),
    kanji: sanitizeKanji(obj.kanji),
    bunpo: sanitizeBunpo(obj.bunpo),
  };
}

export function loadCustomData(): CustomLearningData {
  if (typeof window === 'undefined') return createEmptyCustomData();
  try {
    const raw = window.localStorage.getItem(CUSTOM_DATA_STORAGE_KEY);
    if (!raw) return createEmptyCustomData();
    return sanitizeCustomData(JSON.parse(raw));
  } catch {
    return createEmptyCustomData();
  }
}

export function saveCustomData(data: CustomLearningData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCustomData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CUSTOM_DATA_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
