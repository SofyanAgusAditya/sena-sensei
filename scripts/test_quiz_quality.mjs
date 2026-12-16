import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const memoryStorage = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
    setItem: (key, val) => memoryStorage.set(key, String(val)),
    removeItem: (key) => memoryStorage.delete(key),
    clear: () => memoryStorage.clear(),
  },
};

const jiti = createJiti(import.meta.url, { interopDefault: true });

const chaptersMod = await jiti.import(path.join(rootDir, 'src/data/chapters.ts'));
const quizMod = await jiti.import(path.join(rootDir, 'src/utils/quizGenerator.ts'));
const sentenceQuizMod = await jiti.import(path.join(rootDir, 'src/utils/sentenceQuizGenerator.ts'));
const conjugationMod = await jiti.import(path.join(rootDir, 'src/utils/conjugation.ts'));
const romajiMod = await jiti.import(path.join(rootDir, 'src/utils/romajiToKana.ts'));

const { VOCAB_LIST, BUNPO_LIST, KANJI_LIST, SESSIONS_DATA, CHAPTERS } = chaptersMod;
const {
  generateQuizQuestions,
  getAvailableQuestionPoolSize,
  buildTypingQuestionForItem,
  shortenIndonesianMeaning,
} = quizMod;
const { generateParticleQuestions, generateSentenceOrderQuestions, splitSentenceIntoChunks } = sentenceQuizMod;
const { VERBS_LIST, conjugateVerb, getPoliteConjugationVariant } = conjugationMod;
const { isTypingAnswerCorrect } = romajiMod;

const pool = {
  vocab: VOCAB_LIST,
  bunpo: BUNPO_LIST,
  kanji: KANJI_LIST,
};
const allChapters = CHAPTERS.map((c) => c.chapter);

// 1. Audit Bunpou cloze questions across all 1,500 curated variants (30 per chapter across all 50 chapters)
assert.equal(BUNPO_LIST.length, 253, 'Expected 253 BUNPO_LIST entries');
const bunpoIdSetAll = new Set(BUNPO_LIST.map((b) => b.id));
const bunpoQuestions = [];
for (const ch of allChapters) {
  assert.equal(
    getAvailableQuestionPoolSize('chapters', [ch], 'bunpo', {}, pool),
    30,
    `Expected pool size 30 for Bab ${ch} bunpo`
  );
  const chQuestions = generateQuizQuestions({
    sourceMode: 'chapters',
    chapters: [ch],
    category: 'bunpo',
    count: 100,
    srsMap: {},
    pool,
  });
  assert.equal(
    chQuestions.length,
    30,
    `Expected 30 bunpo questions for Bab ${ch}, got ${chQuestions.length}`
  );
  const seenChapterSentences = new Set();
  for (const q of chQuestions) {
    assert.equal(q.chapter, ch, `Expected chapter ${ch} for ${q.itemId}, got ${q.chapter}`);
    const correctOpt = q.options.find((o) => o.id === q.correctOptionId);
    assert.ok(correctOpt, `Missing correct option for ${q.itemId}`);
    const fullSentence = `${q.clozeBefore}${correctOpt.mainText}${q.clozeAfter}`.replace(/\s+/g, '');
    assert.ok(
      !seenChapterSentences.has(fullSentence),
      `Duplicate full sentence in generated Bab ${ch} quiz (${q.itemId}): ${fullSentence}`
    );
    seenChapterSentences.add(fullSentence);
  }
  bunpoQuestions.push(...chQuestions);
}
assert.equal(
  getAvailableQuestionPoolSize('chapters', allChapters, 'bunpo', {}, pool),
  1500,
  'Expected total bunpo pool size 1500 across Bab 1-50'
);
assert.equal(bunpoQuestions.length, 1500, `Expected all 1500 bunpo questions, got ${bunpoQuestions.length}`);

