import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Calendar,
  Clock,
  Flame,
  Layers,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import {
  addDays,
  getLeechSrsItems,
  getReviewForecast7Days,
  getSrsStageDistribution,
  getSuspendedSrsItems,
  makeSrsKey,
  resolveFlashcardItem,
} from '../services/srsService';
import type {
  ActivityCategory,
  DailyActivityRecord,
  LearningDataPool,
  SrsItemType,
  SrsStoreMap,
  UserProgress,
} from '../types/learning';
import {
  formatDateWithDayId,
  formatStudyDurationId,
  getDaysBetweenDates,
  getLocalDateString,
} from '../utils/storage';
import { SenaMascot } from './SenaMascot';

interface StatsViewProps {
  progress: UserProgress;
  srsMap: SrsStoreMap;
  dataPool: LearningDataPool;
  onBack: () => void;
  onStartLeechReview: () => void;
  onSuspendSrsCard: (itemId: string, itemType: SrsItemType) => void;
  onUnsuspendSrsCard: (itemId: string, itemType: SrsItemType) => void;
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ags',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const CATEGORY_META: {
  id: ActivityCategory;
  label: string;
  kanjiIcon: string;
  badgeBg: string;
}[] = [
  {
    id: 'vocab',
    label: 'Kosakata',
    kanjiIcon: '語',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300',
  },
  {
    id: 'kanji',
    label: 'Kanji',
    kanjiIcon: '字',
    badgeBg: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'bunpo',
    label: 'Bunpou',
    kanjiIcon: '文',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'kana',
    label: 'Kana',
    kanjiIcon: 'あ',
    badgeBg: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'conjugation',
    label: 'Konjugasi',
    kanjiIcon: '変',
    badgeBg: 'bg-teal-100 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]',
  },
  {
    id: 'numbers',
    label: 'Angka & Waktu',
    kanjiIcon: '数',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
  },
];

interface CalendarCell {
  date: string;
  isFuture: boolean;
  activityCount: number;
  studyMinutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

function getHeatmapLevel(
  activityCount: number,
  studyMinutes: number,
): 0 | 1 | 2 | 3 | 4 {
  if (activityCount <= 0 && studyMinutes <= 0) return 0;
  if (activityCount <= 5) return 1;
  if (activityCount <= 15) return 2;
  if (activityCount <= 30) return 3;
  return 4;
}

const HEATMAP_CELL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/70',
  1: 'bg-[#CCFBF1] dark:bg-teal-950 border border-teal-200 dark:border-teal-800/80',
  2: 'bg-[#5EEAD4] dark:bg-teal-700 border border-teal-300/80 dark:border-teal-600',
  3: 'bg-[#14B8A6] dark:bg-teal-500 border border-teal-500/50 dark:border-teal-400',
  4: 'bg-[#0F766E] dark:bg-[#00BFA6] border border-teal-800/40 dark:border-teal-300',
};

function computeWindowCategoryAccuracy(
  dailyActivity: Record<string, DailyActivityRecord>,
  category: ActivityCategory,
  today: string,
  daysWindow: number,
): { correct: number; total: number; percent: number | null } {
  let correct = 0;
  let total = 0;

  for (const record of Object.values(dailyActivity)) {
    const daysAgo = getDaysBetweenDates(record.date, today);
    if (daysAgo === null || daysAgo < 0 || daysAgo >= daysWindow) continue;
    const stat = record.categories[category];
    if (!stat) continue;
    correct += stat.correct;
    total += stat.total;
  }

  return {
    correct,
    total,
    percent: total > 0 ? Math.round((correct / total) * 100) : null,
  };
}

