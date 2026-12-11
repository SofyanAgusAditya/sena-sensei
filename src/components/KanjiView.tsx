import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  Lightbulb,
  PenTool,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { makeSrsKey } from '../services/srsService';
import type { KanjiItem, KanjiLevel, SrsStoreMap } from '../types/learning';
import { SenaMascot } from './SenaMascot';
import { SpeakButton } from './SpeakButton';

interface KanjiViewProps {
  kanjiList: KanjiItem[];
  srsMap: SrsStoreMap;
  speechRate: number;
  onBack: () => void;
  onEnrollKanjiToSrs: (kanjiId: string) => void;
  onAddCustomKanji: (item: Omit<KanjiItem, 'id' | 'isCustom'>) => void;
  onDeleteCustomKanji: (id: string) => void;
}

type LevelFilter = 'ALL' | KanjiLevel;
const PAGE_SIZE = 60;

function KanjiWritingCanvas({ character }: { character: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [hasStrokes, setHasStrokes] = useState(false);

  const setupCanvasResolution = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0F172A';
    }
  };

  useEffect(() => {
    setupCanvasResolution();
    setHasStrokes(false);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [character]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setupCanvasResolution();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const point = getLocalPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = point;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
    }
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const point = getLocalPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();

    lastPointRef.current = point;
  };

  const stopDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setHasStrokes(false);
  };

  return (
    <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PenTool className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Kanvas Latihan Menulis
          </h3>
        </div>
        <span className="text-[11px] font-medium text-slate-400">
          {hasStrokes ? 'Coba tulis berulang' : 'Gunakan jari atau mouse'}
        </span>
      </div>

      {/* Centered Square Canvas Box */}
      <div className="relative w-full max-w-[280px] sm:max-w-[300px] aspect-square mx-auto rounded-2xl border-2 border-[#E2E8F0] dark:border-slate-600 bg-white overflow-hidden shadow-inner">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <line
            x1="50"
            y1="0"
            x2="50"
            y2="100"
            stroke="#CBD5E1"
            strokeWidth="0.8"
            strokeDasharray="3 3"
          />
          <line
            x1="0"
            y1="50"
            x2="100"
            y2="50"
            stroke="#CBD5E1"
            strokeWidth="0.8"
            strokeDasharray="3 3"
          />
          <line
            x1="0"
            y1="0"
            x2="100"
            y2="100"
            stroke="#E2E8F0"
            strokeWidth="0.5"
            strokeDasharray="3 3"
          />
          <line
            x1="100"
            y1="0"
            x2="0"
            y2="100"
            stroke="#E2E8F0"
            strokeWidth="0.5"
            strokeDasharray="3 3"
          />
        </svg>

        {showGuide && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center"
          >
            <span className="font-jp text-[185px] font-medium leading-none text-slate-300/50">
              {character}
            </span>
          </div>
        )}

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDrawing}
          onPointerLeave={stopDrawing}
          onPointerCancel={stopDrawing}
          className="relative z-10 w-full h-full touch-none cursor-crosshair block"
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleClear}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-100 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-600 active:scale-95 transition-all"
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>Bersihkan</span>
        </button>

        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          aria-pressed={showGuide}
          className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
            showGuide
              ? 'bg-[#E6F9F6] dark:bg-teal-950/60 border-[#00A896] text-[#00897B] dark:text-[#00BFA6]'
              : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          {showGuide ? (
            <Eye className="w-3.5 h-3.5" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" />
          )}
          <span>{showGuide ? 'Sembunyikan Panduan' : 'Tampilkan Panduan'}</span>
        </button>
      </div>
    </section>
  );
}

