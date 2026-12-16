import verbsJson from '../data/verbs.json';
import type {
  ConjugationForm,
  ConjugationRuleStat,
  ConjugationStatsMap,
  VerbEntry,
  VerbGroup,
} from '../types/learning';
import { safeLocalStorageSetItem } from './storage';

export const VERBS_LIST = verbsJson as VerbEntry[];
export const CONJUGATION_STATS_STORAGE_KEY = 'sena_conjugation_stats_v1';

export interface ConjugationFormMeta {
  id: ConjugationForm;
  label: string;
  jpLabel: string;
  unlockChapter: number;
  shortDesc: string;
}

export const CONJUGATION_FORMS: ConjugationFormMeta[] = [
  {
    id: 'te',
    label: 'Bentuk-て',
    jpLabel: 'て形',
    unlockChapter: 14,
    shortDesc: 'Permintaan, sedang berlangsung, sambung aksi',
  },
  {
    id: 'nai',
    label: 'Bentuk-ない',
    jpLabel: 'ない形',
    unlockChapter: 17,
    shortDesc: 'Bentuk negatif dasar / larangan',
  },
  {
    id: 'jisho',
    label: 'Bentuk Kamus',
    jpLabel: '辞書形',
    unlockChapter: 18,
    shortDesc: 'Bentuk dasar kata kerja (kamus)',
  },
  {
    id: 'ta',
    label: 'Bentuk-た',
    jpLabel: 'た形',
    unlockChapter: 19,
    shortDesc: 'Bentuk lampau biasa / pengalaman',
  },
  {
    id: 'potential',
    label: 'Potensial',
    jpLabel: '可能形',
    unlockChapter: 27,
    shortDesc: 'Menyatakan bisa / sanggup melakukan',
  },
  {
    id: 'volitional',
    label: 'Bentuk Maksud',
    jpLabel: '意向形',
    unlockChapter: 31,
    shortDesc: 'Ajakan santai / niat ("Ayo...")',
  },
  {
    id: 'imperative',
    label: 'Bentuk Perintah',
    jpLabel: '命令形',
    unlockChapter: 33,
    shortDesc: 'Perintah tegas / langsung',
  },
  {
    id: 'conditional',
    label: 'Syarat (-ば)',
    jpLabel: '条件形',
    unlockChapter: 35,
    shortDesc: 'Syarat logis ("Kalau / Apabila...")',
  },
  {
    id: 'passive',
    label: 'Pasif',
    jpLabel: '受身形',
    unlockChapter: 37,
    shortDesc: 'Bentuk pasif ("Di- / Ter-...")',
  },
  {
    id: 'causative',
    label: 'Kausatif',
    jpLabel: '使役形',
    unlockChapter: 48,
    shortDesc: 'Menyuruh / mengizinkan melakukan',
  },
];

export function getConjugationFormMeta(
  form: ConjugationForm,
): ConjugationFormMeta {
  return (
    CONJUGATION_FORMS.find((f) => f.id === form) ?? CONJUGATION_FORMS[0]
  );
}

export function getUnlockedConjugationForms(
  maxChapter: number,
): ConjugationForm[] {
  return CONJUGATION_FORMS.filter((f) => maxChapter >= f.unlockChapter).map(
    (f) => f.id,
  );
}

export interface ConjugationResult {
  form: ConjugationForm;
  japanese: string;
  furigana: string;
  ruleKey: string;
  ruleLabel: string;
  explanation: string;
}

export interface ConjugationOption {
  id: string;
  japanese: string;
  furigana: string;
  isCorrect: boolean;
}

export interface ConjugationQuizQuestion {
  id: string;
  verb: VerbEntry;
  form: ConjugationForm;
  formMeta: ConjugationFormMeta;
  answer: ConjugationResult;
  options: ConjugationOption[];
  correctOptionId: string;
  hint: string;
}

const GODAN_U_ROW: Record<string, string> = {
  い: 'う',
  ち: 'つ',
  り: 'る',
  み: 'む',
  び: 'ぶ',
  に: 'ぬ',
  き: 'く',
  ぎ: 'ぐ',
  し: 'す',
};

const GODAN_A_ROW: Record<string, string> = {
  い: 'わ',
  ち: 'た',
  り: 'ら',
  み: 'ま',
  び: 'ば',
  に: 'な',
  き: 'か',
  ぎ: 'が',
  し: 'さ',
};

const GODAN_E_ROW: Record<string, string> = {
  い: 'え',
  ち: 'て',
  り: 'れ',
  み: 'め',
  び: 'べ',
  に: 'ね',
  き: 'け',
  ぎ: 'げ',
  し: 'せ',
};

