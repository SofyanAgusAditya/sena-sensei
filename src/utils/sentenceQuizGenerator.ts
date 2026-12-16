import { SESSIONS_DATA } from '../data/chapters';
import type {
  BunpoItem,
  DokkaiItem,
  SentenceSourceFilter,
} from '../types/learning';
import { MAX_QUIZ_QUESTION_COUNT } from './quizGenerator';
import { resolveSpeechText } from './speech';

export const TARGET_PARTICLES = [
  'は',
  'が',
  'を',
  'に',
  'で',
  'へ',
  'と',
  'も',
  'の',
  'から',
  'まで',
] as const;

export type TargetParticle = (typeof TARGET_PARTICLES)[number];

export interface ParticleQuizQuestion {
  id: string;
  source: 'bunpo' | 'dokkai';
  sourceId: string;
  chapter: number;
  sourceLabel: string;
  beforeBlank: string;
  afterBlank: string;
  spacedBeforeBlank: string;
  spacedAfterBlank: string;
  correctParticle: TargetParticle;
  options: TargetParticle[];
  fullSentence: string;
  spacedFullSentence: string;
  furigana: string;
  spacedFurigana: string;
  meaning: string;
  audioText: string;
  hint: string;
  explanation: string;
}

export interface SentenceChunk {
  id: string;
  text: string;
}

export interface SentenceOrderQuestion {
  id: string;
  source: 'bunpo' | 'dokkai';
  sourceId: string;
  chapter: number;
  sourceLabel: string;
  chunks: SentenceChunk[];
  shuffledChunks: SentenceChunk[];
  fullSentence: string;
  spacedFullSentence: string;
  furigana: string;
  spacedFurigana: string;
  meaning: string;
  audioText: string;
  hint: string;
}

interface CleanSentenceEntry {
  source: 'bunpo' | 'dokkai';
  sourceId: string;
  chapter: number;
  sourceLabel: string;
  japanese: string;
  furigana: string;
  meaning: string;
}

interface ParticleHit {
  particle: TargetParticle;
  index: number;
  len: number;
}

const MAX_SENTENCE_LENGTH = 28;
const MAX_CHUNK_LENGTH = 13;

const HANGING_CONJ_START_RE =
  /^(それで|そして|しかし|でも|だから|それから|それに|また|ところが|ところで)、/;

const KANJI_OR_KATA_RE = /[\u4E00-\u9FFF\u30A1-\u30FA\u30FC0-9A-Za-z０-９々]/;
const SAFE_HIRA_PREFIXES = [
  'これ',
  'それ',
  'あれ',
  'ここ',
  'そこ',
  'あそこ',
  'どこ',
  'だれ',
  'なに',
  'なん',
  'さん',
  'くん',
  'ちゃん',
  'わたし',
  'あなた',
  'きのう',
  'きょう',
  'あした',
  'かばん',
  'かさ',
  'たばこ',
  'はがき',
  'りんご',
  'みかん',
  'ひらがな',
  'かたかな',
  'にほんご',
  'ともだち',
  'みんな',
  'ひとり',
  'ふたり',
  'ごはん',
  'うち',
  'いえ',
  'おなか',
  'おさけ',
  'おちゃ',
  'おかし',
  'くつ',
  'ふく',
  'めがね',
  'とけい',
  'くるま',
  'でんしゃ',
  'じてんしゃ',
  'ひこうき',
];

const GA_OKURIGANA_KANJI = new Set([
  '上',
  '下',
  '曲',
  '広',
  '繋',
  '転',
  '怖',
  '寒',
  '暑',
  '痛',
  '騒',
  '急',
  '泳',
  '脱',
  '防',
  '稼',
  '注',
  '塞',
]);

const PARTICLE_WEIGHTS: Record<TargetParticle, number> = {
  は: 1.0,
  の: 1.1,
  を: 1.1,
  に: 1.6,
  が: 1.6,
  で: 1.9,
  へ: 2.0,
  と: 2.1,
  も: 2.0,
  から: 2.3,
  まで: 2.3,
};