const seenBunpoIds = new Set();
for (const q of bunpoQuestions) {
  assert.equal(q.layout, 'bunpo_cloze', `Unexpected layout for ${q.itemId}: ${q.layout}`);
  assert.equal(q.optionsAreJapanese, true, `Expected Japanese options for ${q.itemId}`);
  assert.ok(bunpoIdSetAll.has(q.itemId), `Expected itemId ${q.itemId} to match BUNPO_LIST pattern ID`);
  seenBunpoIds.add(q.itemId);

  assert.equal(typeof q.clozeBefore, 'string', `Missing clozeBefore for ${q.itemId}`);
  assert.equal(typeof q.clozeAfter, 'string', `Missing clozeAfter for ${q.itemId}`);
  const joined = `${q.clozeBefore} (   ) ${q.clozeAfter}`;
  assert.ok(!joined.includes('...') && !joined.includes('…'), `Raw ellipsis found in ${q.itemId}: ${joined}`);
  assert.ok(!/[。、][。、]|[？?][。.]/.test(joined), `Double punctuation in ${q.itemId}: ${joined}`);

  assert.equal(q.options.length, 4, `Expected 4 options for ${q.itemId}`);
  const optTexts = new Set(q.options.map((o) => o.mainText));
  assert.equal(optTexts.size, 4, `Expected 4 unique option texts for ${q.itemId}`);
  const correctOpt = q.options.find((o) => o.id === q.correctOptionId);
  assert.ok(correctOpt, `Missing correct option for ${q.itemId}`);

  for (const opt of q.options) {
    assert.ok(
      !/[A-Za-z~～\[\]()]/.test(opt.mainText),
      `Option contains raw placeholder/Latin in ${q.itemId}: ${opt.mainText}`
    );
  }

  if (q.hint) {
    assert.ok(!q.hint.includes(correctOpt.mainText), `Hint leaks answer in ${q.itemId}: ${q.hint}`);
  }
  assert.ok(q.sentenceMeaning && q.sentenceMeaning.trim().length > 0, `Missing sentenceMeaning in ${q.itemId}`);
  assert.ok(q.explanation && q.explanation.trim().length > 0, `Missing explanation in ${q.itemId}`);
}
assert.equal(seenBunpoIds.size, 253, `Expected all 253 bunpo pattern IDs covered, got ${seenBunpoIds.size}`);

// 1b. Audit ALL entries in src/data/bunpoQuiz.json directly (including multi-variant Bab 1-50)
const bunpoQuizEntries = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src/data/bunpoQuiz.json'), 'utf8')
);
const bunpoIdSet = new Set(BUNPO_LIST.map((b) => b.id));
const bunpoChapterMap = new Map(BUNPO_LIST.map((b) => [b.id, b.chapter]));
const seenEntryIds = new Set();
const entriesPerBunpoId = new Map();
const entriesPerChapter = new Map();
const sentencesPerBunpoId = new Map();
const sentencesPerChapter = new Map();
const seenBab1to35Sentences = new Set();
const seenBab36to50Sentences = new Set();
const hasKanjiRegex = /[\u4E00-\u9FFF々]/;

