import type {
  NumbersCategory,
  NumbersQuizDirection,
} from '../types/learning';

export interface NumbersCategoryMeta {
  id: NumbersCategory;
  label: string;
  subtitle: string;
}

export const NUMBERS_CATEGORIES: NumbersCategoryMeta[] = [
  {
    id: 'big_numbers',
    label: 'Angka Besar',
    subtitle: 'Ratusan, ribuan & puluhan ribu',
  },
  {
    id: 'dates',
    label: 'Tanggal (1–31)',
    subtitle: 'Termasuk bacaan khusus 1–10, 14, 20, 24',
  },
  {
    id: 'time',
    label: 'Jam & Menit',
    subtitle: '4/7/9時 & perubahan ふん/ぷん',
  },
  {
    id: 'calendar_age',
    label: 'Hari, Bulan & Usia',
    subtitle: 'Senin–Minggu, 1–12月, & 〜歳',
  },
  {
    id: 'counters',
    label: 'Satuan Hitung',
    subtitle: 'つ・人・枚・本・個・台・冊',
  },
];

export interface NumberEntry {
  id: string;
  category: NumbersCategory;
  subGroup: string;
  displayMain: string;
  displaySub: string;
  kana: string;
  hint: string;
  explanation: string;
  trapKana?: string[];
  weight?: number;
}

export interface NumbersQuizOption {
  id: string;
  label: string;
  subLabel?: string;
  isCorrect: boolean;
}

export interface NumbersQuizQuestion {
  id: string;
  entry: NumberEntry;
  direction: NumbersQuizDirection;
  promptBadge: string;
  audioText: string;
  options: NumbersQuizOption[];
  correctOptionId: string;
  hint: string;
  explanation: string;
}

const ONES_KANA = [
  '',
  'いち',
  'に',
  'さん',
  'よん',
  'ご',
  'ろく',
  'なな',
  'はち',
  'きゅう',
];

const TENS_KANA = [
  '',
  'じゅう',
  'にじゅう',
  'さんじゅう',
  'よんじゅう',
  'ごじゅう',
  'ろくじゅう',
  'ななじゅう',
  'はちじゅう',
  'きゅうじゅう',
];

const HUNDREDS_KANA = [
  '',
  'ひゃく',
  'にひゃく',
  'さんびゃく',
  'よんひゃく',
  'ごひゃく',
  'ろっぴゃく',
  'ななひゃく',
  'はっぴゃく',
  'きゅうひゃく',
];

const THOUSANDS_KANA = [
  '',
  'せん',
  'にせん',
  'さんぜん',
  'よんせん',
  'ごせん',
  'ろくせん',
  'ななせん',
  'はっせん',
  'きゅうせん',
];

export function readJapaneseNumber(n: number): string {
  if (n === 0) return 'ぜろ';
  let rem = Math.floor(n);
  let out = '';

  if (rem >= 10000) {
    const man = Math.floor(rem / 10000);
    out += `${ONES_KANA[man]}まん`;
    rem %= 10000;
  }
  if (rem >= 1000) {
    const sen = Math.floor(rem / 1000);
    out += THOUSANDS_KANA[sen];
    rem %= 1000;
  }
  if (rem >= 100) {
    const hyaku = Math.floor(rem / 100);
    out += HUNDREDS_KANA[hyaku];
    rem %= 100;
  }
  if (rem >= 10) {
    const ju = Math.floor(rem / 10);
    out += TENS_KANA[ju];
    rem %= 10;
  }
  if (rem > 0) {
    out += ONES_KANA[rem];
  }
  return out;
}

const ID_ONES = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];

function formatIndonesianUnder1000(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds === 1) parts.push('seratus');
  else if (hundreds > 1) parts.push(`${ID_ONES[hundreds]} ratus`);
  if (rem >= 10 && rem <= 19) {
    if (rem === 10) parts.push('sepuluh');
    else if (rem === 11) parts.push('sebelas');
    else parts.push(`${ID_ONES[rem - 10]} belas`);
  } else {
    const tens = Math.floor(rem / 10);
    const ones = rem % 10;
    if (tens > 0) parts.push(`${ID_ONES[tens]} puluh`);
    if (ones > 0) parts.push(ID_ONES[ones]);
  }
  return parts.join(' ').trim();
}

function formatIndonesianNumber(n: number): string {
  if (n === 0) return 'Nol';
  const parts: string[] = [];
  const thousands = Math.floor(n / 1000);
  const rem = n % 1000;
  if (thousands === 1) parts.push('seribu');
  else if (thousands > 1) parts.push(`${formatIndonesianUnder1000(thousands)} ribu`);
  if (rem > 0) parts.push(formatIndonesianUnder1000(rem));
  const text = parts.join(' ').trim();
  return text ? text[0].toUpperCase() + text.slice(1) : n.toLocaleString('id-ID');
}

