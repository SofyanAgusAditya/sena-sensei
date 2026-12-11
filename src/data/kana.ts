import type {
  KanaQuizMode,
  KanaQuizScript,
  KanaStatRecord,
  KanaStatsMap,
} from '../types/learning';

export interface KanaCell {
  hiragana: string;
  katakana: string;
  romaji: string;
}

export type KanaGroup = 'seion' | 'dakuon' | 'yoon';

export const KANA_STATS_STORAGE_KEY = 'sena_kana_stats_v1';

// 5-column grid (a, i, u, e, o). `null` preserves alignment for empty slots.
export const SEION_ROWS: (KanaCell | null)[][] = [
  [
    { hiragana: 'あ', katakana: 'ア', romaji: 'a' },
    { hiragana: 'い', katakana: 'イ', romaji: 'i' },
    { hiragana: 'う', katakana: 'ウ', romaji: 'u' },
    { hiragana: 'え', katakana: 'エ', romaji: 'e' },
    { hiragana: 'お', katakana: 'オ', romaji: 'o' },
  ],
  [
    { hiragana: 'か', katakana: 'カ', romaji: 'ka' },
    { hiragana: 'き', katakana: 'キ', romaji: 'ki' },
    { hiragana: 'く', katakana: 'ク', romaji: 'ku' },
    { hiragana: 'け', katakana: 'ケ', romaji: 'ke' },
    { hiragana: 'こ', katakana: 'コ', romaji: 'ko' },
  ],
  [
    { hiragana: 'さ', katakana: 'サ', romaji: 'sa' },
    { hiragana: 'し', katakana: 'シ', romaji: 'shi' },
    { hiragana: 'す', katakana: 'ス', romaji: 'su' },
    { hiragana: 'せ', katakana: 'セ', romaji: 'se' },
    { hiragana: 'そ', katakana: 'ソ', romaji: 'so' },
  ],
  [
    { hiragana: 'た', katakana: 'タ', romaji: 'ta' },
    { hiragana: 'ち', katakana: 'チ', romaji: 'chi' },
    { hiragana: 'つ', katakana: 'ツ', romaji: 'tsu' },
    { hiragana: 'て', katakana: 'テ', romaji: 'te' },
    { hiragana: 'と', katakana: 'ト', romaji: 'to' },
  ],
  [
    { hiragana: 'な', katakana: 'ナ', romaji: 'na' },
    { hiragana: 'に', katakana: 'ニ', romaji: 'ni' },
    { hiragana: 'ぬ', katakana: 'ヌ', romaji: 'nu' },
    { hiragana: 'ね', katakana: 'ネ', romaji: 'ne' },
    { hiragana: 'の', katakana: 'ノ', romaji: 'no' },
  ],
  [
    { hiragana: 'は', katakana: 'ハ', romaji: 'ha' },
    { hiragana: 'ひ', katakana: 'ヒ', romaji: 'hi' },
    { hiragana: 'ふ', katakana: 'フ', romaji: 'fu' },
    { hiragana: 'へ', katakana: 'ヘ', romaji: 'he' },
    { hiragana: 'ほ', katakana: 'ホ', romaji: 'ho' },
  ],
  [
    { hiragana: 'ま', katakana: 'マ', romaji: 'ma' },
    { hiragana: 'み', katakana: 'ミ', romaji: 'mi' },
    { hiragana: 'む', katakana: 'ム', romaji: 'mu' },
    { hiragana: 'め', katakana: 'メ', romaji: 'me' },
    { hiragana: 'も', katakana: 'モ', romaji: 'mo' },
  ],
  [
    { hiragana: 'や', katakana: 'ヤ', romaji: 'ya' },
    null,
    { hiragana: 'ゆ', katakana: 'ユ', romaji: 'yu' },
    null,
    { hiragana: 'よ', katakana: 'ヨ', romaji: 'yo' },
  ],
  [
    { hiragana: 'ら', katakana: 'ラ', romaji: 'ra' },
    { hiragana: 'り', katakana: 'リ', romaji: 'ri' },
    { hiragana: 'る', katakana: 'ル', romaji: 'ru' },
    { hiragana: 'れ', katakana: 'レ', romaji: 're' },
    { hiragana: 'ろ', katakana: 'ロ', romaji: 'ro' },
  ],
  [
    { hiragana: 'わ', katakana: 'ワ', romaji: 'wa' },
    null,
    null,
    null,
    { hiragana: 'を', katakana: 'ヲ', romaji: 'wo' },
  ],
  [
    { hiragana: 'ん', katakana: 'ン', romaji: 'n' },
    null,
    null,
    null,
    null,
  ],
];

