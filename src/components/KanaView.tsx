import { useMemo, useState } from 'react';
import { BookOpen, Search, Volume2, X } from 'lucide-react';
import {
  DAKUON_ROWS,
  SEION_ROWS,
  YOON_ROWS,
  type KanaCell,
  type KanaGroup,
} from '../data/kana';
import type { LearningDataPool, SubView } from '../types/learning';
import { speakJapanese } from '../utils/speech';
import { SpeakButton } from './SpeakButton';

interface KanaViewProps {
  dataPool: LearningDataPool;
  speechRate: number;
  onOpenSubView: (view: SubView) => void;
}

type SearchFilter = 'all' | 'vocab' | 'kanji' | 'bunpo';
type KanaScript = 'hiragana' | 'katakana';

export function KanaView({
  dataPool,
  speechRate,
  onOpenSubView,
}: KanaViewProps) {
  const [query, setQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<SearchFilter>('all');
  const [script, setScript] = useState<KanaScript>('hiragana');
  const [kanaGroup, setKanaGroup] = useState<KanaGroup>('seion');
  const [selectedKana, setSelectedKana] = useState<KanaCell | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const searchResults = useMemo(() => {
    if (!isSearching) {
      return { vocab: [], kanji: [], bunpo: [] };
    }

    const vocab =
      searchFilter === 'all' || searchFilter === 'vocab'
        ? dataPool.vocab.filter(
            (v) =>
              v.japanese.toLowerCase().includes(normalizedQuery) ||
              v.furigana.toLowerCase().includes(normalizedQuery) ||
              v.meaning.toLowerCase().includes(normalizedQuery) ||
              (v.notes?.toLowerCase().includes(normalizedQuery) ?? false),
          )
        : [];

    const kanji =
      searchFilter === 'all' || searchFilter === 'kanji'
        ? dataPool.kanji
            .filter(
              (k) =>
                k.character.includes(query.trim()) ||
                k.meaning.toLowerCase().includes(normalizedQuery) ||
                k.onyomi.some((o) => o.toLowerCase().includes(normalizedQuery)) ||
                k.kunyomi.some((kun) =>
                  kun.toLowerCase().includes(normalizedQuery),
                ) ||
                (k.mnemonic?.toLowerCase().includes(normalizedQuery) ?? false) ||
                k.examples.some(
                  (ex) =>
                    ex.word.includes(query.trim()) ||
                    ex.reading.includes(normalizedQuery) ||
                    ex.meaning.toLowerCase().includes(normalizedQuery),
                ),
            )
            .slice(0, 40)
        : [];

    const bunpo =
      searchFilter === 'all' || searchFilter === 'bunpo'
        ? dataPool.bunpo.filter(
            (b) =>
              b.pattern.toLowerCase().includes(normalizedQuery) ||
              b.meaning.toLowerCase().includes(normalizedQuery) ||
              b.explanation.toLowerCase().includes(normalizedQuery),
          )
        : [];

    return { vocab, kanji, bunpo };
  }, [dataPool, isSearching, normalizedQuery, query, searchFilter]);

  const totalMatches =
    searchResults.vocab.length +
    searchResults.kanji.length +
    searchResults.bunpo.length;

  const handleTapKana = (cell: KanaCell) => {
    setSelectedKana(cell);
    const char = script === 'hiragana' ? cell.hiragana : cell.katakana;
    speakJapanese(char, { rate: speechRate });
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
          Kana &amp; Pencarian Cepat
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Cari kosakata, kanji, atau bunpou, atau ketuk huruf Kana untuk mendengar bunyinya.
        </p>
      </header>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari arti, kanji, furigana, pola bunpou..."
          className="w-full pl-10 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00BFA6]/50 focus:border-[#00BFA6]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Hapus pencarian"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Search Mode */}
      {isSearching ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'vocab', label: 'Kosakata' },
                { id: 'kanji', label: 'Kanji' },
                { id: 'bunpo', label: 'Bunpou' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSearchFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  searchFilter === f.id
                    ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Ditemukan {totalMatches} hasil untuk &ldquo;{query.trim()}&rdquo;
          </p>

          {totalMatches === 0 && (
            <div className="bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-6 text-center space-y-1">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Tidak ada hasil ditemukan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Coba kata kunci lain seperti &ldquo;dokter&rdquo;, &ldquo;本&rdquo;, &ldquo;わたし&rdquo;, atau &ldquo;です&rdquo;.
              </p>
            </div>
          )}

          {/* Vocab Results */}
          {searchResults.vocab.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Kosakata ({searchResults.vocab.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {searchResults.vocab.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="font-jp text-base font-bold text-slate-900 dark:text-slate-100">
                          {item.japanese}
                        </span>
                        {item.furigana !== item.japanese && (
                          <span className="font-jp text-xs text-[#00897B] dark:text-[#00BFA6]">
                            {item.furigana}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                        {item.meaning}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenSubView({
                            type: 'chapter',
                            chapter: item.chapter,
                            initialTab: 'kotoba',
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-[#00897B] mt-1"
                      >
                        <BookOpen className="w-3 h-3" />
                        Minna 1 • Bab {item.chapter}
                      </button>
                    </div>
                    <SpeakButton text={item.japanese} rate={speechRate} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Kanji Results */}
          {searchResults.kanji.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Kanji ({searchResults.kanji.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {searchResults.kanji.map((k) => (
                  <div
                    key={k.id}
                    className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-3.5 flex items-center gap-3"
                  >
                    <span className="font-jp w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-2xl font-bold flex items-center justify-center shrink-0">
                      {k.character}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {k.meaning}
                        </p>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
                          {k.level}
                        </span>
                      </div>
                      <p className="font-jp text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        On: {k.onyomi.join('・')} | Kun: {k.kunyomi.join('・')}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          k.chapter
                            ? onOpenSubView({
                                type: 'chapter',
                                chapter: k.chapter,
                                initialTab: 'kanji',
                              })
                            : onOpenSubView({ type: 'kanji' })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-[#00897B] mt-0.5"
                      >
                        <BookOpen className="w-3 h-3" />
                        {k.chapter ? `Bab ${k.chapter}` : `Modul Kanji ${k.level}`}
                      </button>
                    </div>
                    <SpeakButton text={k.examples[0]?.word ?? k.character} rate={speechRate} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bunpou Results */}
          {searchResults.bunpo.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Bunpou ({searchResults.bunpo.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {searchResults.bunpo.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      onOpenSubView({
                        type: 'chapter',
                        chapter: b.chapter,
                        initialTab: 'bunpo',
                      })
                    }
                    className="w-full text-left bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700 rounded-2xl p-3.5 space-y-1 hover:border-teal-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-jp text-sm font-bold text-[#00897B] dark:text-[#00BFA6]">
                        {b.pattern}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        Bab {b.chapter}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {b.meaning}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {b.explanation}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Kana Reference Table */
        <div className="max-w-2xl mx-auto space-y-3.5">
          {/* Hiragana / Katakana Switch */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-2xl">
            <button
              type="button"
              onClick={() => setScript('hiragana')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                script === 'hiragana'
                  ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Hiragana (あいう)
            </button>
            <button
              type="button"
              onClick={() => setScript('katakana')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                script === 'katakana'
                  ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Katakana (アイウ)
            </button>
          </div>

          {/* Group Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'seion', label: 'Dasar (46)' },
                { id: 'dakuon', label: 'Dakuon (25)' },
                { id: 'yoon', label: 'Yoon (33)' },
              ] as const
            ).map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => setKanaGroup(grp.id)}
                className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                  kanaGroup === grp.id
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-[#00BFA6] text-[#00897B] dark:text-[#00BFA6]'
                    : 'bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>

          {/* Active Kana Banner */}
          {selectedKana && (
            <div className="bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-2xl px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="font-jp text-2xl font-bold text-[#00897B] dark:text-[#00BFA6]">
                  {script === 'hiragana'
                    ? selectedKana.hiragana
                    : selectedKana.katakana}
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Romaji: {selectedKana.romaji}
                  </p>
                  <p className="font-jp text-[11px] text-slate-500 dark:text-slate-400">
                    Hiragana: {selectedKana.hiragana} • Katakana: {selectedKana.katakana}
                  </p>
                </div>
              </div>
              <Volume2 className="w-4 h-4 text-[#00897B] dark:text-[#00BFA6]" />
            </div>
          )}

          {/* Kana Grid */}
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3 space-y-2 shadow-2xs">
            {kanaGroup === 'seion' && (
              <>
                <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-bold text-slate-400 pb-1">
                  <span>A</span>
                  <span>I</span>
                  <span>U</span>
                  <span>E</span>
                  <span>O</span>
                </div>
                {SEION_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
                    {row.map((cell, colIdx) => {
                      if (!cell) {
                        return <div key={colIdx} className="h-14 rounded-xl bg-slate-50/60 dark:bg-slate-900/30" />;
                      }
                      const char =
                        script === 'hiragana' ? cell.hiragana : cell.katakana;
                      const isSelected = selectedKana?.romaji === cell.romaji;
                      return (
                        <button
                          key={cell.romaji}
                          type="button"
                          onClick={() => handleTapKana(cell)}
                          className={`h-14 rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 ${
                            isSelected
                              ? 'bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                              : 'bg-slate-50/70 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 hover:border-teal-300'
                          }`}
                        >
                          <span className="font-jp text-lg font-bold leading-none">
                            {char}
                          </span>
                          <span
                            className={`text-[10px] font-semibold mt-1 leading-none ${
                              isSelected
                                ? 'text-teal-50'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {cell.romaji}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </>
            )}

            {kanaGroup === 'dakuon' && (
              <>
                <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-bold text-slate-400 pb-1">
                  <span>A</span>
                  <span>I</span>
                  <span>U</span>
                  <span>E</span>
                  <span>O</span>
                </div>
                {DAKUON_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
                    {row.map((cell) => {
                      const char =
                        script === 'hiragana' ? cell.hiragana : cell.katakana;
                      const isSelected = selectedKana?.romaji === cell.romaji && selectedKana?.hiragana === cell.hiragana;
                      return (
                        <button
                          key={cell.hiragana}
                          type="button"
                          onClick={() => handleTapKana(cell)}
                          className={`h-14 rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 ${
                            isSelected
                              ? 'bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                              : 'bg-slate-50/70 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 hover:border-teal-300'
                          }`}
                        >
                          <span className="font-jp text-lg font-bold leading-none">
                            {char}
                          </span>
                          <span
                            className={`text-[10px] font-semibold mt-1 leading-none ${
                              isSelected
                                ? 'text-teal-50'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {cell.romaji}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </>
            )}

            {kanaGroup === 'yoon' && (
              <>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-slate-400 pb-1">
                  <span>YA</span>
                  <span>YU</span>
                  <span>YO</span>
                </div>
                {YOON_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="grid grid-cols-3 gap-2">
                    {row.map((cell) => {
                      const char =
                        script === 'hiragana' ? cell.hiragana : cell.katakana;
                      const isSelected = selectedKana?.romaji === cell.romaji;
                      return (
                        <button
                          key={cell.hiragana}
                          type="button"
                          onClick={() => handleTapKana(cell)}
                          className={`h-14 rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 ${
                            isSelected
                              ? 'bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white border-transparent shadow-xs'
                              : 'bg-slate-50/70 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 hover:border-teal-300'
                          }`}
                        >
                          <span className="font-jp text-lg font-bold leading-none">
                            {char}
                          </span>
                          <span
                            className={`text-[10px] font-semibold mt-1 leading-none ${
                              isSelected
                                ? 'text-teal-50'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {cell.romaji}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
