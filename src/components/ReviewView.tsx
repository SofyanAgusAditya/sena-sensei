import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  getDueSrsItems,
  getStarterPracticeItems,
  makeSrsKey,
  previewIntervalLabel,
  resolveFlashcardItem,
} from '../services/srsService';
import type {
  LearningDataPool,
  SrsItemType,
  SrsRating,
  SrsStoreMap,
  UserProgress,
} from '../types/learning';
import { SpeakButton } from './SpeakButton';

interface ReviewViewProps {
  progress: UserProgress;
  srsMap: SrsStoreMap;
  dataPool: LearningDataPool;
  onBack: () => void;
  onSetShowFurigana: (show: boolean) => void;
  onRateSrsCard: (
    itemId: string,
    itemType: SrsItemType,
    rating: SrsRating,
  ) => void;
  onOpenPath: () => void;
}

interface QueueEntry {
  itemId: string;
  itemType: SrsItemType;
  requeued?: boolean;
}

const RATING_XP: Record<SrsRating, number> = {
  again: 1,
  hard: 3,
  good: 5,
  easy: 8,
};

export function ReviewView({
  progress,
  srsMap,
  dataPool,
  onBack,
  onSetShowFurigana,
  onRateSrsCard,
  onOpenPath,
}: ReviewViewProps) {
  const [queue, setQueue] = useState<QueueEntry[]>(() =>
    getDueSrsItems(srsMap).map((item) => ({
      itemId: item.itemId,
      itemType: item.itemType,
    })),
  );
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);

  const currentEntry = queue[index];
  const currentCard = useMemo(
    () =>
      currentEntry
        ? resolveFlashcardItem(
            currentEntry.itemId,
            currentEntry.itemType,
            dataPool,
          )
        : null,
    [currentEntry, dataPool],
  );

  const currentSrsState = currentEntry
    ? srsMap[makeSrsKey(currentEntry.itemType, currentEntry.itemId)]
    : undefined;

  const isQueueEmptyInitially = queue.length === 0;
  const isFinished = queue.length > 0 && index >= queue.length;

  const handleStartStarterPractice = () => {
    const starter = getStarterPracticeItems(dataPool);
    setQueue(starter);
    setIndex(0);
    setFlipped(false);
    setReviewedCount(0);
    setEarnedXp(0);
  };

  const handleRate = (rating: SrsRating) => {
    if (!currentEntry) return;

    onRateSrsCard(currentEntry.itemId, currentEntry.itemType, rating);
    setReviewedCount((c) => c + 1);
    setEarnedXp((x) => x + RATING_XP[rating]);

    if (rating === 'again') {
      // Repeat missed card at the end of the current review session
      setQueue((prev) => [
        ...prev,
        {
          itemId: currentEntry.itemId,
          itemType: currentEntry.itemType,
          requeued: true,
        },
      ]);
    }

    setFlipped(false);
    setIndex((i) => i + 1);
  };

  return (
    <div className="space-y-4">
      <header className="-mx-4 md:mx-0 -mt-4 md:mt-0 sticky top-0 md:top-3 z-30 bg-[#F8FAFC]/95 dark:bg-slate-900/95 backdrop-blur-md border-b md:border border-[#E2E8F0] dark:border-slate-800 md:rounded-2xl md:shadow-xs px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
            <span className="font-jp">復習</span> - Review SRS
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isQueueEmptyInitially
              ? 'Tidak ada antrean jatuh tempo hari ini'
              : isFinished
                ? `Selesai (${reviewedCount} kartu ditinjau)`
                : `Kartu ${index + 1} dari ${queue.length}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSetShowFurigana(!progress.showFurigana)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors shrink-0 ${
            progress.showFurigana
              ? 'bg-teal-50 dark:bg-teal-950/60 border-[#00BFA6] text-[#00897B] dark:text-[#00BFA6]'
              : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-500 dark:text-slate-400'
          }`}
        >
          {progress.showFurigana ? (
            <Eye className="w-3.5 h-3.5" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" />
          )}
          <span>Furigana</span>
        </button>
      </header>

      <div className="max-w-2xl mx-auto pt-1 space-y-4">
        {/* Progress bar */}
        {!isQueueEmptyInitially && (
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-linear-to-r from-[#00BFA6] to-[#00897B] transition-all duration-300"
              style={{
                width: `${Math.round(
                  (Math.min(index, queue.length) / Math.max(1, queue.length)) *
                    100,
                )}%`,
              }}
            />
          </div>
        )}

        {/* Empty State when 0 due items */}
        {isQueueEmptyInitially && (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-[22px] p-6 text-center space-y-4 shadow-sm">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6] flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                Semua review SRS hari ini sudah beres!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tandai bab selesai di Path Minna untuk memasukkan materinya ke jadwal pengingat SM-2, atau langsung latihan bebas sekarang.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleStartStarterPractice}
                className="w-full py-3 px-4 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-transform"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Latihan Bebas (Bab 1 &amp; 2)</span>
              </button>
              <button
                type="button"
                onClick={onOpenPath}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-4 h-4" />
                <span>Buka Path Minna</span>
              </button>
            </div>
          </div>
        )}

        {/* Session Finished */}
        {isFinished && (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-[22px] p-6 text-center space-y-4 shadow-sm">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Otsukaresama! (お疲れ様)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {reviewedCount} penilaian kartu selesai • +{earnedXp} XP didapat
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleStartStarterPractice}
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold"
              >
                Latihan Tambahan
              </button>
              <button
                type="button"
                onClick={onBack}
                className="py-2.5 px-3 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-bold"
              >
                Selesai
              </button>
            </div>
          </div>
        )}

        {/* Active Flashcard */}
        {!isQueueEmptyInitially && !isFinished && currentCard && currentEntry && (
          <div className="space-y-4">
            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              className="cursor-pointer bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-[22px] p-5 md:p-7 min-h-[290px] md:min-h-[340px] flex flex-col justify-between shadow-sm select-none active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]">
                    {currentCard.badge}
                  </span>
                  {(currentSrsState?.wrongCount ?? 0) > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                      Sering Salah ×{currentSrsState?.wrongCount}
                    </span>
                  )}
                  {currentEntry.requeued && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                      Ulang Sesi
                    </span>
                  )}
                </div>

                <SpeakButton
                  text={currentCard.speechText}
                  rate={progress.speechRate}
                  size="md"
                />
              </div>

              {/* Card Body */}
              <div className="text-center space-y-2.5 my-4">
                <p
                  className={`font-jp font-extrabold text-slate-900 dark:text-slate-100 leading-snug ${
                    currentCard.front.length > 12
                      ? 'text-xl'
                      : currentCard.front.length > 5
                        ? 'text-2xl'
                        : 'text-4xl'
                  }`}
                >
                  {currentCard.front}
                </p>

                {progress.showFurigana && currentCard.furigana && (
                  <p className="font-jp text-sm font-semibold text-[#00897B] dark:text-[#00BFA6]">
                    {currentCard.furigana}
                  </p>
                )}

                {flipped ? (
                  <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-700/80 text-left">
                    <div className="text-center">
                      <p className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {currentCard.meaning}
                      </p>
                      {currentCard.detail && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {currentCard.detail}
                        </p>
                      )}
                    </div>

                    {currentCard.example && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-jp text-xs font-bold text-slate-900 dark:text-slate-100">
                            {currentCard.example.japanese}
                          </p>
                          {progress.showFurigana &&
                            currentCard.example.furigana && (
                              <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                                {currentCard.example.furigana}
                              </p>
                            )}
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {currentCard.example.meaning}
                          </p>
                        </div>
                        <SpeakButton
                          text={currentCard.example.japanese}
                          rate={progress.speechRate}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 pt-2">
                    Ketuk kartu untuk melihat arti, penjelasan &amp; contoh
                  </p>
                )}
              </div>

              <div className="text-center text-[11px] font-medium text-slate-400">
                {flipped
                  ? 'Seberapa mudah kamu mengingat materi ini?'
                  : 'Tap kartu untuk membalik'}
              </div>
            </div>

            {/* Bottom Action Area */}
            {!flipped ? (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="w-full py-3.5 px-4 rounded-2xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white font-extrabold text-sm shadow-sm active:scale-[0.98] transition-transform"
              >
                Lihat Jawaban
              </button>
            ) : (
              <div className="grid grid-cols-4 gap-2 md:gap-3">
                <button
                  type="button"
                  onClick={() => handleRate('again')}
                  className="py-2.5 px-1.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Lupa</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'again')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRate('hard')}
                  className="py-2.5 px-1.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Sulit</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'hard')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRate('good')}
                  className="py-2.5 px-1.5 rounded-2xl bg-[#E6F9F6] dark:bg-teal-950/60 border border-[#00A896] text-[#00897B] dark:text-[#00BFA6] flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Ingat</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'good')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRate('easy')}
                  className="py-2.5 px-1.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Mudah</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'easy')}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