export const DAKUON_ROWS: KanaCell[][] = [
  [
    { hiragana: 'が', katakana: 'ガ', romaji: 'ga' },
    { hiragana: 'ぎ', katakana: 'ギ', romaji: 'gi' },
    { hiragana: 'ぐ', katakana: 'グ', romaji: 'gu' },
    { hiragana: 'げ', katakana: 'ゲ', romaji: 'ge' },
    { hiragana: 'ご', katakana: 'ゴ', romaji: 'go' },
  ],
  [
    { hiragana: 'ざ', katakana: 'ザ', romaji: 'za' },
    { hiragana: 'じ', katakana: 'ジ', romaji: 'ji' },
    { hiragana: 'ず', katakana: 'ズ', romaji: 'zu' },
    { hiragana: 'ぜ', katakana: 'ゼ', romaji: 'ze' },
    { hiragana: 'ぞ', katakana: 'ゾ', romaji: 'zo' },
  ],
  [
    { hiragana: 'だ', katakana: 'ダ', romaji: 'da' },
    { hiragana: 'ぢ', katakana: 'ヂ', romaji: 'ji' },
    { hiragana: 'づ', katakana: 'ヅ', romaji: 'zu' },
    { hiragana: 'で', katakana: 'デ', romaji: 'de' },
    { hiragana: 'ど', katakana: 'ド', romaji: 'do' },
  ],
  [
    { hiragana: 'ば', katakana: 'バ', romaji: 'ba' },
    { hiragana: 'び', katakana: 'ビ', romaji: 'bi' },
    { hiragana: 'ぶ', katakana: 'ブ', romaji: 'bu' },
    { hiragana: 'べ', katakana: 'ベ', romaji: 'be' },
    { hiragana: 'ぼ', katakana: 'ボ', romaji: 'bo' },
  ],
  [
    { hiragana: 'ぱ', katakana: 'パ', romaji: 'pa' },
    { hiragana: 'ぴ', katakana: 'ピ', romaji: 'pi' },
    { hiragana: 'ぷ', katakana: 'プ', romaji: 'pu' },
    { hiragana: 'ぺ', katakana: 'ペ', romaji: 'pe' },
    { hiragana: 'ぽ', katakana: 'ポ', romaji: 'po' },
  ],
];

// 3-column grid (ya, yu, yo)
export const YOON_ROWS: KanaCell[][] = [
  [
    { hiragana: 'きゃ', katakana: 'キャ', romaji: 'kya' },
    { hiragana: 'きゅ', katakana: 'キュ', romaji: 'kyu' },
    { hiragana: 'きょ', katakana: 'キョ', romaji: 'kyo' },
  ],
  [
    { hiragana: 'しゃ', katakana: 'シャ', romaji: 'sha' },
    { hiragana: 'しゅ', katakana: 'シュ', romaji: 'shu' },
    { hiragana: 'しょ', katakana: 'ショ', romaji: 'sho' },
  ],
  [
    { hiragana: 'ちゃ', katakana: 'チャ', romaji: 'cha' },
    { hiragana: 'ちゅ', katakana: 'チュ', romaji: 'chu' },
    { hiragana: 'ちょ', katakana: 'チョ', romaji: 'cho' },
  ],
  [
    { hiragana: 'にゃ', katakana: 'ニャ', romaji: 'nya' },
    { hiragana: 'にゅ', katakana: 'ニュ', romaji: 'nyu' },
    { hiragana: 'にょ', katakana: 'ニョ', romaji: 'nyo' },
  ],
  [
    { hiragana: 'ひゃ', katakana: 'ヒャ', romaji: 'hya' },
    { hiragana: 'ひゅ', katakana: 'ヒュ', romaji: 'hyu' },
    { hiragana: 'ひょ', katakana: 'ヒョ', romaji: 'hyo' },
  ],
  [
    { hiragana: 'みゃ', katakana: 'ミャ', romaji: 'mya' },
    { hiragana: 'みゅ', katakana: 'ミュ', romaji: 'myu' },
    { hiragana: 'みょ', katakana: 'ミョ', romaji: 'myo' },
  ],
  [
    { hiragana: 'りゃ', katakana: 'リャ', romaji: 'rya' },
    { hiragana: 'りゅ', katakana: 'リュ', romaji: 'ryu' },
    { hiragana: 'りょ', katakana: 'リョ', romaji: 'ryo' },
  ],
  [
    { hiragana: 'ぎゃ', katakana: 'ギャ', romaji: 'gya' },
    { hiragana: 'ぎゅ', katakana: 'ギュ', romaji: 'gyu' },
    { hiragana: 'ぎょ', katakana: 'ギョ', romaji: 'gyo' },
  ],
  [
    { hiragana: 'じゃ', katakana: 'ジャ', romaji: 'ja' },
    { hiragana: 'じゅ', katakana: 'ジュ', romaji: 'ju' },
    { hiragana: 'じょ', katakana: 'ジョ', romaji: 'jo' },
  ],
  [
    { hiragana: 'びゃ', katakana: 'ビャ', romaji: 'bya' },
    { hiragana: 'びゅ', katakana: 'ビュ', romaji: 'byu' },
    { hiragana: 'びょ', katakana: 'ビョ', romaji: 'byo' },
  ],
  [
    { hiragana: 'ぴゃ', katakana: 'ピャ', romaji: 'pya' },
    { hiragana: 'ぴゅ', katakana: 'ピュ', romaji: 'pyu' },
    { hiragana: 'ぴょ', katakana: 'ピョ', romaji: 'pyo' },
  ],
];