for (const entry of bunpoQuizEntries) {
  assert.ok(typeof entry.id === 'string' && entry.id.trim().length > 0, `Missing entry.id for ${entry.bunpoId}`);
  assert.ok(!seenEntryIds.has(entry.id), `Duplicate bunpoQuiz entry id: ${entry.id}`);
  seenEntryIds.add(entry.id);

  assert.ok(bunpoIdSet.has(entry.bunpoId), `Unknown bunpoId in bunpoQuiz.json: ${entry.bunpoId} (${entry.id})`);
  entriesPerBunpoId.set(entry.bunpoId, (entriesPerBunpoId.get(entry.bunpoId) || 0) + 1);
  const entryChapter = bunpoChapterMap.get(entry.bunpoId);
  entriesPerChapter.set(entryChapter, (entriesPerChapter.get(entryChapter) || 0) + 1);

  assert.equal(typeof entry.sentenceBefore, 'string', `Missing sentenceBefore in ${entry.id}`);
  assert.equal(typeof entry.sentenceAfter, 'string', `Missing sentenceAfter in ${entry.id}`);
  const joinedEntry = `${entry.sentenceBefore} (   ) ${entry.sentenceAfter}`;
  assert.ok(!joinedEntry.includes('...') && !joinedEntry.includes('…'), `Raw ellipsis found in ${entry.id}: ${joinedEntry}`);
  assert.ok(!/[。、][。、]|[？?][。.]/.test(joinedEntry), `Double punctuation in ${entry.id}: ${joinedEntry}`);

  assert.ok(entry.correct && typeof entry.correct.text === 'string' && entry.correct.text.length > 0, `Missing correct option in ${entry.id}`);
  assert.ok(Array.isArray(entry.distractors) && entry.distractors.length === 3, `Expected 3 distractors in ${entry.id}`);

  const optionSpecs = [entry.correct, ...entry.distractors];
  const optionTexts = optionSpecs.map((o) => o.text);
  assert.equal(new Set(optionTexts).size, 4, `Expected 4 unique options in ${entry.id}: ${optionTexts.join(', ')}`);
  assert.ok(optionTexts.includes(entry.correct.text), `Correct answer missing from options in ${entry.id}`);
  for (const spec of optionSpecs) {
    assert.ok(!/[A-Za-z~～\[\]()]/.test(spec.text), `Option contains raw placeholder/Latin in ${entry.id}: ${spec.text}`);
    if (hasKanjiRegex.test(spec.text)) {
      assert.ok(
        spec.furigana && !hasKanjiRegex.test(spec.furigana),
        `Option with kanji missing valid furigana in ${entry.id}: ${spec.text} (${spec.furigana})`
      );
    }
  }

  if (hasKanjiRegex.test(entry.sentenceBefore)) {
    assert.ok(
      entry.furiganaBefore && !hasKanjiRegex.test(entry.furiganaBefore),
      `sentenceBefore with kanji missing valid furiganaBefore in ${entry.id}`
    );
  }
  if (hasKanjiRegex.test(entry.sentenceAfter)) {
    assert.ok(
      entry.furiganaAfter && !hasKanjiRegex.test(entry.furiganaAfter),
      `sentenceAfter with kanji missing valid furiganaAfter in ${entry.id}`
    );
  }

  if (entry.hint) {
    assert.ok(!entry.hint.includes(entry.correct.text), `Hint leaks answer in ${entry.id}: ${entry.hint}`);
  }
  assert.ok(entry.meaning && entry.meaning.trim().length > 0, `Missing meaning in ${entry.id}`);
  assert.ok(entry.explanation && entry.explanation.trim().length > 0, `Missing explanation in ${entry.id}`);

  const fullSentence = `${entry.sentenceBefore}${entry.correct.text}${entry.sentenceAfter}`.replace(/\s+/g, '');
  if (!sentencesPerBunpoId.has(entry.bunpoId)) sentencesPerBunpoId.set(entry.bunpoId, new Set());
  const seenSentences = sentencesPerBunpoId.get(entry.bunpoId);
  assert.ok(!seenSentences.has(fullSentence), `Duplicate full sentence for ${entry.bunpoId} in ${entry.id}: ${fullSentence}`);
  seenSentences.add(fullSentence);
  if (!sentencesPerChapter.has(entryChapter)) sentencesPerChapter.set(entryChapter, new Set());
  const seenChapterSentences = sentencesPerChapter.get(entryChapter);
  assert.ok(!seenChapterSentences.has(fullSentence), `Duplicate full sentence in Bab ${entryChapter} in ${entry.id}: ${fullSentence}`);
  seenChapterSentences.add(fullSentence);
  if (entryChapter >= 1 && entryChapter <= 35) {
    assert.ok(!seenBab1to35Sentences.has(fullSentence), `Duplicate full sentence across Bab 1-35 in ${entry.id}: ${fullSentence}`);
    seenBab1to35Sentences.add(fullSentence);
  }
  if (entryChapter >= 36 && entryChapter <= 50) {
    assert.ok(!seenBab36to50Sentences.has(fullSentence), `Duplicate full sentence across Bab 36-50 in ${entry.id}: ${fullSentence}`);
    seenBab36to50Sentences.add(fullSentence);
  }
}