const DISTRACTOR_PRIORITY: Record<TargetParticle, TargetParticle[]> = {
  は: ['を', 'に', 'で', 'と', 'の', 'から'],
  が: ['を', 'に', 'で', 'と', 'の', 'から'],
  を: ['は', 'が', 'に', 'で', 'と', 'へ'],
  に: ['で', 'を', 'から', 'まで', 'と', 'は'],
  で: ['に', 'を', 'へ', 'から', 'と', 'は'],
  へ: ['で', 'を', 'から', 'まで', 'と', 'は'],
  と: ['に', 'で', 'を', 'も', 'の', 'は'],
  も: ['を', 'に', 'で', 'と', 'の', 'から'],
  の: ['は', 'が', 'に', 'で', 'と', 'を'],
  から: ['まで', 'に', 'で', 'へ', 'と', 'を'],
  まで: ['から', 'に', 'で', 'へ', 'と', 'は'],
};

const PARTICLE_EXPLANATION: Record<
  TargetParticle,
  { hint: string; desc: string }
> = {
  は: {
    hint: 'Penanda topik utama kalimat ("mengenai / adalah").',
    desc: 'Partikel は (dibaca "wa") menandai topik kalimat.',
  },
  が: {
    hint: 'Penanda subjek untuk kata sifat, keberadaan, atau kemampuan.',
    desc: 'Partikel が menandai subjek atau objek dari kata kerja keadaan/kemampuan/kesukaan.',
  },
  を: {
    hint: 'Menandai objek langsung dari suatu tindakan.',
    desc: 'Partikel を (dibaca "o") menandai objek langsung kata kerja transitif.',
  },
  に: {
    hint: 'Menunjukkan waktu spesifik, tujuan, atau keberadaan.',
    desc: 'Partikel に menandai titik waktu, tempat keberadaan, atau arah/penerima.',
  },
  で: {
    hint: 'Menunjukkan tempat terjadinya aksi, alat, atau cara.',
    desc: 'Partikel で menandai lokasi aktivitas berlangsung atau alat/sarana.',
  },
  へ: {
    hint: 'Menunjukkan arah pergerakan menuju suatu tempat.',
    desc: 'Partikel へ (dibaca "e") menyatakan arah tujuan gerakan (pergi/datang/pulang).',
  },
  と: {
    hint: 'Penghubung kata benda ("dan") atau pelaku bersama ("dengan").',
    desc: 'Partikel と berarti "dan" untuk daftar lengkap atau "bersama" seseorang.',
  },
  も: {
    hint: 'Menyatakan kesamaan ("juga" / penegas kalimat negatif).',
    desc: 'Partikel も menggantikan は/が/を dengan arti "juga" atau penegas.',
  },
  の: {
    hint: 'Menghubungkan dua kata benda ("milik / tentang / di").',
    desc: 'Partikel の menghubungkan dua kata benda untuk kepemilikan atau keterangan.',
  },
  から: {
    hint: 'Menunjukkan titik awal waktu atau tempat ("dari").',
    desc: 'Partikel から menyatakan titik mulai waktu, tempat asal, atau alasan.',
  },
  まで: {
    hint: 'Menunjukkan batas akhir waktu atau tempat ("sampai").',
    desc: 'Partikel まで menyatakan batas akhir waktu atau jarak tujuan.',
  },
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stripLatinAnnotations(raw: string): string {
  return raw
    .replace(/（[^）]*[A-Za-z][^）]*）/g, '')
    .replace(/\([^)]*[A-Za-z][^)]*\)/g, '')
    .trim();
}

