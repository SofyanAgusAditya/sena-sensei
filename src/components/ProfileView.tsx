import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  Award,
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Flame,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
  Zap,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../constants/appVersion';
import type { PwaUpdateController } from '../hooks/usePwaUpdate';
import type { UserProgress } from '../types/learning';
import {
  loadAvatarImageFile,
  type LoadedAvatarImage,
} from '../utils/avatarImage';
import { speakJapanese } from '../utils/speech';
import { getLocalDateString } from '../utils/storage';
import { AvatarCropModal } from './AvatarCropModal';

interface ProfileViewProps {
  progress: UserProgress;
  onSetDarkMode: (dark: boolean) => void;
  onSetShowFurigana: (show: boolean) => void;
  onSetSpeechRate: (rate: number) => void;
  onSetUserName: (name: string) => void;
  onSetAvatarDataUrl: (avatarDataUrl?: string) => void;
  onExportBackup: () => string;
  onImportBackup: (raw: string) => { ok: true } | { ok: false; error: string };
  onResetProgress: () => void;
  pwaUpdate: PwaUpdateController;
}

function getRankTitle(xp: number): string {
  if (xp >= 500) return 'Senpai Minna';
  if (xp >= 200) return 'Petualang Kanji';
  if (xp >= 60) return 'Pembelajar Aktif';
  return 'Pemula Nihongo (N5)';
}