export interface KanaItem extends KanaCell {
  group: KanaGroup;
}

export interface KanaQuizOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface KanaQuizQuestion {
  id: string;
  mode: KanaQuizMode;
  script: 'hiragana' | 'katakana';
  group: KanaGroup;
  kana: string;
  romaji: string;
  audioText: string;
  options: KanaQuizOption[];
  correctOptionId: string;
}

export function getKanaItemsByGroups(groups: KanaGroup[]): KanaItem[] {
  const groupRows: Record<KanaGroup, (KanaCell | null)[][]> = {
    seion: SEION_ROWS,
    dakuon: DAKUON_ROWS,
    yoon: YOON_ROWS,
  };
  const items: KanaItem[] = [];
  for (const group of groups) {
    for (const row of groupRows[group]) {
      for (const cell of row) {
        if (cell) {
          items.push({ ...cell, group });
        }
      }
    }
  }
  return items;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getPhoneticKey(romaji: string): string {
  return romaji === 'wo' ? 'o' : romaji;
}

function buildQuestionForTarget(
  target: KanaItem,
  targetScript: 'hiragana' | 'katakana',
  mode: KanaQuizMode,
  preferredPool: KanaItem[],
  allPool: KanaItem[],
): KanaQuizQuestion {
  const targetKana =
    targetScript === 'hiragana' ? target.hiragana : target.katakana;
  const correctLabel = mode === 'kana_to_romaji' ? target.romaji : targetKana;

  const usedLabels = new Set<string>([correctLabel]);
  const usedRomaji = new Set<string>([target.romaji]);
  const usedPhonetic = new Set<string>([getPhoneticKey(target.romaji)]);
  const distractors: KanaQuizOption[] = [];

  for (const pool of [preferredPool, allPool]) {
    if (distractors.length >= 3) break;
    for (const candidate of shuffleArray(pool)) {
      if (distractors.length >= 3) break;
      const candidateKana =
        targetScript === 'hiragana' ? candidate.hiragana : candidate.katakana;
      const candidateLabel =
        mode === 'kana_to_romaji' ? candidate.romaji : candidateKana;
      const phonetic = getPhoneticKey(candidate.romaji);

      if (usedLabels.has(candidateLabel)) continue;
      if (usedRomaji.has(candidate.romaji)) continue;
      if (mode === 'audio_to_kana' && usedPhonetic.has(phonetic)) continue;

      usedLabels.add(candidateLabel);
      usedRomaji.add(candidate.romaji);
      usedPhonetic.add(phonetic);
      distractors.push({
        id: `opt-${candidate.group}-${candidate.romaji}-${targetScript}`,
        label: candidateLabel,
        isCorrect: false,
      });
    }
  }

  const correctOptionId = `opt-${target.group}-${target.romaji}-${targetScript}`;
  const correctOption: KanaQuizOption = {
    id: correctOptionId,
    label: correctLabel,
    isCorrect: true,
  };

  return {
    id: `kq-${mode}-${targetScript}-${target.romaji}-${Math.random().toString(36).slice(2, 7)}`,
    mode,
    script: targetScript,
    group: target.group,
    kana: targetKana,
    romaji: target.romaji,
    audioText: target.hiragana,
    options: shuffleArray([correctOption, ...distractors]),
    correctOptionId,
  };
}

export function getAvailableKanaQuizPoolSize(
  groups: KanaGroup[],
  script: KanaQuizScript,
): number {
  const baseCount = getKanaItemsByGroups(groups).length;
  return script === 'mixed' ? baseCount * 2 : baseCount;
}

export function generateKanaQuizQuestions(params: {
  mode: KanaQuizMode;
  groups: KanaGroup[];
  script: KanaQuizScript;
  count: number;
}): KanaQuizQuestion[] {
  const { mode, groups, script, count } = params;
  if (groups.length === 0 || count <= 0) return [];

  const allItems = getKanaItemsByGroups(['seion', 'dakuon', 'yoon']);
  const selectedItems = getKanaItemsByGroups(groups);
  if (selectedItems.length === 0) return [];

  const targets: { item: KanaItem; itemScript: 'hiragana' | 'katakana' }[] = [];
  for (const item of selectedItems) {
    if (script === 'hiragana' || script === 'mixed') {
      targets.push({ item, itemScript: 'hiragana' });
    }
    if (script === 'katakana' || script === 'mixed') {
      targets.push({ item, itemScript: 'katakana' });
    }
  }

  return shuffleArray(targets)
    .slice(0, count)
    .map(({ item, itemScript }) => {
      const sameGroup = selectedItems.filter((c) => c.group === item.group);
      return buildQuestionForTarget(
        item,
        itemScript,
        mode,
        sameGroup.length >= 4 ? sameGroup : selectedItems,
        allItems,
      );
    });
}

export function regenerateKanaQuestion(
  q: KanaQuizQuestion,
): KanaQuizQuestion | null {
  const allItems = getKanaItemsByGroups(['seion', 'dakuon', 'yoon']);
  const match = allItems.find(
    (item) =>
      (q.script === 'hiragana' ? item.hiragana : item.katakana) === q.kana &&
      item.group === q.group,
  );
  if (!match) return null;
  const sameGroup = allItems.filter((c) => c.group === match.group);
  return buildQuestionForTarget(
    match,
    q.script,
    q.mode,
    sameGroup,
    allItems,
  );
}

export function makeKanaStatKey(
  script: 'hiragana' | 'katakana',
  kana: string,
): string {
  return `${script}:${kana}`;
}

function sanitizeKanaStats(raw: unknown): KanaStatsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: KanaStatsMap = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const item = value as Record<string, unknown>;
    const kana = typeof item.kana === 'string' ? item.kana : '';
    const romaji = typeof item.romaji === 'string' ? item.romaji : '';
    const script =
      item.script === 'hiragana' || item.script === 'katakana'
        ? item.script
        : null;
    const group =
      item.group === 'seion' ||
      item.group === 'dakuon' ||
      item.group === 'yoon'
        ? item.group
        : null;
    if (!kana || !romaji || !script || !group) continue;

    result[key] = {
      kana,
      romaji,
      script,
      group,
      correct:
        typeof item.correct === 'number' && Number.isFinite(item.correct)
          ? Math.max(0, Math.floor(item.correct))
          : 0,
      wrong:
        typeof item.wrong === 'number' && Number.isFinite(item.wrong)
          ? Math.max(0, Math.floor(item.wrong))
          : 0,
    };
  }
  return result;
}