function isCleanSingleSentence(cleaned: string): boolean {
  if (cleaned.length < 6 || cleaned.length > MAX_SENTENCE_LENGTH) return false;
  if (cleaned.includes('―') || cleaned.includes('「') || cleaned.includes('」')) {
    return false;
  }
  if (/\s/.test(cleaned)) return false;
  if (HANGING_CONJ_START_RE.test(cleaned)) return false;
  const sentenceEnds = cleaned.match(/[。！？]/g) ?? [];
  if (sentenceEnds.length > 1) return false;
  const endIdx = cleaned.search(/[。！？]/);
  if (endIdx !== -1 && endIdx < cleaned.length - 1) return false;
  return true;
}

function isSafeBefore(text: string, idx: number): boolean {
  if (idx <= 0) return false;
  if (KANJI_OR_KATA_RE.test(text[idx - 1])) return true;
  const before = text.slice(0, idx);
  return SAFE_HIRA_PREFIXES.some((word) => before.endsWith(word));
}

function findSafeParticles(sentence: string): ParticleHit[] {
  const hits: ParticleHit[] = [];

  for (let i = 1; i < sentence.length - 1; i++) {
    const two = sentence.slice(i, i + 2);
    if ((two === 'から' || two === 'まで') && isSafeBefore(sentence, i)) {
      const after = sentence.slice(i + 2);
      if (two === 'から' && /^[だい]/.test(after)) continue;
      if (after.length >= 2) {
        hits.push({ particle: two, index: i, len: 2 });
        i++;
        continue;
      }
    }

    const ch = sentence[i];
    if (
      ch !== 'を' &&
      ch !== 'は' &&
      ch !== 'が' &&
      ch !== 'に' &&
      ch !== 'で' &&
      ch !== 'へ' &&
      ch !== 'と' &&
      ch !== 'も' &&
      ch !== 'の'
    ) {
      continue;
    }

    if (ch !== 'を' && !isSafeBefore(sentence, i)) continue;

    const prev = sentence[i - 1];
    const before = sentence.slice(0, i);
    const after = sentence.slice(i + 1);
    if (after.length < 2) continue;

    // Prevent splitting demonstrative conjunctions (それで、/ それに、/ これで、)
    if (
      (before === 'それ' || before === 'これ' || before === 'あれ') &&
      after.startsWith('、')
    ) {
      continue;
    }

    // Prevent splitting na-adjective te-form (複雑で、 / 大変で、 / 丈夫で、) or copula で、
    if (ch === 'で' && (after.startsWith('、') || /^(す|し|は|き|も|あ|な)/.test(after))) {
      continue;
    }

    if (
      ch === 'が' &&
      GA_OKURIGANA_KANJI.has(prev) &&
      /^[りるれらっ]/.test(after)
    ) {
      continue;
    }
    if (ch === 'の' && /^(で(?!す)|に|は|が|み|り|る|む|ん|だ|か)/.test(after)) {
      continue;
    }
    if (ch === 'と' && /^(て|き|こ|け|し|り|る|っ|ま|め|か)/.test(after)) {
      continue;
    }
    if (ch === 'も' && /^(し|う|っ|ち|ら|の|る|り|れ)/.test(after)) continue;
    if (ch === 'へ' && /^(や|ん|た|も)/.test(after)) continue;
    if (ch === 'は' && /^(い|じ|た|し|な)/.test(after)) continue;
    if (
      ch === 'に' &&
      (/^(ほ|ち|が|く|は|も)/.test(after) ||
        /^(ついて|よって|よると|対して|とって|関して|比べて|なりました|なります|なって|なる|なり)/.test(
          after,
        ))
    ) {
      continue;
    }

    hits.push({ particle: ch, index: i, len: 1 });
  }

  return hits;
}

