import { useEffect, useId, useRef, useState } from 'react';
import { Minus, Move, Plus, RotateCcw, X } from 'lucide-react';
import {
  clampAvatarOffset,
  cropAvatarToDataUrl,
  getAvatarCropMetrics,
  type LoadedAvatarImage,
} from '../utils/avatarImage';

interface AvatarCropModalProps {
  source: LoadedAvatarImage;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
}

interface CropState {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  startOffsetX: number;
  startOffsetY: number;
}

const CROP_FRAME_SIZE = 260;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.05;
const ZOOM_BUTTON_STEP = 0.1;

function normalizeZoom(rawZoom: number): number {
  const stepped = Math.round(rawZoom / ZOOM_STEP) * ZOOM_STEP;
  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, stepped));
  return Number(clamped.toFixed(2));
}

export function AvatarCropModal({
  source,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const titleId = useId();
  const [cropState, setCropState] = useState<CropState>({
    zoom: MIN_ZOOM,
    offsetX: 0,
    offsetY: 0,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);

  const dragRef = useRef<DragSession | null>(null);
  const pointerDownOnBackdropRef = useRef(false);
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  const metrics = getAvatarCropMetrics(
    source.width,
    source.height,
    CROP_FRAME_SIZE,
    cropState.zoom,
  );

  const isDefaultState =
    cropState.zoom === MIN_ZOOM &&
    cropState.offsetX === 0 &&
    cropState.offsetY === 0;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancelRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const applyZoom = (nextZoomRaw: number) => {
    const nextZoom = normalizeZoom(nextZoomRaw);
    setCropError(null);
    setCropState((prev) => {
      const ratio = nextZoom / prev.zoom;
      const nextMetrics = getAvatarCropMetrics(
        source.width,
        source.height,
        CROP_FRAME_SIZE,
        nextZoom,
      );
      const clamped = clampAvatarOffset(
        prev.offsetX * ratio,
        prev.offsetY * ratio,
        nextMetrics.maxOffsetX,
        nextMetrics.maxOffsetY,
      );
      return {
        zoom: nextZoom,
        offsetX: clamped.offsetX,
        offsetY: clamped.offsetY,
      };
    });
  };

  const handleReset = () => {
    setCropError(null);
    setCropState({
      zoom: MIN_ZOOM,
      offsetX: 0,
      offsetY: 0,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (dragRef.current) return;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: cropState.offsetX,
      startOffsetY: cropState.offsetY,
    };
    setIsDragging(true);
    setCropError(null);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable in synthetic environments
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - drag.startX;
    const deltaY = e.clientY - drag.startY;

    setCropState((prev) => {
      const currentMetrics = getAvatarCropMetrics(
        source.width,
        source.height,
        CROP_FRAME_SIZE,
        prev.zoom,
      );
      const clamped = clampAvatarOffset(
        drag.startOffsetX + deltaX,
        drag.startOffsetY + deltaY,
        currentMetrics.maxOffsetX,
        currentMetrics.maxOffsetY,
      );
      if (
        clamped.offsetX === prev.offsetX &&
        clamped.offsetY === prev.offsetY
      ) {
        return prev;
      }
      return {
        ...prev,
        offsetX: clamped.offsetX,
        offsetY: clamped.offsetY,
      };
    });
  };

  const endDragSession = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    dragRef.current = null;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors when pointer already detached
      }
    }
  };

  const handleSave = () => {
    setCropError(null);
    try {
      const dataUrl = cropAvatarToDataUrl(source.image, {
        offsetX: cropState.offsetX,
        offsetY: cropState.offsetY,
        zoom: cropState.zoom,
        viewportSize: CROP_FRAME_SIZE,
      });
      onConfirm(dataUrl);
    } catch (err) {
      setCropError(
        err instanceof Error
          ? err.message
          : 'Gagal memproses foto profil. Silakan coba pilih foto lain.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onPointerDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pointerDownOnBackdropRef.current && e.target === e.currentTarget) {
          onCancel();
        }
        pointerDownOnBackdropRef.current = false;
      }}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] dark:border-slate-700/90 p-4 sm:p-5 pb-5 space-y-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={titleId}
              className="text-base font-extrabold text-slate-900 dark:text-slate-100"
            >
              Sesuaikan Foto Profil
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Atur posisi dan perbesaran sebelum menyimpan.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup jendela crop"
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Square 1:1 Interactive Preview Frame */}
        <div className="flex flex-col items-center gap-2.5">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDragSession}
            onPointerCancel={endDragSession}
            onLostPointerCapture={endDragSession}
            style={{
              width: CROP_FRAME_SIZE,
              height: CROP_FRAME_SIZE,
              touchAction: 'none',
            }}
            className={`relative shrink-0 overflow-hidden rounded-3xl bg-white border-2 border-[#00BFA6]/55 dark:border-[#00BFA6]/45 ring-4 ring-slate-100 dark:ring-slate-800/80 shadow-inner touch-none select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              src={source.objectUrl}
              alt="Pratinjau foto profil"
              draggable={false}
              className="pointer-events-none select-none max-w-none max-h-none"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${metrics.baseWidth}px`,
                height: `${metrics.baseHeight}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(-50%, -50%) translate3d(${cropState.offsetX}px, ${cropState.offsetY}px, 0) scale(${cropState.zoom})`,
                transformOrigin: 'center center',
              }}
            />

            {/* Subtle 3x3 framing grid & inner ring */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 rounded-3xl transition-opacity duration-150 ${
                isDragging ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/45 shadow-[0_0_2px_rgba(15,23,42,0.28)]" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/45 shadow-[0_0_2px_rgba(15,23,42,0.28)]" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/45 shadow-[0_0_2px_rgba(15,23,42,0.28)]" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/45 shadow-[0_0_2px_rgba(15,23,42,0.28)]" />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-black/10 dark:ring-white/15"
            />
          </div>

          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Move className="w-3.5 h-3.5 text-[#00897B] dark:text-[#00BFA6]" />
            <span>Geser foto untuk mengatur posisi</span>
          </p>
        </div>

        {/* Zoom Controls Card */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Zoom
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[11px] font-bold tabular-nums text-[#00897B] dark:text-[#00BFA6]">
                {cropState.zoom.toFixed(2)}x
              </span>
            </div>
            <button
              type="button"
              disabled={isDefaultState}
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-[#00BFA6] hover:text-[#00897B] dark:hover:text-[#00BFA6] active:scale-95 transition-all disabled:opacity-45 disabled:pointer-events-none"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={cropState.zoom <= MIN_ZOOM}
              onClick={() => applyZoom(cropState.zoom - ZOOM_BUTTON_STEP)}
              aria-label="Perkecil zoom"
              className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 hover:border-[#00BFA6] active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={ZOOM_STEP}
              value={cropState.zoom}
              onChange={(e) => applyZoom(Number(e.target.value))}
              aria-label="Atur zoom foto profil"
              className="flex-1 h-2 rounded-full accent-[#00897B] dark:accent-[#00BFA6] cursor-pointer"
            />

            <button
              type="button"
              disabled={cropState.zoom >= MAX_ZOOM}
              onClick={() => applyZoom(cropState.zoom + ZOOM_BUTTON_STEP)}
              aria-label="Perbesar zoom"
              className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 hover:border-[#00BFA6] active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {cropError && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {cropError}
          </div>
        )}

        {/* Footer Actions */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200/80 dark:hover:bg-slate-700/80 active:scale-[0.98] transition-all"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="py-2.5 px-4 rounded-xl bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white text-xs font-bold shadow-xs hover:brightness-105 active:scale-[0.98] transition-all"
          >
            Simpan Foto
          </button>
        </div>
      </div>
    </div>
  );
}
