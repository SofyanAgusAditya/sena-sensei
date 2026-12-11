import {
  AlertTriangle,
  ArrowRight,
  BookOpenText,
  ChevronRight,
  Flame,
  Headphones,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  CHAPTERS,
  SESSIONS_DATA,
  chapterHasData,
} from '../data/chapters';
import { getDueCount, getWrongCount } from '../services/srsService';
import type {
  LearningDataPool,
  SrsStoreMap,
  SubView,
  TabId,
  UserProgress,
} from '../types/learning';
import { JapanFlag } from './JapanFlag';

interface HomeViewProps {
  progress: UserProgress;
  srsMap: SrsStoreMap;
  dataPool: LearningDataPool;
  onNavigateTab: (tab: TabId) => void;
  onOpenSubView: (view: SubView) => void;
  onStartWrongQuiz: () => void;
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
}: HomeViewProps) {
  const { greeting, sub } = getDynamicGreeting();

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
  const dueReviewCount = getDueCount(srsMap);
  const wrongItemsCount = getWrongCount(srsMap);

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

        {/* XP / Streak Yellow Badge */}
        <button
          type="button"
          onClick={() => onNavigateTab('profile')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 shadow-2xs shrink-0 active:scale-95 transition-transform"
          title="Total XP belajar kamu"
        >
          <Zap className="w-4 h-4 fill-amber-500 text-amber-500" />
          <span className="text-xs font-extrabold tracking-tight">
            {progress.xp} XP
          </span>
        </button>
      </header>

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
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-50">
                <Sparkles className="w-3.5 h-3.5" />
                Target Harian Aktif
              </span>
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
            {/* Minna 1 Progress */}
            <div className="bg-black/15 rounded-2xl p-3 space-y-2">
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

            <div className="grid grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenSubView({ type: 'chapter', chapter: nextChapter })
                }
                className="col-span-3 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white text-[#00897B] font-bold text-xs shadow-xs hover:bg-teal-50 active:scale-[0.98] transition-all"
              >
                <span>Lanjut Bab {nextChapter}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenSubView({ type: 'review' })}
                className="col-span-2 flex items-center justify-center gap-1 py-2.5 px-2.5 rounded-xl bg-white/20 hover:bg-white/25 text-white font-bold text-xs border border-white/25 active:scale-[0.98] transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Review ({dueReviewCount})</span>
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
                {dueReviewCount} jatuh tempo
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  <span className="font-jp">復習</span> - Review Hari Ini
                </h3>
                <span className="md:hidden text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shrink-0">
                  {dueReviewCount} jatuh tempo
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