const GODAN_O_ROW: Record<string, string> = {
  い: 'お',
  ち: 'と',
  り: 'ろ',
  み: 'も',
  び: 'ぼ',
  に: 'の',
  き: 'こ',
  ぎ: 'ご',
  し: 'そ',
};

const GODAN_TE_SUFFIX: Record<string, { te: string; ta: string; group: string }> = {
  い: { te: 'って', ta: 'った', group: 'い/ち/り' },
  ち: { te: 'って', ta: 'った', group: 'い/ち/り' },
  り: { te: 'って', ta: 'った', group: 'い/ち/り' },
  み: { te: 'んで', ta: 'んだ', group: 'み/び/に' },
  び: { te: 'んで', ta: 'んだ', group: 'み/び/に' },
  に: { te: 'んで', ta: 'んだ', group: 'み/び/に' },
  き: { te: 'いて', ta: 'いた', group: 'き' },
  ぎ: { te: 'いで', ta: 'いだ', group: 'ぎ' },
  し: { te: 'して', ta: 'した', group: 'し' },
};

const SPECIAL_ARU_VERBS = new Set([
  'いらっしゃいます',
  'おっしゃいます',
  'くださいます',
  'なさいます',
  'ございます',
]);

function getFormDisplayName(form: ConjugationForm): string {
  return getConjugationFormMeta(form).label;
}

function isIkimasuVerb(jp: string, fu: string): boolean {
  return jp.endsWith('行きます') || fu.endsWith('いきます');
}

function isKimasuVerb(jp: string, fu: string): boolean {
  return jp.endsWith('来ます') || fu.endsWith('きます');
}