export function ProfileView({
  progress,
  onSetDarkMode,
  onSetShowFurigana,
  onSetSpeechRate,
  onSetUserName,
  onSetAvatarDataUrl,
  onExportBackup,
  onImportBackup,
  onResetProgress,
  pwaUpdate,
}: ProfileViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(progress.userName);
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const [pendingAvatar, setPendingAvatar] = useState<LoadedAvatarImage | null>(
    null,
  );
  const pendingAvatarRef = useRef<LoadedAvatarImage | null>(null);
  const [avatarFeedback, setAvatarFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const minna1Done = progress.completedChapters.filter(
    (c) => c >= 1 && c <= 25,
  ).length;
  const minna2Done = progress.completedChapters.filter(
    (c) => c >= 26 && c <= 50,
  ).length;
  const totalSessionsDone =
    progress.completedChoukaiIds.length + progress.completedDokkaiIds.length;

  const initials =
    progress.userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'PN';

  useEffect(() => {
    return () => {
      if (pendingAvatarRef.current) {
        URL.revokeObjectURL(pendingAvatarRef.current.objectUrl);
        pendingAvatarRef.current = null;
      }
    };
  }, []);

  const resetAvatarInput = () => {
    if (avatarInputRef.current) {
      avatarInputRef.current.value = '';
    }
  };

  const closeCropModal = () => {
    if (pendingAvatarRef.current) {
      URL.revokeObjectURL(pendingAvatarRef.current.objectUrl);
      pendingAvatarRef.current = null;
    }
    setPendingAvatar(null);
    resetAvatarInput();
  };

  const handleSaveName = () => {
    onSetUserName(nameInput);
    setEditingName(false);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarFeedback(null);
    setIsProcessingAvatar(true);
    try {
      const loaded = await loadAvatarImageFile(file);
      if (pendingAvatarRef.current) {
        URL.revokeObjectURL(pendingAvatarRef.current.objectUrl);
      }
      pendingAvatarRef.current = loaded;
      setPendingAvatar(loaded);
    } catch (err) {
      resetAvatarInput();
      setAvatarFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal membaca file gambar. Pastikan file tidak rusak dan coba pilih foto lain.',
      });
    } finally {
      setIsProcessingAvatar(false);
    }
  };

  const handleConfirmAvatarCrop = (dataUrl: string) => {
    onSetAvatarDataUrl(dataUrl);
    closeCropModal();
    setAvatarFeedback({
      type: 'success',
      text: 'Foto profil berhasil diperbarui!',
    });
  };

  const handleExport = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sena-sensei-backup-${getLocalDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage({
      type: 'success',
      text: 'Backup data JSON berhasil diunduh.',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const content = await file.text();
      const res = onImportBackup(content);
      if (res.ok) {
        setStatusMessage({
          type: 'success',
          text: 'Data progres belajar berhasil dipulihkan!',
        });
      } else {
        setStatusMessage({ type: 'error', text: res.error });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Gagal membaca file backup yang dipilih.',
      });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <header>
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
          Profil &amp; Pengaturan
        </h1>
      </header>

      {/* Profile Card */}
      <section className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 flex items-center gap-4 shadow-2xs">
        <div className="relative shrink-0">
          {progress.avatarDataUrl ? (
            <img
              src={progress.avatarDataUrl}
              alt={`Foto profil ${progress.userName}`}
              className="w-16 h-16 rounded-2xl object-cover shadow-xs ring-2 ring-[#00BFA6]/25 bg-white"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white font-extrabold text-lg flex items-center justify-center shadow-xs">
              {initials}
            </div>
          )}
          <button
            type="button"
            disabled={isProcessingAvatar}
            onClick={() => avatarInputRef.current?.click()}
            aria-label="Ubah foto profil"
            title="Ubah foto profil"
            className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#00897B] dark:text-[#00BFA6] shadow-sm flex items-center justify-center hover:scale-105 active:scale-95 transition-transform disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />
        </div>

        <div className="flex-1 min-w-0">
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={40}
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-[#00BFA6] text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveName}
                className="px-3 py-1.5 rounded-xl bg-[#00897B] text-white text-xs font-bold shrink-0"
              >
                Simpan
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {progress.userName}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setNameInput(progress.userName);
                  setEditingName(true);
                }}
                aria-label="Ubah nama"
                className="text-slate-400 hover:text-[#00897B]"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div className="flex items-center gap-1.5 mt-1">
            <Award className="w-3.5 h-3.5 text-[#00897B] dark:text-[#00BFA6]" />
            <span className="text-xs font-semibold text-[#00897B] dark:text-[#00BFA6]">
              {getRankTitle(progress.xp)}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap mt-2.5">
            <button
              type="button"
              disabled={isProcessingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800 text-[#00897B] dark:text-[#00BFA6] text-xs font-bold hover:brightness-95 active:scale-95 transition-all disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isProcessingAvatar ? 'Memproses...' : 'Ubah Foto'}</span>
            </button>
            {progress.avatarDataUrl && (
              <button
                type="button"
                disabled={isProcessingAvatar}
                onClick={() => {
                  onSetAvatarDataUrl(undefined);
                  setAvatarFeedback({
                    type: 'success',
                    text: 'Foto profil dihapus. Kembali ke avatar inisial.',
                  });
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-bold hover:brightness-95 active:scale-95 transition-all disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Foto</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {avatarFeedback && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold border ${
            avatarFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {avatarFeedback.text}
        </div>
      )}

      {/* Learning Stats Grid */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Statistik Belajar
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-amber-500">
              <Zap className="w-4 h-4 fill-amber-500" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total XP
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              {progress.xp}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-orange-500">
              <Flame className="w-4 h-4 fill-orange-500" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Streak Harian
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              {progress.streak} Hari
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-emerald-500">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Bab Selesai
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              {progress.completedChapters.length}/50
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-sky-500">
              <Volume2 className="w-4 h-4" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sesi Latihan
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              {totalSessionsDone} Selesai
            </p>
          </div>
        </div>

        {/* Minna 1 & 2 Bars */}
        <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3">
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-200">
                Minna no Nihongo 1 (Bab 1–25)
              </span>
              <span className="text-[#00897B] dark:text-[#00BFA6]">
                {minna1Done}/25
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-linear-to-r from-[#00BFA6] to-[#00897B]"
                style={{ width: `${(minna1Done / 25) * 100}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-200">
                Minna no Nihongo 2 (Bab 26–50)
              </span>
              <span className="text-sky-600 dark:text-sky-400">
                {minna2Done}/25
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500"
                style={{ width: `${(minna2Done / 25) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Display & Audio Settings */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Preferensi Tampilan &amp; Suara
        </h2>
        <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl divide-y divide-slate-100 dark:divide-slate-700/80">
          {/* Dark Mode Toggle */}
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center">
                {progress.darkMode ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Dark Mode
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {progress.darkMode ? 'Tema gelap aktif' : 'Tema terang aktif (default)'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={progress.darkMode}
              onClick={() => onSetDarkMode(!progress.darkMode)}
              className={`relative w-12 h-7 rounded-full transition-colors ${
                progress.darkMode
                  ? 'bg-[#00BFA6]'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  progress.darkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Furigana Default Toggle */}
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6] flex items-center justify-center">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Tampilkan Furigana
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tampilkan cara baca hiragana di materi
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={progress.showFurigana}
              onClick={() => onSetShowFurigana(!progress.showFurigana)}
              className={`relative w-12 h-7 rounded-full transition-colors ${
                progress.showFurigana
                  ? 'bg-[#00BFA6]'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  progress.showFurigana ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Speech Speed */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Kecepatan Suara (ja-JP)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Atur tempo pelafalan Web Speech API
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakJapanese('おはようございます。にほんごをべんきょうしましょう。', {
                    rate: progress.speechRate,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-[#00897B] dark:text-[#00BFA6] text-xs font-bold"
              >
                Tes Suara
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Lambat (0.75x)', rate: 0.75 },
                { label: 'Normal (0.95x)', rate: 0.95 },
                { label: 'Cepat (1.1x)', rate: 1.1 },
              ].map((opt) => (
                <button
                  key={opt.rate}
                  type="button"
                  onClick={() => onSetSpeechRate(opt.rate)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                    Math.abs(progress.speechRate - opt.rate) < 0.05
                      ? 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white border-transparent'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Backup / Restore JSON */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Backup &amp; Restore Data (JSON)
        </h2>

        {statusMessage && (
          <div
            className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Simpan progres belajar, XP, streak, dan bookmark ke file JSON agar aman saat berpindah perangkat atau membersihkan cache browser.
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="py-2.5 px-3 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-transform"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 border border-[#E2E8F0] dark:border-slate-600 active:scale-[0.98] transition-transform"
            >
              <Upload className="w-4 h-4" />
              <span>Import JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70">
            {confirmReset ? (
              <div className="flex items-center justify-between gap-2 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-800">
                <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Yakin hapus semua progres?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                      setStatusMessage({
                        type: 'success',
                        text: 'Progres belajar telah di-reset ke awal.',
                      });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold"
                  >
                    Reset
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Progres Belajar</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* About & App Update */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Tentang &amp; Pembaruan Aplikasi
        </h2>

        <div className="bg-white dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={`${import.meta.env.BASE_URL}sena-logo.jpg`}
                alt="Logo セナ先生"
                className="w-11 h-11 rounded-xl object-cover shadow-2xs ring-2 ring-[#00BFA6]/25 bg-white shrink-0"
              />
              <div className="min-w-0">
                <p className="font-jp text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {APP_NAME}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Aplikasi Belajar Bahasa Jepang
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800 text-[#00897B] dark:text-[#00BFA6] text-[11px] font-extrabold tabular-nums shrink-0">
              v{APP_VERSION}
            </span>
          </div>

          {(pwaUpdate.needRefresh ||
            pwaUpdate.statusMessage ||
            pwaUpdate.isUpdating) && (
            <div
              className={`rounded-xl px-3 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
                pwaUpdate.isUpdating || pwaUpdate.checkStatus === 'checking'
                  ? 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  : pwaUpdate.needRefresh ||
                      pwaUpdate.checkStatus === 'update-available'
                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-[#00897B] dark:text-[#00BFA6]'
                    : pwaUpdate.checkStatus === 'up-to-date'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : pwaUpdate.checkStatus === 'offline'
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              {pwaUpdate.isUpdating || pwaUpdate.checkStatus === 'checking' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#00897B] dark:text-[#00BFA6]" />
              ) : pwaUpdate.needRefresh ||
                pwaUpdate.checkStatus === 'update-available' ? (
                <ArrowUpCircle className="w-4 h-4 shrink-0" />
              ) : pwaUpdate.checkStatus === 'up-to-date' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : pwaUpdate.checkStatus === 'offline' ? (
                <WifiOff className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {pwaUpdate.isUpdating
                  ? 'Memperbarui aplikasi ke versi terbaru...'
                  : pwaUpdate.statusMessage ?? 'Update tersedia!'}
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={
                pwaUpdate.checkStatus === 'checking' || pwaUpdate.isUpdating
              }
              onClick={() => void pwaUpdate.checkForUpdate()}
              className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 border border-[#E2E8F0] dark:border-slate-600 hover:bg-slate-200/75 dark:hover:bg-slate-600/80 active:scale-[0.98] transition-all disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {pwaUpdate.checkStatus === 'checking' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengecek...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>Cek Update</span>
                </>
              )}
            </button>

            {pwaUpdate.needRefresh && (
              <button
                type="button"
                disabled={pwaUpdate.isUpdating}
                onClick={() => void pwaUpdate.applyUpdate()}
                className="flex-1 py-2.5 px-3.5 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-80 disabled:cursor-wait"
              >
                {pwaUpdate.isUpdating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memperbarui...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Unduh &amp; Pasang Update</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {pendingAvatar && (
        <AvatarCropModal
          key={pendingAvatar.objectUrl}
          source={pendingAvatar}
          onCancel={closeCropModal}
          onConfirm={handleConfirmAvatarCrop}
        />
      )}
    </div>
  );
}