function extractCleanSentences(
  bunpoList: BunpoItem[],
  dokkaiList: DokkaiItem[],
  chapters: number[],
  sourceFilter: SentenceSourceFilter,
): CleanSentenceEntry[] {
  const chapterSet = new Set(chapters);
  const seenJapanese = new Set<string>();
  const entries: CleanSentenceEntry[] = [];

  const pushEntry = (entry: CleanSentenceEntry) => {
    const cleanedJp = stripLatinAnnotations(entry.japanese);
    if (!isCleanSingleSentence(cleanedJp)) return;
    if (seenJapanese.has(cleanedJp)) return;
    seenJapanese.add(cleanedJp);
    entries.push({
      ...entry,
      japanese: cleanedJp,
      furigana: stripLatinAnnotations(entry.furigana) || cleanedJp,
    });
  };

  if (sourceFilter === 'all' || sourceFilter === 'bunpo') {
    for (const bunpo of bunpoList) {
      if (!chapterSet.has(bunpo.chapter)) continue;
      for (const ex of bunpo.examples) {
        pushEntry({
          source: 'bunpo',
          sourceId: bunpo.id,
          chapter: bunpo.chapter,
          sourceLabel: `Bunpou Bab ${bunpo.chapter}`,
          japanese: ex.japanese,
          furigana: ex.furigana,
          meaning: ex.meaning,
        });
      }
    }
  }

  if (sourceFilter === 'all' || sourceFilter === 'dokkai') {
    for (const dokkai of dokkaiList) {
      if (!chapterSet.has(dokkai.chapter)) continue;
      for (const s of dokkai.sentences) {
        pushEntry({
          source: 'dokkai',
          sourceId: dokkai.id,
          chapter: dokkai.chapter,
          sourceLabel: `Dokkai Bab ${dokkai.chapter}`,
          japanese: s.japanese,
          furigana: s.furigana,
          meaning: s.meaning,
        });
      }
    }
  }

  return entries;
}

function pickWeightedParticleHit(
  hits: ParticleHit[],
  sentence: string,
): ParticleHit {
  if (hits.length === 1) return hits[0];

  // Avoid testing を when another を already gives away the transitive pattern
  const oCount = sentence.split('を').length - 1;
  const preferredHits =
    oCount >= 2 ? hits.filter((h) => h.particle !== 'を') : hits;
  const pool = preferredHits.length > 0 ? preferredHits : hits;

  const totalWeight = pool.reduce(
    (sum, h) => sum + PARTICLE_WEIGHTS[h.particle],
    0,
  );
  let cursor = Math.random() * totalWeight;
  for (const hit of pool) {
    cursor -= PARTICLE_WEIGHTS[hit.particle];
    if (cursor <= 0) return hit;
  }
  return pool[pool.length - 1];
}

function buildParticleDistractors(
  correctParticle: TargetParticle,
  afterBlank: string,
): TargetParticle[] {
  const excluded = new Set<TargetParticle>([correctParticle]);
  if (correctParticle === 'は') {
    excluded.add('が');
    excluded.add('も');
  }
  if (correctParticle === 'が') {
    excluded.add('は');
    excluded.add('も');
  }
  if (correctParticle === 'も') {
    excluded.add('は');
    excluded.add('が');
  }
  if (correctParticle === 'へ') excluded.add('に');
  if (
    correctParticle === 'に' &&
    /^(行|来|帰|い|き|かえ|向|むか|入|はい|出|で)/.test(afterBlank)
  ) {
    excluded.add('へ');
  }

  const distractors: TargetParticle[] = [];
  for (const candidate of DISTRACTOR_PRIORITY[correctParticle]) {
    if (distractors.length >= 3) break;
    if (excluded.has(candidate)) continue;
    distractors.push(candidate);
  }
  for (const fallback of TARGET_PARTICLES) {
    if (distractors.length >= 3) break;
    if (excluded.has(fallback) || distractors.includes(fallback)) continue;
    distractors.push(fallback);
  }
  return distractors;
}

/**
 * Format a Japanese sentence with comfortable spaces along phrase boundaries.
 */
export function formatSpacedJapanese(sentence: string): string {
  const cleaned = stripLatinAnnotations(sentence);
  if (!cleaned) return '';
  if (/\s/.test(cleaned)) return cleaned;
  const chunks = splitSentenceIntoChunks(cleaned);
  return chunks.length > 1 ? chunks.join(' ') : cleaned;
}

