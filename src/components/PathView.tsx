import { useState } from 'react';
import { Check, ChevronRight, Lock } from 'lucide-react';
import {
  CHAPTERS,
  chapterHasData,
  getChapterContentCounts,
} from '../data/chapters';
import type {
  LearningDataPool,
  MinnaLevel,
  SubView,
  UserProgress,
} from '../types/learning';

interface PathViewProps {
  progress: UserProgress;
  dataPool: LearningDataPool;
  onOpenSubView: (view: SubView) => void;
}

export function PathView({ progress, dataPool, onOpenSubView }: PathViewProps) {
  const [selectedBook, setSelectedBook] = useState<MinnaLevel>(1);

  const bookChapters = CHAPTERS.filter((c) => c.minnaLevel === selectedBook);
  const completedInBook = bookChapters.filter((c) =>
    progress.completedChapters.includes(c.chapter),
  ).length;
  const percent = Math.round((completedInBook / bookChapters.length) * 100);

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
          Alur Belajar Minna no Nihongo
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Kurikulum terstruktur 50 bab dari dasar (N5) hingga menengah awal (N4).
        </p>
      </header>

      {/* Top Book Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-2xl max-w-md">
        <button
          type="button"
          onClick={() => setSelectedBook(1)}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            selectedBook === 1
              ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Minna 1 (Bab 1–25)
        </button>
        <button
          type="button"
          onClick={() => setSelectedBook(2)}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            selectedBook === 2
              ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Minna 2 (Bab 26–50)
        </button>
      </div>

      {/* Book Progress Card */}
      <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#00897B] dark:text-[#00BFA6]">
              {selectedBook === 1 ? 'Buku 1 • Level JLPT N5' : 'Buku 2 • Level JLPT N4'}
            </p>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {completedInBook} dari {bookChapters.length} Bab Selesai
            </h2>
          </div>
          <span className="text-sm font-extrabold text-[#00897B] dark:text-[#00BFA6]">
            {percent}%
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-linear-to-r from-[#00BFA6] to-[#00897B] transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Chapters List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {bookChapters.map((item) => {
          const hasData = chapterHasData(item.chapter, dataPool);
          const isCompleted = progress.completedChapters.includes(item.chapter);
          const counts = getChapterContentCounts(item.chapter, dataPool);

          if (!hasData) {
            return (
              <div
                key={item.chapter}
                className="h-full bg-white/65 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700/80 rounded-2xl p-3.5 flex items-center gap-3 opacity-80"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700/70 text-slate-400 dark:text-slate-500 font-bold text-xs flex items-center justify-center shrink-0">
                  {item.chapter}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Bab {item.chapter}
                    </span>
                    <span className="font-jp text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      {item.jpTheme}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 line-clamp-2 leading-snug">
                    {item.title}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700/80 text-slate-500 dark:text-slate-400 text-[11px] font-semibold shrink-0">
                  <Lock className="w-3 h-3" />
                  Segera diisi
                </span>
              </div>
            );
          }

          return (
            <button
              key={item.chapter}
              type="button"
              onClick={() =>
                onOpenSubView({ type: 'chapter', chapter: item.chapter })
              }
              className={`w-full h-full text-left bg-white dark:bg-slate-800/90 border rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs hover:border-teal-300 dark:hover:border-teal-600 active:scale-[0.99] transition-all ${
                isCompleted
                  ? 'border-emerald-300 dark:border-emerald-700/70'
                  : 'border-[#E2E8F0] dark:border-slate-700/80'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl font-extrabold text-sm flex items-center justify-center shrink-0 shadow-2xs ${
                  isCompleted
                    ? 'bg-emerald-500 text-white'
                    : 'bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white'
                }`}
              >
                {isCompleted ? <Check className="w-5 h-5" /> : item.chapter}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#00897B] dark:text-[#00BFA6]">
                    Bab {item.chapter}
                  </span>
                  <span className="font-jp text-[11px] text-slate-400 dark:text-slate-400">
                    {item.jpTheme}
                  </span>
                  {isCompleted && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300">
                      Selesai
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug mt-0.5">
                  {item.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {counts.vocab} Kotoba • {counts.bunpo} Bunpou • {counts.kanji} Kanji
                </p>
              </div>

              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
