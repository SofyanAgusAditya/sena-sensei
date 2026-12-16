import { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  BookOpenText,
} from 'lucide-react';
import {
  SESSIONS_DATA,
  getChapterMeta,
} from '../data/chapters';
import type {
  ChapterSubTab,
  LearningDataPool,
  UserProgress,
  VocabItem,
} from '../types/learning';
import { triggerHaptic } from '../utils/haptic';
import {
  buildShuffledOptionsMap,
  resolveShuffledOptions,
} from '../utils/shuffleOptions';
import { resolveSpeechText } from '../utils/speech';
import { SenaMascot } from './SenaMascot';
import { SpeakButton } from './SpeakButton';

interface ChapterDetailViewProps {
  chapter: number;
  initialTab?: ChapterSubTab;
  progress: UserProgress;
  dataPool: LearningDataPool;
  onBack: () => void;
  onSetShowFurigana: (show: boolean) => void;
  onToggleBookmarkVocab: (vocabId: string) => void;
  onToggleChapterComplete: (chapter: number) => void;
  onMarkChoukaiComplete: (id: string) => void;
  onMarkDokkaiComplete: (id: string) => void;
}

export function ChapterDetailView({
  chapter,
  initialTab = 'kotoba',
  progress,
  dataPool,
  onBack,
  onSetShowFurigana,
  onToggleBookmarkVocab,
  onToggleChapterComplete,
  onMarkChoukaiComplete,
  onMarkDokkaiComplete,
}: ChapterDetailViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<ChapterSubTab>(initialTab);
  const [showDokkaiTranslation, setShowDokkaiTranslation] = useState(false);
  const [choukaiRate, setChoukaiRate] = useState<0.75 | 1.0>(() =>
    progress.speechRate <= 0.85 ? 0.75 : 1.0,
  );
  const [choukaiBlindMode, setChoukaiBlindMode] = useState(true);
  const [revealedChoukaiIds, setRevealedChoukaiIds] = useState<
    Record<string, boolean>
  >({});
  const [dokkaiAnswer, setDokkaiAnswer] = useState<Record<string, number>>({});
  const [choukaiAnswer, setChoukaiAnswer] = useState<Record<string, number>>({});
  const [shuffledDokkaiMap] = useState(() =>
    buildShuffledOptionsMap(SESSIONS_DATA.dokkai),
  );
  const [shuffledChoukaiMap] = useState(() =>
    buildShuffledOptionsMap(SESSIONS_DATA.choukai),
  );

  const isChoukaiRevealed = (id: string) =>
    choukaiBlindMode
      ? Boolean(revealedChoukaiIds[id])
      : revealedChoukaiIds[id] !== false;

  const toggleChoukaiReveal = (id: string) => {
    setRevealedChoukaiIds((prev) => ({
      ...prev,
      [id]: !isChoukaiRevealed(id),
    }));
  };

  const handleToggleChoukaiBlindMode = () => {
    setChoukaiBlindMode((prev) => !prev);
    setRevealedChoukaiIds({});
  };

  const meta = getChapterMeta(chapter);
  const isCompleted = progress.completedChapters.includes(chapter);

  const chapterVocab = dataPool.vocab.filter((v) => v.chapter === chapter);
  const mainVocab = chapterVocab.filter((v) => v.category === 'main');
  const refVocab = chapterVocab.filter((v) => v.category === 'reference');
  const chapterBunpo = dataPool.bunpo.filter((b) => b.chapter === chapter);
  const chapterKanji = dataPool.kanji.filter((k) => k.chapter === chapter);
  const chapterChoukai = SESSIONS_DATA.choukai.filter(
    (c) => c.chapter === chapter,
  );
  const chapterDokkai = SESSIONS_DATA.dokkai.filter(
    (d) => d.chapter === chapter,
  );

  const renderVocabCard = (item: VocabItem) => {
    const isBookmarked = progress.bookmarkedVocabIds.includes(item.id);
    const hasDistinctFurigana = item.furigana !== item.japanese;
    return (
      <div
        key={item.id}
        className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 space-y-1.5 shadow-2xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {progress.showFurigana && hasDistinctFurigana && (
              <p className="font-jp text-[11px] font-medium text-[#00897B] dark:text-[#00BFA6] leading-tight">
                {item.furigana}
              </p>
            )}
            <p className="font-jp text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {item.japanese}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmarkVocab(item.id)}
              aria-label={
                isBookmarked ? 'Hapus dari review' : 'Simpan ke antrean review'
              }
              title={
                isBookmarked
                  ? 'Tersimpan di Review Hari Ini'
                  : 'Simpan untuk Review Hari Ini'
              }
              className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors ${
                isBookmarked
                  ? 'bg-amber-50 border-amber-300 text-amber-500 dark:bg-amber-950/60 dark:border-amber-700'
                  : 'bg-slate-50 border-[#E2E8F0] text-slate-400 hover:text-amber-500 dark:bg-slate-700/60 dark:border-slate-600'
              }`}
            >
              <Bookmark
                className={`w-4 h-4 ${isBookmarked ? 'fill-amber-500' : ''}`}
              />
            </button>
            <SpeakButton
              text={item.japanese}
              furigana={item.furigana}
              rate={progress.speechRate}
            />
          </div>
        </div>

        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          {item.meaning}
        </p>

        {item.notes && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {item.notes}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Sticky Top Header */}
      <header className="-mx-4 md:mx-0 -mt-4 md:mt-0 sticky top-0 md:top-3 z-30 bg-[#F8FAFC]/95 dark:bg-slate-900/95 backdrop-blur-md border-b md:border border-[#E2E8F0] dark:border-slate-800 md:rounded-2xl md:shadow-xs px-4 py-3 space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition-transform shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#00897B] dark:text-[#00BFA6]">
                Minna {meta?.minnaLevel ?? 1} • Bab {chapter}
              </span>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  Selesai
                </span>
              )}
            </div>
            <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
              {meta?.title ?? `Bab ${chapter}`}
            </h1>
          </div>
        </div>

        {/* 4 Sub-tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
          {(
            [
              { id: 'kotoba', label: 'Kotoba' },
              { id: 'bunpo', label: 'Bunpou' },
              { id: 'kanji', label: 'Kanji' },
              { id: 'latihan', label: 'Latihan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                activeSubTab === tab.id
                  ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="space-y-4">
        {/* Global Furigana Toggle Bar (shown in Kotoba & Bunpou) */}
        {(activeSubTab === 'kotoba' || activeSubTab === 'bunpo') && (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {progress.showFurigana ? (
                <Eye className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
              ) : (
                <EyeOff className="w-4 h-4 text-slate-400" />
              )}
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Tampilkan Furigana
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={progress.showFurigana}
              onClick={() => onSetShowFurigana(!progress.showFurigana)}
              className={`relative w-11 h-6 rounded-full transition-colors ${
                progress.showFurigana
                  ? 'bg-[#00BFA6]'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  progress.showFurigana ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        )}

        {/* TAB 1: KOTOBA */}
        {activeSubTab === 'kotoba' && (
          <div className="space-y-5">
            {/* Section 1: Kosakata Utama */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#00897B] dark:text-[#00BFA6]">
                  Kosakata Utama
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]">
                  {mainVocab.length} kata
                </span>
              </div>
              {mainVocab.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mainVocab.map(renderVocabCard)}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-5 text-center space-y-3">
                  <SenaMascot pose="bingung" size="md" className="mx-auto" />
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Belum ada kosakata utama di bab ini.
                  </p>
                </div>
              )}
            </section>

            {/* Section 2: Kata Referensi & Informasi */}
            {refVocab.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                    Kata Referensi &amp; Informasi
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                    {refVocab.length} kata
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {refVocab.map(renderVocabCard)}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: BUNPOU */}
        {activeSubTab === 'bunpo' && (
          <div className="space-y-3.5">
            {chapterBunpo.length === 0 ? (
              <div className="bg-white dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-5 text-center space-y-3">
                <SenaMascot pose="bingung" size="md" className="mx-auto" />
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Belum ada catatan bunpou untuk bab ini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                {chapterBunpo.map((item, idx) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs"
                  >
                    <div className="space-y-1">
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                        Pola {idx + 1}
                      </span>
                      <h2 className="font-jp text-base font-extrabold text-[#00897B] dark:text-[#00BFA6]">
                        {item.pattern}
                      </h2>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Arti: {item.meaning}
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3">
                      {item.explanation}
                    </p>

                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                        Contoh Kalimat
                      </p>
                      {item.examples.map((ex, exIdx) => (
                        <div
                          key={exIdx}
                          className="rounded-xl border border-slate-100 dark:border-slate-700/80 p-2.5 flex items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                              {ex.japanese}
                            </p>
                            {progress.showFurigana && (
                              <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                                {ex.furigana}
                              </p>
                            )}
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {ex.meaning}
                            </p>
                          </div>
                          <SpeakButton
                            text={ex.japanese}
                            furigana={ex.furigana}
                            rate={progress.speechRate}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: KANJI */}
        {activeSubTab === 'kanji' && (
          <div className="space-y-3">
            {chapterKanji.length === 0 ? (
              <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-5 text-center space-y-3 shadow-2xs">
                <SenaMascot pose="bingung" size="md" className="mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Belum ada kanji khusus untuk Bab {chapter}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                    Kosakata utama bab ini tidak memakai kanji baru dari daftar JLPT N5–N3. Kamu tetap dapat mempelajari seluruh {dataPool.kanji.length} kanji lewat menu Kanji di halaman Home.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                {chapterKanji.map((kanji) => (
                  <div
                    key={kanji.id}
                    className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="font-jp w-16 h-16 rounded-2xl bg-[#FCE7F3] dark:bg-rose-950/60 text-[#E11D48] dark:text-rose-300 text-4xl font-bold flex items-center justify-center shrink-0 border border-rose-200/70 dark:border-rose-800/60">
                        {kanji.character}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                            {kanji.meaning}
                          </h2>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
                            {kanji.level}
                          </span>
                        </div>
                        <div className="text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                          <p>
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              Onyomi:
                            </span>{' '}
                            <span className="font-jp">
                              {kanji.onyomi.length > 0
                                ? kanji.onyomi.join('・')
                                : '—'}
                            </span>
                          </p>
                          <p>
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              Kunyomi:
                            </span>{' '}
                            <span className="font-jp">
                              {kanji.kunyomi.length > 0
                                ? kanji.kunyomi.join('・')
                                : '—'}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-700/70">
                      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        Contoh Kosakata:
                      </p>
                      <div className="space-y-1.5">
                        {kanji.examples.map((ex, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <span className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                                {ex.word}
                              </span>
                              <span className="font-jp text-xs text-[#00897B] dark:text-[#00BFA6] ml-2">
                                ({ex.reading})
                              </span>
                              <p className="text-xs text-slate-600 dark:text-slate-300">
                                {ex.meaning}
                              </p>
                            </div>
                            <SpeakButton
                              text={ex.word}
                              furigana={ex.reading}
                              rate={progress.speechRate}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: LATIHAN (MINI DOKKAI & CHOUKAI + TANDAI BAB SELESAI) */}
        {activeSubTab === 'latihan' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Mini Dokkai */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpenText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Mini Dokkai (Membaca)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDokkaiTranslation((v) => !v)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300"
                >
                  {showDokkaiTranslation ? 'Sembunyikan Arti' : 'Lihat Arti'}
                </button>
              </div>

              {chapterDokkai.length === 0 && (
                <div className="bg-white dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-5 text-center space-y-3">
                  <SenaMascot pose="bingung" size="md" className="mx-auto" />
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Belum ada bacaan dokkai untuk bab ini.
                  </p>
                </div>
              )}
              {chapterDokkai.map((doc) => {
                const chosen = dokkaiAnswer[doc.id];
                const fullSpeechText = doc.sentences
                  .map((s) => resolveSpeechText(s.furigana, s.japanese))
                  .join(' ');
                const shuffled = resolveShuffledOptions(shuffledDokkaiMap, doc);
                return (
                  <div
                    key={doc.id}
                    className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {doc.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {doc.subtitle}
                        </p>
                      </div>
                      <SpeakButton
                        text={fullSpeechText}
                        rate={progress.speechRate}
                        label="Baca"
                        variant="teal"
                      />
                    </div>

                    <div className="space-y-2 bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3">
                      {doc.sentences.map((s, idx) => (
                        <div key={idx} className="space-y-0.5">
                          <p className="font-jp text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {s.japanese}
                          </p>
                          {progress.showFurigana && (
                            <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                              {s.furigana}
                            </p>
                          )}
                          {showDokkaiTranslation && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                              {s.meaning}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Pertanyaan: {doc.question}
                      </p>
                      <div className="space-y-1.5">
                        {shuffled.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = optIdx === shuffled.correctIndex;
                          let style =
                            'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200';
                          if (chosen !== undefined) {
                            if (isCorrect) {
                              style =
                                'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200 font-bold';
                            } else if (isSelected) {
                              style =
                                'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-800 dark:text-rose-200';
                            }
                          }
                          return (
                            <button
                              key={opt.originalIndex}
                              type="button"
                              onClick={() => {
                                triggerHaptic(
                                  isCorrect ? 'success' : 'error',
                                  progress.hapticEnabled,
                                );
                                setDokkaiAnswer((prev) => ({
                                  ...prev,
                                  [doc.id]: optIdx,
                                }));
                                if (isCorrect) {
                                  onMarkDokkaiComplete(doc.id);
                                }
                              }}
                              className={`min-h-[44px] w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all ${style}`}
                            >
                              {opt.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Mini Choukai */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Mini Choukai (Mendengarkan)
                  </h2>
                </div>
              </div>

              {/* Speed & Blind Listening Controls */}
              <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Kecepatan Suara (ja-JP)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { rate: 0.75 as const, label: '0.75x (Pelan)' },
                        { rate: 1.0 as const, label: '1.0x (Normal)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.rate}
                        type="button"
                        onClick={() => setChoukaiRate(opt.rate)}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all ${
                          choukaiRate === opt.rate
                            ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-2xs'
                            : 'bg-slate-100 dark:bg-slate-900/70 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Mode Blind Listening
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {choukaiBlindMode
                        ? 'Teks Jepang & arti ditutup saat mendengar'
                        : 'Transkrip & arti tampil otomatis'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={choukaiBlindMode}
                    onClick={handleToggleChoukaiBlindMode}
                    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                      choukaiBlindMode
                        ? 'bg-[#00BFA6]'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        choukaiBlindMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {chapterChoukai.length === 0 && (
                <div className="bg-white dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-5 text-center space-y-3">
                  <SenaMascot pose="bingung" size="md" className="mx-auto" />
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Belum ada latihan choukai untuk bab ini.
                  </p>
                </div>
              )}
              {chapterChoukai.map((item) => {
                const chosen = choukaiAnswer[item.id];
                const isRevealed = isChoukaiRevealed(item.id);
                const shuffled = resolveShuffledOptions(
                  shuffledChoukaiMap,
                  item,
                );
                return (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs"
                  >
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>

                    <div className="flex items-center justify-between flex-wrap gap-2 bg-teal-50/70 dark:bg-teal-950/35 border border-teal-100 dark:border-teal-800/50 rounded-xl p-2.5">
                      <SpeakButton
                        text={item.japanese}
                        furigana={item.furigana}
                        rate={choukaiRate}
                        label={
                          choukaiRate === 0.75
                            ? 'Putar (0.75x)'
                            : 'Putar (1.0x)'
                        }
                        variant="teal"
                      />
                      <button
                        type="button"
                        onClick={() => toggleChoukaiReveal(item.id)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-teal-200/80 dark:border-teal-800 text-[11px] font-bold text-[#00897B] dark:text-[#00BFA6]"
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Tutup Transkrip</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat Transkrip &amp; Arti</span>
                          </>
                        )}
                      </button>
                    </div>

                    {!isRevealed && choukaiBlindMode && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700/70 rounded-xl px-3 py-2">
                        Mode Blind Listening — dengarkan audio terlebih dahulu, lalu buka transkrip untuk mengecek.
                      </p>
                    )}

                    {isRevealed && (
                      <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3 space-y-1">
                        <p className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                          {item.japanese}
                        </p>
                        <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                          {item.furigana}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {item.meaning}
                        </p>
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Pertanyaan: {item.question}
                      </p>
                      <div className="space-y-1.5">
                        {shuffled.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = optIdx === shuffled.correctIndex;
                          let style =
                            'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200';
                          if (chosen !== undefined) {
                            if (isCorrect) {
                              style =
                                'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200 font-bold';
                            } else if (isSelected) {
                              style =
                                'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-800 dark:text-rose-200';
                            }
                          }
                          return (
                            <button
                              key={opt.originalIndex}
                              type="button"
                              onClick={() => {
                                triggerHaptic(
                                  isCorrect ? 'success' : 'error',
                                  progress.hapticEnabled,
                                );
                                setChoukaiAnswer((prev) => ({
                                  ...prev,
                                  [item.id]: optIdx,
                                }));
                                if (isCorrect) {
                                  onMarkChoukaiComplete(item.id);
                                }
                              }}
                              className={`min-h-[44px] w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all ${style}`}
                            >
                              {opt.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
            </div>

            {/* Tandai Bab Selesai Button */}
            <div className="max-w-md mx-auto pt-2 space-y-2">
              <button
                type="button"
                onClick={() => onToggleChapterComplete(chapter)}
                className={`min-h-[48px] w-full py-3.5 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all ${
                  isCompleted
                    ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                    : 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white hover:brightness-105'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {isCompleted
                    ? 'Bab Selesai ✓ (Ketuk untuk batal)'
                    : 'Tandai Bab Selesai (+25 XP)'}
                </span>
              </button>
              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                Menandai bab selesai otomatis memasukkan semua Kotoba, Bunpou, dan Kanji bab ini ke antrean Review SRS.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