export function KanjiView({
  kanjiList,
  srsMap,
  speechRate,
  onBack,
  onEnrollKanjiToSrs,
  onAddCustomKanji,
  onDeleteCustomKanji,
}: KanjiViewProps) {
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedKanji, setSelectedKanji] = useState<KanjiItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Kanji form state
  const [formChar, setFormChar] = useState('');
  const [formLevel, setFormLevel] = useState<KanjiLevel>('N5');
  const [formChapter, setFormChapter] = useState('');
  const [formMeaning, setFormMeaning] = useState('');
  const [formOnyomi, setFormOnyomi] = useState('');
  const [formKunyomi, setFormKunyomi] = useState('');
  const [formMnemonic, setFormMnemonic] = useState('');
  const [formExWord, setFormExWord] = useState('');
  const [formExRead, setFormExRead] = useState('');
  const [formExMeaning, setFormExMeaning] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const levelCounts = useMemo(
    () => ({
      ALL: kanjiList.length,
      N5: kanjiList.filter((k) => k.level === 'N5').length,
      N4: kanjiList.filter((k) => k.level === 'N4').length,
      N3: kanjiList.filter((k) => k.level === 'N3').length,
    }),
    [kanjiList],
  );

  const filteredKanji = useMemo(() => {
    const q = query.trim().toLowerCase();
    return kanjiList.filter((k) => {
      if (levelFilter !== 'ALL' && k.level !== levelFilter) return false;
      if (!q) return true;
      return (
        k.character.includes(query.trim()) ||
        k.meaning.toLowerCase().includes(q) ||
        k.onyomi.some((o) => o.toLowerCase().includes(q)) ||
        k.kunyomi.some((kun) => kun.toLowerCase().includes(q)) ||
        (k.mnemonic?.toLowerCase().includes(q) ?? false) ||
        k.examples.some(
          (ex) =>
            ex.word.includes(query.trim()) ||
            ex.reading.includes(q) ||
            ex.meaning.toLowerCase().includes(q),
        )
      );
    });
  }, [kanjiList, levelFilter, query]);

  const displayedKanji = useMemo(
    () => filteredKanji.slice(0, visibleLimit),
    [filteredKanji, visibleLimit],
  );

  const handleSelectLevel = (lvl: LevelFilter) => {
    setLevelFilter(lvl);
    setVisibleLimit(PAGE_SIZE);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const char = formChar.trim();
    const meaning = formMeaning.trim();
    if (!char || !meaning) {
      setFormError('Karakter Kanji dan arti wajib diisi.');
      return;
    }

    if (kanjiList.some((k) => k.character === char)) {
      setFormError(`Kanji「${char}」sudah ada di daftar.`);
      return;
    }

    const splitYomi = (raw: string) =>
      raw
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean);

    const parsedChapter = Number(formChapter);
    const chapter =
      formChapter.trim() &&
      Number.isInteger(parsedChapter) &&
      parsedChapter >= 1 &&
      parsedChapter <= 50
        ? parsedChapter
        : undefined;

    const examples =
      formExWord.trim() && formExMeaning.trim()
        ? [
            {
              word: formExWord.trim(),
              reading: formExRead.trim() || formExWord.trim(),
              meaning: formExMeaning.trim(),
            },
          ]
        : [];

    onAddCustomKanji({
      character: char,
      level: formLevel,
      meaning,
      onyomi: splitYomi(formOnyomi),
      kunyomi: splitYomi(formKunyomi),
      examples,
      ...(chapter !== undefined ? { chapter } : {}),
      ...(formMnemonic.trim() ? { mnemonic: formMnemonic.trim() } : {}),
    });

    setFormChar('');
    setFormChapter('');
    setFormMeaning('');
    setFormOnyomi('');
    setFormKunyomi('');
    setFormMnemonic('');
    setFormExWord('');
    setFormExRead('');
    setFormExMeaning('');
    setFormError(null);
    setShowAddModal(false);
  };

  // =========================================================================
  // DETAIL KANJI + KANVAS MENULIS
  // =========================================================================
  if (selectedKanji) {
    const isEnrolledInSrs = Boolean(
      srsMap[makeSrsKey('kanji', selectedKanji.id)],
    );

    return (
      <div className="space-y-4">
        <header className="-mx-4 md:mx-0 -mt-4 md:mt-0 sticky top-0 md:top-3 z-30 bg-[#F8FAFC]/95 dark:bg-slate-900/95 backdrop-blur-md border-b md:border border-[#E2E8F0] dark:border-slate-800 md:rounded-2xl md:shadow-xs px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedKanji(null)}
            aria-label="Kembali ke daftar kanji"
            className="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-[#00897B] dark:text-[#00BFA6]">
                Kanji
                {selectedKanji.chapter
                  ? ` • Minna Bab ${selectedKanji.chapter}`
                  : ''}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
                {selectedKanji.level}
              </span>
              {selectedKanji.isCustom && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                  Pribadi
                </span>
              )}
              {isEnrolledInSrs && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  Di SRS
                </span>
              )}
            </div>
            <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
              {selectedKanji.character} — {selectedKanji.meaning}
            </h1>
          </div>

          {selectedKanji.isCustom && (
            <button
              type="button"
              onClick={() => {
                onDeleteCustomKanji(selectedKanji.id);
                setSelectedKanji(null);
              }}
              aria-label="Hapus kanji pribadi"
              className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <SpeakButton
            text={selectedKanji.examples[0]?.word ?? selectedKanji.character}
            furigana={selectedKanji.examples[0]?.reading}
            rate={speechRate}
            size="md"
            variant="teal"
          />
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left column: Kanji Info, Mnemonic & Examples */}
          <div className="lg:col-span-7 space-y-4">
            {/* Kanji Info Card */}
            <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 flex items-center gap-4 shadow-2xs">
              <div className="font-jp w-20 h-20 rounded-2xl bg-[#FCE7F3] dark:bg-rose-950/60 text-[#E11D48] dark:text-rose-300 text-5xl font-bold flex items-center justify-center shrink-0 border border-rose-200/70 dark:border-rose-800/60">
                {selectedKanji.character}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  {selectedKanji.meaning}
                </h2>
                <div className="space-y-1 text-xs">
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="font-bold text-slate-500 dark:text-slate-400">
                      Onyomi:
                    </span>{' '}
                    <span className="font-jp font-semibold text-slate-900 dark:text-slate-100">
                      {selectedKanji.onyomi.length > 0
                        ? selectedKanji.onyomi.join('・')
                        : '-'}
                    </span>
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="font-bold text-slate-500 dark:text-slate-400">
                      Kunyomi:
                    </span>{' '}
                    <span className="font-jp font-semibold text-[#00897B] dark:text-[#00BFA6]">
                      {selectedKanji.kunyomi.length > 0
                        ? selectedKanji.kunyomi.join('・')
                        : '-'}
                    </span>
                  </p>
                </div>
              </div>
            </section>

            {/* SRS Enrollment Action / Status */}
            {isEnrolledInSrs ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 px-4 py-3 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-bold">
                  Sudah terdaftar di kartu belajar (SRS)
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onEnrollKanjiToSrs(selectedKanji.id)}
                className="min-h-[44px] w-full py-3 px-4 rounded-2xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs hover:brightness-105 active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Masukkan ke kartu belajar (SRS)</span>
              </button>
            )}

            {/* Cara Mengingatnya (Mnemonic) */}
            {selectedKanji.mnemonic && (
              <section className="bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl p-3.5 flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    Cara Mengingatnya
                  </p>
                  <p className="text-xs text-amber-950/90 dark:text-amber-100 leading-relaxed">
                    {selectedKanji.mnemonic}
                  </p>
                </div>
              </section>
            )}

            {/* Examples */}
            <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-2.5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Contoh Kosakata
              </h3>
              {selectedKanji.examples.length > 0 ? (
                <div className="space-y-2">
                  {selectedKanji.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                            {ex.word}
                          </span>
                          <span className="font-jp text-xs text-[#00897B] dark:text-[#00BFA6]">
                            ({ex.reading})
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {ex.meaning}
                        </p>
                      </div>
                      <SpeakButton
                        text={ex.word}
                        furigana={ex.reading}
                        rate={speechRate}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada contoh kosakata untuk kanji ini.
                </p>
              )}
            </section>
          </div>

          {/* Right column: HTML5 Writing Practice Canvas */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <KanjiWritingCanvas character={selectedKanji.character} />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // GRID LIST KANJI
  // =========================================================================
  return (
    <div className="space-y-4">
      <header className="-mx-4 md:mx-0 -mt-4 md:mt-0 sticky top-0 md:top-3 z-30 bg-[#F8FAFC]/95 dark:bg-slate-900/95 backdrop-blur-md border-b md:border border-[#E2E8F0] dark:border-slate-800 md:rounded-2xl md:shadow-xs px-4 py-3 flex items-center gap-2.5">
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
            Modul Kanji (<span className="font-jp">字</span>)
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Ketuk kanji untuk detail &amp; kanvas latihan menulis
          </p>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FCE7F3] dark:bg-rose-950/60 text-[#E11D48] dark:text-rose-300 shrink-0">
          {kanjiList.length} Kanji
        </span>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowAddModal(true);
          }}
          aria-label="Tambah kanji pribadi"
          title="Tambah Kanji Pribadi"
          className="w-11 h-11 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white flex items-center justify-center shadow-xs active:scale-95 transition-transform shrink-0"
        >
          <Plus className="w-5 h-5" />
        </button>
      </header>

      <div className="space-y-4">
        {/* Level Filter Pills & Search Input */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="grid grid-cols-4 gap-1.5 md:w-96 shrink-0">
            {(
              [
                { id: 'ALL', label: `Semua (${levelCounts.ALL})` },
                { id: 'N5', label: `N5 (${levelCounts.N5})` },
                { id: 'N4', label: `N4 (${levelCounts.N4})` },
                { id: 'N3', label: `N3 (${levelCounts.N3})` },
              ] as const
            ).map((lvl) => {
              const active = levelFilter === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => handleSelectLevel(lvl.id)}
                  className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                    active
                      ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                      : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lvl.label}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Cari huruf kanji, arti, onyomi/kunyomi..."
              className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00BFA6]/50 focus:border-[#00BFA6]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Kanji Grid */}
        {filteredKanji.length > 0 ? (
          <div className="space-y-4">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Menampilkan {displayedKanji.length} dari {filteredKanji.length} kanji
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 md:gap-3">
              {displayedKanji.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSelectedKanji(k)}
                  className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3 flex flex-col items-center text-center gap-1.5 shadow-2xs hover:border-rose-300 dark:hover:border-rose-600 active:scale-[0.97] transition-all"
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-slate-400 truncate">
                      {k.isCustom
                        ? 'Pribadi'
                        : k.chapter
                          ? `Bab ${k.chapter}`
                          : k.level}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FCE7F3] dark:bg-rose-950/70 text-[#E11D48] dark:text-rose-300 shrink-0">
                      {k.level}
                    </span>
                  </div>
                  <span className="font-jp text-3xl font-bold text-slate-900 dark:text-slate-100 my-1">
                    {k.character}
                  </span>
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 line-clamp-1">
                    {k.meaning}
                  </p>
                </button>
              ))}
            </div>

            {displayedKanji.length < filteredKanji.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                className="min-h-[44px] w-full md:w-auto md:px-8 md:mx-auto md:block py-3 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-extrabold text-[#00897B] dark:text-[#00BFA6] shadow-2xs active:scale-[0.99] transition-transform"
              >
                Tampilkan Lebih Banyak (
                {filteredKanji.length - displayedKanji.length} lagi)
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-6 text-center space-y-3">
            <SenaMascot pose="bingung" size="md" className="mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Kanji tidak ditemukan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Coba kata kunci lain atau pilih filter level &ldquo;Semua&rdquo;.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Add Custom Kanji Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] dark:border-slate-700 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Tambah Kanji Pribadi
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Otomatis masuk ke Quiz, SRS Review, dan Backup JSON.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup modal"
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Kanji *
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={formChar}
                    onChange={(e) => setFormChar(e.target.value)}
                    placeholder="夢"
                    className="font-jp w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-base font-bold text-center text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Level
                  </label>
                  <select
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value as KanjiLevel)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value="N5">N5</option>
                    <option value="N4">N4</option>
                    <option value="N3">N3</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Bab (Opsional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={formChapter}
                    onChange={(e) => setFormChapter(e.target.value)}
                    placeholder="1-50"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Arti Bahasa Indonesia *
                </label>
                <input
                  type="text"
                  value={formMeaning}
                  onChange={(e) => setFormMeaning(e.target.value)}
                  placeholder="Contoh: Mimpi, impian"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Onyomi (pisahkan koma)
                  </label>
                  <input
                    type="text"
                    value={formOnyomi}
                    onChange={(e) => setFormOnyomi(e.target.value)}
                    placeholder="ム"
                    className="font-jp w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Kunyomi (pisahkan koma)
                  </label>
                  <input
                    type="text"
                    value={formKunyomi}
                    onChange={(e) => setFormKunyomi(e.target.value)}
                    placeholder="ゆめ"
                    className="font-jp w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Cara Mengingatnya (Opsional)
                </label>
                <input
                  type="text"
                  value={formMnemonic}
                  onChange={(e) => setFormMnemonic(e.target.value)}
                  placeholder="Tips atau cerita pengingat kanji..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Contoh Kosakata (Opsional)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={formExWord}
                    onChange={(e) => setFormExWord(e.target.value)}
                    placeholder="Kata: 夢"
                    className="font-jp px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={formExRead}
                    onChange={(e) => setFormExRead(e.target.value)}
                    placeholder="Baca: ゆめ"
                    className="font-jp px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <input
                  type="text"
                  value={formExMeaning}
                  onChange={(e) => setFormExMeaning(e.target.value)}
                  placeholder="Arti contoh: mimpi"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[44px] w-1/3 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] w-2/3 py-3 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-extrabold shadow-xs"
                >
                  Simpan Kanji
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
