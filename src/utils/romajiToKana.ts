export type KanaTarget = 'hiragana' | 'katakana';

const HIRAGANA_START = 0x3041;
const HIRAGANA_END = 0x3096;
const KATAKANA_START = 0x30a1;
const KATAKANA_END = 0x30f6;
const KANA_OFFSET = KATAKANA_START - HIRAGANA_START;

const ROMAJI_TO_HIRAGANA: Record<string, string> = {
  // 4-char sequences
  xtsu: 'っ',
  ltsu: 'っ',
  dhya: 'でゃ',
  dhyu: 'でゅ',
  dhyo: 'でょ',

  // 3-char sequences (gojuon, yoon, small kana, loanword combos)
  shi: 'し',
  chi: 'ち',
  tsu: 'つ',
  dzu: 'づ',
  xtu: 'っ',
  ltu: 'っ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  lya: 'ゃ',
  lyu: 'ゅ',
  lyo: 'ょ',
  xwa: 'ゎ',
  lwa: 'ゎ',

  // Yoon + variants
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  sya: 'しゃ',
  syu: 'しゅ',
  syo: 'しょ',
  she: 'しぇ',
  sye: 'しぇ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  tya: 'ちゃ',
  tyu: 'ちゅ',
  tyo: 'ちょ',
  cya: 'ちゃ',
  cyu: 'ちゅ',
  cyo: 'ちょ',
  che: 'ちぇ',
  tye: 'ちぇ',
  cye: 'ちぇ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  gya: 'ぎゃ',
  gyu: 'ぎゅ',
  gyo: 'ぎょ',
  jya: 'じゃ',
  jyu: 'じゅ',
  jyo: 'じょ',
  zya: 'じゃ',
  zyu: 'じゅ',
  zyo: 'じょ',
  jye: 'じぇ',
  zye: 'じぇ',
  dya: 'ぢゃ',
  dyu: 'ぢゅ',
  dyo: 'ぢょ',
  bya: 'びゃ',
  byu: 'びゅ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyu: 'ぴゅ',
  pyo: 'ぴょ',

  // Extended loanword combos
  thi: 'てぃ',
  dhi: 'でぃ',
  twu: 'とぅ',
  dwu: 'どぅ',
  tsa: 'つぁ',
  tsi: 'つぃ',
  tse: 'つぇ',
  tso: 'つぉ',
  whi: 'うぃ',
  whe: 'うぇ',
  who: 'うぉ',

  // 2-char sequences
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  sa: 'さ',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  ta: 'た',
  ti: 'ち',
  tu: 'つ',
  te: 'て',
  to: 'と',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  fu: 'ふ',
  hu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  wa: 'わ',
  wo: 'を',
  wi: 'うぃ',
  we: 'うぇ',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  za: 'ざ',
  ji: 'じ',
  zi: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  ja: 'じゃ',
  ju: 'じゅ',
  jo: 'じょ',
  je: 'じぇ',
  fa: 'ふぁ',
  fi: 'ふぃ',
  fe: 'ふぇ',
  fo: 'ふぉ',
  va: 'ゔぁ',
  vi: 'ゔぃ',
  vu: 'ゔ',
  ve: 'ゔぇ',
  vo: 'ゔぉ',
  xa: 'ぁ',
  xi: 'ぃ',
  xu: 'ぅ',
  xe: 'ぇ',
  xo: 'ぉ',
  la: 'ぁ',
  li: 'ぃ',
  lu: 'ぅ',
  le: 'ぇ',
  lo: 'ぉ',

  // 1-char vowels & punctuation
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
};

const ASCII_VOWEL_RE = /^[aeiou]$/;
const ASCII_CONSONANT_EXCEPT_N_RE = /^[bcdfghjklmpqrstvwxyz]$/;
const ASCII_LETTER_RE = /^[a-z]$/;

/**
 * Convert Hiragana characters in a string to Katakana.
 */
