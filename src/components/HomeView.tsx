import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpenText,
  CheckCircle2,
  ChevronRight,
  Flame,
  HardDriveDownload,
  Headphones,
  RotateCcw,
  Sparkles,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import {
  CHAPTERS,
  SESSIONS_DATA,
  chapterHasData,
} from '../data/chapters';
import { getTodaySrsSummary, getWrongCount } from '../services/srsService';
import type {
  LearningDataPool,
  SrsStoreMap,
  SubView,
  TabId,
  UserProgress,
} from '../types/learning';
import {
  BACKUP_REMINDER_DISMISSED_KEY,
  formatBackupDateId,
  getDaysBetweenDates,
  getLocalDateString,
  getNewCardsIntroducedToday,
  shouldShowBackupReminder,
} from '../utils/storage';
import { JapanFlag } from './JapanFlag';

interface HomeViewProps {
  progress: UserProgress;
  srsMap: SrsStoreMap;
  dataPool: LearningDataPool;
  onNavigateTab: (tab: TabId) => void;
  onOpenSubView: (view: SubView) => void;
  onStartWrongQuiz: () => void;
  onOpenBackupSection?: () => void;
}

function getDynamicGreeting(): { greeting: string; sub: string } {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) {
    return { greeting: 'Selamat Pagi', sub: 'おはようございます' };
  }
  if (hour >= 11 && hour < 18) {
    return { greeting: 'Selamat Siang', sub: 'こんにちは' };
  }
  return { greeting: 'Selamat Malam', sub: 'こんばんは' };
}

