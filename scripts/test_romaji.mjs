import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const jiti = createJiti(import.meta.url);

// Setup lightweight window.localStorage mock before importing browser modules
const mockStore = new Map();
let quotaFailKeys = new Set();

const mockLocalStorage = {
  getItem(key) {
    return mockStore.has(key) ? mockStore.get(key) : null;
  },
  setItem(key, value) {
    if (quotaFailKeys.has(key)) {
      const err = new Error(`QuotaExceededError for ${key}`);
      err.name = 'QuotaExceededError';
      err.code = 22;
      throw err;
    }
    mockStore.set(key, String(value));
  },
  removeItem(key) {
    mockStore.delete(key);
  },
  clear() {
    mockStore.clear();
  },
};

globalThis.window = {
  localStorage: mockLocalStorage,
};

const romajiMod = await jiti.import(path.join(rootDir, 'src/utils/romajiToKana.ts'));
const storageMod = await jiti.import(path.join(rootDir, 'src/utils/storage.ts'));
const srsMod = await jiti.import(path.join(rootDir, 'src/services/srsService.ts'));
const customMod = await jiti.import(path.join(rootDir, 'src/utils/customDataStorage.ts'));
const kanaMod = await jiti.import(path.join(rootDir, 'src/data/kana.ts'));
const conjMod = await jiti.import(path.join(rootDir, 'src/utils/conjugation.ts'));
const numbersMod = await jiti.import(path.join(rootDir, 'src/utils/numbersQuizGenerator.ts'));

const { convertRomajiToKana, isTypingAnswerCorrect } = romajiMod;
const {
  STORAGE_KEY,
  clearStorageWriteWarning,
  createDefaultProgress,
  getStorageWriteWarning,
  saveProgress,
  subscribeStorageWriteWarning,
  validateAndParseBackup,
} = storageMod;
const {
  SRS_STORAGE_KEY,
  calculateNextSrsState,
  previewIntervalLabel,
  saveSrsState,
} = srsMod;
const { CUSTOM_DATA_STORAGE_KEY, createEmptyCustomData, saveCustomData } = customMod;
const { KANA_STATS_STORAGE_KEY, sanitizeKanaStats, saveKanaStats } = kanaMod;
const {
  CONJUGATION_STATS_STORAGE_KEY,
  sanitizeConjugationStats,
  saveConjugationStats,
} = conjMod;
const { buildNumbersQuestion, generateNumbersQuizQuestions, getAvailableNumbersPoolSize } = numbersMod;

let passed = 0;

// 1. Required romaji nn cases + isTypingAnswerCorrect
const requiredCases = [
  { romaji: 'minna', expected: 'みんな', kanji: '皆', furigana: 'みんな' },
  { romaji: 'konnichiwa', expected: 'こんにちは', kanji: 'こんにちは', furigana: 'こんにちは' },
  { romaji: 'onna', expected: 'おんな', kanji: '女', furigana: 'おんな' },
  { romaji: 'donna', expected: 'どんな', kanji: 'どんな', furigana: 'どんな' },
  { romaji: 'annai', expected: 'あんない', kanji: '案内', furigana: 'あんない' },
  { romaji: 'kinniku', expected: 'きんにく', kanji: '筋肉', furigana: 'きんにく' },
];

for (const tc of requiredCases) {
  const actual = convertRomajiToKana(tc.romaji);
  assert.equal(actual, tc.expected, `${tc.romaji} expected ${tc.expected}, got ${actual}`);
  assert.equal(
    isTypingAnswerCorrect(tc.romaji, tc.kanji, tc.furigana),
    true,
    `isTypingAnswerCorrect failed for ${tc.romaji} against ${tc.kanji} (${tc.furigana})`,
  );
  passed += 2;
}

// 2. Additional romaji edge cases
const extraCases = [
  ['こんにちwa', 'hiragana', false, 'こんにちは'],
  ['konbanwa', 'hiragana', false, 'こんばんは'],
  ['denwa', 'hiragana', false, 'でんわ'],
  ['watashi', 'hiragana', false, 'わたし'],
  ['konnya', 'hiragana', false, 'こんにゃ'],
  ['konnyaku', 'hiragana', false, 'こんにゃく'],
  ['honn', 'hiragana', false, 'ほん'],
  ['nn', 'hiragana', false, 'ん'],
  ['tennki', 'hiragana', false, 'てんき'],
  ['minnna', 'hiragana', false, 'みんな'],
  ["kin'en", 'hiragana', false, 'きんえn'],
  ["kin'en", 'hiragana', true, 'きんえん'],
  ["kin'enn", 'hiragana', false, 'きんえん'],
  ["hon'yaku", 'hiragana', false, 'ほんやく'],
  ['thi', 'katakana', false, 'ティ'],
  ['pa-thi-', 'katakana', false, 'パーティー'],
  ['hon', 'hiragana', true, 'ほん'],
  ['nihon', 'hiragana', false, 'にほn'],
];

for (const [input, target, flushFinalN, expected] of extraCases) {
  const actual = convertRomajiToKana(input, target, { flushFinalN });
  assert.equal(actual, expected, `${input} (${target}) expected ${expected}, got ${actual}`);
  passed++;
}