export function hiraganaToKatakana(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= HIRAGANA_START && code <= HIRAGANA_END) {
      out += String.fromCharCode(code + KANA_OFFSET);
    } else {
      out += text[i];
    }
  }
  return out;
}

/**
 * Convert Katakana characters in a string to Hiragana.
 */
export function katakanaToHiragana(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= KATAKANA_START && code <= KATAKANA_END) {
      out += String.fromCharCode(code - KANA_OFFSET);
    } else {
      out += text[i];
    }
  }
  return out;
}

function formatKanaUnit(hiragana: string, target: KanaTarget): string {
  return target === 'katakana' ? hiraganaToKatakana(hiragana) : hiragana;
}

/**
 * Real-time Romaji-to-Hiragana/Katakana converter with zero external dependencies.
 * Preserves existing Japanese characters, supports double consonants (っ),
 * nasal n (ん), long vowels (- -> ー), and yoon/loanword combinations.
 */
export function convertRomajiToKana(
  input: string,
  target: KanaTarget = 'hiragana',
  options?: { flushFinalN?: boolean },
): string {
  if (!input) return '';

  const flushFinalN = options?.flushFinalN ?? false;
  const sokuon = formatKanaUnit('っ', target);
  const nasalN = formatKanaUnit('ん', target);

  let out = '';
  let i = 0;

  while (i < input.length) {
    const rawChar = input[i];

    // Preserve non-ASCII characters (Hiragana, Katakana, Kanji, Japanese punctuation)
    if (rawChar.charCodeAt(0) > 0x7f) {
      out += rawChar;
      i++;
      continue;
    }

    if (rawChar === '-') {
      out += 'ー';
      i++;
      continue;
    }

    const lower = input.slice(i, i + 4).toLowerCase();
    const ch = lower[0];

    // Special 3-char sokuon: tch -> っ + ch...
    if (lower.startsWith('tch')) {
      out += sokuon;
      i++;
      continue;
    }

    // Repeated consonant (except 'n') -> sokuon っ/ッ
    const nextChar = lower[1] ?? '';
    if (
      ASCII_CONSONANT_EXCEPT_N_RE.test(ch) &&
      ch === nextChar
    ) {
      out += sokuon;
      i++;
      continue;
    }

    // Nasal 'n' rules
    if (ch === 'n') {
      if (nextChar === "'") {
        out += nasalN;
        i += 2;
        continue;
      }
      if (nextChar === 'n') {
        const thirdChar = lower[2] ?? '';
        // Consume only the first n when followed by a vowel or y so the second n forms な/に/ぬ/ね/の/にゃ/にゅ/にょ
        if (ASCII_VOWEL_RE.test(thirdChar) || thirdChar === 'y') {
          out += nasalN;
          i += 1;
          continue;
        }
        out += nasalN;
        i += 2;
        continue;
      }
      if (!nextChar) {
        out += flushFinalN ? nasalN : rawChar;
        i++;
        continue;
      }
      // n followed by consonant (except n, y) or non-letter (space, kana, punctuation)
      if (
        (!ASCII_VOWEL_RE.test(nextChar) && nextChar !== 'y') ||
        !ASCII_LETTER_RE.test(nextChar)
      ) {
        out += nasalN;
        i++;
        continue;
      }
    }

    // Longest-match lookup (4 -> 3 -> 2 -> 1)
    let matchedLen = 0;
    let matchedSlice = '';
    let matchedKana = '';
    const maxLen = Math.min(4, input.length - i);
    for (let len = maxLen; len >= 1; len--) {
      const slice = input.slice(i, i + len).toLowerCase();
      const mapped = ROMAJI_TO_HIRAGANA[slice];
      if (mapped) {
        matchedLen = len;
        matchedSlice = slice;
        matchedKana = mapped;
        break;
      }
    }

    if (matchedLen > 0) {
      if (matchedSlice === 'wa') {
        const nextAfter = (input[i + matchedLen] ?? '').toLowerCase();
        const isWordEnd = !nextAfter || !ASCII_LETTER_RE.test(nextAfter);
        const outHiragana = katakanaToHiragana(out);
        if (
          isWordEnd &&
          (outHiragana.endsWith('こんにち') || outHiragana.endsWith('こんばん'))
        ) {
          matchedKana = 'は';
        }
      }
      out += formatKanaUnit(matchedKana, target);
      i += matchedLen;
      continue;
    }

    // Keep unmatched pending ASCII character (e.g. 'k', 'sh', spaces, digits)
    out += rawChar;
    i++;
  }

  return out;
}

