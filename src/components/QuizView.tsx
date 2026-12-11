import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  Flame,
  Info,
  Lightbulb,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHAPTERS, chapterHasData } from '../data/chapters';
import { getDueCount, getWrongCount } from '../services/srsService';
import type {
  KanjiLevel,
  LearningDataPool,
  QuizCategory,
  QuizSourceMode,
  SrsItemType,
  SrsStoreMap,
  UserProgress,
} from '../types/learning';
import {
  MAX_QUIZ_QUESTION_COUNT,
  MIN_QUIZ_QUESTION_COUNT,
  buildQuestionForItem,
  generateQuizQuestions,
  getAvailableQuestionPoolSize,
  type QuizQuestion,
} from '../utils/quizGenerator';
import { SpeakButton } from './SpeakButton';

interface QuizViewProps {
  progress: UserProgress;
  srsMap: SrsStoreMap;
  dataPool: LearningDataPool;
  initialSourceMode?: QuizSourceMode;
  onRecordQuizOutcome: (
    itemId: string,
    itemType: SrsItemType,
    isCorrect: boolean,
    xpEarned: number,
  ) => void;
  onOpenReview: () => void;
  onQuizPlayingChange: (playing: boolean) => void;
}

type QuizPhase = 'setup' | 'playing' | 'summary';

interface QuizAnswerRecord {
  question: QuizQuestion;
  chosenOptionId: string;
  chosenLabel: string;
  isCorrect: boolean;
}

const CATEGORY_OPTIONS: { id: QuizCategory; label: string }[] = [
  { id: 'mixed', label: 'Campuran' },
  { id: 'vocab_main', label: 'Kosakata Utama' },
  { id: 'vocab_reference', label: 'Kata Referensi' },
  { id: 'kanji', label: 'Kanji' },
  { id: 'bunpo', label: 'Bunpou' },
];

const QUESTION_COUNTS = [10, 20, 30, 50] as const;

