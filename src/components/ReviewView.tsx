import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  Lightbulb,
  PauseCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  buildLeechReviewQueue,
  buildReviewSessionQueue,
  getLeechSrsItems,
  getStarterPracticeItems,
  getTodaySrsSummary,
  isLeech,
  makeSrsKey,
  previewIntervalLabel,
  resolveFlashcardItem,
  type SrsRateOptions,
} from '../services/srsService';
import type {
  LearningDataPool,
  SrsItemType,
  SrsRating,
  SrsStoreMap,
  UserProgress,
} from '../types/learning';
import { triggerHaptic } from '../utils/haptic';
import { getNewCardsIntroducedToday } from '../utils/storage';
import { SenaMascot } from './SenaMascot';
import { SpeakButton } from './SpeakButton';

interface ReviewViewProps {
  progress: UserProgress;
  srsMap: SrsStoreMap;
  dataPool: LearningDataPool;
  sessionLimit?: number;
  mode?: 'standard' | 'leech';
  onBack: () => void;
  onSetShowFurigana: (show: boolean) => void;
  onRateSrsCard: (
    itemId: string,
    itemType: SrsItemType,
    rating: SrsRating,
    options?: SrsRateOptions,
  ) => void;
  onSuspendSrsCard: (itemId: string, itemType: SrsItemType) => void;
  onRemoveSrsCard: (itemId: string, itemType: SrsItemType) => void;
  onOpenPath: () => void;
}

interface QueueEntry {
  itemId: string;
  itemType: SrsItemType;
  isNew?: boolean;
  requeued?: boolean;
}

const RATING_XP: Record<SrsRating, number> = {
  again: 1,
  hard: 3,
  good: 5,
  easy: 8,
};

const AXIS_LOCK_X = 14;
const AXIS_LOCK_Y = 12;
const SWIPE_COMMIT_THRESHOLD = 90;
const EXIT_ANIMATION_MS = 200;