function buildParticleQuestion(
  entry: CleanSentenceEntry,
  hit: ParticleHit,
): ParticleQuizQuestion {
  const beforeBlank = entry.japanese.slice(0, hit.index);
  const afterBlank = entry.japanese.slice(hit.index + hit.len);
  const distractors = buildParticleDistractors(hit.particle, afterBlank);
  const info = PARTICLE_EXPLANATION[hit.particle];

  const spacedBeforeBlank = formatSpacedJapanese(beforeBlank);
  const spacedAfterBlank = formatSpacedJapanese(afterBlank);

  return {
    id: `q-particle-${entry.sourceId}-${Math.random().toString(36).slice(2, 7)}`,
    source: entry.source,
    sourceId: entry.sourceId,
    chapter: entry.chapter,
    sourceLabel: entry.sourceLabel,
    beforeBlank,
    afterBlank,
    spacedBeforeBlank,
    spacedAfterBlank,
    correctParticle: hit.particle,
    options: shuffleArray([hit.particle, ...distractors]),
    fullSentence: entry.japanese,
    spacedFullSentence: formatSpacedJapanese(entry.japanese),
    furigana: entry.furigana,
    spacedFurigana: formatSpacedJapanese(entry.furigana),
    meaning: entry.meaning,
    audioText: resolveSpeechText(entry.furigana, entry.japanese),
    hint: info.hint,
    explanation: info.desc,
  };
}

export function reshuffleParticleQuestion(
  q: ParticleQuizQuestion,
): ParticleQuizQuestion {
  return {
    ...q,
    id: `q-particle-${q.sourceId}-${Math.random().toString(36).slice(2, 7)}`,
    options: shuffleArray(q.options),
  };
}

export function getAvailableParticlePoolSize(params: {
  bunpoList: BunpoItem[];
  dokkaiList?: DokkaiItem[];
  chapters: number[];
  sourceFilter: SentenceSourceFilter;
}): number {
  const {
    bunpoList,
    dokkaiList = SESSIONS_DATA.dokkai,
    chapters,
    sourceFilter,
  } = params;
  const entries = extractCleanSentences(
    bunpoList,
    dokkaiList,
    chapters,
    sourceFilter,
  );
  return entries.filter((entry) => findSafeParticles(entry.japanese).length > 0)
    .length;
}

export function generateParticleQuestions(params: {
  bunpoList: BunpoItem[];
  dokkaiList?: DokkaiItem[];
  chapters: number[];
  sourceFilter: SentenceSourceFilter;
  count: number;
}): ParticleQuizQuestion[] {
  const {
    bunpoList,
    dokkaiList = SESSIONS_DATA.dokkai,
    chapters,
    sourceFilter,
    count,
  } = params;

  const requested = Number.isFinite(count) ? Math.floor(count) : 0;
  if (requested <= 0) return [];
  const safeCount = Math.min(MAX_QUIZ_QUESTION_COUNT, requested);

  const entries = shuffleArray(
    extractCleanSentences(bunpoList, dokkaiList, chapters, sourceFilter),
  );

  const questions: ParticleQuizQuestion[] = [];
  for (const entry of entries) {
    if (questions.length >= safeCount) break;
    const hits = findSafeParticles(entry.japanese);
    if (hits.length === 0) continue;
    const chosenHit = pickWeightedParticleHit(hits, entry.japanese);
    questions.push(buildParticleQuestion(entry, chosenHit));
  }
  return questions;
}

/**
 * Split a clean Japanese sentence into natural phrase chunks along particle and
 * copula/predicate boundaries.
 */
