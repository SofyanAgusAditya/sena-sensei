import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BunpoItem,
  MinnaLevel,
  UserProgress,
} from '../types/learning';
import { SenaMascot } from './SenaMascot';
import { SpeakButton } from './SpeakButton';

interface BunpoViewProps {
  bunpoList: BunpoItem[];
  progress: UserProgress;
  initialQuery?: string;
  onBack: () => void;
  onSetShowFurigana: (show: boolean) => void;
  onOpenChapter: (chapter: number) => void;
  onAddCustomBunpo: (item: Omit<BunpoItem, 'id' | 'isCustom'>) => void;
  onDeleteCustomBunpo: (id: string) => void;
}

const PAGE_SIZE = 40;

export function BunpoView({
  bunpoList,
  progress,
  initialQuery,
  onBack,
  onSetShowFurigana,
  onOpenChapter,
  onAddCustomBunpo,
  onDeleteCustomBunpo,
}: BunpoViewProps) {
  const [minnaFilter, setMinnaFilter] = useState<'all' | MinnaLevel>('all');
  const [chapterFilter, setChapterFilter] = useState<'all' | number>('all');
  const [query, setQuery] = useState(initialQuery ?? '');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    if (initialQuery !== undefined) {
      setQuery(initialQuery);
      setVisibleLimit(PAGE_SIZE);
    }
  }, [initialQuery]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [minnaFilter, chapterFilter, query]);

  // Add Bunpo modal state
  const [formMinnaLevel, setFormMinnaLevel] = useState<MinnaLevel>(1);
  const [formChapter, setFormChapter] = useState<number>(1);
  const [formPattern, setFormPattern] = useState('');
  const [formMeaning, setFormMeaning] = useState('');
  const [formExplanation, setFormExplanation] = useState('');
  const [formExJp, setFormExJp] = useState('');
  const [formExFuri, setFormExFuri] = useState('');
  const [formExMeaning, setFormExMeaning] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const availableChapters = useMemo(() => {
    const filtered =
      minnaFilter === 'all'
        ? bunpoList
        : bunpoList.filter((b) => b.minnaLevel === minnaFilter);
    return Array.from(new Set(filtered.map((b) => b.chapter))).sort(
      (a, b) => a - b,
    );
  }, [bunpoList, minnaFilter]);

  const filteredBunpo = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bunpoList.filter((b) => {
      if (minnaFilter !== 'all' && b.minnaLevel !== minnaFilter) return false;
      if (chapterFilter !== 'all' && b.chapter !== chapterFilter) return false;
      if (!q) return true;
      return (
        b.pattern.toLowerCase().includes(q) ||
        b.meaning.toLowerCase().includes(q) ||
        b.explanation.toLowerCase().includes(q) ||
        b.examples.some(
          (ex) =>
            ex.japanese.toLowerCase().includes(q) ||
            ex.furigana.toLowerCase().includes(q) ||
            ex.meaning.toLowerCase().includes(q),
        )
      );
    });
  }, [bunpoList, chapterFilter, minnaFilter, query]);

  const displayedBunpo = useMemo(
    () => filteredBunpo.slice(0, visibleLimit),
    [filteredBunpo, visibleLimit],
  );

  const handleMinnaChange = (lvl: 'all' | MinnaLevel) => {
    setMinnaFilter(lvl);
    setChapterFilter('all');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pattern = formPattern.trim();
    const meaning = formMeaning.trim();
    const explanation = formExplanation.trim();
    if (!pattern || !meaning || !explanation) {
      setFormError('Pola kalimat, arti, dan penjelasan wajib diisi.');
      return;
    }

    const examples =
      formExJp.trim() && formExMeaning.trim()
        ? [
            {
              japanese: formExJp.trim(),
              furigana: formExFuri.trim() || formExJp.trim(),
              meaning: formExMeaning.trim(),
            },
          ]
        : [];

    onAddCustomBunpo({
      minnaLevel: formMinnaLevel,
      chapter: formChapter,
      pattern,
      meaning,
      explanation,
      examples,
    });

    setFormPattern('');
    setFormMeaning('');
    setFormExplanation('');
    setFormExJp('');
    setFormExFuri('');
    setFormExMeaning('');
    setFormError(null);
    setShowAddModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Sticky Header */}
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
          <h1 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            Daftar Bunpou (<span className="font-jp">文</span>)
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {bunpoList.length} pola kalimat
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSetShowFurigana(!progress.showFurigana)}
          className={`min-h-[44px] inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold border shrink-0 ${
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

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowAddModal(true);
          }}
          aria-label="Tambah catatan bunpou pribadi"
          title="Tambah Bunpou Pribadi"
          className="w-11 h-11 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white flex items-center justify-center shadow-xs active:scale-95 transition-transform shrink-0"
        >
          <Plus className="w-5 h-5" />
        </button>
      </header>

      <div className="space-y-4">
        {/* Search Box & Minna 1 / Minna 2 Filter */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="bunpo-search"
              name="bunpoSearch"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari pola kalimat, partikel, atau penjelasan..."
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

          <div className="grid grid-cols-3 gap-1.5 md:w-72 shrink-0">
            {(
              [
                { id: 'all', label: 'Semua Buku' },
                { id: 1, label: 'Minna 1' },
                { id: 2, label: 'Minna 2' },
              ] as const
            ).map((lvl) => (
              <button
                key={String(lvl.id)}
                type="button"
                onClick={() => handleMinnaChange(lvl.id)}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                  minnaFilter === lvl.id
                    ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                    : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chapter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setChapterFilter('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              chapterFilter === 'all'
                ? 'bg-[#E6F9F6] dark:bg-teal-950/60 border border-[#00A896] text-[#00897B] dark:text-[#00BFA6]'
                : 'bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            Semua Bab
          </button>
          {availableChapters.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChapterFilter(ch)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                chapterFilter === ch
                  ? 'bg-[#E6F9F6] dark:bg-teal-950/60 border border-[#00A896] text-[#00897B] dark:text-[#00BFA6]'
                  : 'bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Bab {ch}
            </button>
          ))}
        </div>

        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Menampilkan {displayedBunpo.length} dari {filteredBunpo.length} pola bunpou
        </p>

        {filteredBunpo.length === 0 ? (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-6 text-center space-y-3">
            <SenaMascot pose="bingung" size="md" className="mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Belum ada pola bunpou di filter ini
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tekan tombol &ldquo;+&rdquo; di kanan atas untuk menambahkan catatan pola kalimat pribadi.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
              {displayedBunpo.map((b) => (
              <article
                key={b.id}
                className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                      Minna {b.minnaLevel} • Bab {b.chapter}
                    </span>
                    {b.isCustom && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                        Pribadi
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {b.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomBunpo(b.id)}
                        aria-label="Hapus bunpou pribadi"
                        className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenChapter(b.chapter)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-[#00897B]"
                    >
                      <BookOpen className="w-3 h-3" />
                      Buka Bab
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <h2 className="font-jp text-base font-extrabold text-[#00897B] dark:text-[#00BFA6]">
                    {b.pattern}
                  </h2>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Arti: {b.meaning}
                  </p>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3">
                  {b.explanation}
                </p>

                {b.examples.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Contoh Kalimat
                    </p>
                    {b.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-100 dark:border-slate-700/80 p-2.5 flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                            {ex.japanese}
                          </p>
                          {progress.showFurigana && ex.furigana && (
                            <p className="font-jp text-[11px] text-[#00897B] dark:text-[#00BFA6]">
                              {ex.furigana}
                            </p>
                          )}
                          <p className="text-xs text-slate-600 dark:text-slate-300">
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
              </article>
            ))}
            </div>

            {displayedBunpo.length < filteredBunpo.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                className="min-h-[44px] w-full md:w-auto md:px-8 md:mx-auto md:block py-3 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-extrabold text-[#00897B] dark:text-[#00BFA6] shadow-2xs active:scale-[0.99] transition-transform"
              >
                Tampilkan Lebih Banyak (
                {filteredBunpo.length - displayedBunpo.length} lagi)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Custom Bunpo Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] dark:border-slate-700 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Tambah Catatan Bunpou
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
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="bunpo-form-level"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Buku
                  </label>
                  <select
                    id="bunpo-form-level"
                    name="minnaLevel"
                    value={formMinnaLevel}
                    onChange={(e) => {
                      const lvl = Number(e.target.value) as MinnaLevel;
                      setFormMinnaLevel(lvl);
                      setFormChapter(lvl === 1 ? 1 : 26);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value={1}>Minna 1 (Bab 1–25)</option>
                    <option value={2}>Minna 2 (Bab 26–50)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="bunpo-form-chapter"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Bab
                  </label>
                  <input
                    id="bunpo-form-chapter"
                    name="chapter"
                    type="number"
                    min={formMinnaLevel === 1 ? 1 : 26}
                    max={formMinnaLevel === 1 ? 25 : 50}
                    value={formChapter}
                    onChange={(e) =>
                      setFormChapter(
                        Math.max(
                          formMinnaLevel === 1 ? 1 : 26,
                          Math.min(
                            formMinnaLevel === 1 ? 25 : 50,
                            Number(e.target.value) || 1,
                          ),
                        ),
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bunpo-form-pattern"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Rumus / Pola Kalimat *
                </label>
                <input
                  id="bunpo-form-pattern"
                  name="pattern"
                  type="text"
                  value={formPattern}
                  onChange={(e) => setFormPattern(e.target.value)}
                  placeholder="Contoh: N1 と N2"
                  className="font-jp w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="bunpo-form-meaning"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Arti / Fungsi Pola *
                </label>
                <input
                  id="bunpo-form-meaning"
                  name="meaning"
                  type="text"
                  value={formMeaning}
                  onChange={(e) => setFormMeaning(e.target.value)}
                  placeholder="Contoh: N1 dan N2 (kata penghubung benda)"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="bunpo-form-explanation"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Penjelasan Bahasa Indonesia *
                </label>
                <textarea
                  id="bunpo-form-explanation"
                  name="explanation"
                  rows={3}
                  value={formExplanation}
                  onChange={(e) => setFormExplanation(e.target.value)}
                  placeholder="Jelaskan cara pakai dan aturan partikelnya..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Contoh Kalimat (Opsional)
                </p>
                <input
                  id="bunpo-form-ex-jp"
                  name="exampleJapanese"
                  aria-label="Contoh kalimat Jepang"
                  type="text"
                  value={formExJp}
                  onChange={(e) => setFormExJp(e.target.value)}
                  placeholder="Kalimat Jepang: パンと牛乳を買います。"
                  className="font-jp w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  id="bunpo-form-ex-furi"
                  name="exampleFurigana"
                  aria-label="Furigana contoh kalimat"
                  type="text"
                  value={formExFuri}
                  onChange={(e) => setFormExFuri(e.target.value)}
                  placeholder="Furigana: パンとぎゅうにゅうをかいます。"
                  className="font-jp w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  id="bunpo-form-ex-meaning"
                  name="exampleMeaning"
                  aria-label="Arti contoh kalimat"
                  type="text"
                  value={formExMeaning}
                  onChange={(e) => setFormExMeaning(e.target.value)}
                  placeholder="Arti kalimat: Saya membeli roti dan susu."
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
                  Simpan Bunpou
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
