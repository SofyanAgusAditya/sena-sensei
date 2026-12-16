import assert from 'node:assert/strict';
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
const { generateQuizQuestions, buildTypingQuestionForItem, shortenIndonesianMeaning } = quizMod;
const { generateParticleQuestions, generateSentenceOrderQuestions, splitSentenceIntoChunks } = sentenceQuizMod;
const { VERBS_LIST, conjugateVerb, getPoliteConjugationVariant } = conjugationMod;
const { isTypingAnswerCorrect } = romajiMod;

const pool = {
  vocab: VOCAB_LIST,
  bunpo: BUNPO_LIST,
  kanji: KANJI_LIST,
};
const allChapters = CHAPTERS.map((c) => c.chapter);

// 1. Audit Bunpou cloze questions across all 253 items (per chapter to avoid MAX_QUIZ_QUESTION_COUNT=100 cap)
assert.equal(BUNPO_LIST.length, 253, 'Expected 253 BUNPO_LIST entries');
const bunpoQuestions = [];
for (const ch of allChapters) {
  const chQuestions = generateQuizQuestions({
    sourceMode: 'chapters',
    chapters: [ch],
    category: 'bunpo',
    count: 100,
    srsMap: {},
    pool,
  });
  bunpoQuestions.push(...chQuestions);
}
assert.equal(bunpoQuestions.length, 253, `Expected all 253 bunpo questions, got ${bunpoQuestions.length}`);

const seenBunpoIds = new Set();
for (const q of bunpoQuestions) {
  assert.equal(q.layout, 'bunpo_cloze', `Unexpected layout for ${q.itemId}: ${q.layout}`);
  assert.equal(q.optionsAreJapanese, true, `Expected Japanese options for ${q.itemId}`);
  assert.ok(!seenBunpoIds.has(q.itemId), `Duplicate bunpo item ${q.itemId}`);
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

const flagship = bunpoQuestions.find((q) => q.itemId === 'b-32-01');
assert.ok(flagship, 'Expected flagship b-32-01 question');

const b3405 = bunpoQuestions.find((q) => q.itemId === 'b-34-05');
assert.ok(b3405, 'Expected b-34-05 bunpo question');
const b3405OptionTexts = b3405.options.map((o) => o.mainText);
assert.ok(!b3405OptionTexts.includes('それから'), 'b-34-05 must not include ambiguous distractor それから');
assert.ok(b3405OptionTexts.includes('ときどき'), 'b-34-05 should include contrasting distractor ときどき');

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
  `PASS: quiz_quality audited ${bunpoQuestions.length} bunpo (all 253/253 covered), mixed+vocab+kanji prompts & trimmed options, typing verb jisho (${naorimasuQ.acceptedExtraAnswers?.join(',')}), conjugation polite (${politeRes.japanese}), ${particleQuestions.length} particle, ${orderQuestions.length} sentence_order (${fourChunkSamples.length} <=4-chunk).`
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