function buildBigNumberEntries(): NumberEntry[] {
  const featured: { val: number; note: string; traps: string[] }[] = [
    { val: 300, note: '300 dibaca さんびゃく (rendaku)', traps: ['さんひゃく', 'さんぴゃく'] },
    { val: 600, note: '600 dibaca ろっぴゃく (sokuon + p)', traps: ['ろくひゃく', 'ろくびゃく', 'ろっひゃく'] },
    { val: 800, note: '800 dibaca はっぴゃく (sokuon + p)', traps: ['はちひゃく', 'はちぴゃく', 'はっびゃく'] },
    { val: 3000, note: '3000 dibaca さんぜん (rendaku z)', traps: ['さんせん', 'さっせん', 'さんじぇん'] },
    { val: 8000, note: '8000 dibaca はっせん (sokuon)', traps: ['はちせん', 'はっぜん', 'はちぜん'] },
    { val: 1300, note: '1000 = せん, 300 = さんびゃく', traps: ['いちせんさんびゃく', 'せんさんひゃく', 'せんさんぴゃく'] },
    { val: 1600, note: '1000 = せん, 600 = ろっぴゃく', traps: ['せんろくひゃく', 'いちせんろっぴゃく', 'せんろっひゃく'] },
    { val: 1800, note: '1000 = せん, 800 = はっぴゃく', traps: ['せんはちひゃく', 'いちせんはっぴゃく', 'せんはっびゃく'] },
    { val: 3600, note: '3000 = さんぜん, 600 = ろっぴゃく', traps: ['さんせんろくひゃく', 'さんぜんろくひゃく', 'さんせんろっぴゃく'] },
    { val: 8300, note: '8000 = はっせん, 300 = さんびゃく', traps: ['はちせんさんひゃく', 'はっせんさんひゃく', 'はちせんさんびゃく'] },
    { val: 10000, note: '10.000 dibaca いちまん (wajib pakai いち)', traps: ['まん', 'じゅうせん', 'いっせん'] },
    { val: 13800, note: '10.000 いちまん + 3000 さんぜん + 800 はっぴゃく', traps: ['いちまんさんせんはちひゃく', 'まんさんぜんはっぴゃく', 'いちまんさんぜんはっびゃく'] },
    { val: 24600, note: '24.600 = にまんよんせんろっぴゃく', traps: ['にまんよんせんろくひゃく', 'にまんしせんろっぴゃく', 'にじゅうよんせんろっぴゃく'] },
    { val: 58300, note: '58.300 = ごまんはっせんさんびゃく', traps: ['ごまんはちせんさんひゃく', 'ごまんはっせんさんひゃく', 'ごまんはちせんさんびゃく'] },
  ];

  const regularVals = [120, 250, 400, 540, 750, 900, 1200, 2500, 4200, 5000, 7400, 9800, 15000, 32000, 45600, 70800];
  const entries: NumberEntry[] = [];

  for (const f of featured) {
    const kana = readJapaneseNumber(f.val);
    entries.push({
      id: `num-big-${f.val}`,
      category: 'big_numbers',
      subGroup: f.val >= 10000 ? 'man' : f.val >= 1000 ? 'sen' : 'hyaku',
      displayMain: f.val.toLocaleString('id-ID'),
      displaySub: formatIndonesianNumber(f.val),
      kana,
      hint: `Perhatikan perubahan bunyi pada ratusan/ribuan (${f.val}).`,
      explanation: `${f.note}.`,
      trapKana: f.traps,
      weight: 2,
    });
  }

  for (const val of regularVals) {
    const kana = readJapaneseNumber(val);
    entries.push({
      id: `num-big-${val}`,
      category: 'big_numbers',
      subGroup: val >= 10000 ? 'man' : val >= 1000 ? 'sen' : 'hyaku',
      displayMain: val.toLocaleString('id-ID'),
      displaySub: formatIndonesianNumber(val),
      kana,
      hint: 'Baca dari satuan terbesar: まん → せん → ひゃく → じゅう.',
      explanation: `${val.toLocaleString('id-ID')} dibaca ${kana}.`,
      weight: 1,
    });
  }

  return entries;
}