export function QuizView({
  progress,
  srsMap,
  dataPool,
  initialSourceMode = 'chapters',
  onRecordQuizOutcome,
  onOpenReview,
  onQuizPlayingChange,
}: QuizViewProps) {
  const readyChapters = useMemo(
    () => CHAPTERS.filter((c) => chapterHasData(c.chapter, dataPool)),
    [dataPool],
  );

  // Setup state
  const [phase, setPhase] = useState<QuizPhase>('setup');
  const [sourceMode, setSourceMode] =
    useState<QuizSourceMode>(initialSourceMode);
  const [selectedChapters, setSelectedChapters] = useState<number[]>(() =>
    readyChapters.map((c) => c.chapter),
  );
  const [selectedCategory, setSelectedCategory] =
    useState<QuizCategory>('mixed');
  const [kanjiLevelFilter, setKanjiLevelFilter] = useState<'ALL' | KanjiLevel>(
    'ALL',
  );
  const [countMode, setCountMode] = useState<'preset' | 'custom'>('preset');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [customCountInput, setCustomCountInput] = useState<string>('25');
  const [hardMode, setHardMode] = useState<boolean>(false);

  // Active quiz state
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [records, setRecords] = useState<QuizAnswerRecord[]>([]);

  useEffect(() => {
    setSourceMode(initialSourceMode);
  }, [initialSourceMode]);

  useEffect(() => {
    onQuizPlayingChange(phase === 'playing');
    return () => onQuizPlayingChange(false);
  }, [phase, onQuizPlayingChange]);

  const dueCount = getDueCount(srsMap);
  const wrongCount = getWrongCount(srsMap);

  const availablePoolSize = useMemo(
    () =>
      getAvailableQuestionPoolSize(
        sourceMode,
        selectedChapters,
        selectedCategory,
        srsMap,
        dataPool,
        kanjiLevelFilter,
      ),
    [
      dataPool,
      kanjiLevelFilter,
      selectedCategory,
      selectedChapters,
      sourceMode,
      srsMap,
    ],
  );

  const parsedCustomCount = /^\d+$/.test(customCountInput.trim())
    ? Number.parseInt(customCountInput.trim(), 10)
    : null;
  const isCustomCountValid =
    parsedCustomCount !== null &&
    parsedCustomCount >= MIN_QUIZ_QUESTION_COUNT &&
    parsedCustomCount <= MAX_QUIZ_QUESTION_COUNT;
  const requestedCount =
    countMode === 'preset'
      ? questionCount
      : isCustomCountValid
        ? parsedCustomCount
        : null;
  const effectiveQuestionCount =
    requestedCount !== null && availablePoolSize > 0
      ? Math.min(requestedCount, availablePoolSize)
      : 0;
  const exceedsAvailable =
    requestedCount !== null &&
    availablePoolSize > 0 &&
    requestedCount > availablePoolSize;
  const customCountError =
    countMode === 'custom' && !isCustomCountValid
      ? `Masukkan angka antara ${MIN_QUIZ_QUESTION_COUNT} sampai ${MAX_QUIZ_QUESTION_COUNT}.`
      : null;

  const toggleChapter = (chapter: number) => {
    setSelectedChapters((prev) =>
      prev.includes(chapter)
        ? prev.filter((c) => c !== chapter)
        : [...prev, chapter].sort((a, b) => a - b),
    );
  };

  const startNewQuiz = (customQuestions?: QuizQuestion[]) => {
    if (!customQuestions && effectiveQuestionCount <= 0) return;

    const generated =
      customQuestions ??
      generateQuizQuestions({
        sourceMode,
        chapters: selectedChapters,
        category: selectedCategory,
        count: effectiveQuestionCount,
        srsMap,
        pool: dataPool,
        kanjiLevelFilter,
      });

    if (generated.length === 0) return;

    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setChecked(false);
    setShowHint(false);
    setCombo(0);
    setBestCombo(0);
    setSessionXp(0);
    setRecords([]);
    setPhase('playing');
  };

  const currentQuestion = questions[currentIndex];

  const handleCheckOrNext = () => {
    if (!currentQuestion || !selectedOptionId) return;

    if (!checked) {
      const isCorrect = selectedOptionId === currentQuestion.correctOptionId;
      const nextCombo = isCorrect ? combo + 1 : 0;
      const earnedXp = isCorrect ? 10 + (nextCombo >= 3 ? 5 : 0) : 0;

      setCombo(nextCombo);
      setBestCombo((prev) => Math.max(prev, nextCombo));
      setSessionXp((prev) => prev + earnedXp);
      setChecked(true);

      const chosenOpt = currentQuestion.options.find(
        (o) => o.id === selectedOptionId,
      );
      setRecords((prev) => [
        ...prev,
        {
          question: currentQuestion,
          chosenOptionId: selectedOptionId,
          chosenLabel: chosenOpt?.mainText ?? '',
          isCorrect,
        },
      ]);

      onRecordQuizOutcome(
        currentQuestion.itemId,
        currentQuestion.itemType,
        isCorrect,
        earnedXp,
      );
      return;
    }

    // Move to next question or summary
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedOptionId(null);
      setChecked(false);
      setShowHint(false);
    } else {
      setPhase('summary');
    }
  };

  // =========================================================================
  // PHASE 1: PENGATURAN QUIZ (SETUP)
  // =========================================================================
  if (phase === 'setup') {
    const canStart =
      availablePoolSize > 0 &&
      effectiveQuestionCount > 0 &&
      (sourceMode === 'wrong' ||
        selectedCategory === 'kanji' ||
        selectedChapters.length > 0);

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
              Quiz Interaktif
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih bab, kategori, dan mode latihanmu.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 shrink-0">
            <Zap className="w-4 h-4 fill-amber-500 text-amber-500" />
            <span className="text-xs font-extrabold">{progress.xp} XP</span>
          </span>
        </header>

        {/* Quick link to SRS Flashcard Review */}
        <button
          type="button"
          onClick={onOpenReview}
          className="w-full text-left rounded-2xl bg-linear-to-r from-[#00BFA6] to-[#00897B] p-3.5 text-white flex items-center justify-between gap-3 shadow-xs active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold">
                Flashcard Review SRS (復習)
              </p>
              <p className="text-[11px] text-teal-50 truncate">
                {dueCount > 0
                  ? `${dueCount} kartu jatuh tempo hari ini`
                  : 'Mode latihan bebas tersedia'}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white text-[#00897B] text-[11px] font-extrabold shrink-0">
            Buka
          </span>
        </button>

        {/* Source Mode Switch */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sumber Soal
          </h2>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-2xl">
            <button
              type="button"
              onClick={() => setSourceMode('chapters')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                sourceMode === 'chapters'
                  ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Bab &amp; Kategori
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('wrong')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                sourceMode === 'wrong'
                  ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>Materi Sering Salah</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  sourceMode === 'wrong'
                    ? 'bg-white/25 text-white'
                    : 'bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-300'
                }`}
              >
                {wrongCount}
              </span>
            </button>
          </div>
        </section>

        {sourceMode === 'chapters' ? (
          <>
            {/* Multi-Select Chapters */}
            <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Pilih Bab Minna
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedChapters(
                      selectedChapters.length === readyChapters.length
                        ? []
                        : readyChapters.map((c) => c.chapter),
                    )
                  }
                  className="text-xs font-bold text-[#00897B] dark:text-[#00BFA6]"
                >
                  {selectedChapters.length === readyChapters.length
                    ? 'Hapus Semua'
                    : 'Pilih Semua'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {readyChapters.map((ch) => {
                  const active = selectedChapters.includes(ch.chapter);
                  return (
                    <button
                      key={ch.chapter}
                      type="button"
                      onClick={() => toggleChapter(ch.chapter)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                        active
                          ? 'bg-[#E6F9F6] dark:bg-teal-950/60 border-[#00A896] text-[#00897B] dark:text-[#00BFA6]'
                          : 'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Bab {ch.chapter}: {ch.title.split('&')[0].trim()}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Category Selector */}
            <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Kategori Materi
              </h2>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_OPTIONS.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                        active
                          ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {selectedCategory === 'kanji' && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-700/80 space-y-2">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Level Kanji JLPT ({dataPool.kanji.length} total)
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'ALL', label: 'Semua' },
                        { id: 'N5', label: 'N5' },
                        { id: 'N4', label: 'N4' },
                        { id: 'N3', label: 'N3' },
                      ] as const
                    ).map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setKanjiLevelFilter(lvl.id)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          kanjiLevelFilter === lvl.id
                            ? 'bg-[#FCE7F3] dark:bg-rose-950/60 border-rose-400 text-[#E11D48] dark:text-rose-300'
                            : 'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        ) : (
          <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-2 shadow-2xs">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4" />
              <h2 className="text-sm font-bold">Mode Materi Sering Salah</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {wrongCount > 0
                ? `Tersedia ${wrongCount} materi yang pernah salah di Quiz atau ditandai "Lupa" pada Flashcard SRS. Jawab benar untuk menguranginya dari daftar ini.`
                : 'Belum ada materi yang tercatat salah. Coba kerjakan Quiz biasa atau Review SRS terlebih dahulu!'}
            </p>
          </section>
        )}

        {/* Question Count & Hard Mode */}
        <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-4 shadow-2xs">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Jumlah Soal
              </h2>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {availablePoolSize} soal tersedia
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {QUESTION_COUNTS.map((cnt) => {
                const active = countMode === 'preset' && questionCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      setCountMode('preset');
                      setQuestionCount(cnt);
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-extrabold border transition-all ${
                      active
                        ? 'bg-[#E6F9F6] dark:bg-teal-950/60 border-[#00A896] text-[#00897B] dark:text-[#00BFA6] shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-300 dark:hover:border-teal-700'
                    }`}
                  >
                    {cnt} Soal
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCountMode('custom')}
                aria-pressed={countMode === 'custom'}
                className={`col-span-2 sm:col-span-1 py-2.5 px-2 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition-all ${
                  countMode === 'custom'
                    ? 'bg-[#E6F9F6] dark:bg-teal-950/60 border-[#00A896] text-[#00897B] dark:text-[#00BFA6] shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-900/50 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-300 dark:hover:border-teal-700'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>Custom</span>
              </button>
            </div>

            {countMode === 'custom' && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-700/80 p-3 space-y-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <label
                    htmlFor="custom-quiz-count"
                    className="space-y-0.5 cursor-pointer"
                  >
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                      Jumlah Soal Custom
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Minimal {MIN_QUIZ_QUESTION_COUNT}, maksimal{' '}
                      {MAX_QUIZ_QUESTION_COUNT} soal
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="custom-quiz-count"
                      type="number"
                      inputMode="numeric"
                      min={MIN_QUIZ_QUESTION_COUNT}
                      max={MAX_QUIZ_QUESTION_COUNT}
                      step={1}
                      value={customCountInput}
                      onKeyDown={(e) => {
                        if (['e', 'E', '+', '-', '.'].includes(e.key)) {
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) =>
                        setCustomCountInput(
                          e.target.value.replace(/\D/g, '').slice(0, 4),
                        )
                      }
                      onBlur={() => {
                        const trimmed = customCountInput.trim();
                        if (trimmed === '') return;
                        const num = Number.parseInt(trimmed, 10);
                        if (!Number.isNaN(num)) {
                          setCustomCountInput(
                            String(
                              Math.min(
                                MAX_QUIZ_QUESTION_COUNT,
                                Math.max(MIN_QUIZ_QUESTION_COUNT, num),
                              ),
                            ),
                          );
                        }
                      }}
                      aria-invalid={Boolean(customCountError)}
                      className={`w-24 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border text-sm font-extrabold text-center tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                        customCountError
                          ? 'border-rose-400 dark:border-rose-600 focus:ring-rose-400/30'
                          : 'border-[#E2E8F0] dark:border-slate-700 focus:border-[#00A896] focus:ring-[#00BFA6]/25'
                      }`}
                    />
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Soal
                    </span>
                  </div>
                </div>
                {customCountError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {customCountError}
                  </p>
                )}
              </div>
            )}

            {exceedsAvailable && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/70 px-3 py-2 flex items-start gap-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                <Info className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Akan menggunakan semua {availablePoolSize} soal yang tersedia
                  dari filter saat ini.
                </span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-700/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
                <EyeOff className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Mode Sulit
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sembunyikan Furigana di pilihan jawaban
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hardMode}
              onClick={() => setHardMode((v) => !v)}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                hardMode ? 'bg-[#00BFA6]' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  hardMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        <button
          type="button"
          disabled={!canStart}
          onClick={() => startNewQuiz()}
          className="w-full py-3.5 px-5 rounded-2xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white font-extrabold text-sm shadow-sm hover:brightness-105 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-all"
        >
          {canStart
            ? `Mulai Quiz (${effectiveQuestionCount} Soal)`
            : customCountError
              ? 'Masukkan jumlah soal antara 1–100'
              : 'Pilih minimal 1 bab atau kategori yang tersedia'}
        </button>
      </div>
    );
  }

  // =========================================================================
  // PHASE 2: LAYAR PENGERJAAN QUIZ AKTIF (PLAYING)
  // =========================================================================
  if (phase === 'playing' && currentQuestion) {
    const progressPercent = Math.round(
      ((currentIndex + (checked ? 1 : 0)) / questions.length) * 100,
    );
    const lastRecord = checked ? records[records.length - 1] : undefined;

    return (
      <div className="max-w-2xl mx-auto pb-24 space-y-5">
        <div className="space-y-5">
          {/* Header Atas: X, Progress Bar + Combo Streak, XP Badge */}
          <header className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              aria-label="Tutup quiz"
              className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-center gap-1 text-xs font-extrabold text-[#00897B] dark:text-[#00BFA6]">
                <Flame
                  className={`w-3.5 h-3.5 ${
                    combo > 0
                      ? 'fill-amber-500 text-amber-500'
                      : 'text-slate-400'
                  }`}
                />
                <span>{combo} Combo Streak!</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-linear-to-r from-[#00BFA6] to-[#00897B] transition-all duration-300"
                  style={{ width: `${Math.max(8, progressPercent)}%` }}
                />
              </div>
            </div>

            <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 shrink-0">
              <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              <span className="text-xs font-extrabold">{progress.xp}</span>
            </div>
          </header>

          {/* Area Pertanyaan */}
          <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]">
                  {currentQuestion.chapter
                    ? `Bab ${currentQuestion.chapter} • ${currentQuestion.categoryLabel}`
                    : currentQuestion.categoryLabel}
                </span>
                {hardMode && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300">
                    Mode Sulit
                  </span>
                )}
              </div>

              {currentQuestion.audioText && (
                <SpeakButton
                  text={currentQuestion.audioText}
                  rate={progress.speechRate}
                  label="Dengar"
                />
              )}
            </div>

            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
              {currentQuestion.promptPrefix}
              <span className="text-[#00897B] dark:text-[#00BFA6] font-extrabold underline decoration-[#00BFA6]/40 underline-offset-4">
                {currentQuestion.promptHighlight}
              </span>
              {currentQuestion.promptSuffix}
            </h2>

            {showHint && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-3 py-2 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span className="font-jp leading-relaxed">
                  {currentQuestion.hint}
                </span>
              </div>
            )}
          </section>

          {/* Grid 2x2 Kartu Jawaban Besar */}
          <section className="grid grid-cols-2 gap-3 md:gap-4">
            {currentQuestion.options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const isCorrectOption = opt.id === currentQuestion.correctOptionId;

              let cardClass =
                'bg-[#F8FAFC] dark:bg-slate-800/80 border-2 border-[#E2E8F0] dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-teal-300';

              if (!checked && isSelected) {
                cardClass =
                  'bg-[#E6F9F6] dark:bg-teal-950/60 border-2 border-[#00A896] text-[#00897B] dark:text-[#00BFA6] shadow-xs';
              } else if (checked) {
                if (isCorrectOption) {
                  cardClass =
                    'bg-emerald-50 dark:bg-emerald-950/60 border-2 border-emerald-500 text-emerald-700 dark:text-emerald-300';
                } else if (isSelected) {
                  cardClass =
                    'bg-rose-50 dark:bg-rose-950/60 border-2 border-rose-400 text-rose-700 dark:text-rose-300';
                } else {
                  cardClass =
                    'bg-slate-50/70 dark:bg-slate-800/40 border-2 border-[#E2E8F0] dark:border-slate-700/60 text-slate-400 dark:text-slate-500 opacity-70';
                }
              }

              const showSub =
                Boolean(opt.subText) && (!hardMode || checked);

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={checked}
                  onClick={() => setSelectedOptionId(opt.id)}
                  className={`min-h-[116px] md:min-h-[132px] rounded-2xl p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-all active:scale-[0.98] disabled:active:scale-100 ${cardClass}`}
                >
                  <span
                    className={`font-jp font-extrabold leading-snug break-words ${
                      opt.mainText.length > 10
                        ? 'text-sm'
                        : opt.mainText.length > 5
                          ? 'text-lg'
                          : 'text-2xl'
                    }`}
                  >
                    {opt.mainText}
                  </span>
                  {showSub && (
                    <span className="font-jp text-[11px] font-medium opacity-80 leading-tight">
                      {opt.subText}
                    </span>
                  )}
                </button>
              );
            })}
          </section>

          {/* Feedback Setelah Check */}
          {checked && lastRecord && (
            <div
              className={`rounded-2xl p-3.5 border flex items-start gap-2.5 ${
                lastRecord.isCorrect
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
              }`}
            >
              {lastRecord.isCorrect ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 text-xs min-w-0">
                <p className="font-extrabold">
                  {lastRecord.isCorrect
                    ? `Benar! +${10 + (combo >= 3 ? 5 : 0)} XP`
                    : `Kurang tepat! Jawaban benar: ${currentQuestion.correctLabel}`}
                </p>
                <p className="leading-relaxed opacity-90 font-jp">
                  {currentQuestion.explanation}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Fixed Bottom Footer */}
        <footer className="fixed bottom-0 inset-x-0 md:left-64 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-slate-800">
          <div className="max-w-2xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Question {currentIndex + 1}/{questions.length}
            </span>

            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold border transition-colors ${
                showHint
                  ? 'bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-950/60 dark:border-amber-700 dark:text-amber-300'
                  : 'bg-slate-50 border-[#E2E8F0] text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              <span>Hint</span>
            </button>

            <button
              type="button"
              disabled={!selectedOptionId}
              onClick={handleCheckOrNext}
              className="px-6 py-2.5 rounded-full bg-[#00796B] hover:bg-[#00695C] text-white font-extrabold text-xs shadow-sm active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              {!checked
                ? 'Check'
                : currentIndex + 1 < questions.length
                  ? 'Lanjut'
                  : 'Selesai'}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // PHASE 3: LAYAR RINGKASAN HASIL QUIZ (SUMMARY)
  // =========================================================================
  const totalCount = records.length;
  const correctCount = records.filter((r) => r.isCorrect).length;
  const accuracy =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const wrongRecords = records.filter((r) => !r.isCorrect);

  const handleRetryWrongOnly = () => {
    const retryQuestions = wrongRecords
      .map((r) =>
        buildQuestionForItem(r.question.itemId, r.question.itemType, dataPool),
      )
      .filter((q): q is QuizQuestion => q !== null);
    startNewQuiz(retryQuestions);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <section className="rounded-[22px] bg-linear-to-br from-[#00BFA6] to-[#00897B] p-5 text-white text-center space-y-3 shadow-md">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-white/20 flex items-center justify-center">
          <Trophy className="w-7 h-7 text-amber-300" />
        </div>
        <div>
          <p className="text-xs font-semibold text-teal-50 uppercase tracking-wider">
            Ringkasan Hasil Quiz
          </p>
          <h1 className="text-2xl font-extrabold mt-0.5">
            {correctCount}/{totalCount} Benar ({accuracy}%)
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-xl bg-black/15 p-3">
            <p className="text-[11px] text-teal-50">Combo Tertinggi</p>
            <p className="text-lg font-extrabold flex items-center justify-center gap-1 mt-0.5">
              <Flame className="w-4 h-4 fill-amber-300 text-amber-300" />
              {bestCombo}x
            </p>
          </div>
          <div className="rounded-xl bg-black/15 p-3">
            <p className="text-[11px] text-teal-50">XP Didapat</p>
            <p className="text-lg font-extrabold flex items-center justify-center gap-1 mt-0.5">
              <Zap className="w-4 h-4 fill-amber-300 text-amber-300" />+
              {sessionXp} XP
            </p>
          </div>
        </div>
      </section>

      {wrongRecords.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Materi yang Perlu Diulang ({wrongRecords.length})
            </h2>
            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              Otomatis masuk SRS
            </span>
          </div>

          <div className="space-y-2.5">
            {wrongRecords.map((rec, idx) => (
              <div
                key={`${rec.question.id}-${idx}`}
                className="bg-white dark:bg-slate-800/90 border border-rose-200/80 dark:border-rose-800/60 rounded-2xl p-3.5 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {rec.question.promptHighlight}
                    </p>
                    <p className="font-jp text-base font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
                      Jawaban benar: {rec.question.correctLabel}
                      {rec.question.correctReading &&
                      rec.question.correctReading !== rec.question.correctLabel
                        ? ` (${rec.question.correctReading})`
                        : ''}
                    </p>
                    <p className="font-jp text-[11px] text-rose-600 dark:text-rose-400">
                      Pilihanmu: {rec.chosenLabel}
                    </p>
                  </div>
                  {rec.question.audioText && (
                    <SpeakButton
                      text={rec.question.audioText}
                      rate={progress.speechRate}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 flex items-center gap-3 text-emerald-800 dark:text-emerald-200">
          <Sparkles className="w-5 h-5 shrink-0" />
          <p className="text-xs font-bold">
            Sempurna! Semua soal pada sesi ini berhasil kamu jawab dengan benar.
          </p>
        </div>
      )}

      <div className="space-y-2.5">
        {wrongRecords.length > 0 && (
          <button
            type="button"
            onClick={handleRetryWrongOnly}
            className="w-full py-3.5 px-4 rounded-2xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Ulangi yang Salah Saja ({wrongRecords.length} Soal)</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="py-3 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs"
          >
            Pengaturan Quiz
          </button>
          <button
            type="button"
            onClick={onOpenReview}
            className="py-3 px-4 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#00897B] dark:text-[#00BFA6] font-bold text-xs"
          >
            Review Flashcard
          </button>
        </div>
      </div>
    </div>
  );
}