export function splitSentenceIntoChunks(rawSentence: string): string[] {
  const sentence = stripLatinAnnotations(rawSentence);
  const cuts = new Set<number>();

  for (let i = 1; i < sentence.length - 1; i++) {
    const ch = sentence[i];
    if (ch === '、') {
      cuts.add(i + 1);
      continue;
    }

    const two = sentence.slice(i, i + 2);
    if ((two === 'から' || two === 'まで') && isSafeBefore(sentence, i)) {
      const after = sentence.slice(i + 2);
      if (two === 'から' && /^[だい]/.test(after)) continue;
      if (two === 'まで' && after.startsWith('に')) {
        cuts.add(i + 3);
        i += 2;
      } else {
        cuts.add(i + 2);
        i += 1;
      }
      continue;
    }

    if (two === 'のは') {
      const after = sentence.slice(i + 2);
      if (after.length >= 2 && !/^[、。？！らじず]/.test(after)) {
        cuts.add(i + 2);
        i += 1;
        continue;
      }
    }

    if (
      ch === 'を' ||
      ch === 'は' ||
      ch === 'が' ||
      ch === 'に' ||
      ch === 'で' ||
      ch === 'へ' ||
      ch === 'と' ||
      ch === 'も' ||
      ch === 'の'
    ) {
      if (ch !== 'を' && !isSafeBefore(sentence, i)) continue;
      const prev = sentence[i - 1];
      const after = sentence.slice(i + 1);
      if (after.length < 2) continue;

      if (ch === 'で' && /^(す|し|は|き|も|あ|な)/.test(after)) continue;
      if (
        ch === 'が' &&
        GA_OKURIGANA_KANJI.has(prev) &&
        /^[りるれらっ]/.test(after)
      ) {
        continue;
      }
      if (
        ch === 'の' &&
        (/^(で|に|は|が|み|り|る|む|ん|だ|か|ほう)/.test(after) ||
          /^(近く|上|下|中|外|前|後ろ|隣|間|横|そば|あと|まえ|ため|うち)[にでへをから]/.test(
            after,
          ))
      ) {
        continue;
      }
      if (ch === 'と' && /^(て|き|こ|け|し|り|る|っ|ま|め|か)/.test(after)) {
        continue;
      }
      if (ch === 'も' && /^(し|う|っ|ち|ら|の|る|り|れ)/.test(after)) continue;
      if (ch === 'へ' && /^(や|ん|た|も)/.test(after)) continue;
      if (ch === 'は' && /^(い|じ|た|し|な)/.test(after)) continue;
      if (
        ch === 'に' &&
        (/^(ほ|ち|が|く|は|も)/.test(after) ||
          /^(よると|よって|ついて)/.test(after))
      ) {
        continue;
      }

      if ((ch === 'に' || ch === 'で' || ch === 'へ') && /^[はも]/.test(after)) {
        cuts.add(i + 2);
        i++;
      } else {
        cuts.add(i + 1);
      }
    }
  }

  const copulaMatch = sentence.match(
    /(じゃありません|ではありません|でしたか?|ですか?|ですね|ですよ)[。？！]?$/,
  );
  if (copulaMatch && copulaMatch.index !== undefined && copulaMatch.index >= 2) {
    const idx = copulaMatch.index;
    const prev = sentence[idx - 1];
    if (
      KANJI_OR_KATA_RE.test(prev) ||
      prev === 'の' ||
      SAFE_HIRA_PREFIXES.some((w) => sentence.slice(0, idx).endsWith(w))
    ) {
      cuts.add(idx);
    }
  }

  const sortedCuts = Array.from(cuts)
    .filter((c) => c > 0 && c < sentence.length)
    .sort((a, b) => a - b);

  const rawChunks: string[] = [];
  let start = 0;
  for (const cut of sortedCuts) {
    const piece = sentence.slice(start, cut);
    if (piece) rawChunks.push(piece);
    start = cut;
  }
  if (start < sentence.length) {
    rawChunks.push(sentence.slice(start));
  }

  const chunks: string[] = [];
  for (const piece of rawChunks) {
    if (
      chunks.length > 0 &&
      (/^[。、？！]+$/.test(piece) || piece.length === 1)
    ) {
      chunks[chunks.length - 1] += piece;
    } else {
      chunks.push(piece);
    }
  }
  return chunks;
}