for (const b of BUNPO_LIST) {
  const ch = bunpoChapterMap.get(b.id);
  const count = entriesPerBunpoId.get(b.id) || 0;
  if (ch >= 1 && ch <= 50) {
    assert.ok(count >= 5, `Expected >= 5 variants for Bab ${ch} pattern ${b.id}, got ${count}`);
  } else {
    assert.ok(count >= 1, `Expected >= 1 entry for Bab ${ch} pattern ${b.id}, got ${count}`);
  }
}

for (let ch = 1; ch <= 50; ch++) {
  assert.equal(
    entriesPerChapter.get(ch),
    30,
    `Expected exactly 30 bunpoQuiz entries for Bab ${ch}, got ${entriesPerChapter.get(ch)}`
  );
  assert.equal(
    sentencesPerChapter.get(ch)?.size,
    30,
    `Expected 30 unique sentences in Bab ${ch}, got ${sentencesPerChapter.get(ch)?.size}`
  );
}

const flagship = bunpoQuestions.find((q) => q.itemId === 'b-32-01');
assert.ok(flagship, 'Expected flagship b-32-01 question');

const b3405Variants = bunpoQuestions.filter((q) => q.itemId === 'b-34-05');
assert.ok(b3405Variants.length >= 5, `Expected >= 5 b-34-05 bunpo variants, got ${b3405Variants.length}`);
for (const variant of b3405Variants) {
  const optionTexts = variant.options.map((o) => o.mainText);
  assert.ok(!optionTexts.includes('それから'), 'b-34-05 must not include ambiguous distractor それから');
  assert.ok(optionTexts.includes('ときどき'), 'b-34-05 should include contrasting distractor ときどき');
}

assert.equal(shortenIndonesianMeaning('Maaf, dengan Bapak/Ibu siapa ya?'), 'Maaf, dengan Bapak/Ibu siapa ya');
assert.equal(shortenIndonesianMeaning('Mau tambah secangkir/segelas lagi?'), 'Mau tambah secangkir/segelas lagi');
assert.equal(shortenIndonesianMeaning('Upacara penerimaan siswa/mahasiswa baru'), 'Upacara penerimaan siswa/mahasiswa baru');
assert.equal(shortenIndonesianMeaning('Guru, dosen, instruktur'), 'Guru / dosen');

// 2. Audit Vocab & Kanji concise prompts and Indonesian option trimming
const allowedPrompts = {
  vocab_jp_to_id: 'Arti dari:',
  vocab_id_to_jp: 'Pilih bahasa Jepang untuk:',
  kanji_to_id: 'Arti dari Kanji:',
  id_to_kanji: 'Pilih Kanji untuk:',
};