const SPECIAL_DATES: Record<number, { kana: string; note: string; traps: string[] }> = {
  1: { kana: 'ついたち', note: 'Tanggal 1 dibaca khusus ついたち', traps: ['いちにち', 'いっぴ', 'ひとつか'] },
  2: { kana: 'ふつか', note: 'Tanggal 2 dibaca khusus ふつか', traps: ['ににち', 'ふたか', 'にっか'] },
  3: { kana: 'みっか', note: 'Tanggal 3 dibaca khusus みっか', traps: ['さんにち', 'みか', 'さんか'] },
  4: { kana: 'よっか', note: 'Tanggal 4 dibaca khusus よっか', traps: ['よんにち', 'しにち', 'よか'] },
  5: { kana: 'いつか', note: 'Tanggal 5 dibaca khusus いつか', traps: ['ごにち', 'いつかち', 'いっか'] },
  6: { kana: 'むいか', note: 'Tanggal 6 dibaca khusus むいか', traps: ['ろくにち', 'むっか', 'ろっか'] },
  7: { kana: 'なのか', note: 'Tanggal 7 dibaca khusus なのか', traps: ['ななにち', 'しちにち', 'なのっか'] },
  8: { kana: 'ようか', note: 'Tanggal 8 dibaca khusus ようか', traps: ['はちにち', 'やっか', 'はっか'] },
  9: { kana: 'ここのか', note: 'Tanggal 9 dibaca khusus ここのか', traps: ['きゅうにち', 'くにち', 'ここのっか'] },
  10: { kana: 'とおか', note: 'Tanggal 10 dibaca khusus とおか', traps: ['じゅうにち', 'じゅっか', 'とおっか'] },
  14: { kana: 'じゅうよっか', note: 'Tanggal 14 menggabung じゅう + よっか', traps: ['じゅうよんにち', 'じゅうしにち', 'じゅうよか'] },
  20: { kana: 'はつか', note: 'Tanggal 20 dibaca khusus はつか', traps: ['にじゅうにち', 'にじゅっか', 'はたち'] },
  24: { kana: 'にじゅうよっか', note: 'Tanggal 24 menggabung にじゅう + よっか', traps: ['にじゅうよんにち', 'にじゅうしにち', 'にじゅうよか'] },
};

function buildDateEntries(): NumberEntry[] {
  const entries: NumberEntry[] = [];
  for (let day = 1; day <= 31; day++) {
    const special = SPECIAL_DATES[day];
    if (special) {
      entries.push({
        id: `num-date-${day}`,
        category: 'dates',
        subGroup: 'date',
        displayMain: `${day}日`,
        displaySub: `Tanggal ${day}`,
        kana: special.kana,
        hint: 'Tanggal ini termasuk bacaan khusus (bukan angka + にち).',
        explanation: `${day}日: ${special.note}.`,
        trapKana: special.traps,
        weight: 2,
      });
    } else {
      const baseNum =
        day === 17
          ? 'じゅうしち'
          : day === 19
            ? 'じゅうく'
            : day === 27
              ? 'にじゅうしち'
              : day === 29
                ? 'にじゅうく'
                : readJapaneseNumber(day);
      const kana = `${baseNum}にち`;
      entries.push({
        id: `num-date-${day}`,
        category: 'dates',
        subGroup: 'date',
        displayMain: `${day}日`,
        displaySub: `Tanggal ${day}`,
        kana,
        hint: 'Angka selain 1–10, 14, 20, dan 24 memakai akhiran 〜にち.',
        explanation: `${day}日 dibaca ${kana}.`,
        trapKana: [
          `${readJapaneseNumber(day)}か`,
          `${readJapaneseNumber(day)}っか`,
          `${day === 17 ? 'じゅうなな' : day === 19 ? 'じゅうきゅう' : readJapaneseNumber(day)}か`,
        ],
        weight: 1,
      });
    }
  }
  return entries;
}

const HOUR_KANA: Record<number, { kana: string; traps: string[]; note?: string }> = {
  1: { kana: 'いちじ', traps: ['いっじ', 'ひとじ'] },
  2: { kana: 'にじ', traps: ['ふたじ', 'にっじ'] },
  3: { kana: 'さんじ', traps: ['みじ', 'さんし'] },
  4: { kana: 'よじ', traps: ['よんじ', 'しじ'], note: 'Jam 4 dibaca よじ (bukan よんじ)' },
  5: { kana: 'ごじ', traps: ['いつじ', 'ごっじ'] },
  6: { kana: 'ろくじ', traps: ['ろっじ', 'むじ'] },
  7: { kana: 'しちじ', traps: ['ななじ', 'しじ'], note: 'Jam 7 umum dibaca しちじ' },
  8: { kana: 'はちじ', traps: ['はっじ', 'やじ'] },
  9: { kana: 'くじ', traps: ['きゅうじ', 'ここのじ'], note: 'Jam 9 dibaca くじ (bukan きゅうじ)' },
  10: { kana: 'じゅうじ', traps: ['じゅっじ', 'とおじ'] },
  11: { kana: 'じゅういちじ', traps: ['じゅういっじ', 'じゅうひとじ'] },
  12: { kana: 'じゅうにじ', traps: ['じゅうふたじ', 'にじゅうじ'] },
};

const MINUTE_SPECIAL: Record<number, { kana: string; traps: string[]; note: string }> = {
  1: { kana: 'いっぷん', traps: ['いちふん', 'いっふん', 'いちぷん'], note: '1 menit = いっぷん' },
  3: { kana: 'さんぷん', traps: ['さんふん', 'さっぷん'], note: '3 menit = さんぷん' },
  4: { kana: 'よんぷん', traps: ['よんふん', 'よっぷん', 'しふん'], note: '4 menit = よんぷん' },
  6: { kana: 'ろっぷん', traps: ['ろくふん', 'ろくぷん', 'ろっふん'], note: '6 menit = ろっぷん' },
  8: { kana: 'はっぷん', traps: ['はちふん', 'はちぷん', 'はっふん'], note: '8 menit = はっぷん' },
  10: { kana: 'じゅっぷん', traps: ['じゅうふん', 'じゅうぷん', 'じっふん'], note: '10 menit = じゅっぷん' },
};

