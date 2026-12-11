import vocabJson from './vocab.json';
import bunpoJson from './bunpo.json';
import kanjiJson from './kanji.json';
import sessionsJson from './sessions.json';
import type {
  BunpoItem,
  ChapterMeta,
  KanjiItem,
  LearningDataPool,
  SessionsData,
  VocabItem,
} from '../types/learning';

export const VOCAB_LIST = vocabJson as VocabItem[];
export const BUNPO_LIST = bunpoJson as BunpoItem[];
export const KANJI_LIST = kanjiJson as KanjiItem[];
export const SESSIONS_DATA = sessionsJson as SessionsData;

export const CHAPTERS: ChapterMeta[] = [
  // Minna no Nihongo 1 (Bab 1 - 25)
  { minnaLevel: 1, chapter: 1, title: 'Perkenalan Diri & Pekerjaan', jpTheme: 'はじめまして' },
  { minnaLevel: 1, chapter: 2, title: 'Kata Tunjuk Benda & Kepemilikan', jpTheme: 'これ・それ・あれ' },
  { minnaLevel: 1, chapter: 3, title: 'Tempat, Lokasi & Harga', jpTheme: 'ここ・そこ・あそこ' },
  { minnaLevel: 1, chapter: 4, title: 'Waktu, Hari & Rutinitas', jpTheme: '今何時ですか' },
  { minnaLevel: 1, chapter: 5, title: 'Pergi, Datang & Transportasi', jpTheme: '行きます・来ます' },
  { minnaLevel: 1, chapter: 6, title: 'Aktivitas Sehari-hari & Ajakan', jpTheme: '何をしますか' },
  { minnaLevel: 1, chapter: 7, title: 'Memberi, Menerima & Alat', jpTheme: 'あげます・もらいます' },
  { minnaLevel: 1, chapter: 8, title: 'Kata Sifat-i & Kata Sifat-na', jpTheme: '形容詞' },
  { minnaLevel: 1, chapter: 9, title: 'Suka, Kemampuan & Alasan', jpTheme: '好き・上手・から' },
  { minnaLevel: 1, chapter: 10, title: 'Keberadaan Benda & Orang', jpTheme: 'あります・います' },
  { minnaLevel: 1, chapter: 11, title: 'Satuan Hitung & Durasi', jpTheme: 'いくつ・どのくらい' },
  { minnaLevel: 1, chapter: 12, title: 'Lampau Kata Sifat & Perbandingan', jpTheme: '〜より〜のほうが' },
  { minnaLevel: 1, chapter: 13, title: 'Keinginan & Tujuan Pergi', jpTheme: 'ほしい・〜たい' },
  { minnaLevel: 1, chapter: 14, title: 'Bentuk-te & Permintaan Sopan', jpTheme: '〜てください' },
  { minnaLevel: 1, chapter: 15, title: 'Izin, Larangan & Kondisi', jpTheme: '〜てもいい・いけない' },
  { minnaLevel: 1, chapter: 16, title: 'Urutan Kegiatan & Ciri Fisik', jpTheme: '〜てから' },
  { minnaLevel: 1, chapter: 17, title: 'Bentuk-nai & Kewajiban', jpTheme: '〜ないでください' },
  { minnaLevel: 1, chapter: 18, title: 'Bentuk Kamus & Hobi/Bisa', jpTheme: '〜ことができます' },
  { minnaLevel: 1, chapter: 19, title: 'Bentuk-ta & Pengalaman', jpTheme: '〜たことがあります' },
  { minnaLevel: 1, chapter: 20, title: 'Bentuk Biasa (Futsuukei)', jpTheme: '普通形' },
  { minnaLevel: 1, chapter: 21, title: 'Pendapat & Kutipan Ucapan', jpTheme: '〜と思います' },
  { minnaLevel: 1, chapter: 22, title: 'Anak Kalimat Penjelas Benda', jpTheme: '名詞修飾' },
  { minnaLevel: 1, chapter: 23, title: 'Keterangan Waktu (Toki) & Arah', jpTheme: '〜とき・〜と' },
  { minnaLevel: 1, chapter: 24, title: 'Memberi & Menerima Pertolongan', jpTheme: '〜てあげます' },
  { minnaLevel: 1, chapter: 25, title: 'Pengandaian & Syarat', jpTheme: '〜たら・〜ても' },

  // Minna no Nihongo 2 (Bab 26 - 50)
  { minnaLevel: 2, chapter: 26, title: 'Penjelasan Alasan & Meminta Tolong', jpTheme: '〜んです' },
  { minnaLevel: 2, chapter: 27, title: 'Kata Kerja Potensial (Bisa)', jpTheme: '可能動詞' },
  { minnaLevel: 2, chapter: 28, title: 'Dua Kegiatan Bersamaan', jpTheme: '〜ながら' },
  { minnaLevel: 2, chapter: 29, title: 'Keadaan Benda & Menyesal', jpTheme: '〜ています・〜てしまう' },
  { minnaLevel: 2, chapter: 30, title: 'Keadaan Sengaja & Persiapan', jpTheme: '〜てある・〜ておく' },
  { minnaLevel: 2, chapter: 31, title: 'Bentuk Maksud (Ikoukei) & Rencana', jpTheme: '意向形・つもり' },
  { minnaLevel: 2, chapter: 32, title: 'Saran & Kemungkinan', jpTheme: '〜ほうがいい・でしょう' },
  { minnaLevel: 2, chapter: 33, title: 'Bentuk Perintah & Larangan', jpTheme: '命令形・禁止形' },
  { minnaLevel: 2, chapter: 34, title: 'Sesuai Contoh & Tanpa Melakukan', jpTheme: '〜とおりに' },
  { minnaLevel: 2, chapter: 35, title: 'Bentuk Syarat (Bentuk-ba)', jpTheme: '条件形（〜ば）' },
  { minnaLevel: 2, chapter: 36, title: 'Tujuan & Perubahan Kebiasaan', jpTheme: '〜ように・なる' },
  { minnaLevel: 2, chapter: 37, title: 'Kalimat Pasif (Ukemi)', jpTheme: '受身形' },
  { minnaLevel: 2, chapter: 38, title: 'Nominalisasi Kata Kerja (No)', jpTheme: '〜のは・〜のが' },
  { minnaLevel: 2, chapter: 39, title: 'Penyebab Perasaan & Keadaan', jpTheme: '〜て・〜ので' },
  { minnaLevel: 2, chapter: 40, title: 'Pertanyaan dalam Kalimat & Coba', jpTheme: '〜てみます' },
  { minnaLevel: 2, chapter: 41, title: 'Memberi & Menerima Sopan', jpTheme: 'いただきます・くださいます' },
  { minnaLevel: 2, chapter: 42, title: 'Tujuan (Tame ni) & Kegunaan', jpTheme: '〜ために・〜のに' },
  { minnaLevel: 2, chapter: 43, title: 'Kelihatan Seperti (Sou desu)', jpTheme: '〜そうです（様態）' },
  { minnaLevel: 2, chapter: 44, title: 'Terlalu, Mudah & Sulit', jpTheme: '〜すぎる・やすい' },
  { minnaLevel: 2, chapter: 45, title: 'Jika Terjadi (Baai wa)', jpTheme: '〜場合は・〜のに' },
  { minnaLevel: 2, chapter: 46, title: 'Baru Saja & Seharusnya (Hazu)', jpTheme: '〜ところです・はず' },
  { minnaLevel: 2, chapter: 47, title: 'Kabar Berita & Dugaan (You)', jpTheme: '〜そうです（伝聞）' },
  { minnaLevel: 2, chapter: 48, title: 'Kalimat Kausatif (Shieki)', jpTheme: '使役形' },
  { minnaLevel: 2, chapter: 49, title: 'Bahasa Hormat (Sonkeigo)', jpTheme: '尊敬語' },
  { minnaLevel: 2, chapter: 50, title: 'Bahasa Merendah (Kenjougo)', jpTheme: '謙譲語' },
];

export function getChapterMeta(chapter: number): ChapterMeta | undefined {
  return CHAPTERS.find((c) => c.chapter === chapter);
}

export function getChapterContentCounts(
  chapter: number,
  pool?: LearningDataPool,
) {
  const vocabSource = pool?.vocab ?? VOCAB_LIST;
  const bunpoSource = pool?.bunpo ?? BUNPO_LIST;
  const kanjiSource = pool?.kanji ?? KANJI_LIST;

  const vocab = vocabSource.filter((v) => v.chapter === chapter).length;
  const bunpo = bunpoSource.filter((b) => b.chapter === chapter).length;
  const kanji = kanjiSource.filter((k) => k.chapter === chapter).length;
  const choukai = SESSIONS_DATA.choukai.filter(
    (c) => c.chapter === chapter,
  ).length;
  const dokkai = SESSIONS_DATA.dokkai.filter(
    (d) => d.chapter === chapter,
  ).length;
  return { vocab, bunpo, kanji, choukai, dokkai };
}

export function chapterHasData(
  chapter: number,
  pool?: LearningDataPool,
): boolean {
  const counts = getChapterContentCounts(chapter, pool);
  return counts.vocab > 0 || counts.bunpo > 0 || counts.kanji > 0;
}