for (const category of ['vocab_main', 'vocab_reference', 'kanji']) {
  const questions = generateQuizQuestions({
    sourceMode: 'chapters',
    chapters: allChapters,
    category,
    count: 200,
    srsMap: {},
    pool,
    kanjiLevelFilter: 'ALL',
  });
  assert.ok(questions.length > 0, `No questions generated for ${category}`);
  for (const q of questions) {
    assert.equal(
      q.promptTitle,
      allowedPrompts[q.layout],
      `Unexpected promptTitle for ${q.layout} (${q.itemId}): ${q.promptTitle}`
    );
    assert.equal(q.options.length, 4, `Expected 4 options for ${q.itemId}`);
    const correctOpt = q.options.find((o) => o.id === q.correctOptionId);
    assert.ok(correctOpt, `Missing correct option for ${q.itemId}`);

    if (!q.optionsAreJapanese) {
      for (const opt of q.options) {
        assert.ok(!/[()]/.test(opt.mainText), `Indonesian option has parentheses (${q.itemId}): ${opt.mainText}`);
        const slashParts = opt.mainText.split(/\s+\/\s+/).filter(Boolean);
        assert.ok(slashParts.length <= 2, `Too many meanings in option (${q.itemId}): ${opt.mainText}`);
      }
    }
    if (q.hint) {
      assert.ok(!q.hint.includes(correctOpt.mainText), `Hint leaks answer in ${q.itemId}: ${q.hint}`);
    }
  }
}

const mixedQuestions = generateQuizQuestions({
  sourceMode: 'chapters',
  chapters: allChapters,
  category: 'mixed',
  count: 20,
  srsMap: {},
  pool,
});
assert.equal(mixedQuestions.length, 20, `Expected 20 mixed questions, got ${mixedQuestions.length}`);
const mixedTypes = new Set(mixedQuestions.map((q) => q.itemType));
assert.ok(mixedTypes.has('vocab') && mixedTypes.has('kanji') && mixedTypes.has('bunpo'), `Mixed missing types: ${[...mixedTypes]}`);

// 2b. Bab 1 Bunpou pool size, 30 unique questions, Mixed proportionality, and customData fallback
assert.equal(
  getAvailableQuestionPoolSize('chapters', [1], 'bunpo', {}, pool),
  30,
  'Bab 1 bunpo pool size must be 30'
);
const bab1BunpoIds = new Set(BUNPO_LIST.filter((b) => b.chapter === 1).map((b) => b.id));
const bab1Bunpo30 = generateQuizQuestions({
  sourceMode: 'chapters',
  chapters: [1],
  category: 'bunpo',
  count: 30,
  srsMap: {},
  pool,
});
assert.equal(bab1Bunpo30.length, 30, `Expected 30 Bab 1 bunpo questions, got ${bab1Bunpo30.length}`);
const bab1Sentences = new Set();
for (const q of bab1Bunpo30) {
  assert.equal(q.chapter, 1);
  assert.equal(q.itemType, 'bunpo');
  assert.ok(bab1BunpoIds.has(q.itemId), `Unexpected Bab 1 bunpo itemId: ${q.itemId}`);
  const ans = q.options.find((o) => o.id === q.correctOptionId);
  assert.ok(ans);
  bab1Sentences.add(`${q.clozeBefore}${ans.mainText}${q.clozeAfter}`.replace(/\s+/g, ''));
}
assert.equal(bab1Sentences.size, 30, `Expected 30 unique Bab 1 bunpo questions, got ${bab1Sentences.size}`);

const bab1VocabUnique = new Set(
  VOCAB_LIST.filter((v) => v.chapter === 1).map((v) => `${v.japanese.trim()}||${v.furigana.trim()}`)
).size;
const bab1KanjiCount = KANJI_LIST.filter((k) => k.chapter === 1).length;
assert.equal(
  getAvailableQuestionPoolSize('chapters', [1], 'mixed', {}, pool),
  bab1VocabUnique + bab1KanjiCount + 30,
  'Bab 1 mixed pool size must include all 30 bunpo variants'
);
const bab1Mixed20 = generateQuizQuestions({
  sourceMode: 'chapters',
  chapters: [1],
  category: 'mixed',
  count: 20,
  srsMap: {},
  pool,
});
assert.equal(bab1Mixed20.length, 20);
const bab1MixedCounts = {
  vocab: bab1Mixed20.filter((q) => q.itemType === 'vocab').length,
  kanji: bab1Mixed20.filter((q) => q.itemType === 'kanji').length,
  bunpo: bab1Mixed20.filter((q) => q.itemType === 'bunpo').length,
};
assert.equal(bab1MixedCounts.vocab, 10, `Expected 10 vocab in Bab 1 mixed(20), got ${bab1MixedCounts.vocab}`);
assert.equal(bab1MixedCounts.kanji, 5, `Expected 5 kanji in Bab 1 mixed(20), got ${bab1MixedCounts.kanji}`);
assert.equal(bab1MixedCounts.bunpo, 5, `Expected 5 bunpo in Bab 1 mixed(20), got ${bab1MixedCounts.bunpo}`);
for (const q of bab1Mixed20) {
  if (q.itemType === 'bunpo') {
    assert.ok(bunpoIdSet.has(q.itemId), `Mixed bunpo itemId must stay valid SRS pattern ID: ${q.itemId}`);
  }
}