export function loadKanaStats(): KanaStatsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(KANA_STATS_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeKanaStats(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function saveKanaStats(stats: KanaStatsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KANA_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearKanaStats(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KANA_STATS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function recordKanaStat(
  stats: KanaStatsMap,
  params: {
    kana: string;
    romaji: string;
    script: 'hiragana' | 'katakana';
    group: KanaGroup;
    isCorrect: boolean;
  },
): KanaStatsMap {
  const key = makeKanaStatKey(params.script, params.kana);
  const existing = stats[key];
  const updated: KanaStatRecord = {
    kana: params.kana,
    romaji: params.romaji,
    script: params.script,
    group: params.group,
    correct: (existing?.correct ?? 0) + (params.isCorrect ? 1 : 0),
    wrong: (existing?.wrong ?? 0) + (params.isCorrect ? 0 : 1),
  };
  return {
    ...stats,
    [key]: updated,
  };
}

export function getMostMissedKana(
  stats: KanaStatsMap,
  limit = 10,
): KanaStatRecord[] {
  return Object.values(stats)
    .filter((rec) => rec.wrong > 0)
    .sort((a, b) => {
      if (b.wrong !== a.wrong) return b.wrong - a.wrong;
      const totalA = a.correct + a.wrong;
      const totalB = b.correct + b.wrong;
      const accA = totalA > 0 ? a.correct / totalA : 0;
      const accB = totalB > 0 ? b.correct / totalB : 0;
      return accA - accB;
    })
    .slice(0, limit);
}