function readMinute(m: number): { kana: string; traps: string[]; note?: string } {
  const tens = Math.floor(m / 10);
  const ones = m % 10;
  if (ones === 0 && tens === 1) return MINUTE_SPECIAL[10];
  if (ones === 0) {
    const tensBase = TENS_KANA[tens].slice(0, -3); // strip じゅう
    return {
      kana: `${tensBase}じゅっぷん`,
      traps: [`${TENS_KANA[tens]}ふん`, `${TENS_KANA[tens]}ぷん`],
      note: `Kelipatan 10 menit berakhir 〜じゅっぷん`,
    };
  }
  const tensPrefix = tens > 0 ? TENS_KANA[tens] : '';
  const special = MINUTE_SPECIAL[ones];
  if (special) {
    return {
      kana: `${tensPrefix}${special.kana}`,
      traps: special.traps.map((t) => `${tensPrefix}${t}`),
      note: special.note,
    };
  }
  return {
    kana: `${tensPrefix}${ONES_KANA[ones]}ふん`,
    traps: [`${tensPrefix}${ONES_KANA[ones]}ぷん`, `${tensPrefix}${ONES_KANA[ones]}っぷん`],
  };
}

function buildTimeEntries(): NumberEntry[] {
  const entries: NumberEntry[] = [];

  // Hours 1..12 (focusing on 4, 7, 9 + half hours)
  for (let h = 1; h <= 12; h++) {
    const info = HOUR_KANA[h];
    const isSpecialHour = h === 4 || h === 7 || h === 9;
    entries.push({
      id: `num-hour-${h}`,
      category: 'time',
      subGroup: 'hour',
      displayMain: `${h}時`,
      displaySub: `Pukul ${String(h).padStart(2, '0')}:00`,
      kana: info.kana,
      hint: 'Akhiran jam adalah 〜じ. Waspadai pukul 4, 7, dan 9.',
      explanation: info.note ? `${h}時: ${info.note}.` : `${h}時 dibaca ${info.kana}.`,
      trapKana: info.traps,
      weight: isSpecialHour ? 2 : 1,
    });
  }

  // Standalone tricky minutes (1, 3, 4, 6, 8, 10, 15, 20, 30, 45)
  for (const m of [1, 3, 4, 6, 8, 10, 15, 20, 30, 45]) {
    const minInfo = readMinute(m);
    entries.push({
      id: `num-min-${m}`,
      category: 'time',
      subGroup: 'minute',
      displayMain: `${m}分`,
      displaySub: `${m} Menit`,
      kana: minInfo.kana,
      hint: 'Angka 1, 3, 4, 6, 8, 10 memakai ぷん (dengan っ pada 1, 6, 8, 10).',
      explanation:
        minInfo.note && !minInfo.note.startsWith('Kelipatan')
          ? `${m}分: ${minInfo.note}.`
          : `${m}分 dibaca ${minInfo.kana}.${minInfo.note ? ` (${minInfo.note}).` : ''}`,
      trapKana: minInfo.traps,
      weight: m <= 10 ? 2 : 1,
    });
  }

  // Hour + minute combos
  const combos: [number, number][] = [
    [4, 1],
    [4, 30],
    [7, 10],
    [7, 45],
    [9, 6],
    [9, 15],
    [1, 3],
    [6, 8],
    [8, 4],
    [10, 30],
  ];
  for (const [h, m] of combos) {
    const hInfo = HOUR_KANA[h];
    const mInfo = readMinute(m);
    const fullKana = `${hInfo.kana}${mInfo.kana}`;
    const displayClock = `${h}:${String(m).padStart(2, '0')}`;
    const traps = [
      ...hInfo.traps.map((ht) => `${ht}${mInfo.kana}`),
      ...mInfo.traps.map((mt) => `${hInfo.kana}${mt}`),
    ];
    entries.push({
      id: `num-time-${h}-${m}`,
      category: 'time',
      subGroup: 'clock',
      displayMain: `${h}時${m}分`,
      displaySub: `Pukul ${displayClock}`,
      kana: fullKana,
      hint: 'Gabungkan bacaan jam (〜じ) lalu menit (〜ふん / 〜ぷん).',
      explanation: `${h}時${m}分 (${displayClock}) dibaca ${fullKana}.`,
      trapKana: traps,
      weight: 2,
    });
  }

  // Half hours (時半)
  for (const h of [4, 7, 9, 2, 6]) {
    const hInfo = HOUR_KANA[h];
    entries.push({
      id: `num-half-${h}`,
      category: 'time',
      subGroup: 'clock',
      displayMain: `${h}時半`,
      displaySub: `Pukul ${h}:30`,
      kana: `${hInfo.kana}はん`,
      hint: 'はん berarti setengah jam (30 menit).',
      explanation: `${h}時半 (${h}:30) dibaca ${hInfo.kana}はん.`,
      trapKana: [
        ...hInfo.traps.map((ht) => `${ht}はん`),
        `${hInfo.kana}ぱん`,
      ],
    });
  }

  return entries;
}