function conjugateGodan(
  jp: string,
  fu: string,
  form: ConjugationForm,
): ConjugationResult {
  const jpStem = jp.slice(0, -2);
  const fuStem = fu.slice(0, -2);
  const lastKana = fuStem.slice(-1);
  const jpPrefix = jpStem.slice(0, -1);
  const fuPrefix = fuStem.slice(0, -1);

  // Special exception: あります -> ない (nai)
  if ((jp === 'あります' || fu === 'あります') && form === 'nai') {
    return {
      form,
      japanese: 'ない',
      furigana: 'ない',
      ruleKey: 'g1_nai_arimasu_exc',
      ruleLabel: 'Pengecualian あります → ない',
      explanation:
        'Pengecualian Golongan I: あります tidak menjadi あらない, melainkan langsung berubah menjadi ない.',
    };
  }

  // Special exception: 行きます / 〜行きます -> 〜って / 〜った
  if (isIkimasuVerb(jp, fu) && (form === 'te' || form === 'ta')) {
    const end = form === 'te' ? 'って' : 'った';
    const outJp = `${jpPrefix}${end}`;
    const outFu = `${fuPrefix}${end}`;
    return {
      form,
      japanese: outJp,
      furigana: outFu,
      ruleKey: `g1_${form}_ikimasu_exc`,
      ruleLabel: `Pengecualian 行きます → い${end}`,
      explanation: `Pengecualian Golongan I: kata kerja 行きます (dan gabungannya) berakhiran きます → ${end}, bukan いて/いた (${outFu}).`,
    };
  }

  // Special -aru keigo Group 1 verbs (いらっしゃいます, おっしゃいます, くださいます, なさいます, ございます)
  if (SPECIAL_ARU_VERBS.has(fu)) {
    const teSuffix = form === 'te' ? 'って' : 'った';
    const map: Record<ConjugationForm, { end: string; desc: string }> = {
      te: { end: 'って', desc: 'います → って' },
      ta: { end: 'った', desc: 'います → った' },
      nai: { end: 'らない', desc: 'います → らない (khusus keigo -aru)' },
      jisho: { end: 'る', desc: 'います → る (khusus keigo -aru)' },
      potential: { end: 'れる', desc: 'います → れる (khusus keigo -aru)' },
      volitional: { end: 'ろう', desc: 'います → ろう (khusus keigo -aru)' },
      imperative: { end: 'い', desc: 'います → い (khusus keigo -aru)' },
      conditional: { end: 'れば', desc: 'います → れば (khusus keigo -aru)' },
      passive: { end: 'られる', desc: 'います → られる (khusus keigo -aru)' },
      causative: { end: 'らせる', desc: 'います → らせる (khusus keigo -aru)' },
    };
    const chosen = map[form];
    const outJp = `${jpPrefix}${chosen.end}`;
    const outFu = `${fuPrefix}${chosen.end}`;
    return {
      form,
      japanese: outJp,
      furigana: outFu,
      ruleKey: `g1_${form}_keigo_aru`,
      ruleLabel: `${getFormDisplayName(form)} Gol. I khusus (-aru)`,
      explanation: `Golongan I khusus (${fu}): ${chosen.desc || teSuffix} → ${outFu}.`,
    };
  }

  const teInfo = GODAN_TE_SUFFIX[lastKana] ?? {
    te: `${lastKana}て`,
    ta: `${lastKana}た`,
    group: lastKana,
  };
  const uChar = GODAN_U_ROW[lastKana] ?? lastKana;
  const aChar = GODAN_A_ROW[lastKana] ?? lastKana;
  const eChar = GODAN_E_ROW[lastKana] ?? lastKana;
  const oChar = GODAN_O_ROW[lastKana] ?? lastKana;

  let end = '';
  let ruleKey = `g1_${form}`;
  let ruleLabel = `${getFormDisplayName(form)} Gol. I`;
  let explanation = '';

  switch (form) {
    case 'te':
      end = teInfo.te;
      ruleKey = `g1_te_${teInfo.group}`;
      ruleLabel = `Bentuk-て Gol. I (${teInfo.group}ます → ${teInfo.te})`;
      explanation = `Golongan I berakhiran ${lastKana}ます → ${teInfo.te} (${fuPrefix}${teInfo.te}).`;
      break;
    case 'ta':
      end = teInfo.ta;
      ruleKey = `g1_ta_${teInfo.group}`;
      ruleLabel = `Bentuk-た Gol. I (${teInfo.group}ます → ${teInfo.ta})`;
      explanation = `Golongan I berakhiran ${lastKana}ます → ${teInfo.ta} (${fuPrefix}${teInfo.ta}).`;
      break;
    case 'nai':
      end = `${aChar}ない`;
      ruleKey = lastKana === 'い' ? 'g1_nai_i_to_wa' : 'g1_nai_a_row';
      ruleLabel =
        lastKana === 'い'
          ? 'Bentuk-ない Gol. I (います → わない)'
          : 'Bentuk-ない Gol. I (deret-i → deret-a + ない)';
      explanation =
        lastKana === 'い'
          ? `Golongan I berakhiran います → わ + ない (${fuPrefix}わない).`
          : `Golongan I berakhiran ${lastKana}ます → ubah ke deret-a (${aChar}) + ない (${fuPrefix}${end}).`;
      break;
    case 'jisho':
      end = uChar;
      ruleKey = 'g1_jisho_u_row';
      ruleLabel = 'Bentuk Kamus Gol. I (deret-i → deret-u)';
      explanation = `Golongan I berakhiran ${lastKana}ます → ubah ke deret-u (${uChar}) → ${fuPrefix}${end}.`;
      break;
    case 'potential':
      end = `${eChar}る`;
      ruleKey = 'g1_potential_e_ru';
      ruleLabel = 'Potensial Gol. I (deret-i → deret-e + る)';
      explanation = `Golongan I berakhiran ${lastKana}ます → ubah ke deret-e (${eChar}) + る (${fuPrefix}${end}).`;
      break;
    case 'volitional':
      end = `${oChar}う`;
      ruleKey = 'g1_volitional_o_u';
      ruleLabel = 'Bentuk Maksud Gol. I (deret-i → deret-o + う)';
      explanation = `Golongan I berakhiran ${lastKana}ます → ubah ke deret-o (${oChar}) + う (${fuPrefix}${end}).`;
      break;
    case 'imperative':
      end = eChar;
      ruleKey = 'g1_imperative_e_row';
      ruleLabel = 'Bentuk Perintah Gol. I (deret-i → deret-e)';
      explanation = `Golongan I berakhiran ${lastKana}ます → ubah langsung ke deret-e (${eChar}) → ${fuPrefix}${end}.`;
      break;
    case 'conditional':
      end = `${eChar}ば`;
      ruleKey = 'g1_conditional_e_ba';
      ruleLabel = 'Syarat -ば Gol. I (deret-i → deret-e + ば)';
      explanation = `Golongan I berakhiran ${lastKana}ます → ubah ke deret-e (${eChar}) + ば (${fuPrefix}${end}).`;
      break;
    case 'passive':
      end = `${aChar}れる`;
      ruleKey = lastKana === 'い' ? 'g1_passive_i_to_wa' : 'g1_passive_a_reru';
      ruleLabel =
        lastKana === 'い'
          ? 'Pasif Gol. I (います → われる)'
          : 'Pasif Gol. I (deret-i → deret-a + れる)';
      explanation =
        lastKana === 'い'
          ? `Golongan I berakhiran います → わ + れる (${fuPrefix}われる).`
          : `Golongan I berakhiran ${lastKana}ます → ubah ke deret-a (${aChar}) + れる (${fuPrefix}${end}).`;
      break;
    case 'causative':
      end = `${aChar}せる`;
      ruleKey =
        lastKana === 'い' ? 'g1_causative_i_to_wa' : 'g1_causative_a_seru';
      ruleLabel =
        lastKana === 'い'
          ? 'Kausatif Gol. I (います → わせる)'
          : 'Kausatif Gol. I (deret-i → deret-a + せる)';
      explanation =
        lastKana === 'い'
          ? `Golongan I berakhiran います → わ + せる (${fuPrefix}わせる).`
          : `Golongan I berakhiran ${lastKana}ます → ubah ke deret-a (${aChar}) + せる (${fuPrefix}${end}).`;
      break;
  }

  return {
    form,
    japanese: `${jpPrefix}${end}`,
    furigana: `${fuPrefix}${end}`,
    ruleKey,
    ruleLabel,
    explanation,
  };
}

