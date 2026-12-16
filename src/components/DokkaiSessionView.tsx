import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpenText, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { SESSIONS_DATA } from '../data/chapters';
import type { UserProgress } from '../types/learning';
import { triggerHaptic } from '../utils/haptic';
import {
  buildShuffledOptionsMap,
  resolveShuffledOptions,
} from '../utils/shuffleOptions';
import { resolveSpeechText } from '../utils/speech';
import { SpeakButton } from './SpeakButton';

interface DokkaiSessionViewProps {
  progress: UserProgress;
  chapterFilter?: number;
  onBack: () => void;
  onSetShowFurigana: (show: boolean) => void;
  onMarkDokkaiComplete: (id: string) => void;
}

export function DokkaiSessionView({
  progress,
  chapterFilter,
  onBack,
  onSetShowFurigana,
  onMarkDokkaiComplete,
}: DokkaiSessionViewProps) {
  const availableChapters = useMemo(
    () =>
      Array.from(new Set(SESSIONS_DATA.dokkai.map((d) => d.chapter))).sort(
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

  const [showTranslation, setShowTranslation] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [shuffledOptionsMap] = useState(() =>
    buildShuffledOptionsMap(SESSIONS_DATA.dokkai),
  );

  const items =
    selectedChapter === 'all'
      ? SESSIONS_DATA.dokkai
      : SESSIONS_DATA.dokkai.filter((d) => d.chapter === selectedChapter);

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
            <span className="font-jp">読解</span> - Latihan Dokkai
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Bacaan pendek per bab dengan saklar furigana &amp; terjemahan
          </p>
        </div>
        <BookOpenText className="w-5 h-5 text-sky-600 dark:text-sky-400" />
      </header>

      <div className="space-y-4">
        {/* Global Switches */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSetShowFurigana(!progress.showFurigana)}
            className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              progress.showFurigana
                ? 'bg-teal-50 dark:bg-teal-950/60 border-[#00BFA6] text-[#00897B] dark:text-[#00BFA6]'
                : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {progress.showFurigana ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Furigana: {progress.showFurigana ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTranslation((v) => !v)}
            className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              showTranslation
                ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-400 text-sky-700 dark:text-sky-300'
                : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {showTranslation ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Terjemahan: {showTranslation ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Chapter Filter Chips */}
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

        {/* Reading Passages */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {items.map((doc) => {
            const isDone = progress.completedDokkaiIds.includes(doc.id);
            const chosen = answers[doc.id];
            const fullPassageSpeech = doc.sentences
              .map((s) => resolveSpeechText(s.furigana, s.japanese))
              .join(' ');
            const shuffled = resolveShuffledOptions(shuffledOptionsMap, doc);

            return (
              <article
                key={doc.id}
                className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400">
                        {doc.subtitle}
                      </span>
                      {isDone && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Selesai
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
                      {doc.title}
                    </h2>
                  </div>
                  <SpeakButton
                    text={fullPassageSpeech}
                    rate={progress.speechRate}
                    label="Baca"
                    variant="teal"
                  />
                </div>

                <div className="space-y-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl p-3.5">
                  {doc.sentences.map((s, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-2 pb-2 last:pb-0 border-b last:border-b-0 border-slate-200/60 dark:border-slate-800"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                          {s.japanese}
                        </p>
                        {progress.showFurigana &&
                          s.furigana &&
                          s.furigana !== s.japanese && (
                          <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                            {s.furigana}
                          </p>
                        )}
                        {showTranslation && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                            {s.meaning}
                          </p>
                        )}
                      </div>
                      <SpeakButton
                        text={s.japanese}
                        furigana={s.furigana}
                        rate={progress.speechRate}
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Pemahaman Bacaan: {doc.question}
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
                            setAnswers((prev) => ({ ...prev, [doc.id]: idx }));
                            if (isCorrect) {
                              onMarkDokkaiComplete(doc.id);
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
                    onClick={() => onMarkDokkaiComplete(doc.id)}
                    className="min-h-[44px] w-full py-2.5 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-bold shadow-xs"
                  >
                    Selesai Membaca (+20 XP)
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