function shuffleChunksDifferentFromOriginal(
  chunks: SentenceChunk[],
  fullSentence: string,
): SentenceChunk[] {
  let shuffled = shuffleArray(chunks);
  if (
    shuffled.map((c) => c.text).join('') === fullSentence &&
    chunks.length >= 2
  ) {
    shuffled = [...chunks.slice(1), chunks[0]];
  }
  return shuffled;
}

function buildSentenceOrderQuestion(
  entry: CleanSentenceEntry,
  chunkTexts: string[],
): SentenceOrderQuestion {
  const chunks: SentenceChunk[] = chunkTexts.map((text, idx) => ({
    id: `chunk-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    text,
  }));

  const hint =
    chunks.length <= 4
      ? `Kalimat diawali dengan "${chunks[0].text}".`
      : `Kalimat diawali dengan "${chunks[0].text}" dan diakhiri "${chunks[chunks.length - 1].text}".`;

  return {
    id: `q-order-${entry.sourceId}-${Math.random().toString(36).slice(2, 7)}`,
    source: entry.source,
    sourceId: entry.sourceId,
    chapter: entry.chapter,
    sourceLabel: entry.sourceLabel,
    chunks,
    shuffledChunks: shuffleChunksDifferentFromOriginal(chunks, entry.japanese),
    fullSentence: entry.japanese,
    spacedFullSentence: chunkTexts.join(' '),
    furigana: entry.furigana,
    spacedFurigana: formatSpacedJapanese(entry.furigana),
    meaning: entry.meaning,
    audioText: resolveSpeechText(entry.furigana, entry.japanese),
    hint,
  };
}

export function reshuffleSentenceOrderQuestion(
  q: SentenceOrderQuestion,
): SentenceOrderQuestion {
  return {
    ...q,
    id: `q-order-${q.sourceId}-${Math.random().toString(36).slice(2, 7)}`,
    shuffledChunks: shuffleChunksDifferentFromOriginal(q.chunks, q.fullSentence),
  };
}

export function getAvailableSentenceOrderPoolSize(params: {
  bunpoList: BunpoItem[];
  dokkaiList?: DokkaiItem[];
  chapters: number[];
  sourceFilter: SentenceSourceFilter;
}): number {
  const {
    bunpoList,
    dokkaiList = SESSIONS_DATA.dokkai,
    chapters,
    sourceFilter,
  } = params;
  const entries = extractCleanSentences(
    bunpoList,
    dokkaiList,
    chapters,
    sourceFilter,
  );
  return entries.filter((entry) => {
    const chunks = splitSentenceIntoChunks(entry.japanese);
    return (
      chunks.length >= 3 &&
      chunks.length <= 7 &&
      chunks.every((c) => c.length <= MAX_CHUNK_LENGTH)
    );
  }).length;
}

export function generateSentenceOrderQuestions(params: {
  bunpoList: BunpoItem[];
  dokkaiList?: DokkaiItem[];
  chapters: number[];
  sourceFilter: SentenceSourceFilter;
  count: number;
}): SentenceOrderQuestion[] {
  const {
    bunpoList,
    dokkaiList = SESSIONS_DATA.dokkai,
    chapters,
    sourceFilter,
    count,
  } = params;

  const requested = Number.isFinite(count) ? Math.floor(count) : 0;
  if (requested <= 0) return [];
  const safeCount = Math.min(MAX_QUIZ_QUESTION_COUNT, requested);

  const entries = shuffleArray(
    extractCleanSentences(bunpoList, dokkaiList, chapters, sourceFilter),
  );

  const questions: SentenceOrderQuestion[] = [];
  for (const entry of entries) {
    if (questions.length >= safeCount) break;
    const chunkTexts = splitSentenceIntoChunks(entry.japanese);
    if (
      chunkTexts.length < 3 ||
      chunkTexts.length > 7 ||
      chunkTexts.some((c) => c.length > MAX_CHUNK_LENGTH)
    ) {
      continue;
    }
    questions.push(buildSentenceOrderQuestion(entry, chunkTexts));
  }
  return questions;
}