/**
 * Normalize Japanese text for forgiving answer comparison:
 * - NFKC converts full-width/half-width variants
 * - Removes whitespace and 〜/～
 * - Normalizes hyphen variants to ー
 * - Converts Katakana to Hiragana so script differences are ignored
 * - Lowercases Latin characters
 */
export function normalizeJapaneseAnswer(input: string): string {
  const nfkc = input.normalize('NFKC');
  const cleaned = nfkc
    .replace(/\s+/g, '')
    .replace(/[〜～~]/g, '')
    .replace(/[-－‐‑‒–—]/g, 'ー');
  return katakanaToHiragana(cleaned).toLowerCase();
}

function stripParentheticals(text: string): string {
  return text.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '');
}

function extractParentheticalContents(text: string): string[] {
  const matches: string[] = [];
  const regex = /[（(]([^）)]+)[）)]/g;
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    if (match[1]) matches.push(match[1]);
    match = regex.exec(text);
  }
  return matches;
}

function stripSoftPunctuation(normalized: string): string {
  return normalized.replace(/[・、。,.!！?？]/g, '');
}

/**
 * Validate whether the user's typed input matches target `japanese` or `furigana`.
 * Accepts both romaji-converted kana and direct Japanese/Kanji/Kana input.
 */
export function isTypingAnswerCorrect(
  userInput: string,
  targetJapanese: string,
  targetFurigana?: string,
  extraAcceptedAnswers?: string[],
): boolean {
  const convertedUser = convertRomajiToKana(userInput, 'hiragana', {
    flushFinalN: true,
  });
  const userVariants = new Set<string>();

  for (const rawVariant of [convertedUser, userInput]) {
    const norm = normalizeJapaneseAnswer(rawVariant);
    if (norm) {
      userVariants.add(norm);
      if (norm === 'こんにちわ') userVariants.add('こんにちは');
      if (norm === 'こんばんわ') userVariants.add('こんばんは');
      const soft = stripSoftPunctuation(norm);
      if (soft) {
        userVariants.add(soft);
        if (soft === 'こんにちわ') userVariants.add('こんにちは');
        if (soft === 'こんばんわ') userVariants.add('こんばんは');
      }
    }
  }

  if (userVariants.size === 0) return false;

  const targetCandidates = new Set<string>();
  const addCandidate = (raw: string | undefined) => {
    if (!raw) return;
    const norm = normalizeJapaneseAnswer(raw);
    if (norm) {
      targetCandidates.add(norm);
      const soft = stripSoftPunctuation(norm);
      if (soft) targetCandidates.add(soft);
    }
  };

  addCandidate(targetJapanese);
  addCandidate(targetFurigana);
  addCandidate(stripParentheticals(targetJapanese));
  if (targetFurigana) {
    addCandidate(stripParentheticals(targetFurigana));
  }
  if (extraAcceptedAnswers) {
    for (const extra of extraAcceptedAnswers) {
      addCandidate(extra);
    }
  }

  // If targetJapanese has an explicit parenthetical synonym like 父（お父さん）,
  // allow answering either the base form or the parenthetical form.
  const jpParens = extractParentheticalContents(targetJapanese);
  for (const p of jpParens) {
    addCandidate(p);
  }
  if (jpParens.length > 0 && targetFurigana) {
    for (const p of extractParentheticalContents(targetFurigana)) {
      addCandidate(p);
    }
  }

  for (const variant of userVariants) {
    if (targetCandidates.has(variant)) return true;
  }
  return false;
}