function conjugateIchidan(
  jp: string,
  fu: string,
  form: ConjugationForm,
): ConjugationResult {
  const jpStem = jp.slice(0, -2);
  const fuStem = fu.slice(0, -2);

  const map: Record<ConjugationForm, { suffix: string; ruleText: string }> = {
    te: { suffix: 'て', ruleText: 'buang ます lalu tambah て' },
    nai: { suffix: 'ない', ruleText: 'buang ます lalu tambah ない' },
    ta: { suffix: 'た', ruleText: 'buang ます lalu tambah た' },
    jisho: { suffix: 'る', ruleText: 'buang ます lalu tambah る' },
    potential: { suffix: 'られる', ruleText: 'buang ます lalu tambah られる' },
    volitional: { suffix: 'よう', ruleText: 'buang ます lalu tambah よう' },
    imperative: { suffix: 'ろ', ruleText: 'buang ます lalu tambah ろ' },
    conditional: { suffix: 'れば', ruleText: 'buang ます lalu tambah れば' },
    passive: { suffix: 'られる', ruleText: 'buang ます lalu tambah られる' },
    causative: { suffix: 'させる', ruleText: 'buang ます lalu tambah させる' },
  };

  const chosen = map[form];
  const outJp = `${jpStem}${chosen.suffix}`;
  const outFu = `${fuStem}${chosen.suffix}`;
  return {
    form,
    japanese: outJp,
    furigana: outFu,
    ruleKey: `g2_${form}`,
    ruleLabel: `${getFormDisplayName(form)} Gol. II (+${chosen.suffix})`,
    explanation: `Golongan II (Ichidan): ${chosen.ruleText} (${outFu}).`,
  };
}

function conjugateIrregular(
  jp: string,
  fu: string,
  form: ConjugationForm,
): ConjugationResult {
  if (isKimasuVerb(jp, fu)) {
    const usesKanjiKuru = jp.endsWith('来ます');
    const jpPrefix = usesKanjiKuru ? jp.slice(0, -3) : jp.slice(0, -3);
    const fuPrefix = fu.slice(0, -3);

    const kimasuMap: Record<
      ConjugationForm,
      { kanjiTail: string; kanaTail: string }
    > = {
      te: { kanjiTail: '来て', kanaTail: 'きて' },
      nai: { kanjiTail: '来ない', kanaTail: 'こない' },
      ta: { kanjiTail: '来た', kanaTail: 'きた' },
      jisho: { kanjiTail: '来る', kanaTail: 'くる' },
      potential: { kanjiTail: '来られる', kanaTail: 'こられる' },
      volitional: { kanjiTail: '来よう', kanaTail: 'こよう' },
      imperative: { kanjiTail: '来い', kanaTail: 'こい' },
      conditional: { kanjiTail: '来れば', kanaTail: 'くれば' },
      passive: { kanjiTail: '来られる', kanaTail: 'こられる' },
      causative: { kanjiTail: '来させる', kanaTail: 'こさせる' },
    };

    const entry = kimasuMap[form];
    const outJp = `${jpPrefix}${usesKanjiKuru ? entry.kanjiTail : entry.kanaTail}`;
    const outFu = `${fuPrefix}${entry.kanaTail}`;

    return {
      form,
      japanese: outJp,
      furigana: outFu,
      ruleKey: `g3_${form}_kuru`,
      ruleLabel: `${getFormDisplayName(form)} Gol. III (来ます → ${entry.kanaTail})`,
      explanation: `Golongan III tidak beraturan (来ます/きます) → ${outFu}.`,
    };
  }

  // します or compound 〜します
  const jpPrefix = jp.slice(0, -3);
  const fuPrefix = fu.slice(0, -3);
  const shimasuMap: Record<ConjugationForm, string> = {
    te: 'して',
    nai: 'しない',
    ta: 'した',
    jisho: 'する',
    potential: 'できる',
    volitional: 'しよう',
    imperative: 'しろ',
    conditional: 'すれば',
    passive: 'される',
    causative: 'させる',
  };

  const tail = shimasuMap[form];
  const outJp = `${jpPrefix}${tail}`;
  const outFu = `${fuPrefix}${tail}`;

  return {
    form,
    japanese: outJp,
    furigana: outFu,
    ruleKey: `g3_${form}_suru`,
    ruleLabel: `${getFormDisplayName(form)} Gol. III (します → ${tail})`,
    explanation:
      form === 'potential'
        ? `Golongan III tidak beraturan: します berubah menjadi できる (${outFu}).`
        : `Golongan III tidak beraturan: します → ${tail} (${outFu}).`,
  };
}

