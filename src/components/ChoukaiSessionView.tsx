import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Volume2,
} from 'lucide-react';
import { SESSIONS_DATA } from '../data/chapters';
import type { UserProgress } from '../types/learning';
import { triggerHaptic } from '../utils/haptic';
import {
  buildShuffledOptionsMap,
  resolveShuffledOptions,
} from '../utils/shuffleOptions';
import { SpeakButton } from './SpeakButton';

interface ChoukaiSessionViewProps {
  progress: UserProgress;
  chapterFilter?: number;
  onBack: () => void;
  onMarkChoukaiComplete: (id: string) => void;
}

export function ChoukaiSessionView({
  progress,
  chapterFilter,
  onBack,
  onMarkChoukaiComplete,
}: ChoukaiSessionViewProps) {
  const availableChapters = useMemo(
    () =>
      Array.from(new Set(SESSIONS_DATA.choukai.map((c) => c.chapter))).sort(
        (a, b) => a - b,
      ),
    [],
  );

  const [selectedChapter, setSelectedChapter] = useState<number | 'all'>(() =>
    chapterFilter !== undefined && availableChapters.includes(chapterFilter)
      ? chapterFilter
      : 'all',
  );

  useEffect(() => {
    setSelectedChapter(
      chapterFilter !== undefined && availableChapters.includes(chapterFilter)
        ? chapterFilter
        : 'all',
    );
  }, [availableChapters, chapterFilter]);

  const [audioRate, setAudioRate] = useState<0.75 | 1.0>(() =>
    progress.speechRate <= 0.85 ? 0.75 : 1.0,
  );
  const [blindMode, setBlindMode] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [shuffledOptionsMap] = useState(() =>
    buildShuffledOptionsMap(SESSIONS_DATA.choukai),
  );

  const items =
    selectedChapter === 'all'
      ? SESSIONS_DATA.choukai
      : SESSIONS_DATA.choukai.filter((c) => c.chapter === selectedChapter);

  const isItemRevealed = (id: string) =>
    blindMode ? Boolean(revealedIds[id]) : revealedIds[id] !== false;

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({
      ...prev,
      [id]: !isItemRevealed(id),
    }));
  };

  const handleToggleBlindMode = () => {
    setBlindMode((prev) => !prev);
    setRevealedIds({});
  };

  return (
    <div className="space-y-4">
      <header className="-mx-4 md:mx-0 -mt-4 md:mt-0 sticky top-0 md:top-3 z-30 bg-[#F8FAFC]/95 dark:bg-slate-900/95 backdrop-blur-md border-b md:border border-[#E2E8F0] dark:border-slate-800 md:rounded-2xl md:shadow-xs px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
            <span className="font-jp">聴解</span> - Latihan Choukai
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Dengarkan audio ja-JP lalu jawab pertanyaan pemahaman
          </p>
        </div>
        <Headphones className="w-5 h-5 text-[#00897B] dark:text-[#00BFA6]" />
      </header>

      <div className="space-y-4">
        {/* Choukai Audio Speed & Blind Listening Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6] flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Kecepatan Suara
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tempo audio ja-JP
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 shrink-0">
              {(
                [
                  { rate: 0.75 as const, label: '0.75x (Pelan)' },
                  { rate: 1.0 as const, label: '1.0x (Normal)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.rate}
                  type="button"
                  onClick={() => setAudioRate(opt.rate)}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all ${
                    audioRate === opt.rate
                      ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-900/70 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                {blindMode ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Mode Blind Listening
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {blindMode
                    ? 'Teks Jepang & arti ditutup saat mendengar'
                    : 'Transkrip & arti tampil otomatis'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-label="Aktifkan Mode Blind Listening"
              aria-checked={blindMode}
              onClick={handleToggleBlindMode}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                blindMode ? 'bg-[#00BFA6]' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  blindMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedChapter('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              selectedChapter === 'all'
                ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            Semua Bab
          </button>
          {availableChapters.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setSelectedChapter(ch)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedChapter === ch
                  ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Bab {ch}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {items.map((item) => {
            const isDone = progress.completedChoukaiIds.includes(item.id);
            const isRevealed = isItemRevealed(item.id);
            const chosen = answers[item.id];
            const shuffled = resolveShuffledOptions(shuffledOptionsMap, item);

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#00897B] dark:text-[#00BFA6]">
                      Minna {item.minnaLevel} • Bab {item.chapter}
                    </span>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h2>
                  </div>
                  {isDone && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Selesai
                    </span>
                  )}
                </div>

                {/* Audio Controls */}
                <div className="flex items-center justify-between flex-wrap gap-2 bg-teal-50/70 dark:bg-teal-950/35 border border-teal-100 dark:border-teal-800/50 rounded-xl p-2.5">
                  <SpeakButton
                    text={item.japanese}
                    furigana={item.furigana}
                    rate={audioRate}
                    label={
                      audioRate === 0.75
                        ? 'Putar Audio (0.75x)'
                        : 'Putar Audio (1.0x)'
                    }
                    size="md"
                    variant="teal"
                  />

                  <button
                    type="button"
                    onClick={() => toggleReveal(item.id)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-teal-200/80 dark:border-teal-800 text-xs font-bold text-[#00897B] dark:text-[#00BFA6] hover:bg-teal-50 dark:hover:bg-teal-950/60 transition-colors"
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

                {!isRevealed && (
                  <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700/70 px-3 py-2 space-y-1">
                    {blindMode && (
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Mode Blind Listening — dengarkan audio terlebih dahulu, lalu tekan &ldquo;Lihat Transkrip &amp; Arti&rdquo; untuk mengecek.
                      </p>
                    )}
                    {item.hint && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tips: {item.hint}
                      </p>
                    )}
                  </div>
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
                    {item.question}
                  </p>
                  <div className="space-y-1.5">
                    {shuffled.options.map((opt, idx) => {
                      const isCorrect = idx === shuffled.correctIndex;
                      const isSelected = chosen === idx;
                      let cls =
                        'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200';
                      if (chosen !== undefined) {
                        if (isCorrect) {
                          cls =
                            'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200 font-bold';
                        } else if (isSelected) {
                          cls =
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
                            setAnswers((prev) => ({ ...prev, [item.id]: idx }));
                            if (isCorrect) {
                              onMarkChoukaiComplete(item.id);
                            }
                          }}
                          className={`min-h-[44px] w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all ${cls}`}
                        >
                          {opt.text}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!isDone && (
                  <button
                    type="button"
                    onClick={() => onMarkChoukaiComplete(item.id)}
                    className="min-h-[44px] w-full py-2.5 rounded-xl border border-teal-200 dark:border-teal-800 text-xs font-bold text-[#00897B] dark:text-[#00BFA6] hover:bg-teal-50 dark:hover:bg-teal-950/50"
                  >
                    Tandai Selesai (+15 XP)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