export function HomeView({
  progress,
  srsMap,
  dataPool,
  onNavigateTab,
  onOpenSubView,
  onStartWrongQuiz,
  onOpenBackupSection,
}: HomeViewProps) {
  const { greeting, sub } = getDynamicGreeting();
  const [backupBannerDismissed, setBackupBannerDismissed] = useState<boolean>(
    () => {
      if (typeof window === 'undefined') return false;
      try {
        return (
          window.sessionStorage.getItem(BACKUP_REMINDER_DISMISSED_KEY) === '1'
        );
      } catch {
        return false;
      }
    },
  );

  const handleDismissBackupReminder = () => {
    setBackupBannerDismissed(true);
    try {
      window.sessionStorage.setItem(BACKUP_REMINDER_DISMISSED_KEY, '1');
    } catch {
      // Ignore sessionStorage errors
    }
  };

  const srsItemCount = Object.keys(srsMap).length;
  const showBackupReminder =
    !backupBannerDismissed && shouldShowBackupReminder(progress, srsItemCount);
  const daysSinceBackup = progress.lastBackupDate
    ? getDaysBetweenDates(progress.lastBackupDate)
    : null;

  const minna1Total = 25;
  const minna1Completed = progress.completedChapters.filter(
    (ch) => ch >= 1 && ch <= 25,
  ).length;
  const minna1Remaining = Math.max(0, minna1Total - minna1Completed);
  const minna1Percent = Math.round((minna1Completed / minna1Total) * 100);

  // Next available incomplete chapter, or chapter 1
  const readyChapters = CHAPTERS.filter((c) =>
    chapterHasData(c.chapter, dataPool),
  );
  const nextChapter =
    readyChapters.find((c) => !progress.completedChapters.includes(c.chapter))
      ?.chapter ??
    readyChapters[0]?.chapter ??
    1;

  // Real-time SRS counts
  const srsSummary = getTodaySrsSummary(srsMap, {
    dailyNewCardLimit: progress.dailyNewCardLimit,
    maxReviewPerSession: progress.maxReviewPerSession,
    newCardsIntroducedToday: getNewCardsIntroducedToday(progress),
  });
  const wrongItemsCount = getWrongCount(srsMap);
  const availableChoukaiCount = Math.max(
    0,
    SESSIONS_DATA.choukai.length - progress.completedChoukaiIds.length,
  );
  const today = getLocalDateString();
  const todayActivity = progress.dailyActivity[today];
  const didStudySrsToday =
    (todayActivity?.cardsReviewed ?? 0) > 0 ||
    getNewCardsIntroducedToday(progress, today) > 0;
  const isDailyTargetAchieved =
    srsSummary.dueReviewTotal === 0 &&
    srsSummary.todayNewCount === 0 &&
    (srsItemCount > 0 || didStudySrsToday);

  const initials = progress.userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'PN';

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            aria-label="Buka profil"
            title="Profil & Ubah Foto"
            className="w-11 h-11 rounded-2xl overflow-hidden shadow-xs shrink-0 active:scale-95 transition-transform"
          >
            {progress.avatarDataUrl ? (
              <img
                src={progress.avatarDataUrl}
                alt={`Foto profil ${progress.userName}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="w-full h-full bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white font-bold text-sm flex items-center justify-center">
                {initials}
              </span>
            )}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {greeting},
              </p>
              <JapanFlag className="w-5 h-3.5" />
            </div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate leading-tight">
              {progress.userName}
            </h1>
            <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6] leading-tight">
              {sub}
            </p>
          </div>
        </div>

        {/* Stats & XP Badges */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'stats' })}
            aria-label="Buka statistik belajar"
            title="Statistik Belajar & Kartu Bandel"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/70 text-[#00897B] dark:text-[#00BFA6] shadow-2xs shrink-0 active:scale-95 transition-transform"
          >
            <BarChart3 className="w-4 h-4" />
            <span className="text-xs font-extrabold tracking-tight">
              Statistik
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 shadow-2xs shrink-0 active:scale-95 transition-transform"
            title="Total XP belajar kamu"
          >
            <Zap className="w-4 h-4 fill-amber-500 text-amber-500" />
            <span className="text-xs font-extrabold tracking-tight">
              {progress.xp} XP
            </span>
          </button>
        </div>
      </header>

      {/* Friendly Backup Reminder Banner */}
      {showBackupReminder && (
        <section
          aria-label="Pengingat backup data"
          className="rounded-2xl bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/70 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <HardDriveDownload className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                {progress.lastBackupDate
                  ? 'Waktunya perbarui backup datamu'
                  : 'Simpan cadangan progres belajarmu'}
              </p>
              <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                {progress.lastBackupDate
                  ? `Backup terakhir ${daysSinceBackup ?? 'lebih dari 14'} hari lalu (${formatBackupDateId(progress.lastBackupDate)}). Simpan file JSON terbaru agar progres tetap aman.`
                  : 'Kamu belum pernah backup data belajar. Simpan file JSON agar XP, streak, dan SRS tetap aman.'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenBackupSection
                  ? onOpenBackupSection()
                  : onNavigateTab('profile')
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold shadow-2xs active:scale-95 transition-all"
            >
              Backup Sekarang
            </button>
            <button
              type="button"
              onClick={handleDismissBackupReminder}
              aria-label="Tutup pengingat sementara"
              title="Tutup sementara"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[20px] bg-linear-to-br from-[#00BFA6] to-[#00897B] p-5 md:p-6 text-white shadow-md">
        <span
          aria-hidden="true"
          className="font-jp pointer-events-none select-none absolute -right-2 -bottom-5 text-[116px] font-bold leading-none text-white/10"
        >
          日
        </span>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10"
        />

        <div className="relative z-10 space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between lg:justify-start gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-semibold">
                <Flame className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                {progress.streak} Hari Streak
              </span>
              {isDailyTargetAchieved ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/25 border border-white/30 text-[11px] font-extrabold text-white">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span>Target hari ini tercapai!</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-50">
                  <Sparkles className="w-3.5 h-3.5" />
                  Target Harian Aktif
                </span>
              )}
            </div>

            <div>
              <h2 className="text-lg md:text-2xl font-extrabold leading-snug">
                Konsisten 15 menit sehari, kanjimu pasti nempel!
              </h2>
              <p className="text-xs md:text-sm text-teal-50/95 mt-1.5">
                Sedikit demi sedikit setiap hari jauh lebih efektif daripada menghafal sekaligus.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {/* Minna 1 Progress & SRS Hari Ini */}
            <div className="bg-black/15 rounded-2xl p-3 space-y-2.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Progres Minna 1 (Bab 1–25)</span>
                  <span>
                    {minna1Completed}/25 Bab • Sisa {minna1Remaining} bab
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${Math.max(4, minna1Percent)}%` }}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/15 text-[11px] leading-snug space-y-1">
                <p className="font-semibold text-white">
                  Hari ini: {srsSummary.dueReviewTotal} review •{' '}
                  {srsSummary.todayNewCount} kartu baru •{' '}
                  {availableChoukaiCount} latihan dengar tersedia
                </p>
                {isDailyTargetAchieved && (
                  <p className="inline-flex items-center gap-1 font-bold text-amber-200">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Target hari ini tercapai!</span>
                  </p>
                )}
                {srsSummary.waitingNewCount > 0 && (
                  <p className="text-teal-50/90">
                    Masih ada {srsSummary.waitingNewCount} kartu baru yang menunggu besok
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {srsSummary.todayTotalCount > 0 ? (
                <div className="grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSubView({ type: 'review' })}
                    className="min-h-[44px] col-span-3 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white text-[#00897B] font-bold text-xs shadow-xs hover:bg-teal-50 active:scale-[0.98] transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>Mulai Review ({srsSummary.todayTotalCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenSubView({ type: 'chapter', chapter: nextChapter })
                    }
                    className="min-h-[44px] col-span-2 flex items-center justify-center gap-1 py-2.5 px-2.5 rounded-xl bg-white/20 hover:bg-white/25 text-white font-bold text-xs border border-white/25 active:scale-[0.98] transition-all"
                  >
                    <span>Bab {nextChapter}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenSubView({ type: 'chapter', chapter: nextChapter })
                    }
                    className="min-h-[44px] col-span-3 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white text-[#00897B] font-bold text-xs shadow-xs hover:bg-teal-50 active:scale-[0.98] transition-all"
                  >
                    <span>Lanjut Bab {nextChapter}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenSubView({
                        type: availableChoukaiCount > 0 ? 'choukai' : 'review',
                      })
                    }
                    className="min-h-[44px] col-span-2 flex items-center justify-center gap-1 py-2.5 px-2.5 rounded-xl bg-white/20 hover:bg-white/25 text-white font-bold text-xs border border-white/25 active:scale-[0.98] transition-all"
                  >
                    {availableChoukaiCount > 0 ? (
                      <>
                        <Headphones className="w-3.5 h-3.5 shrink-0" />
                        <span>Choukai ({availableChoukaiCount})</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>Review</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenSubView({ type: 'review', maxCards: 5 })}
                className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs active:scale-[0.98] transition-all"
              >
                <span className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-amber-200 shrink-0" />
                  <span>Sesi cepat 5 kartu</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold">
                  {srsSummary.todayTotalCount > 0
                    ? `${Math.min(5, srsSummary.todayTotalCount)} kartu`
                    : '5 kartu'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Grid 2x2 on mobile / 4 columns on desktop Pastel Category Cards */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Kategori Materi
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Pilih fokus belajarmu
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {/* Kosakata */}
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'vocab' })}
            className="text-left rounded-2xl p-3.5 bg-[#F3E8FF] dark:bg-purple-950/45 border border-purple-200/70 dark:border-purple-800/60 shadow-2xs hover:brightness-[0.98] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-jp w-10 h-10 rounded-xl bg-[#9333EA] text-white text-lg font-bold flex items-center justify-center shadow-xs">
                語
              </span>
              <ChevronRight className="w-4 h-4 text-purple-600 dark:text-purple-300" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Kosakata
            </p>
            <p className="text-xs font-medium text-purple-800/80 dark:text-purple-200/80 mt-0.5">
              {dataPool.vocab.length} kata tersedia
            </p>
          </button>

          {/* Minna 1 & 2 */}
          <button
            type="button"
            onClick={() => onNavigateTab('path')}
            className="text-left rounded-2xl p-3.5 bg-[#E0F7FA] dark:bg-cyan-950/45 border border-cyan-200/70 dark:border-cyan-800/60 shadow-2xs hover:brightness-[0.98] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-jp w-10 h-10 rounded-xl bg-[#0284C7] text-white text-lg font-bold flex items-center justify-center shadow-xs">
                本
              </span>
              <ChevronRight className="w-4 h-4 text-sky-700 dark:text-cyan-300" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Minna 1 &amp; 2
            </p>
            <p className="text-xs font-medium text-sky-900/80 dark:text-cyan-200/80 mt-0.5">
              50 bab • {readyChapters.length} bab siap
            </p>
          </button>

          {/* Kanji */}
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'kanji' })}
            className="text-left rounded-2xl p-3.5 bg-[#FCE7F3] dark:bg-rose-950/45 border border-rose-200/70 dark:border-rose-800/60 shadow-2xs hover:brightness-[0.98] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-jp w-10 h-10 rounded-xl bg-[#E11D48] text-white text-lg font-bold flex items-center justify-center shadow-xs">
                字
              </span>
              <ChevronRight className="w-4 h-4 text-rose-600 dark:text-rose-300" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Kanji
            </p>
            <p className="text-xs font-medium text-rose-900/80 dark:text-rose-200/80 mt-0.5">
              {dataPool.kanji.length} kanji N5–N3
            </p>
          </button>

          {/* Bunpou */}
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'bunpo' })}
            className="text-left rounded-2xl p-3.5 bg-[#DCFCE7] dark:bg-emerald-950/45 border border-emerald-200/70 dark:border-emerald-800/60 shadow-2xs hover:brightness-[0.98] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-jp w-10 h-10 rounded-xl bg-[#16A34A] text-white text-lg font-bold flex items-center justify-center shadow-xs">
                文
              </span>
              <ChevronRight className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Bunpou
            </p>
            <p className="text-xs font-medium text-emerald-900/80 dark:text-emerald-200/80 mt-0.5">
              {dataPool.bunpo.length} pola kalimat
            </p>
          </button>
        </div>
      </section>

      {/* All Session / Sesi Latihan */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            All Session / Sesi Latihan
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Praktik langsung
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Choukai */}
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'choukai' })}
            className="w-full text-left bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 md:p-4 flex md:flex-col items-center md:items-stretch gap-3.5 md:gap-3 h-full shadow-2xs hover:border-teal-300 dark:hover:border-teal-600 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6] flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <span className="hidden md:inline-flex text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[#00897B] dark:text-[#00BFA6] shrink-0">
                {progress.completedChoukaiIds.length}/{SESSIONS_DATA.choukai.length}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  <span className="font-jp">聴解</span> - Choukai
                </h3>
                <span className="md:hidden text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[#00897B] dark:text-[#00BFA6] shrink-0">
                  {progress.completedChoukaiIds.length}/{SESSIONS_DATA.choukai.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 md:mt-1 line-clamp-1 md:line-clamp-2">
                Latihan dengar kalimat bahasa Jepang via suara ja-JP
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 md:hidden" />
          </button>

          {/* Dokkai */}
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'dokkai' })}
            className="w-full text-left bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 md:p-4 flex md:flex-col items-center md:items-stretch gap-3.5 md:gap-3 h-full shadow-2xs hover:border-sky-300 dark:hover:border-sky-600 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <BookOpenText className="w-5 h-5" />
              </div>
              <span className="hidden md:inline-flex text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 shrink-0">
                {progress.completedDokkaiIds.length}/{SESSIONS_DATA.dokkai.length}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  <span className="font-jp">読解</span> - Dokkai
                </h3>
                <span className="md:hidden text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 shrink-0">
                  {progress.completedDokkaiIds.length}/{SESSIONS_DATA.dokkai.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 md:mt-1 line-clamp-1 md:line-clamp-2">
                Bacaan pendek per bab dengan saklar furigana &amp; arti
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 md:hidden" />
          </button>

          {/* Review Hari Ini */}
          <button
            type="button"
            onClick={() => onOpenSubView({ type: 'review' })}
            className="w-full text-left bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 md:p-4 flex md:flex-col items-center md:items-stretch gap-3.5 md:gap-3 h-full shadow-2xs hover:border-amber-300 dark:hover:border-amber-600 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <span className="hidden md:inline-flex text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shrink-0">
                {srsSummary.todayTotalCount} hari ini
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  <span className="font-jp">復習</span> - Review Hari Ini
                </h3>
                <span className="md:hidden text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shrink-0">
                  {srsSummary.todayTotalCount} hari ini
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 md:mt-1 line-clamp-1 md:line-clamp-2">
                Flashcard SRS SM-2 anti-lupa untuk materi yang sudah dipelajari
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 md:hidden" />
          </button>

          {/* Materi Sering Salah */}
          <button
            type="button"
            onClick={onStartWrongQuiz}
            className="w-full text-left bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 md:p-4 flex md:flex-col items-center md:items-stretch gap-3.5 md:gap-3 h-full shadow-2xs hover:border-rose-300 dark:hover:border-rose-600 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <span className="hidden md:inline-flex text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 shrink-0">
                {wrongItemsCount} materi
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  <span className="font-jp">弱点</span> - Materi Sering Salah
                </h3>
                <span className="md:hidden text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 shrink-0">
                  {wrongItemsCount} materi
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 md:mt-1 line-clamp-1 md:line-clamp-2">
                Latih ulang kosakata, kanji, dan bunpou yang sering terlewat
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 md:hidden" />
          </button>
        </div>
      </section>
    </div>
  );
}