const customPool = {
  ...pool,
  bunpo: [
    ...pool.bunpo,
    {
      id: 'bp-custom-test-1',
      minnaLevel: 1,
      chapter: 1,
      pattern: 'N1 じゃなくて N2',
      meaning: 'Bukan N1 melainkan N2',
      explanation: 'Pola percakapan kasual untuk mengoreksi kata benda.',
      examples: [
        {
          japanese: 'コーヒーじゃなくてお茶です。',
          furigana: 'コーヒーじゃなくておちゃです。',
          meaning: 'Bukan kopi, melainkan teh.',
        },
      ],
      isCustom: true,
    },
  ],
};
assert.equal(
  getAvailableQuestionPoolSize('chapters', [1], 'bunpo', {}, customPool),
  31,
  'Custom Bab 1 bunpo item must increase Bab 1 bunpo pool size to 31'
);
const bab1WithCustom = generateQuizQuestions({
  sourceMode: 'chapters',
  chapters: [1],
  category: 'bunpo',
  count: 31,
  srsMap: {},
  pool: customPool,
});
assert.equal(bab1WithCustom.length, 31, `Expected 31 questions with custom bunpo, got ${bab1WithCustom.length}`);
const customQuestions = bab1WithCustom.filter((q) => q.itemId === 'bp-custom-test-1');
assert.equal(customQuestions.length, 1, 'Expected 1 custom bunpo question');
assert.equal(customQuestions[0].layout, 'vocab_id_to_jp');
assert.equal(customQuestions[0].options.length, 4);
assert.equal(new Set(customQuestions[0].options.map((o) => o.mainText)).size, 4);
assert.equal(
  bab1WithCustom.filter((q) => q.layout === 'bunpo_cloze').length,
  30,
  'Expected 30 curated bunpo_cloze questions alongside custom item'
);

// 3. Typing verb jisho acceptance & Conjugation polite acceptance
const naorimasu = VOCAB_LIST.find((v) => v.japanese === '治ります' || v.furigana === 'なおります');
assert.ok(naorimasu, 'Expected 治ります in VOCAB_LIST');
const naorimasuQ = buildTypingQuestionForItem(naorimasu.id, 'typing', pool);
assert.ok(naorimasuQ, 'Expected 治ります typing question');
assert.equal(isTypingAnswerCorrect('なおります', naorimasuQ.japanese, naorimasuQ.furigana, naorimasuQ.acceptedExtraAnswers), true);
assert.equal(isTypingAnswerCorrect('なおる', naorimasuQ.japanese, naorimasuQ.furigana, naorimasuQ.acceptedExtraAnswers), true);
assert.equal(isTypingAnswerCorrect('なおり', naorimasuQ.japanese, naorimasuQ.furigana, naorimasuQ.acceptedExtraAnswers), false);

