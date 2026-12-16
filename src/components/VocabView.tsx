import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MinnaLevel,
  UserProgress,
  VocabCategory,
  VocabItem,
} from '../types/learning';
import { SenaMascot } from './SenaMascot';
import { SpeakButton } from './SpeakButton';

interface VocabViewProps {
  vocabList: VocabItem[];
  progress: UserProgress;
  initialQuery?: string;
  onBack: () => void;
  onSetShowFurigana: (show: boolean) => void;
  onToggleBookmarkVocab: (vocabId: string) => void;
  onAddCustomVocab: (item: Omit<VocabItem, 'id' | 'isCustom'>) => void;
  onDeleteCustomVocab: (id: string) => void;
}

type CategoryFilter = 'all' | VocabCategory;
const PAGE_SIZE = 60;

export function VocabView({
  vocabList,
  progress,
  initialQuery,
  onBack,
  onSetShowFurigana,
  onToggleBookmarkVocab,
  onAddCustomVocab,
  onDeleteCustomVocab,
}: VocabViewProps) {
  const [chapterFilter, setChapterFilter] = useState<'all' | number>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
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
  }, [chapterFilter, categoryFilter, query]);

  // Add form state
  const [formCategory, setFormCategory] = useState<VocabCategory>('main');
  const [formMinnaLevel, setFormMinnaLevel] = useState<MinnaLevel>(1);
  const [formChapter, setFormChapter] = useState<number>(1);
  const [formJapanese, setFormJapanese] = useState('');
  const [formFurigana, setFormFurigana] = useState('');
  const [formMeaning, setFormMeaning] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const availableChapters = useMemo(
    () =>
      Array.from(new Set(vocabList.map((v) => v.chapter))).sort(
        (a, b) => a - b,
      ),
    [vocabList],
  );

  const filteredVocab = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vocabList.filter((v) => {
      if (chapterFilter !== 'all' && v.chapter !== chapterFilter) return false;
      if (categoryFilter !== 'all' && v.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.japanese.toLowerCase().includes(q) ||
        v.furigana.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        (v.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [categoryFilter, chapterFilter, query, vocabList]);

  const displayedVocab = useMemo(
    () => filteredVocab.slice(0, visibleLimit),
    [filteredVocab, visibleLimit],
  );

  const handleOpenAdd = () => {
    setFormError(null);
    setShowAddModal(true);
  };

  const handleMinnaLevelChange = (lvl: MinnaLevel) => {
    setFormMinnaLevel(lvl);
    setFormChapter(lvl === 1 ? 1 : 26);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const jp = formJapanese.trim();
    const meaning = formMeaning.trim();
    if (!jp || !meaning) {
      setFormError('Kata bahasa Jepang dan arti Indonesia wajib diisi.');
      return;
    }

    onAddCustomVocab({
      minnaLevel: formMinnaLevel,
      chapter: formChapter,
      category: formCategory,
      japanese: jp,
      furigana: formFurigana.trim() || jp,
      meaning,
      notes: formNotes.trim() || undefined,
    });

    setFormJapanese('');
    setFormFurigana('');
    setFormMeaning('');
    setFormNotes('');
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
            Daftar Kosakata (<span className="font-jp">語</span>)
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {vocabList.length} kata tersedia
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
          onClick={handleOpenAdd}
          aria-label="Tambah kosakata pribadi"
          title="Tambah Kosakata Pribadi"
          className="w-11 h-11 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white flex items-center justify-center shadow-xs active:scale-95 transition-transform shrink-0"
        >
          <Plus className="w-5 h-5" />
        </button>
      </header>

      <div className="space-y-4">
        {/* Search Input & Category Filter */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vocab-search"
              name="vocabSearch"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kata Jepang, furigana, atau arti..."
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

          <div className="grid grid-cols-3 gap-1.5 md:flex md:items-center md:w-auto shrink-0">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'main', label: 'Kosakata Utama' },
                { id: 'reference', label: 'Kata Referensi' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`py-2 px-2 md:px-3.5 rounded-xl text-[11px] font-bold border whitespace-nowrap transition-all ${
                  categoryFilter === cat.id
                    ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                    : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chapter Filter Chips */}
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

        {/* Results */}
        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Menampilkan {displayedVocab.length} dari {filteredVocab.length} kosakata
        </p>

        {filteredVocab.length === 0 ? (
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-6 text-center space-y-3">
            <SenaMascot pose="bingung" size="md" className="mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Kosakata tidak ditemukan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ubah filter atau tekan tombol &ldquo;+&rdquo; di kanan atas untuk menambah kosakata pribadi.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {displayedVocab.map((v) => {
              const isBookmarked = progress.bookmarkedVocabIds.includes(v.id);
              const showFuri =
                progress.showFurigana && v.furigana !== v.japanese;
              return (
                <div
                  key={v.id}
                  className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5 space-y-1.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          Minna {v.minnaLevel} • Bab {v.chapter}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            v.category === 'main'
                              ? 'bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6]'
                              : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                          }`}
                        >
                          {v.category === 'main' ? 'Utama' : 'Referensi'}
                        </span>
                        {v.isCustom && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                            Pribadi
                          </span>
                        )}
                      </div>

                      {showFuri && (
                        <p className="font-jp text-[11px] font-medium text-[#00897B] dark:text-[#00BFA6]">
                          {v.furigana}
                        </p>
                      )}
                      <p className="font-jp text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {v.japanese}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {v.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomVocab(v.id)}
                          aria-label="Hapus kosakata pribadi"
                          className="w-11 h-11 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleBookmarkVocab(v.id)}
                        aria-label={
                          isBookmarked ? 'Hapus bookmark' : 'Bookmark kata'
                        }
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors ${
                          isBookmarked
                            ? 'bg-amber-50 border-amber-300 text-amber-500 dark:bg-amber-950/60 dark:border-amber-700'
                            : 'bg-slate-50 border-[#E2E8F0] text-slate-400 dark:bg-slate-700/60 dark:border-slate-600'
                        }`}
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            isBookmarked ? 'fill-amber-500' : ''
                          }`}
                        />
                      </button>
                      <SpeakButton
                        text={v.japanese}
                        furigana={v.furigana}
                        rate={progress.speechRate}
                      />
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {v.meaning}
                  </p>
                  {v.notes && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {v.notes}
                    </p>
                  )}
                </div>
              );
            })}
            </div>

            {displayedVocab.length < filteredVocab.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                className="min-h-[44px] w-full md:w-auto md:px-8 md:mx-auto md:block py-3 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-extrabold text-[#00897B] dark:text-[#00BFA6] shadow-2xs active:scale-[0.99] transition-transform"
              >
                Tampilkan Lebih Banyak (
                {filteredVocab.length - displayedVocab.length} lagi)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Custom Vocab Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] dark:border-slate-700 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Tambah Kosakata Pribadi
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
                    htmlFor="vocab-form-category"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Kategori
                  </label>
                  <select
                    id="vocab-form-category"
                    name="category"
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as VocabCategory)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value="main">Kosakata Utama</option>
                    <option value="reference">Kata Referensi</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="vocab-form-level"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Buku &amp; Bab
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      id="vocab-form-level"
                      name="minnaLevel"
                      aria-label="Buku Minna"
                      value={formMinnaLevel}
                      onChange={(e) =>
                        handleMinnaLevelChange(
                          Number(e.target.value) as MinnaLevel,
                        )
                      }
                      className="w-1/2 px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                    >
                      <option value={1}>Minna 1</option>
                      <option value={2}>Minna 2</option>
                    </select>
                    <input
                      id="vocab-form-chapter"
                      name="chapter"
                      aria-label="Nomor Bab"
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
                      className="w-1/2 px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="vocab-form-japanese"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Bahasa Jepang (Kanji/Kana) *
                </label>
                <input
                  id="vocab-form-japanese"
                  name="japanese"
                  type="text"
                  value={formJapanese}
                  onChange={(e) => setFormJapanese(e.target.value)}
                  placeholder="Contoh: 図書館 atau コーヒー"
                  className="font-jp w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="vocab-form-furigana"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Furigana (Cara Baca)
                </label>
                <input
                  id="vocab-form-furigana"
                  name="furigana"
                  type="text"
                  value={formFurigana}
                  onChange={(e) => setFormFurigana(e.target.value)}
                  placeholder="Contoh: としょかん (opsional)"
                  className="font-jp w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="vocab-form-meaning"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Arti Bahasa Indonesia *
                </label>
                <input
                  id="vocab-form-meaning"
                  name="meaning"
                  type="text"
                  value={formMeaning}
                  onChange={(e) => setFormMeaning(e.target.value)}
                  placeholder="Contoh: Perpustakaan"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="vocab-form-notes"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="vocab-form-notes"
                  name="notes"
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Catatan penggunaan atau konteks kalimat..."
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
                  Simpan Kosakata
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