export function ReviewView({
  progress,
  srsMap,
  dataPool,
  sessionLimit,
  mode = 'standard',
  onBack,
  onSetShowFurigana,
  onRateSrsCard,
  onSuspendSrsCard,
  onRemoveSrsCard,
  onOpenPath,
}: ReviewViewProps) {
  const isLeechMode = mode === 'leech';
  const isQuickSession = !isLeechMode && Boolean(sessionLimit && sessionLimit > 0);

  const validSrsMap = useMemo<SrsStoreMap>(() => {
    const vocabIds = new Set(dataPool.vocab.map((v) => v.id));
    const kanjiIds = new Set(dataPool.kanji.map((k) => k.id));
    const bunpoIds = new Set(dataPool.bunpo.map((b) => b.id));
    const filtered: SrsStoreMap = {};

    for (const [key, item] of Object.entries(srsMap)) {
      const exists =
        item.itemType === 'vocab'
          ? vocabIds.has(item.itemId)
          : item.itemType === 'kanji'
            ? kanjiIds.has(item.itemId)
            : bunpoIds.has(item.itemId);
      if (exists) {
        filtered[key] = item;
      }
    }
    return filtered;
  }, [dataPool, srsMap]);

  const filterValidQueueEntries = (entries: QueueEntry[]): QueueEntry[] =>
    entries.filter((entry) =>
      Boolean(
        resolveFlashcardItem(entry.itemId, entry.itemType, dataPool, false),
      ),
    );

  const buildInitialQueue = (): QueueEntry[] => {
    if (isLeechMode) {
      return filterValidQueueEntries(buildLeechReviewQueue(validSrsMap));
    }

    const baseQueue = filterValidQueueEntries(
      buildReviewSessionQueue(validSrsMap, {
        dailyNewCardLimit: progress.dailyNewCardLimit,
        maxReviewPerSession: progress.maxReviewPerSession,
        newCardsIntroducedToday: getNewCardsIntroducedToday(progress),
      }),
    );

    if (sessionLimit && sessionLimit > 0) {
      if (baseQueue.length > 0) {
        return baseQueue.slice(0, sessionLimit);
      }
      return filterValidQueueEntries(getStarterPracticeItems(dataPool)).slice(
        0,
        sessionLimit,
      );
    }

    return baseQueue;
  };

  const [queue, setQueue] = useState<QueueEntry[]>(buildInitialQueue);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);
  const [showPreFlipHelp, setShowPreFlipHelp] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    'suspend' | 'remove' | null
  >(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Swipe gesture state
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(
    null,
  );
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const suppressTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (!flipped) {
      gestureRef.current = null;
      setIsDragging(false);
      setDragX(0);
    }
  }, [flipped]);

  const showTransientNotice = (msg: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setActionNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setActionNotice(null);
    }, 3000);
  };

  const remainingSummary = useMemo(
    () =>
      getTodaySrsSummary(validSrsMap, {
        dailyNewCardLimit: progress.dailyNewCardLimit,
        maxReviewPerSession: progress.maxReviewPerSession,
        newCardsIntroducedToday: getNewCardsIntroducedToday(progress),
      }),
    [
      validSrsMap,
      progress.dailyNewCardLimit,
      progress.maxReviewPerSession,
      progress.newCardsTodayCount,
      progress.newCardsTodayDate,
    ],
  );

  const remainingLeechCount = useMemo(
    () => (isLeechMode ? getLeechSrsItems(validSrsMap).length : 0),
    [isLeechMode, validSrsMap],
  );

  const currentEntry = queue[index];
  const currentCard = useMemo(
    () =>
      currentEntry
        ? resolveFlashcardItem(
            currentEntry.itemId,
            currentEntry.itemType,
            dataPool,
            true,
          )
        : null,
    [currentEntry, dataPool],
  );

  const currentSrsState = currentEntry
    ? srsMap[makeSrsKey(currentEntry.itemType, currentEntry.itemId)]
    : undefined;
  const isCurrentLeech = isLeech(currentSrsState) || isLeechMode;
  const canManageCurrentSrsCard = Boolean(currentSrsState);

  const isQueueEmptyInitially = queue.length === 0;
  const isFinished = queue.length > 0 && index >= queue.length;
  const hasMoreToday = isLeechMode
    ? false
    : remainingSummary.nextSessionTotalCount > 0;

  const remainingParts: string[] = [];
  if (remainingSummary.dueReviewTotal > 0) {
    remainingParts.push(`${remainingSummary.dueReviewTotal} review`);
  }
  if (remainingSummary.todayNewCount > 0) {
    remainingParts.push(`${remainingSummary.todayNewCount} kartu baru`);
  }

  const resetGestureState = () => {
    gestureRef.current = null;
    setIsDragging(false);
    setDragX(0);
    setExitDirection(null);
  };

  const handleContinueNextSession = () => {
    clearTimers();
    resetGestureState();
    const nextQueue = filterValidQueueEntries(
      isLeechMode
        ? buildLeechReviewQueue(validSrsMap)
        : buildReviewSessionQueue(validSrsMap, {
            dailyNewCardLimit: progress.dailyNewCardLimit,
            maxReviewPerSession: progress.maxReviewPerSession,
            newCardsIntroducedToday: getNewCardsIntroducedToday(progress),
          }),
    );
    setQueue(
      !isLeechMode && sessionLimit && sessionLimit > 0
        ? nextQueue.slice(0, sessionLimit)
        : nextQueue,
    );
    setIndex(0);
    setFlipped(false);
    setShowPreFlipHelp(false);
    setConfirmAction(null);
    setReviewedCount(0);
    setEarnedXp(0);
  };

  const handleStartStarterPractice = () => {
    clearTimers();
    resetGestureState();
    const starter = filterValidQueueEntries(getStarterPracticeItems(dataPool));
    setQueue(
      sessionLimit && sessionLimit > 0
        ? starter.slice(0, sessionLimit)
        : starter,
    );
    setIndex(0);
    setFlipped(false);
    setShowPreFlipHelp(false);
    setConfirmAction(null);
    setReviewedCount(0);
    setEarnedXp(0);
  };

  const handleConfirmCardAction = () => {
    if (!currentEntry || !confirmAction) return;
    const { itemId, itemType } = currentEntry;

    if (confirmAction === 'suspend') {
      onSuspendSrsCard(itemId, itemType);
      showTransientNotice('Kartu ditunda sementara dari antrean harian.');
    } else {
      onRemoveSrsCard(itemId, itemType);
      showTransientNotice('Kartu dihapus dari jadwal SRS.');
    }

    setQueue((prev) =>
      prev.filter(
        (entry, idx) =>
          idx <= index ||
          !(entry.itemId === itemId && entry.itemType === itemType),
      ),
    );
    setConfirmAction(null);
    setShowPreFlipHelp(false);
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  const applyRate = (rating: SrsRating) => {
    if (!currentEntry) return;

    triggerHaptic(
      rating === 'again' ? 'error' : rating === 'hard' ? 'light' : 'success',
      progress.hapticEnabled,
    );

    if (currentEntry.requeued) {
      if (rating === 'again') {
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
      setShowPreFlipHelp(false);
      setConfirmAction(null);
      setIndex((i) => i + 1);
      return;
    }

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
    setShowPreFlipHelp(false);
    setConfirmAction(null);
    setIndex((i) => i + 1);
  };

  const latestApplyRateRef = useRef(applyRate);
  useEffect(() => {
    latestApplyRateRef.current = applyRate;
  });

  const handleRate = (rating: SrsRating) => {
    if (!currentEntry || exitDirection !== null) return;
    applyRate(rating);
  };

  const scheduleSuppressClick = () => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
    }
    suppressTimerRef.current = window.setTimeout(() => {
      suppressTimerRef.current = null;
      suppressClickRef.current = false;
    }, 60);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!flipped || exitDirection !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;

    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!flipped) {
      if (gestureRef.current) {
        gestureRef.current = null;
        setIsDragging(false);
        setDragX(0);
      }
      return;
    }
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== e.pointerId) return;

    const dx = e.clientX - gesture.startX;
    const dy = e.clientY - gesture.startY;

    if (gesture.lockedAxis === null) {
      if (Math.abs(dy) >= AXIS_LOCK_Y && Math.abs(dy) >= Math.abs(dx)) {
        gesture.lockedAxis = 'y';
        return;
      }
      if (Math.abs(dx) >= AXIS_LOCK_X && Math.abs(dx) > Math.abs(dy) * 1.35) {
        gesture.lockedAxis = 'x';
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is unsupported
        }
        setIsDragging(true);
      } else {
        return;
      }
    }

    if (gesture.lockedAxis === 'x') {
      const clamped = Math.max(-220, Math.min(220, dx));
      setDragX(clamped);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!flipped) {
      if (gestureRef.current) {
        gestureRef.current = null;
        setIsDragging(false);
        setDragX(0);
      }
      return;
    }
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== e.pointerId) return;

    const lockedAxis = gesture.lockedAxis;
    const finalDx = Math.max(-220, Math.min(220, e.clientX - gesture.startX));
    gestureRef.current = null;

    if (lockedAxis === 'x') {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      scheduleSuppressClick();
      setIsDragging(false);

      if (finalDx >= SWIPE_COMMIT_THRESHOLD) {
        setExitDirection('right');
        exitTimerRef.current = window.setTimeout(() => {
          exitTimerRef.current = null;
          latestApplyRateRef.current('good');
          setDragX(0);
          setExitDirection(null);
        }, EXIT_ANIMATION_MS);
      } else if (finalDx <= -SWIPE_COMMIT_THRESHOLD) {
        setExitDirection('left');
        exitTimerRef.current = window.setTimeout(() => {
          exitTimerRef.current = null;
          latestApplyRateRef.current('again');
          setDragX(0);
          setExitDirection(null);
        }, EXIT_ANIMATION_MS);
      } else {
        setDragX(0);
      }
      return;
    }

    if (lockedAxis === 'y') {
      scheduleSuppressClick();
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    gestureRef.current = null;
    setIsDragging(false);
    setDragX(0);
  };

  const effectiveDx =
    exitDirection === 'right'
      ? 280
      : exitDirection === 'left'
        ? -280
        : dragX;
  const swipeRotation = Math.max(-10, Math.min(10, effectiveDx / 22));
  const swipeStrength = Math.min(
    1,
    Math.abs(effectiveDx) / SWIPE_COMMIT_THRESHOLD,
  );
  const swipeDirection: 'right' | 'left' | null =
    effectiveDx > 15 ? 'right' : effectiveDx < -15 ? 'left' : null;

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
          <div className="flex items-center gap-1.5 flex-wrap">
            <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              <span className="font-jp">復習</span> -{' '}
              {isLeechMode ? 'Latihan Kartu Bandel' : 'Review SRS'}
            </h1>
            {isLeechMode && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                Kartu Bandel
              </span>
            )}
            {isQuickSession && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[#00897B] dark:text-[#00BFA6]">
                Sesi Cepat {sessionLimit} Kartu
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isQueueEmptyInitially
              ? isLeechMode
                ? 'Tidak ada kartu bandel yang perlu dilatih'
                : 'Tidak ada antrean jatuh tempo hari ini'
              : isFinished
                ? `Selesai (${reviewedCount} kartu ditinjau)`
                : `Kartu ${index + 1} dari ${queue.length}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSetShowFurigana(!progress.showFurigana)}
          className={`min-h-[44px] inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold border transition-colors shrink-0 ${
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
        {/* Action notice banner */}
        {actionNotice && (
          <div className="rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 px-3.5 py-2.5 text-xs font-semibold text-[#00897B] dark:text-[#00BFA6]">
            {actionNotice}
          </div>
        )}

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
            <SenaMascot
              pose={isLeechMode ? 'kagum' : 'tersipu'}
              size="md"
              className="mx-auto"
            />
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                {isLeechMode
                  ? 'Tidak ada kartu bandel!'
                  : remainingSummary.waitingNewCount > 0
                    ? 'Target kartu hari ini sudah selesai!'
                    : 'Semua review SRS hari ini sudah beres!'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {isLeechMode
                  ? 'Semua kartu aktifmu dalam kondisi aman (jumlah salah kurang dari 4 kali).'
                  : remainingSummary.waitingNewCount > 0
                    ? `Semua review jatuh tempo dan kuota kartu baru hari ini sudah selesai. Masih ada ${remainingSummary.waitingNewCount} kartu baru yang menunggu untuk besok (batas harian bisa diubah di Profil).`
                    : 'Tandai bab selesai di Path Minna untuk memasukkan materinya ke jadwal pengingat SM-2, atau langsung latihan bebas sekarang.'}
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              {isLeechMode ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[44px] w-full py-3 px-4 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-transform"
                >
                  <span>Kembali ke Statistik</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleStartStarterPractice}
                    className="min-h-[44px] w-full py-3 px-4 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-transform"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Latihan Bebas (Bab 1 &amp; 2)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenPath}
                    className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Buka Path Minna</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Session Finished */}
        {isFinished && (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-[22px] p-6 text-center space-y-4 shadow-sm">
            <SenaMascot pose="semangat" size="lg" className="mx-auto" />
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Otsukaresama! (お疲れ様)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {reviewedCount} penilaian kartu selesai • +{earnedXp} XP didapat
              </p>
              {isLeechMode ? (
                <p className="text-xs font-semibold text-[#00897B] dark:text-[#00BFA6] pt-1">
                  {remainingLeechCount > 0
                    ? `Masih tersisa ${remainingLeechCount} kartu bandel yang bisa dilatih ulang.`
                    : 'Semua kartu bandel pada sesi ini telah ditangani!'}
                </p>
              ) : hasMoreToday ? (
                <p className="text-xs font-semibold text-[#00897B] dark:text-[#00BFA6] pt-1">
                  Masih tersisa hari ini: {remainingParts.join(' + ')}
                </p>
              ) : (
                remainingSummary.waitingNewCount > 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    Kuota kartu baru hari ini tercapai •{' '}
                    {remainingSummary.waitingNewCount} kartu baru menunggu besok.
                  </p>
                )
              )}
            </div>
            <div className="space-y-2.5 pt-2">
              {isLeechMode && remainingLeechCount > 0 && (
                <button
                  type="button"
                  onClick={handleContinueNextSession}
                  className="min-h-[44px] w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-transform"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Latih Ulang Kartu Bandel ({remainingLeechCount})</span>
                </button>
              )}
              {!isLeechMode && hasMoreToday && (
                <button
                  type="button"
                  onClick={handleContinueNextSession}
                  className="min-h-[44px] w-full py-3 px-4 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-transform"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {isQuickSession
                      ? `Lanjut ${sessionLimit} kartu lagi`
                      : 'Lanjut sesi lagi'}
                  </span>
                </button>
              )}
              <div
                className={
                  isLeechMode ? 'grid grid-cols-1' : 'grid grid-cols-2 gap-2.5'
                }
              >
                {!isLeechMode && (
                  <button
                    type="button"
                    onClick={handleStartStarterPractice}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold"
                  >
                    Latihan Tambahan
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBack}
                  className={`min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold ${
                    !isLeechMode && hasMoreToday
                      ? 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                      : 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white'
                  }`}
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fallback when a queued card cannot be resolved (e.g. deleted custom item) */}
        {!isQueueEmptyInitially && !isFinished && (!currentCard || !currentEntry) && (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-[22px] p-6 text-center space-y-4 shadow-sm">
            <SenaMascot pose="bingung" size="md" className="mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                Materi kartu tidak lagi tersedia
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Kartu ini kemungkinan berasal dari materi kustom yang telah dihapus. Kamu bisa melewatinya untuk melanjutkan sesi.
              </p>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  resetGestureState();
                  setFlipped(false);
                  setShowPreFlipHelp(false);
                  setConfirmAction(null);
                  setIndex((i) => i + 1);
                }}
                className="min-h-[44px] w-full py-3 px-4 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold shadow-xs active:scale-[0.98] transition-transform"
              >
                Lanjut ke Kartu Berikutnya
              </button>
              {currentEntry && currentSrsState ? (
                <button
                  type="button"
                  onClick={() => {
                    const { itemId, itemType } = currentEntry;
                    onRemoveSrsCard(itemId, itemType);
                    setQueue((prev) =>
                      prev.filter(
                        (entry, idx) =>
                          idx <= index ||
                          !(
                            entry.itemId === itemId &&
                            entry.itemType === itemType
                          ),
                      ),
                    );
                    showTransientNotice('Kartu dihapus dari jadwal SRS.');
                    resetGestureState();
                    setFlipped(false);
                    setShowPreFlipHelp(false);
                    setConfirmAction(null);
                    setIndex((i) => i + 1);
                  }}
                  className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  Hapus dari SRS &amp; Lanjut
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold"
                >
                  Kembali
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active Flashcard */}
        {!isQueueEmptyInitially && !isFinished && currentCard && currentEntry && (
          <div className="space-y-4">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onClick={(e) => {
                if (suppressClickRef.current || exitDirection !== null) return;
                const target = e.target as HTMLElement | null;
                if (target?.closest('button, a, input, select, textarea')) return;
                setFlipped((f) => !f);
              }}
              style={{
                transform: `translate3d(${effectiveDx}px, 0, 0) rotate(${swipeRotation}deg)`,
                opacity: exitDirection ? 0 : 1,
                transition: isDragging
                  ? 'none'
                  : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out, border-color 150ms ease',
              }}
              className={`relative touch-pan-y cursor-pointer bg-white dark:bg-slate-800/90 border rounded-[22px] p-5 md:p-7 min-h-[290px] md:min-h-[340px] flex flex-col justify-between shadow-sm select-none ${
                swipeDirection === 'right'
                  ? 'border-emerald-400 dark:border-emerald-500'
                  : swipeDirection === 'left'
                    ? 'border-rose-400 dark:border-rose-500'
                    : 'border-[#E2E8F0] dark:border-slate-700/80'
              }`}
            >
              {/* Subtle Swipe Tint & Indicator */}
              {swipeDirection && (
                <div
                  aria-hidden="true"
                  style={{
                    backgroundColor:
                      swipeDirection === 'right'
                        ? `rgba(16, 185, 129, ${(0.14 * swipeStrength).toFixed(3)})`
                        : `rgba(244, 63, 94, ${(0.14 * swipeStrength).toFixed(3)})`,
                  }}
                  className="pointer-events-none absolute inset-0 rounded-[22px] z-10 flex items-start justify-center pt-3"
                >
                  <span
                    style={{ opacity: Math.min(1, swipeStrength * 1.15) }}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold shadow-xs ${
                      swipeDirection === 'right'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {swipeDirection === 'right'
                      ? 'Ingat / Bagus →'
                      : '← Lupa / Ulangi'}
                  </span>
                </div>
              )}

              <div className="relative z-20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]">
                    {currentCard.badge}
                  </span>
                  {currentEntry.isNew && !currentEntry.requeued && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                      Kartu Baru
                    </span>
                  )}
                  {isCurrentLeech && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 border border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>Kartu Bandel</span>
                    </span>
                  )}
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
              <div className="relative z-20 text-center space-y-2.5 my-4">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (suppressClickRef.current || exitDirection !== null) return;
                    setFlipped((f) => !f);
                  }}
                  aria-label={flipped ? 'Balik kartu' : 'Lihat jawaban'}
                  className="w-full text-center space-y-2 rounded-xl py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6]"
                >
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
                </button>

                {flipped ? (
                  <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-700/80 text-left">
                    <div className="text-center">
                      <p className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {currentCard.meaning}
                      </p>
                      {(() => {
                        if (!currentCard.detail) return null;
                        if (
                          isCurrentLeech &&
                          currentCard.itemType === 'kanji' &&
                          currentCard.mnemonic
                        ) {
                          return null;
                        }
                        let detailText = currentCard.detail;
                        if (
                          currentCard.itemType === 'kanji' &&
                          progress.showFurigana &&
                          currentCard.furigana
                        ) {
                          if (detailText === currentCard.furigana) {
                            detailText = '';
                          } else if (
                            detailText.startsWith(`${currentCard.furigana}\n`)
                          ) {
                            detailText = detailText.slice(
                              currentCard.furigana.length + 1,
                            );
                          }
                        }
                        if (!detailText) return null;
                        return (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-line">
                            {detailText}
                          </p>
                        );
                      })()}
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
                          furigana={currentCard.example.furigana}
                          rate={progress.speechRate}
                        />
                      </div>
                    )}

                    {/* Bantuan Ekstra Kartu Bandel (flipped) */}
                    {isCurrentLeech && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 p-3 space-y-2 text-left"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          <span>Bantuan Ekstra Kartu Bandel</span>
                        </div>

                        {currentCard.mnemonic && (
                          <p className="text-xs text-amber-950/90 dark:text-amber-100/90 leading-relaxed">
                            <span className="font-bold">Mnemonic: </span>
                            {currentCard.mnemonic}
                          </p>
                        )}

                        {currentCard.relatedKanjiHints &&
                          currentCard.relatedKanjiHints.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                Pembentuk Kanji:
                              </p>
                              <div className="space-y-1">
                                {currentCard.relatedKanjiHints.map((kh) => (
                                  <p
                                    key={kh.character}
                                    className="text-[11px] text-amber-950/90 dark:text-amber-100/90 leading-relaxed"
                                  >
                                    <span className="font-jp font-extrabold">
                                      {kh.character}
                                    </span>{' '}
                                    ({kh.meaning})
                                    {kh.mnemonic ? ` — ${kh.mnemonic}` : ''}
                                  </p>
                                ))}
                              </div>
                            </div>
                          )}

                        {currentCard.extraExamples &&
                          currentCard.extraExamples.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                Contoh Tambahan:
                              </p>
                              {currentCard.extraExamples.map((ex, exIdx) => (
                                <div
                                  key={exIdx}
                                  className="rounded-lg bg-white/80 dark:bg-slate-900/60 px-2.5 py-2 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="font-jp text-xs font-bold text-slate-900 dark:text-slate-100">
                                      {ex.japanese}
                                    </p>
                                    {progress.showFurigana && ex.furigana && (
                                      <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                                        {ex.furigana}
                                      </p>
                                    )}
                                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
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
                          )}

                        {!currentCard.mnemonic &&
                          (!currentCard.relatedKanjiHints ||
                            currentCard.relatedKanjiHints.length === 0) &&
                          (!currentCard.extraExamples ||
                            currentCard.extraExamples.length === 0) && (
                            <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                              Tips: Ucapkan berulang dengan audio di atas dan
                              buat satu kalimat pendek dari kata ini agar lebih
                              cepat menempel.
                            </p>
                          )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-2">
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Ketuk kartu untuk melihat arti, penjelasan &amp; contoh
                    </p>

                    {isCurrentLeech && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex flex-col items-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => setShowPreFlipHelp((v) => !v)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-xs font-bold text-amber-800 dark:text-amber-300 active:scale-95 transition-transform"
                        >
                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {showPreFlipHelp
                              ? 'Sembunyikan Bantuan'
                              : 'Bantuan Kartu Bandel'}
                          </span>
                        </button>

                        {showPreFlipHelp && (
                          <div className="w-full rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 p-3 space-y-1.5 text-left">
                            {currentCard.notes && (
                              <p className="text-xs text-amber-950/90 dark:text-amber-100/90 leading-relaxed">
                                <span className="font-bold">Catatan: </span>
                                {currentCard.notes}
                              </p>
                            )}
                            {currentCard.mnemonic && (
                              <p className="text-xs text-amber-950/90 dark:text-amber-100/90 leading-relaxed">
                                <span className="font-bold">Mnemonic: </span>
                                {currentCard.mnemonic}
                              </p>
                            )}
                            {currentCard.relatedKanjiHints &&
                              currentCard.relatedKanjiHints.length > 0 && (
                                <div className="space-y-0.5">
                                  {currentCard.relatedKanjiHints.map((kh) => (
                                    <p
                                      key={kh.character}
                                      className="text-[11px] text-amber-950/90 dark:text-amber-100/90"
                                    >
                                      <span className="font-jp font-extrabold">
                                        {kh.character}
                                      </span>{' '}
                                      — {kh.mnemonic ?? kh.meaning}
                                    </p>
                                  ))}
                                </div>
                              )}
                            {currentCard.extraExamples &&
                              currentCard.extraExamples.length > 0 && (
                                <p className="font-jp text-xs font-semibold text-slate-800 dark:text-slate-200">
                                  Contoh: {currentCard.extraExamples[0].japanese}
                                </p>
                              )}
                            {!currentCard.notes &&
                              !currentCard.mnemonic &&
                              (!currentCard.relatedKanjiHints ||
                                currentCard.relatedKanjiHints.length === 0) &&
                              (!currentCard.extraExamples ||
                                currentCard.extraExamples.length === 0) && (
                                <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90">
                                  {currentCard.furigana
                                    ? `Cara baca: ${currentCard.furigana}`
                                    : 'Coba dengarkan audio di kanan atas untuk memancing ingatan.'}
                                </p>
                              )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="relative z-20 text-center text-[11px] font-medium text-slate-400">
                {flipped
                  ? 'Ketuk untuk balik • Geser kiri (Lupa) / kanan (Ingat)'
                  : 'Atau ketuk tombol di bawah untuk membuka jawaban'}
              </div>
            </div>

            {/* Bottom Action Area */}
            {!flipped ? (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="min-h-[48px] w-full py-3.5 px-4 rounded-2xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white font-extrabold text-sm shadow-sm active:scale-[0.98] transition-transform"
              >
                Lihat Jawaban
              </button>
            ) : (
              <div className="grid grid-cols-4 gap-2 md:gap-3">
                <button
                  type="button"
                  onClick={() => handleRate('again')}
                  className="min-h-[52px] py-2.5 px-1.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Lupa</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'again', {
                      isRequeued: Boolean(currentEntry.requeued),
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRate('hard')}
                  className="min-h-[52px] py-2.5 px-1.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Sulit</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'hard', {
                      isRequeued: Boolean(currentEntry.requeued),
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRate('good')}
                  className="min-h-[52px] py-2.5 px-1.5 rounded-2xl bg-[#E6F9F6] dark:bg-teal-950/60 border border-[#00A896] text-[#00897B] dark:text-[#00BFA6] flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Ingat</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'good', {
                      isRequeued: Boolean(currentEntry.requeued),
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRate('easy')}
                  className="min-h-[52px] py-2.5 px-1.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 flex flex-col items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="text-xs font-extrabold">Mudah</span>
                  <span className="text-[10px] opacity-85 mt-0.5">
                    {previewIntervalLabel(currentSrsState, 'easy', {
                      isRequeued: Boolean(currentEntry.requeued),
                    })}
                  </span>
                </button>
              </div>
            )}

            {/* Lightweight Leech Management Actions */}
            {isCurrentLeech && canManageCurrentSrsCard && (
              <div className="pt-1">
                {confirmAction ? (
                  <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-amber-200 dark:border-amber-800/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {confirmAction === 'suspend'
                        ? 'Tunda kartu ini sementara dari antrean harian?'
                        : 'Hapus kartu ini permanen dari jadwal SRS?'}
                    </span>
                    <div className="flex items-center justify-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmCardAction}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold text-white ${
                          confirmAction === 'suspend'
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-rose-600 hover:bg-rose-700'
                        }`}
                      >
                        {confirmAction === 'suspend'
                          ? 'Ya, Tunda'
                          : 'Ya, Hapus'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmAction('suspend')}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-amber-300 dark:hover:border-amber-700 inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                    >
                      <PauseCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Tunda kartu ini</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction('remove')}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-rose-600 dark:text-rose-400 hover:border-rose-300 dark:hover:border-rose-700 inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>Hapus dari SRS</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