const hatarakimasu = VERBS_LIST.find((v) => v.japanese === '働きます' || v.furigana === 'はたらきます');
assert.ok(hatarakimasu, 'Expected 働きます in VERBS_LIST');
const potRes = conjugateVerb(hatarakimasu, 'potential');
const politeRes = getPoliteConjugationVariant(potRes);
assert.ok(potRes?.furigana && politeRes?.furigana, 'Expected both plain and polite potential conjugation variants');
assert.equal(
  isTypingAnswerCorrect('はたらける', potRes.japanese, potRes.furigana, [politeRes.japanese, politeRes.furigana].filter(Boolean)),
  true
);
assert.equal(
  isTypingAnswerCorrect('はたらけます', potRes.japanese, potRes.furigana, [politeRes.japanese, politeRes.furigana].filter(Boolean)),
  true
);

// 4. Particle quiz checks across all 50 chapters
const particleQuestions = [];
for (const ch of allChapters) {
  particleQuestions.push(
    ...generateParticleQuestions({
      bunpoList: BUNPO_LIST,
      dokkaiList: SESSIONS_DATA.dokkai,
      chapters: [ch],
      sourceFilter: 'all',
      count: 100,
    })
  );
}
assert.ok(particleQuestions.length >= 400, `Expected >= 400 particle questions, got ${particleQuestions.length}`);

const blockedPairs = [
  ['それ', '、'],
  ['複雑', '、'],
  ['大変', '、'],
  ['丈夫', '、'],
];
for (const pq of particleQuestions) {
  assert.ok(pq.fullSentence.length <= 28, `Particle sentence too long (${pq.fullSentence.length}): ${pq.fullSentence}`);
  for (const [bSuffix, aPrefix] of blockedPairs) {
    assert.ok(
      !(pq.beforeBlank.endsWith(bSuffix) && pq.afterBlank.startsWith(aPrefix)),
      `False-positive particle blank (${bSuffix}___${aPrefix}) in ${pq.fullSentence}`
    );
  }
  assert.ok(
    !/^(そして|それから|しかし|でも|だから|それで|それでは|では)[、。]?$/.test(pq.beforeBlank.trim()),
    `Hanging conjunction before blank in ${pq.fullSentence}`
  );
  if (['は', 'が', 'も'].includes(pq.correctParticle)) {
    for (const alt of ['は', 'が', 'も']) {
      if (alt !== pq.correctParticle) {
        assert.ok(!pq.options.includes(alt), `Ambiguous distractor '${alt}' for '${pq.correctParticle}' in ${pq.fullSentence}`);
      }
    }
  }
  if (pq.correctParticle === 'へ') {
    assert.ok(!pq.options.includes('に'), `Ambiguous 'に' distractor for 'へ' in ${pq.fullSentence}`);
  }
}

// 5. Sentence Order checks across all 50 chapters
const orderQuestions = [];
const emptyOrderChapters = [];
for (const ch of allChapters) {
  const chOrder = generateSentenceOrderQuestions({
    bunpoList: BUNPO_LIST,
    dokkaiList: SESSIONS_DATA.dokkai,
    chapters: [ch],
    sourceFilter: 'all',
    count: 100,
  });
  if (chOrder.length === 0) emptyOrderChapters.push(ch);
  orderQuestions.push(...chOrder);
}
assert.equal(emptyOrderChapters.length, 0, `Empty sentence_order chapters: ${emptyOrderChapters.join(',')}`);
assert.ok(orderQuestions.length >= 300, `Expected >= 300 order questions, got ${orderQuestions.length}`);
assert.deepEqual(
  splitSentenceIntoChunks('私が生まれたのは小さな海の町の病院です。'),
  ['私が', '生まれたのは', '小さな海の', '町の', '病院', 'です。'],
  'のは phrase should split cleanly after のは'
);
const fourChunkSamples = [];
for (const oq of orderQuestions) {
  for (const chunk of oq.chunks) {
    assert.ok(chunk.text.length <= 13, `Chunk exceeds 13 chars (${chunk.text.length}): ${chunk.text}`);
  }
  if (oq.chunks.length <= 4) {
    fourChunkSamples.push(oq);
    assert.equal(
      oq.hint,
      `Kalimat diawali dengan "${oq.chunks[0].text}".`,
      `<=4 chunk hint should reveal only first chunk in ${oq.sourceId}: ${oq.hint}`
    );
  }
}