assert.equal(isTypingAnswerCorrect('こんにちわ', 'こんにちは', 'こんにちは'), true);
assert.equal(isTypingAnswerCorrect('こんばんわ', 'こんばんは', 'こんばんは'), true);
passed += 2;

// 3. SRS requeue & label checks
assert.equal(previewIntervalLabel(undefined, 'again'), 'Ulangi sesi');
const sampleSrs = {
  itemId: 'vc-1',
  itemType: 'vocab',
  interval: 1,
  easeFactor: 2.3,
  repetitions: 0,
  nextReviewDate: '2026-12-15',
  wrongCount: 4,
  lastReviewed: '2026-12-14',
};
assert.equal(previewIntervalLabel(sampleSrs, 'again'), 'Ulangi sesi');
assert.equal(previewIntervalLabel(sampleSrs, 'good', { isRequeued: true }), 'Selesai sesi');

const requeuedNext = calculateNextSrsState(sampleSrs, 'vc-1', 'vocab', 'good', {
  isRequeued: true,
});
assert.deepEqual(requeuedNext, sampleSrs, 'Requeued card should keep wrongCount and schedule intact');

const regularNext = calculateNextSrsState(sampleSrs, 'vc-1', 'vocab', 'good');
assert.equal(regularNext.wrongCount, 3, 'Normal good rating decrements wrongCount');
assert.equal(regularNext.repetitions, 1);
passed += 6;

// 4. QuotaExceededError reporting & clearing across all 5 storage writers
let warningEvents = 0;
const unsubscribe = subscribeStorageWriteWarning(() => {
  warningEvents++;
});

const writerChecks = [
  { key: STORAGE_KEY, fn: () => saveProgress(createDefaultProgress()) },
  { key: SRS_STORAGE_KEY, fn: () => saveSrsState({ 'vocab:vc-1': sampleSrs }) },
  { key: CUSTOM_DATA_STORAGE_KEY, fn: () => saveCustomData(createEmptyCustomData()) },
  { key: KANA_STATS_STORAGE_KEY, fn: () => saveKanaStats({}) },
  { key: CONJUGATION_STATS_STORAGE_KEY, fn: () => saveConjugationStats({}) },
];

for (const { key, fn } of writerChecks) {
  clearStorageWriteWarning();
  const prevEvents = warningEvents;
  quotaFailKeys = new Set([key]);
  fn();
  const warning = getStorageWriteWarning();
  assert.ok(warning, `Expected storage warning when ${key} throws QuotaExceededError`);
  assert.equal(warning.code, 'quota_exceeded');
  assert.equal(warning.storageKey, key);
  assert.ok(warningEvents > prevEvents, `Expected subscriber notification for ${key}`);

  // Successful write to same key clears the warning
  quotaFailKeys = new Set();
  fn();
  assert.equal(getStorageWriteWarning(), null, `Expected warning to clear after successful write to ${key}`);
  passed += 2;
}
unsubscribe();

// 5. Backup validation & kana/conjugation sanitizers
const validBackup = validateAndParseBackup(
  JSON.stringify({
    version: 1,
    xp: 50,
    completedChapters: [1],
    kanaStats: {
      'hiragana:あ': {
        kana: 'あ',
        romaji: 'a',
        script: 'hiragana',
        group: 'seion',
        correct: 3,
        wrong: 1,
      },
      bad: 'ignored',
    },
    conjugationStats: {
      g2_te: {
        ruleKey: 'g2_te',
        ruleLabel: 'Bentuk-て Gol. II (+て)',
        form: 'te',
        correct: 4,
        wrong: 0,
      },
      bad: null,
    },
  }),
);
assert.equal(validBackup.ok, true);
assert.equal(Object.keys(sanitizeKanaStats(validBackup.raw.kanaStats)).length, 1);
assert.equal(Object.keys(sanitizeConjugationStats(validBackup.raw.conjugationStats)).length, 1);
passed += 3;

// 6. numbersQuizGenerator 300 trapKana check
const bigCount = getAvailableNumbersPoolSize(['big_numbers']);
const allBigQuestions = generateNumbersQuizQuestions({
  categories: ['big_numbers'],
  direction: 'visual_to_kana',
  count: bigCount,
});
const q300 = allBigQuestions.find((q) => q.entry.id === 'num-big-300');
assert.ok(q300, 'Expected num-big-300 question');
const entry300 = q300.entry;
assert.equal(entry300.kana, 'さんびゃく');
assert.equal((entry300.trapKana ?? []).includes('さんびゃく'), false, '300 traps must not include correct answer さんびゃく');

for (let i = 0; i < 10; i++) {
  const q = buildNumbersQuestion(entry300, 'visual_to_kana');
  assert.equal(q.options.length, 4);
  const labels = new Set(q.options.map((o) => o.label));
  assert.equal(labels.size, 4, 'Question 300 must have 4 unique options');
  const correctOpts = q.options.filter((o) => o.isCorrect);
  assert.equal(correctOpts.length, 1);
  assert.equal(correctOpts[0].label, 'さんびゃく');
}
passed += 3;

console.log(`PASS: ${passed} assertions across romaji, SRS, storage quota warnings, backup sanitizers, and numbers 300.`);