function buildCalendarAgeEntries(): NumberEntry[] {
  const entries: NumberEntry[] = [];

  const weekdays: [string, string, string][] = [
    ['月曜日', 'Hari Senin', 'げつようび'],
    ['火曜日', 'Hari Selasa', 'かようび'],
    ['水曜日', 'Hari Rabu', 'すいようび'],
    ['木曜日', 'Hari Kamis', 'もくようび'],
    ['金曜日', 'Hari Jumat', 'きんようび'],
    ['土曜日', 'Hari Sabtu', 'どようび'],
    ['日曜日', 'Hari Minggu', 'にちようび'],
  ];
  for (const [jp, sub, kana] of weekdays) {
    entries.push({
      id: `num-day-${kana}`,
      category: 'calendar_age',
      subGroup: 'weekday',
      displayMain: jp,
      displaySub: sub,
      kana,
      hint: 'Semua nama hari diakhiri 〜ようび.',
      explanation: `${jp} (${sub}) dibaca ${kana}.`,
    });
  }

  const months: { m: number; kana: string; traps: string[]; note?: string }[] = [
    { m: 1, kana: 'いちがつ', traps: ['いっがつ', 'ひとつがつ'] },
    { m: 2, kana: 'にがつ', traps: ['ふたがつ', 'にっがつ'] },
    { m: 3, kana: 'さんがつ', traps: ['みがつ', 'さっがつ'] },
    { m: 4, kana: 'しがつ', traps: ['よんがつ', 'よがつ'], note: 'Bulan April dibaca しがつ (bukan よんがつ)' },
    { m: 5, kana: 'ごがつ', traps: ['いつがつ', 'ごっがつ'] },
    { m: 6, kana: 'ろくがつ', traps: ['ろっがつ', 'むがつ'] },
    { m: 7, kana: 'しちがつ', traps: ['なながつ', 'しがつ'], note: 'Bulan Juli dibaca しちがつ (bukan なながつ)' },
    { m: 8, kana: 'はちがつ', traps: ['はっがつ', 'やがつ'] },
    { m: 9, kana: 'くがつ', traps: ['きゅうがつ', 'ここのがつ'], note: 'Bulan September dibaca くがつ (bukan きゅうがつ)' },
    { m: 10, kana: 'じゅうがつ', traps: ['じゅっがつ', 'とおがつ'] },
    { m: 11, kana: 'じゅういちがつ', traps: ['じゅういっがつ', 'じゅうしがつ'] },
    { m: 12, kana: 'じゅうにがつ', traps: ['じゅうふたがつ', 'にじゅうがつ'] },
  ];
  const MONTH_NAMES = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  for (const mo of months) {
    entries.push({
      id: `num-month-${mo.m}`,
      category: 'calendar_age',
      subGroup: 'month',
      displayMain: `${mo.m}月`,
      displaySub: `${MONTH_NAMES[mo.m - 1]} (Bulan ${mo.m})`,
      kana: mo.kana,
      hint: 'Bulan memakai akhiran 〜がつ. Waspadai bulan 4, 7, dan 9.',
      explanation: mo.note ? `${mo.m}月: ${mo.note}.` : `${mo.m}月 dibaca ${mo.kana}.`,
      trapKana: mo.traps,
      weight: mo.note ? 2 : 1,
    });
  }

  const ages: { age: number; kana: string; traps: string[]; note?: string }[] = [
    { age: 1, kana: 'いっさい', traps: ['いちさい', 'ひとつさい'], note: '1 tahun = いっさい' },
    { age: 3, kana: 'さんさい', traps: ['さんざい', 'みっさい'] },
    { age: 4, kana: 'よんさい', traps: ['しさい', 'よっさい'] },
    { age: 5, kana: 'ごさい', traps: ['ごっさい', 'いつさい'] },
    { age: 8, kana: 'はっさい', traps: ['はちさい', 'やっさい'], note: '8 tahun = はっさい' },
    { age: 9, kana: 'きゅうさい', traps: ['くさい', 'きゅっさい'] },
    { age: 10, kana: 'じゅっさい', traps: ['じゅうさい', 'とおさい'], note: '10 tahun = じゅっさい (atau じっさい)' },
    { age: 18, kana: 'じゅうはっさい', traps: ['じゅうはちさい', 'じゅっぱっさい'] },
    { age: 20, kana: 'はたち', traps: ['にじゅっさい', 'にじゅうさい', 'はつか'], note: '20 tahun dibaca khusus はたち' },
    { age: 24, kana: 'にじゅうよんさい', traps: ['にじゅうしさい', 'にじゅうよっさい'] },
    { age: 30, kana: 'さんじゅっさい', traps: ['さんじゅうさい', 'みそじ'] },
  ];
  for (const a of ages) {
    entries.push({
      id: `num-age-${a.age}`,
      category: 'calendar_age',
      subGroup: 'age',
      displayMain: `${a.age}歳`,
      displaySub: `Usia ${a.age} tahun`,
      kana: a.kana,
      hint: 'Usia memakai akhiran 〜さい (1, 8, 10 pakai っ; 20 tahun = はたち).',
      explanation: a.note ? `${a.age}歳: ${a.note}.` : `${a.age}歳 dibaca ${a.kana}.`,
      trapKana: a.traps,
      weight: a.note ? 2 : 1,
    });
  }

  return entries;
}