console.log(
  `PASS: quiz_quality audited ${bunpoQuestions.length} bunpo (${seenBunpoIds.size}/253 patterns covered), mixed+vocab+kanji prompts & trimmed options, typing verb jisho (${naorimasuQ.acceptedExtraAnswers?.join(',')}), conjugation polite (${politeRes.japanese}), ${particleQuestions.length} particle, ${orderQuestions.length} sentence_order (${fourChunkSamples.length} <=4-chunk).`
);

// Print 3 sample Bunpou questions and 3 sample Vocab questions
const bunpoMinna1 = bunpoQuestions.find((q) => q.chapter >= 1 && q.chapter <= 25 && q.itemId === 'b-14-01')
  || bunpoQuestions.find((q) => q.chapter >= 1 && q.chapter <= 25);
const bunpoMinna2 = bunpoQuestions.find((q) => q.chapter >= 26 && q.chapter <= 50 && q.itemId !== 'b-32-01' && q.chapter >= 38)
  || bunpoQuestions.find((q) => q.chapter >= 26 && q.chapter <= 50 && q.itemId !== 'b-32-01');

console.log('\n=== 3 CONTOH SOAL BUNPOU BARU ===');
for (const [idx, q] of [flagship, bunpoMinna1, bunpoMinna2].entries()) {
  const ans = q.options.find((o) => o.id === q.correctOptionId);
  console.log(`\n[Bunpou ${idx + 1}] (${q.itemId} / Bab ${q.chapter})`);
  console.log(`Prompt   : ${q.promptTitle}`);
  console.log(`Kalimat  : ${q.clozeBefore} (   ) ${q.clozeAfter}`);
  console.log(`Pilihan  : ${q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o.mainText}`).join(' | ')}`);
  console.log(`Kunci    : ${ans?.mainText}`);
  console.log(`Umpan Balik: ${q.sentenceMeaning} — ${q.explanation}`);
}

const vocabSamplesRaw = generateQuizQuestions({
  sourceMode: 'chapters',
  chapters: [4, 14, 28, 32],
  category: 'vocab_main',
  count: 40,
  srsMap: {},
  pool,
});
const sampleJpToId = vocabSamplesRaw.find((q) => q.layout === 'vocab_jp_to_id');
const sampleIdToJp = vocabSamplesRaw.find((q) => q.layout === 'vocab_id_to_jp');
const sampleJpToId2 = vocabSamplesRaw.find((q) => q.layout === 'vocab_jp_to_id' && q.itemId !== sampleJpToId?.itemId && q.promptMain?.includes('売'));
const vocabThree = [sampleJpToId, sampleIdToJp, sampleJpToId2 || vocabSamplesRaw.find((q) => q.itemId !== sampleJpToId?.itemId && q.itemId !== sampleIdToJp?.itemId)].filter(Boolean);

console.log('\n=== 3 CONTOH SOAL KOSAKATA BARU ===');
for (const [idx, q] of vocabThree.entries()) {
  const ans = q.options.find((o) => o.id === q.correctOptionId);
  console.log(`\n[Kosakata ${idx + 1}] (${q.itemId} / Bab ${q.chapter} / ${q.layout})`);
  console.log(`Judul    : ${q.promptTitle}`);
  console.log(`Soal     : ${q.promptMain}${q.promptReading ? ` (${q.promptReading})` : ''}`);
  console.log(`Pilihan  : ${q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o.mainText}${o.subText ? ` [${o.subText}]` : ''}`).join(' | ')}`);
  console.log(`Kunci    : ${ans?.mainText}`);
  console.log(`Umpan Balik: ${q.explanation || `${q.correctLabel} = ${q.correctMeaning}`}`);
}
