import { ArrowUpCircle, Loader2, X } from 'lucide-react';

interface UpdatePromptModalProps {
  isUpdating: boolean;
  onDismiss: () => void;
  onUpdate: () => void;
}

export function UpdatePromptModal({
  isUpdating,
  onDismiss,
  onUpdate,
}: UpdatePromptModalProps) {
  return (
    <div className="fixed left-3 right-3 bottom-20 md:left-auto md:right-6 md:bottom-6 md:w-[390px] z-[45] pointer-events-none">
      <div
        role="dialog"
        aria-live="polite"
        aria-label="Update Baru Tersedia"
        className="pointer-events-auto rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[#00BFA6]/45 dark:border-[#00BFA6]/35 shadow-xl shadow-teal-950/10 dark:shadow-black/45 p-4 space-y-3"
      >
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <img
              src={`${import.meta.env.BASE_URL}sena-logo.jpg`}
              alt="Logo セナ先生"
              className="w-11 h-11 rounded-xl object-cover ring-2 ring-[#00BFA6]/30 bg-white"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-linear-to-br from-[#00BFA6] to-[#00897B] text-white flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-slate-900"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
              Update Baru Tersedia!
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
              Versi terbaru <span className="font-jp font-semibold">セナ先生</span> siap dipasang. Progres belajarmu tetap aman.
            </p>
          </div>

          <button
            type="button"
            disabled={isUpdating}
            onClick={onDismiss}
            aria-label="Tutup notifikasi update"
            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shrink-0 transition-colors disabled:opacity-45 disabled:pointer-events-none"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isUpdating}
            onClick={onDismiss}
            className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200/75 dark:hover:bg-slate-700/80 active:scale-[0.98] transition-all disabled:opacity-45 disabled:pointer-events-none"
          >
            Nanti
          </button>
          <button
            type="button"
            disabled={isUpdating}
            onClick={onUpdate}
            className="py-2 px-3 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-80 disabled:cursor-wait"
          >
            {isUpdating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Memperbarui...</span>
              </>
            ) : (
              <>
                <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Update Sekarang</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