function buildCounterEntries(): NumberEntry[] {
  const entries: NumberEntry[] = [];

  // 1) 〜つ (1..10)
  const tsuReadings: [number, string, string[]][] = [
    [1, 'ひとつ', ['いちつ', 'いっつ', 'ふたつ']],
    [2, 'ふたつ', ['につ', 'ふたつう', 'ひとつ']],
    [3, 'みっつ', ['さんつ', 'みつ', 'よっつ']],
    [4, 'よっつ', ['よんつ', 'しつ', 'よつ']],
    [5, 'いつつ', ['ごつ', 'いっつ', 'むっつ']],
    [6, 'むっつ', ['ろくつ', 'むつ', 'ろっつ']],
    [7, 'ななつ', ['しちつ', 'ななっつ', 'やっつ']],
    [8, 'やっつ', ['はちつ', 'やつ', 'はっつ']],
    [9, 'ここのつ', ['きゅうつ', 'くつ', 'ここのっつ']],
    [10, 'とお', ['じゅうつ', 'じゅっつ', 'とおつ']],
  ];
  for (const [n, kana, traps] of tsuReadings) {
    entries.push({
      id: `cnt-tsu-${n}`,
      category: 'counters',
      subGroup: 'tsu',
      displayMain: `${n}つ`,
      displaySub: `${n} buah (satuan umum)`,
      kana,
      hint: 'Satuan hitung asli Jepang 〜つ (ひとつ, ふたつ, ..., とお).',
      explanation: `${n}つ dibaca ${kana}.`,
      trapKana: traps,
    });
  }

  // 2) 〜人 (1..10, skip 7 due to dual しちにん/ななにん)
  const ninReadings: [number, string, string[], string?][] = [
    [1, 'ひとり', ['いちにん', 'ひとにん', 'いちり'], '1 orang dibaca khusus ひとり'],
    [2, 'ふたり', ['ににん', 'ふたにん', 'にり'], '2 orang dibaca khusus ふたり'],
    [3, 'さんにん', ['みにん', 'さんじん', 'さんり']],
    [4, 'よにん', ['よんにん', 'しにん', 'よっにん'], '4 orang dibaca よにん (tanpa ん di よ)'],
    [5, 'ごにん', ['いつにん', 'ごじん']],
    [6, 'ろくにん', ['ろっにん', 'むにん']],
    [8, 'はちにん', ['はっにん', 'やにん']],
    [9, 'きゅうにん', ['くにん', 'ここのにん']],
    [10, 'じゅうにん', ['じゅっにん', 'とおにん']],
  ];
  for (const [n, kana, traps, note] of ninReadings) {
    entries.push({
      id: `cnt-nin-${n}`,
      category: 'counters',
      subGroup: 'nin',
      displayMain: `${n}人`,
      displaySub: `${n} orang`,
      kana,
      hint: 'Waspadai 1 orang (ひとり), 2 orang (ふたり), dan 4 orang (よにん).',
      explanation: note ? `${n}人: ${note}.` : `${n}人 dibaca ${kana}.`,
      trapKana: traps,
      weight: note ? 2 : 1,
    });
  }

  // 3) 〜枚 (1..10)
  for (let n = 1; n <= 10; n++) {
    const kana = `${ONES_KANA[n] || 'じゅう'}まい`;
    entries.push({
      id: `cnt-mai-${n}`,
      category: 'counters',
      subGroup: 'mai',
      displayMain: `${n}枚`,
      displaySub: `${n} lembar (benda tipis)`,
      kana,
      hint: 'Satuan 〜枚 tidak mengalami perubahan bunyi khusus.',
      explanation: `${n}枚 dibaca ${kana}.`,
      trapKana: n === 4 ? ['しまい', 'よまい'] : n === 7 ? ['しちまい'] : n === 9 ? ['くまい'] : undefined,
    });
  }

  // 4) 〜本 (1..10 with っ/ぽ/ぼ)
  const honReadings: [number, string, string[], string?][] = [
    [1, 'いっぽん', ['いちほん', 'いっほん', 'いちぼん'], '1 batang = いっぽん'],
    [2, 'にほん', ['にぽん', 'にぼん', 'ふにほん']],
    [3, 'さんぼん', ['さんほん', 'さんぽん', 'さっぽん'], '3 batang = さんぼん (rendaku b)'],
    [4, 'よんほん', ['よほん', 'しほん', 'よんぼん']],
    [5, 'ごほん', ['ごぼん', 'ごぽん']],
    [6, 'ろっぽん', ['ろくほん', 'ろくぼん', 'ろっほん'], '6 batang = ろっぽん'],
    [7, 'ななほん', ['しちほん', 'ななぼん']],
    [8, 'はっぽん', ['はちほん', 'はっほん', 'はちぼん'], '8 batang = はっぽん'],
    [9, 'きゅうほん', ['くほん', 'きゅうぼん']],
    [10, 'じゅっぽん', ['じゅうほん', 'じゅうぽん', 'じっほん'], '10 batang = じゅっぽん'],
  ];
  for (const [n, kana, traps, note] of honReadings) {
    entries.push({
      id: `cnt-hon-${n}`,
      category: 'counters',
      subGroup: 'hon',
      displayMain: `${n}本`,
      displaySub: `${n} batang (benda panjang)`,
      kana,
      hint: 'Satuan 〜本 berubah bunyi pada 1, 6, 8, 10 (っぽん) dan 3 (ぼん).',
      explanation: note ? `${n}本: ${note}.` : `${n}本 dibaca ${kana}.`,
      trapKana: traps,
      weight: note ? 2 : 1,
    });
  }

  // 5) 〜個 (1..10 with っこ)
  const koReadings: [number, string, string[], string?][] = [
    [1, 'いっこ', ['いちこ', 'いっご', 'ひとこ'], '1 buah kecil = いっこ'],
    [2, 'にこ', ['にっこ', 'ふたこ']],
    [3, 'さんこ', ['さんご', 'さっこ']],
    [4, 'よんこ', ['よこ', 'しこ']],
    [5, 'ごこ', ['ごっこ', 'ごご']],
    [6, 'ろっこ', ['ろくこ', 'ろくご'], '6 buah kecil = ろっこ'],
    [7, 'ななこ', ['しちこ', 'ななっこ']],
    [8, 'はっこ', ['はちこ', 'はちご'], '8 buah kecil = はっこ'],
    [9, 'きゅうこ', ['くこ', 'きゅうご']],
    [10, 'じゅっこ', ['じゅうこ', 'じゅっご'], '10 buah kecil = じゅっこ'],
  ];
  for (const [n, kana, traps, note] of koReadings) {
    entries.push({
      id: `cnt-ko-${n}`,
      category: 'counters',
      subGroup: 'ko',
      displayMain: `${n}個`,
      displaySub: `${n} buah (benda kecil/bulat)`,
      kana,
      hint: 'Satuan 〜個 memakai っこ pada angka 1, 6, 8, dan 10.',
      explanation: note ? `${n}個: ${note}.` : `${n}個 dibaca ${kana}.`,
      trapKana: traps,
      weight: note ? 2 : 1,
    });
  }

  // 6) 〜台 (1..10)
  for (let n = 1; n <= 10; n++) {
    const kana = `${ONES_KANA[n] || 'じゅう'}だい`;
    entries.push({
      id: `cnt-dai-${n}`,
      category: 'counters',
      subGroup: 'dai',
      displayMain: `${n}台`,
      displaySub: `${n} unit (mesin/kendaraan)`,
      kana,
      hint: 'Satuan 〜台 mengikuti angka dasar + だい.',
      explanation: `${n}台 dibaca ${kana}.`,
      trapKana: n === 4 ? ['しだい', 'よだい'] : n === 7 ? ['しちだい'] : n === 9 ? ['くだい'] : undefined,
    });
  }

  // 7) 〜冊 (1..10 with っさつ)
  const satsuReadings: [number, string, string[], string?][] = [
    [1, 'いっさつ', ['いちさつ', 'いっざつ'], '1 jilid = いっさつ'],
    [2, 'にさつ', ['にっさつ', 'にざつ']],
    [3, 'さんさつ', ['さんざつ', 'さっさつ']],
    [4, 'よんさつ', ['しさつ', 'よさつ']],
    [5, 'ごさつ', ['ごっさつ', 'ござつ']],
    [6, 'ろくさつ', ['ろっさつ', 'ろくざつ']],
    [7, 'ななさつ', ['しちさつ', 'ななっさつ']],
    [8, 'はっさつ', ['はちさつ', 'はちざつ'], '8 jilid = はっさつ'],
    [9, 'きゅうさつ', ['くさつ', 'きゅうざつ']],
    [10, 'じゅっさつ', ['じゅうさつ', 'じゅっざつ'], '10 jilid = じゅっさつ'],
  ];
  for (const [n, kana, traps, note] of satsuReadings) {
    entries.push({
      id: `cnt-satsu-${n}`,
      category: 'counters',
      subGroup: 'satsu',
      displayMain: `${n}冊`,
      displaySub: `${n} jilid (buku/majalah)`,
      kana,
      hint: 'Satuan 〜冊 memakai っさつ pada angka 1, 8, dan 10.',
      explanation: note ? `${n}冊: ${note}.` : `${n}冊 dibaca ${kana}.`,
      trapKana: traps,
      weight: note ? 2 : 1,
    });
  }

  return entries;
}