export function StatsView({
  progress,
  srsMap,
  dataPool,
  onBack,
  onStartLeechReview,
  onSuspendSrsCard,
  onUnsuspendSrsCard,
}: StatsViewProps) {
  const today = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const summary = useMemo(() => {
    let totalStudyMinutes = 0;
    let totalCardsReviewed = 0;
    let totalQuizAnswered = 0;
    let activeDaysCount = 0;

    for (const rec of Object.values(progress.dailyActivity)) {
      totalStudyMinutes += rec.studyMinutes;
      totalCardsReviewed += rec.cardsReviewed;
      totalQuizAnswered += rec.quizAnswered;
      if (
        rec.cardsReviewed > 0 ||
        rec.quizAnswered > 0 ||
        rec.studyMinutes > 0
      ) {
        activeDaysCount++;
      }
    }

    const todayRec = progress.dailyActivity[today];
    return {
      totalStudyMinutes,
      todayStudyMinutes: todayRec?.studyMinutes ?? 0,
      totalCardsReviewed,
      totalQuizAnswered,
      activeDaysCount,
      longestStreak: Math.max(progress.longestStreak, progress.streak),
    };
  }, [progress.dailyActivity, progress.longestStreak, progress.streak, today]);

  const calendarData = useMemo(() => {
    const [y, m, d] = today.split('-').map(Number);
    const todayDt = new Date(y, (m || 1) - 1, d || 1);
    const mondayOffset = (todayDt.getDay() + 6) % 7;
    const currentWeekMonday = addDays(today, -mondayOffset);
    const startMonday = addDays(currentWeekMonday, -(11 * 7));

    const weeks: CalendarCell[][] = [];
    const monthLabels: string[] = Array(12).fill('');
    let lastLabeledCol = -3;

    for (let w = 0; w < 12; w++) {
      const col: CalendarCell[] = [];
      let firstOfMonthInWeek: number | null = null;

      for (let r = 0; r < 7; r++) {
        const cellDate = addDays(startMonday, w * 7 + r);
        const isFuture = cellDate > today;
        const rec = progress.dailyActivity[cellDate];
        const activityCount = rec ? rec.cardsReviewed + rec.quizAnswered : 0;
        const studyMinutes = rec?.studyMinutes ?? 0;

        const [, cm, cd] = cellDate.split('-').map(Number);
        if (cd === 1 && !isFuture) {
          firstOfMonthInWeek = cm;
        }

        col.push({
          date: cellDate,
          isFuture,
          activityCount,
          studyMinutes,
          level: isFuture ? 0 : getHeatmapLevel(activityCount, studyMinutes),
        });
      }

      if (firstOfMonthInWeek !== null && w - lastLabeledCol >= 2) {
        monthLabels[w] = MONTH_SHORT_ID[firstOfMonthInWeek - 1] ?? '';
        lastLabeledCol = w;
      } else if (w === 0) {
        const [, sm] = col[0].date.split('-').map(Number);
        monthLabels[w] = MONTH_SHORT_ID[sm - 1] ?? '';
        lastLabeledCol = 0;
      }

      weeks.push(col);
    }

    return { weeks, monthLabels };
  }, [progress.dailyActivity, today]);

  const selectedRecord = progress.dailyActivity[selectedDate];
  const selectedActivityTotal = selectedRecord
    ? selectedRecord.cardsReviewed + selectedRecord.quizAnswered
    : 0;
  const selectedQuizAcc =
    selectedRecord && selectedRecord.quizAnswered > 0
      ? Math.round(
          (selectedRecord.quizCorrect / selectedRecord.quizAnswered) * 100,
        )
      : null;

  const categoryAccuracy = useMemo(
    () =>
      CATEGORY_META.map((cat) => ({
        ...cat,
        week: computeWindowCategoryAccuracy(
          progress.dailyActivity,
          cat.id,
          today,
          7,
        ),
        month: computeWindowCategoryAccuracy(
          progress.dailyActivity,
          cat.id,
          today,
          30,
        ),
      })),
    [progress.dailyActivity, today],
  );

  const stageDistribution = useMemo(
    () => getSrsStageDistribution(srsMap),
    [srsMap],
  );

  const forecast7Days = useMemo(
    () => getReviewForecast7Days(srsMap, today),
    [srsMap, today],
  );
  const maxForecastCount = useMemo(
    () => Math.max(1, ...forecast7Days.map((d) => d.count)),
    [forecast7Days],
  );
  const totalForecastCount = useMemo(
    () => forecast7Days.reduce((acc, d) => acc + d.count, 0),
    [forecast7Days],
  );

  const leechEntries = useMemo(
    () =>
      getLeechSrsItems(srsMap).map((srs) => ({
        srs,
        card: resolveFlashcardItem(srs.itemId, srs.itemType, dataPool, false),
      })),
    [dataPool, srsMap],
  );

  const suspendedEntries = useMemo(
    () =>
      getSuspendedSrsItems(srsMap).map((srs) => ({
        srs,
        card: resolveFlashcardItem(srs.itemId, srs.itemType, dataPool, false),
      })),
    [dataPool, srsMap],
  );

  const stageItems = [
    {
      label: 'Baru',
      sub: 'Belum dinilai',
      count: stageDistribution.newCount,
      barColor: 'bg-sky-500',
      pillClass:
        'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800/70 text-sky-700 dark:text-sky-300',
      dotColor: 'bg-sky-500',
    },
    {
      label: 'Belajar',
      sub: '< 7 hari',
      count: stageDistribution.learningCount,
      barColor: 'bg-amber-500',
      pillClass:
        'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300',
      dotColor: 'bg-amber-500',
    },
    {
      label: 'Berkembang',
      sub: '7–20 hari',
      count: stageDistribution.growingCount,
      barColor: 'bg-[#00BFA6]',
      pillClass:
        'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800/70 text-[#00897B] dark:text-[#00BFA6]',
      dotColor: 'bg-[#00BFA6]',
    },
    {
      label: 'Mantap',
      sub: '≥ 21 hari',
      count: stageDistribution.matureCount,
      barColor: 'bg-emerald-500',
      pillClass:
        'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300',
      dotColor: 'bg-emerald-500',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Sticky Header */}
      <header className="-mx-4 md:mx-0 -mt-4 md:mt-0 sticky top-0 md:top-3 z-30 bg-[#F8FAFC]/95 dark:bg-slate-900/95 backdrop-blur-md border-b md:border border-[#E2E8F0] dark:border-slate-800 md:rounded-2xl md:shadow-xs px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            Statistik Belajar
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Aktivitas, akurasi, tahap SRS &amp; kartu bandel
          </p>
        </div>

        <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6] flex items-center justify-center shrink-0">
          <BarChart3 className="w-5 h-5" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto space-y-5">
        {/* 1. Ringkasan Utama */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#00897B] dark:text-[#00BFA6]">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Waktu Belajar
              </span>
            </div>
            <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {formatStudyDurationId(summary.totalStudyMinutes)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Hari ini: {formatStudyDurationId(summary.todayStudyMinutes)}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-orange-500">
              <Flame className="w-4 h-4 fill-orange-500 shrink-0" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Streak Terpanjang
              </span>
            </div>
            <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {summary.longestStreak} Hari
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Saat ini: {progress.streak} hari • {summary.activeDaysCount} hari aktif
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-sky-500">
              <Activity className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Total Aktivitas
              </span>
            </div>
            <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {summary.totalCardsReviewed + summary.totalQuizAnswered}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {summary.totalCardsReviewed} kartu • {summary.totalQuizAnswered} kuis
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 shadow-2xs">
            <div className="flex items-center gap-1.5 text-rose-500">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Kartu Bandel
              </span>
            </div>
            <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {leechEntries.length} Kartu
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {suspendedEntries.length > 0
                ? `${suspendedEntries.length} kartu ditunda`
                : leechEntries.length > 0
                  ? 'Perlu latihan khusus'
                  : 'Terpantau aman'}
            </p>
          </div>
        </section>

        {/* 2. Kalender Aktivitas 12 Minggu Terakhir */}
        <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Aktivitas 12 Minggu Terakhir
              </h2>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Sedikit</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  aria-hidden="true"
                  className={`w-2.5 h-2.5 rounded-[3px] ${HEATMAP_CELL_CLASSES[lvl]}`}
                />
              ))}
              <span>Banyak</span>
            </div>
          </div>

          <div className="space-y-1.5">
            {/* Month labels row */}
            <div className="flex items-end gap-1.5">
              <span className="w-6 shrink-0" aria-hidden="true" />
              <div className="flex-1 grid grid-cols-12 gap-1 sm:gap-1.5">
                {calendarData.monthLabels.map((lbl, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 leading-none truncate"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            </div>

            {/* Heatmap Grid */}
            <div className="flex items-stretch gap-1.5">
              <div className="w-6 shrink-0 grid grid-rows-7 gap-1 sm:gap-1.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                <span className="flex items-center">Sen</span>
                <span />
                <span className="flex items-center">Rab</span>
                <span />
                <span className="flex items-center">Jum</span>
                <span />
                <span />
              </div>

              <div className="flex-1 grid grid-cols-12 gap-1 sm:gap-1.5">
                {calendarData.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-1 sm:gap-1.5">
                    {week.map((cell) => {
                      if (cell.isFuture) {
                        return (
                          <div
                            key={cell.date}
                            aria-hidden="true"
                            className="aspect-square w-full max-h-7 rounded-[4px] sm:rounded-md bg-transparent"
                          />
                        );
                      }

                      const isSelected = selectedDate === cell.date;
                      const label = `${formatDateWithDayId(cell.date)}: ${cell.activityCount} aktivitas, ${formatStudyDurationId(cell.studyMinutes)}`;

                      return (
                        <button
                          key={cell.date}
                          type="button"
                          aria-label={label}
                          title={label}
                          onClick={() => setSelectedDate(cell.date)}
                          onMouseEnter={() => setSelectedDate(cell.date)}
                          onFocus={() => setSelectedDate(cell.date)}
                          className={`aspect-square w-full max-h-7 rounded-[4px] sm:rounded-md transition-all focus:outline-none ${
                            HEATMAP_CELL_CLASSES[cell.level]
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#00897B] dark:ring-white ring-offset-1 dark:ring-offset-slate-800 scale-105'
                              : 'hover:brightness-95'
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Selected Day Detail Bar */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-700/70 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {formatDateWithDayId(selectedDate)}
              </span>
              {selectedDate === today && (
                <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/70 text-[#00897B] dark:text-[#00BFA6] text-[10px] font-bold">
                  Hari ini
                </span>
              )}
            </div>

            {selectedRecord &&
            (selectedActivityTotal > 0 || selectedRecord.studyMinutes > 0) ? (
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-[#00897B] dark:text-[#00BFA6] font-extrabold">
                  {selectedActivityTotal} aktivitas
                </span>
                <span>• {selectedRecord.cardsReviewed} kartu SRS</span>
                <span>
                  • {selectedRecord.quizAnswered} kuis
                  {selectedQuizAcc !== null ? ` (${selectedQuizAcc}%)` : ''}
                </span>
                <span>
                  • {formatStudyDurationId(selectedRecord.studyMinutes)}
                </span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Belum ada aktivitas tercatat di tanggal ini.
              </p>
            )}
          </div>
        </section>

        {/* 3. Akurasi per Kategori */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Akurasi per Kategori
            </h2>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Minggu ini (7 hari) &amp; Bulan ini (30 hari)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categoryAccuracy.map((cat) => (
              <div
                key={cat.id}
                className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-jp w-8 h-8 rounded-xl text-sm font-extrabold flex items-center justify-center shrink-0 ${cat.badgeBg}`}
                    >
                      {cat.kanjiIcon}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                      {cat.label}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {/* Minggu ini */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Minggu ini
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        {cat.week.percent !== null
                          ? `${cat.week.percent}% (${cat.week.correct}/${cat.week.total})`
                          : '— (0 soal)'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-linear-to-r from-[#00BFA6] to-[#00897B] transition-all duration-500"
                        style={{
                          width: `${cat.week.percent !== null ? Math.max(4, cat.week.percent) : 0}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Bulan ini */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Bulan ini
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                        {cat.month.percent !== null
                          ? `${cat.month.percent}% (${cat.month.correct}/${cat.month.total})`
                          : '— (0 soal)'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-500 transition-all duration-500"
                        style={{
                          width: `${cat.month.percent !== null ? Math.max(4, cat.month.percent) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Distribusi Tahap Kartu SRS & 5. Ramalan 7 Hari */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Distribusi Tahap Kartu SRS */}
          <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Distribusi Tahap Kartu SRS
                </h2>
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {stageDistribution.totalActive} aktif
              </span>
            </div>

            {/* Proportional stacked bar */}
            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-700/70 overflow-hidden flex">
              {stageDistribution.totalActive > 0 &&
                stageItems.map((st) => {
                  if (st.count <= 0) return null;
                  const pct = (st.count / stageDistribution.totalActive) * 100;
                  return (
                    <div
                      key={st.label}
                      className={`${st.barColor} h-full transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                      title={`${st.label}: ${st.count} kartu (${Math.round(pct)}%)`}
                    />
                  );
                })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {stageItems.map((st) => (
                <div
                  key={st.label}
                  className={`rounded-xl border p-2.5 space-y-0.5 ${st.pillClass}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold">
                      <span
                        className={`w-2 h-2 rounded-full ${st.dotColor} shrink-0`}
                      />
                      {st.label}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums">
                      {st.count}
                    </span>
                  </div>
                  <p className="text-[10px] opacity-80">{st.sub}</p>
                </div>
              ))}
            </div>

            {stageDistribution.suspendedCount > 0 && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                + {stageDistribution.suspendedCount} kartu ditunda dari antrean
                harian.
              </p>
            )}
          </section>

          {/* Ramalan Beban Review 7 Hari ke Depan */}
          <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3.5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Ramalan Review 7 Hari ke Depan
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]">
                {totalForecastCount} jadwal
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end pt-2">
              {forecast7Days.map((day) => {
                const heightPct =
                  day.count > 0
                    ? Math.max(12, Math.round((day.count / maxForecastCount) * 100))
                    : 5;
                const isToday = day.dayOffset === 0;

                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1.5 min-w-0"
                  >
                    <span
                      className={`text-[11px] font-extrabold tabular-nums ${
                        day.count > 0
                          ? isToday
                            ? 'text-[#00897B] dark:text-[#00BFA6]'
                            : 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {day.count}
                    </span>

                    <div className="w-full h-28 flex items-end justify-center px-0.5">
                      <div
                        className={`w-full max-w-[30px] rounded-t-lg transition-all duration-500 ${
                          day.count === 0
                            ? 'bg-slate-100 dark:bg-slate-700/50'
                            : isToday
                              ? 'bg-linear-to-t from-[#00897B] to-[#00BFA6] shadow-2xs'
                              : 'bg-[#00BFA6]/75 dark:bg-teal-600/85'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${day.shortLabel} (${day.dateLabel}): ${day.count} kartu`}
                      />
                    </div>

                    <div className="text-center leading-tight min-w-0 w-full">
                      <p
                        className={`text-[10px] font-bold truncate ${
                          isToday
                            ? 'text-[#00897B] dark:text-[#00BFA6]'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {day.shortLabel}
                      </p>
                      <p className="text-[9px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {day.dateLabel}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {stageDistribution.newCount > 0
                ? `Belum termasuk ${stageDistribution.newCount} kartu baru yang menunggu kuota harian.`
                : 'Menampilkan jadwal jatuh tempo kartu aktif dalam 7 hari ke depan.'}
            </p>
          </section>
        </div>

        {/* 6. Daftar Kartu Bandel (Leech) */}
        <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3.5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {leechEntries.length > 0 && <SenaMascot pose="marah" size="sm" />}
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {leechEntries.length === 0 && (
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Kartu Bandel (Leech)
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold">
                    {leechEntries.length} kartu
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kartu dengan salah ≥ 4 kali yang butuh perhatian &amp; bantuan ekstra.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={leechEntries.length === 0}
              onClick={onStartLeechReview}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-xs hover:brightness-105 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-all shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Latihan Kartu Bandel ({leechEntries.length})</span>
            </button>
          </div>

          {leechEntries.length === 0 ? (
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 p-4 flex items-center gap-3 text-emerald-800 dark:text-emerald-200">
              <SenaMascot pose="kagum" size="sm" />
              <p className="text-xs font-semibold">
                Hebat! Tidak ada kartu bandel saat ini. Terus jaga konsistensi reviewmu!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {leechEntries.map(({ srs, card }) => {
                const key = makeSrsKey(srs.itemType, srs.itemId);
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-700/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-jp text-base font-extrabold text-slate-900 dark:text-slate-100">
                          {card?.front ?? srs.itemId}
                        </span>
                        {card?.furigana && (
                          <span className="font-jp text-xs font-semibold text-[#00897B] dark:text-[#00BFA6]">
                            {card.furigana}
                          </span>
                        )}
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                          Salah {srs.wrongCount}×
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {card?.meaning ?? 'Materi tidak ditemukan'}
                      </p>
                      {card?.badge && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {card.badge}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSuspendSrsCard(srs.itemId, srs.itemType)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-amber-300 dark:hover:border-amber-700 inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-95 transition-all"
                    >
                      <PauseCircle className="w-4 h-4 text-amber-500" />
                      <span>Tunda</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 7. Kartu Ditunda (Suspended) */}
        {suspendedEntries.length > 0 && (
          <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PauseCircle className="w-4 h-4 text-amber-500" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Kartu Ditunda ({suspendedEntries.length})
                </h2>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Dikecualikan dari antrean harian
              </span>
            </div>

            <div className="space-y-2.5">
              {suspendedEntries.map(({ srs, card }) => {
                const key = makeSrsKey(srs.itemType, srs.itemId);
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-700/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-jp text-base font-extrabold text-slate-900 dark:text-slate-100">
                          {card?.front ?? srs.itemId}
                        </span>
                        {card?.furigana && (
                          <span className="font-jp text-xs font-semibold text-[#00897B] dark:text-[#00BFA6]">
                            {card.furigana}
                          </span>
                        )}
                        {srs.wrongCount > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            Salah {srs.wrongCount}×
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {card?.meaning ?? 'Materi tidak ditemukan'}
                      </p>
                      {card?.badge && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {card.badge}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUnsuspendSrsCard(srs.itemId, srs.itemType)
                      }
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs font-bold text-[#00897B] dark:text-[#00BFA6] hover:brightness-95 inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-95 transition-all"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>Aktifkan Kembali</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