/**
 * Conjugate a masu-form Japanese verb into any of the 10 Minna no Nihongo forms.
 */
export function conjugateVerb(
  verb: Pick<VerbEntry, 'japanese' | 'furigana' | 'group'>,
  form: ConjugationForm,
): ConjugationResult {
  const jp = verb.japanese.trim();
  const fu = verb.furigana.trim();

  if (verb.group === 1) return conjugateGodan(jp, fu, form);
  if (verb.group === 2) return conjugateIchidan(jp, fu, form);
  return conjugateIrregular(jp, fu, form);
}

/**
 * Skip unnatural/archaic combinations in quiz drills (e.g. potential of できます/あります).
 */
export function isNaturalConjugationPair(
  verb: VerbEntry,
  form: ConjugationForm,
): boolean {
  const fu = verb.furigana;
  if (fu === 'ございます') return false;

  if (SPECIAL_ARU_VERBS.has(fu)) {
    return (
      form === 'te' ||
      form === 'nai' ||
      form === 'ta' ||
      form === 'jisho'
    );
  }

  if (fu === 'あります') {
    return (
      form === 'te' ||
      form === 'nai' ||
      form === 'ta' ||
      form === 'jisho' ||
      form === 'conditional'
    );
  }

  if (fu === 'できます') {
    return (
      form === 'te' ||
      form === 'nai' ||
      form === 'ta' ||
      form === 'jisho' ||
      form === 'conditional'
    );
  }

  if (form === 'potential' && fu.endsWith('をします')) {
    return false;
  }

  return true;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generate 3 plausible distractors simulating common conjugation mistakes
 * (wrong verb group, wrong te/ta ending, missing i->wa shift, missing exceptions).
 */
export function generateConjugationDistractors(
  verb: VerbEntry,
  form: ConjugationForm,
  correct: ConjugationResult,
): { japanese: string; furigana: string }[] {
  const jp = verb.japanese;
  const fu = verb.furigana;
  const jpStem = jp.slice(0, -2);
  const fuStem = fu.slice(0, -2);
  const lastKana = fuStem.slice(-1);
  const jpPrefix = jpStem.slice(0, -1);
  const fuPrefix = fuStem.slice(0, -1);

  const candidates: { japanese: string; furigana: string }[] = [];
  const pushCand = (candJp: string, candFu: string) => {
    if (!candJp || !candFu) return;
    candidates.push({ japanese: candJp, furigana: candFu });
  };

  // 1. Wrong-group conjugations (very common learner mistake)
  const wrongGroups: VerbGroup[] = ([1, 2, 3] as VerbGroup[]).filter(
    (g) => g !== verb.group,
  );
  for (const wg of wrongGroups) {
    if (wg === 3 && !isKimasuVerb(jp, fu) && !fu.endsWith('します')) continue;
    if (wg === 1 && !GODAN_U_ROW[lastKana]) continue;
    const wrongRes = conjugateVerb({ japanese: jp, furigana: fu, group: wg }, form);
    pushCand(wrongRes.japanese, wrongRes.furigana);
  }

  // 2. Group-specific learner traps
  if (verb.group === 1) {
    if (isIkimasuVerb(jp, fu) && (form === 'te' || form === 'ta')) {
      const regularEnd = form === 'te' ? 'いて' : 'いた';
      pushCand(`${jpPrefix}${regularEnd}`, `${fuPrefix}${regularEnd}`);
      const ndEnd = form === 'te' ? 'んで' : 'んだ';
      pushCand(`${jpPrefix}${ndEnd}`, `${fuPrefix}${ndEnd}`);
    }

    if ((jp === 'あります' || fu === 'あります') && form === 'nai') {
      pushCand('あらない', 'あらない');
      pushCand('ありない', 'ありない');
      pushCand('あない', 'あない');
    }

    if (lastKana === 'い' && (form === 'nai' || form === 'passive' || form === 'causative')) {
      const tail = form === 'nai' ? 'あない' : form === 'passive' ? 'あれる' : 'あせる';
      pushCand(`${jpPrefix}${tail}`, `${fuPrefix}${tail}`);
    }

    if (form === 'te' || form === 'ta') {
      const suffixList =
        form === 'te'
          ? ['って', 'んで', 'いて', 'いで', 'して']
          : ['った', 'んだ', 'いた', 'いだ', 'した'];
      for (const sfx of suffixList) {
        pushCand(`${jpPrefix}${sfx}`, `${fuPrefix}${sfx}`);
      }
      // Masu-stem + te/ta mistake (e.g. のみて)
      pushCand(`${jpStem}${form === 'te' ? 'て' : 'た'}`, `${fuStem}${form === 'te' ? 'て' : 'た'}`);
    }

    if (form === 'nai') {
      pushCand(`${jpStem}ない`, `${fuStem}ない`);
      const uChar = GODAN_U_ROW[lastKana] ?? lastKana;
      pushCand(`${jpPrefix}${uChar}ない`, `${fuPrefix}${uChar}ない`);
    }

    if (form === 'jisho') {
      const eChar = GODAN_E_ROW[lastKana] ?? lastKana;
      pushCand(`${jpStem}る`, `${fuStem}る`);
      pushCand(`${jpPrefix}${eChar}る`, `${fuPrefix}${eChar}る`);
    }

    if (form === 'potential' || form === 'passive') {
      const aChar = GODAN_A_ROW[lastKana] ?? lastKana;
      const eChar = GODAN_E_ROW[lastKana] ?? lastKana;
      pushCand(`${jpStem}られる`, `${fuStem}られる`);
      pushCand(`${jpPrefix}${aChar}れる`, `${fuPrefix}${aChar}れる`);
      pushCand(`${jpPrefix}${eChar}る`, `${fuPrefix}${eChar}る`);
      pushCand(`${jpPrefix}${eChar}られる`, `${fuPrefix}${eChar}られる`);
    }

    if (form === 'causative') {
      pushCand(`${jpStem}させる`, `${fuStem}させる`);
      const uChar = GODAN_U_ROW[lastKana] ?? lastKana;
      pushCand(`${jpPrefix}${uChar}せる`, `${fuPrefix}${uChar}せる`);
    }

    if (form === 'volitional') {
      pushCand(`${jpStem}よう`, `${fuStem}よう`);
      const aChar = GODAN_A_ROW[lastKana] ?? lastKana;
      pushCand(`${jpPrefix}${aChar}う`, `${fuPrefix}${aChar}う`);
    }

    if (form === 'imperative') {
      pushCand(`${jpStem}ろ`, `${fuStem}ろ`);
      const aChar = GODAN_A_ROW[lastKana] ?? lastKana;
      pushCand(`${jpPrefix}${aChar}`, `${fuPrefix}${aChar}`);
    }

    if (form === 'conditional') {
      pushCand(`${jpStem}れば`, `${fuStem}れば`);
      const aChar = GODAN_A_ROW[lastKana] ?? lastKana;
      pushCand(`${jpPrefix}${aChar}ば`, `${fuPrefix}${aChar}ば`);
    }
  } else if (verb.group === 2) {
    if (form === 'te' || form === 'ta') {
      const sfxList =
        form === 'te' ? ['って', 'んで', 'いて'] : ['った', 'んだ', 'いた'];
      for (const sfx of sfxList) {
        pushCand(`${jpStem}${sfx}`, `${fuStem}${sfx}`);
      }
    }
    if (form === 'nai') {
      pushCand(`${jpStem}らない`, `${fuStem}らない`);
      pushCand(`${jpStem}わない`, `${fuStem}わない`);
      pushCand(`${jpStem}かない`, `${fuStem}かない`);
    }
    if (form === 'jisho') {
      pushCand(`${jpStem}う`, `${fuStem}う`);
      pushCand(`${jpStem}く`, `${fuStem}く`);
      pushCand(`${jpStem}す`, `${fuStem}す`);
    }
    if (form === 'potential' || form === 'passive') {
      pushCand(`${jpStem}れる`, `${fuStem}れる`);
      pushCand(`${jpStem}る`, `${fuStem}る`);
    }
    if (form === 'causative') {
      pushCand(`${jpStem}せる`, `${fuStem}せる`);
      pushCand(`${jpStem}られる`, `${fuStem}られる`);
    }
    if (form === 'imperative') {
      pushCand(`${jpStem}れ`, `${fuStem}れ`);
      pushCand(`${jpStem}い`, `${fuStem}い`);
    }
    if (form === 'volitional') {
      pushCand(`${jpStem}ろう`, `${fuStem}ろう`);
      pushCand(`${jpStem}う`, `${fuStem}う`);
    }
    if (form === 'conditional') {
      pushCand(`${jpStem}えば`, `${fuStem}えば`);
      pushCand(`${jpStem}らば`, `${fuStem}らば`);
    }
  } else {
    if (isKimasuVerb(jp, fu)) {
      const usesKanji = jp.endsWith('来ます');
      const jPre = jp.slice(0, -3);
      const fPre = fu.slice(0, -3);
      const kMistakes: Record<ConjugationForm, string[]> = {
        te: ['きて', 'きって', 'こて'],
        nai: ['きない', 'くらない', 'かない'],
        ta: ['きた', 'きった', 'こた'],
        jisho: ['きる', 'こる', 'く'],
        potential: ['きられる', 'これる', 'きれる'],
        volitional: ['きよう', 'くろう', 'こおう'],
        imperative: ['きろ', 'くれ', 'こ'],
        conditional: ['きれば', 'これば', 'きば'],
        passive: ['きられる', 'こられる', 'きれる'],
        causative: ['きさせる', 'こさせられる', 'くさせる'],
      };
      for (const tail of kMistakes[form]) {
        const jTail = usesKanji ? `来${tail.slice(1)}` : tail;
        const candJp = `${jPre}${jTail}`;
        // If changing kanji reading collides visually with the kanji form, show the kana reading
        pushCand(candJp === correct.japanese ? `${fPre}${tail}` : candJp, `${fPre}${tail}`);
      }
    } else {
      const jPre = jp.slice(0, -3);
      const fPre = fu.slice(0, -3);
      const sMistakes: Record<ConjugationForm, string[]> = {
        te: ['しって', 'すて', 'さして'],
        nai: ['すない', 'さない', 'しらない'],
        ta: ['しった', 'すた', 'さした'],
        jisho: ['しる', 'す', 'さる'],
        potential: ['しられる', 'しれる', 'すれる'],
        volitional: ['しろう', 'そう', 'すよう'],
        imperative: ['しれ', 'せ', 'しろい'],
        conditional: ['しれば', 'せば', 'すれ'],
        passive: ['しられる', 'すれる', 'しれる'],
        causative: ['しさせる', 'すせる', 'しらせる'],
      };
      for (const tail of sMistakes[form]) {
        pushCand(`${jPre}${tail}`, `${fPre}${tail}`);
      }
    }
  }

  // Fallback cross-form distractors from the SAME verb so we never fail to get 3 unique options
  for (const fallbackForm of CONJUGATION_FORMS.map((f) => f.id)) {
    if (fallbackForm === form) continue;
    const alt = conjugateVerb(verb, fallbackForm);
    pushCand(alt.japanese, alt.furigana);
  }

  const seenKeys = new Set<string>([
    `${correct.japanese}||${correct.furigana}`,
    correct.japanese,
    correct.furigana,
  ]);
  const distractors: { japanese: string; furigana: string }[] = [];

  for (const cand of candidates) {
    if (distractors.length >= 3) break;
    const key = `${cand.japanese}||${cand.furigana}`;
    if (
      seenKeys.has(key) ||
      seenKeys.has(cand.japanese) ||
      seenKeys.has(cand.furigana)
    ) {
      continue;
    }
    seenKeys.add(key);
    seenKeys.add(cand.japanese);
    seenKeys.add(cand.furigana);
    distractors.push(cand);
  }

  return distractors;
}

/**
 * Return the polite -ます variant for forms that are commonly taught in both
 * plain (〜る) and polite (〜ます) forms (potential, passive, causative).
 */
export function getPoliteConjugationVariant(
  result: ConjugationResult,
): { japanese: string; furigana: string } | null {
  if (
    result.form !== 'potential' &&
    result.form !== 'passive' &&
    result.form !== 'causative'
  ) {
    return null;
  }
  if (!result.japanese.endsWith('る') || !result.furigana.endsWith('る')) {
    return null;
  }
  return {
    japanese: `${result.japanese.slice(0, -1)}ます`,
    furigana: `${result.furigana.slice(0, -1)}ます`,
  };
}

export function buildConjugationQuestion(
  verb: VerbEntry,
  form: ConjugationForm,
): ConjugationQuizQuestion {
  const formMeta = getConjugationFormMeta(form);
  const answer = conjugateVerb(verb, form);
  const distractors = generateConjugationDistractors(verb, form, answer);

  const correctOptionId = `conj-correct-${verb.vocabId}-${form}`;
  const options: ConjugationOption[] = shuffleArray([
    {
      id: correctOptionId,
      japanese: answer.japanese,
      furigana: answer.furigana,
      isCorrect: true,
    },
    ...distractors.map((d, idx) => ({
      id: `conj-dist-${verb.vocabId}-${form}-${idx}`,
      japanese: d.japanese,
      furigana: d.furigana,
      isCorrect: false,
    })),
  ]);

  const groupLabel =
    verb.group === 1 ? 'Golongan I' : verb.group === 2 ? 'Golongan II' : 'Golongan III';

  return {
    id: `q-conj-${verb.vocabId}-${form}-${Math.random().toString(36).slice(2, 7)}`,
    verb,
    form,
    formMeta,
    answer,
    options,
    correctOptionId,
    hint: `${groupLabel} (${verb.furigana}) • ${formMeta.shortDesc}`,
  };
}

export function getFilteredVerbs(params: {
  groupFilter: 'ALL' | VerbGroup;
  minnaScope: 'all' | 'minna1' | 'minna2';
}): VerbEntry[] {
  const { groupFilter, minnaScope } = params;
  return VERBS_LIST.filter((v) => {
    if (groupFilter !== 'ALL' && v.group !== groupFilter) return false;
    if (minnaScope === 'minna1' && v.chapter > 25) return false;
    if (minnaScope === 'minna2' && v.chapter <= 25) return false;
    return true;
  });
}

export function generateConjugationQuestions(params: {
  forms: ConjugationForm[];
  groupFilter: 'ALL' | VerbGroup;
  minnaScope: 'all' | 'minna1' | 'minna2';
  count: number;
}): ConjugationQuizQuestion[] {
  const { forms, groupFilter, minnaScope, count } = params;
  if (forms.length === 0 || count <= 0) return [];

  const verbs = getFilteredVerbs({ groupFilter, minnaScope });
  const pairs: { verb: VerbEntry; form: ConjugationForm }[] = [];

  for (const verb of verbs) {
    for (const form of forms) {
      if (isNaturalConjugationPair(verb, form)) {
        pairs.push({ verb, form });
      }
    }
  }

  return shuffleArray(pairs)
    .slice(0, count)
    .map(({ verb, form }) => buildConjugationQuestion(verb, form));
}

export function sanitizeConjugationStats(raw: unknown): ConjugationStatsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: ConjugationStatsMap = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const item = value as Record<string, unknown>;
    const ruleKey = typeof item.ruleKey === 'string' ? item.ruleKey : '';
    const ruleLabel = typeof item.ruleLabel === 'string' ? item.ruleLabel : '';
    const form =
      typeof item.form === 'string' &&
      CONJUGATION_FORMS.some((f) => f.id === item.form)
        ? (item.form as ConjugationForm)
        : null;
    if (!ruleKey || !ruleLabel || !form) continue;

    result[key] = {
      ruleKey,
      ruleLabel,
      form,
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

export function loadConjugationStats(): ConjugationStatsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CONJUGATION_STATS_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeConjugationStats(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function saveConjugationStats(stats: ConjugationStatsMap): void {
  safeLocalStorageSetItem(
    CONJUGATION_STATS_STORAGE_KEY,
    JSON.stringify(stats),
  );
}

export function clearConjugationStats(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONJUGATION_STATS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function recordConjugationStat(
  stats: ConjugationStatsMap,
  result: Pick<ConjugationResult, 'ruleKey' | 'ruleLabel' | 'form'>,
  isCorrect: boolean,
): ConjugationStatsMap {
  const existing = stats[result.ruleKey];
  const updated: ConjugationRuleStat = {
    ruleKey: result.ruleKey,
    ruleLabel: result.ruleLabel,
    form: result.form,
    correct: (existing?.correct ?? 0) + (isCorrect ? 1 : 0),
    wrong: (existing?.wrong ?? 0) + (isCorrect ? 0 : 1),
  };
  return {
    ...stats,
    [result.ruleKey]: updated,
  };
}

export function getMostMissedConjugationRules(
  stats: ConjugationStatsMap,
  limit = 8,
): ConjugationRuleStat[] {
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