const ALL_NUMBER_ENTRIES: NumberEntry[] = [
  ...buildBigNumberEntries(),
  ...buildDateEntries(),
  ...buildTimeEntries(),
  ...buildCalendarAgeEntries(),
  ...buildCounterEntries(),
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildOptionsForEntry(
  target: NumberEntry,
  direction: NumbersQuizDirection,
  sameSubGroup: NumberEntry[],
  sameCategory: NumberEntry[],
): NumbersQuizOption[] {
  const correctOptId = `num-opt-${target.id}-correct`;

  if (direction === 'visual_to_kana') {
    const usedKana = new Set<string>([target.kana]);
    const distractors: NumbersQuizOption[] = [];

    for (const trap of target.trapKana ?? []) {
      if (distractors.length >= 3) break;
      if (usedKana.has(trap)) continue;
      usedKana.add(trap);
      distractors.push({
        id: `num-opt-trap-${distractors.length}`,
        label: trap,
        isCorrect: false,
      });
    }

    for (const pool of [sameSubGroup, sameCategory, ALL_NUMBER_ENTRIES]) {
      if (distractors.length >= 3) break;
      for (const cand of shuffleArray(pool)) {
        if (distractors.length >= 3) break;
        if (usedKana.has(cand.kana)) continue;
        usedKana.add(cand.kana);
        distractors.push({
          id: `num-opt-${cand.id}`,
          label: cand.kana,
          isCorrect: false,
        });
      }
    }

    return shuffleArray([
      {
        id: correctOptId,
        label: target.kana,
        isCorrect: true,
      },
      ...distractors,
    ]);
  }

  // audio_to_visual: pick distinct visual items (preferring same subGroup -> same category)
  const usedDisplay = new Set<string>([target.displayMain]);
  const usedKana = new Set<string>([target.kana]);
  const distractors: NumbersQuizOption[] = [];

  for (const pool of [sameSubGroup, sameCategory, ALL_NUMBER_ENTRIES]) {
    if (distractors.length >= 3) break;
    for (const cand of shuffleArray(pool)) {
      if (distractors.length >= 3) break;
      if (usedDisplay.has(cand.displayMain) || usedKana.has(cand.kana)) {
        continue;
      }
      usedDisplay.add(cand.displayMain);
      usedKana.add(cand.kana);
      distractors.push({
        id: `num-opt-${cand.id}`,
        label: cand.displayMain,
        subLabel: cand.displaySub,
        isCorrect: false,
      });
    }
  }

  return shuffleArray([
    {
      id: correctOptId,
      label: target.displayMain,
      subLabel: target.displaySub,
      isCorrect: true,
    },
    ...distractors,
  ]);
}

function getCategoryLabel(category: NumbersCategory): string {
  return (
    NUMBERS_CATEGORIES.find((c) => c.id === category)?.label ?? 'Angka & Waktu'
  );
}

export function buildNumbersQuestion(
  entry: NumberEntry,
  direction: NumbersQuizDirection,
): NumbersQuizQuestion {
  const sameCategory = ALL_NUMBER_ENTRIES.filter(
    (e) => e.category === entry.category,
  );
  const sameSubGroup = sameCategory.filter(
    (e) => e.subGroup === entry.subGroup,
  );
  const options = buildOptionsForEntry(
    entry,
    direction,
    sameSubGroup,
    sameCategory,
  );
  const correctOpt = options.find((o) => o.isCorrect)!;

  return {
    id: `q-num-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
    entry,
    direction,
    promptBadge: getCategoryLabel(entry.category),
    audioText: entry.kana,
    options,
    correctOptionId: correctOpt.id,
    hint: entry.hint,
    explanation: entry.explanation,
  };
}

export function reshuffleNumbersQuestion(
  q: NumbersQuizQuestion,
): NumbersQuizQuestion {
  return buildNumbersQuestion(q.entry, q.direction);
}

export function getAvailableNumbersPoolSize(
  categories: NumbersCategory[],
): number {
  const catSet = new Set(categories);
  return ALL_NUMBER_ENTRIES.filter((e) => catSet.has(e.category)).length;
}

export function generateNumbersQuizQuestions(params: {
  categories: NumbersCategory[];
  direction: NumbersQuizDirection;
  count: number;
}): NumbersQuizQuestion[] {
  const { categories, direction, count } = params;
  if (categories.length === 0 || count <= 0) return [];

  const catSet = new Set(categories);
  const filtered = ALL_NUMBER_ENTRIES.filter((e) => catSet.has(e.category));

  // Weighted random expansion up to 2x for exception-rich items while keeping unique entry per session
  const weightedPool: NumberEntry[] = [];
  for (const item of filtered) {
    weightedPool.push(item);
    if ((item.weight ?? 1) > 1) {
      weightedPool.push(item);
    }
  }

  const chosen: NumberEntry[] = [];
  const chosenIds = new Set<string>();
  for (const item of shuffleArray(weightedPool)) {
    if (chosen.length >= count) break;
    if (chosenIds.has(item.id)) continue;
    chosenIds.add(item.id);
    chosen.push(item);
  }

  return chosen.map((entry) => buildNumbersQuestion(entry, direction));
}
