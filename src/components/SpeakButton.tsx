import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { isSpeechSupported, speakJapanese } from '../utils/speech';

interface SpeakButtonProps {
  text: string;
  rate?: number;
  label?: string;
  size?: 'sm' | 'md';
  variant?: 'subtle' | 'teal';
  className?: string;
}

export function SpeakButton({
  text,
  rate = 0.95,
  label,
  size = 'sm',
  variant = 'subtle',
  className = '',
}: SpeakButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const supported = isSpeechSupported();

  useEffect(() => {
    return () => {
      // Keep global speech uninterrupted unless explicitly cancelled elsewhere
    };
  }, []);

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!supported) return;

    speakJapanese(text, {
      rate,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const sizeClass =
    size === 'md'
      ? label
        ? 'px-3.5 py-2 text-xs font-semibold gap-1.5'
        : 'w-10 h-10'
      : label
        ? 'px-2.5 py-1.5 text-xs font-medium gap-1'
        : 'w-8 h-8';

  const variantClass =
    variant === 'teal'
      ? speaking
        ? 'bg-[#00897B] text-white shadow-sm ring-2 ring-[#00BFA6]/40'
        : 'bg-linear-to-r from-[#00BFA6] to-[#00897B] text-white shadow-xs hover:brightness-105'
      : speaking
        ? 'bg-[#E0F7FA] text-[#00897B] border-[#00BFA6] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-600'
        : 'bg-slate-50 text-slate-600 border-[#E2E8F0] hover:bg-teal-50 hover:text-[#00897B] hover:border-teal-200 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-teal-950/50 dark:hover:text-teal-300';

  return (
    <button
      type="button"
      onClick={handlePlay}
      disabled={!supported}
      aria-label={label ? `${label}: ${text}` : `Putar suara ${text}`}
      title={
        supported
          ? 'Dengarkan pelafalan bahasa Jepang (ja-JP)'
          : 'Web Speech API tidak tersedia di browser ini'
      }
      className={`inline-flex items-center justify-center rounded-xl border border-transparent transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${
        variant === 'subtle' ? 'border' : ''
      } ${sizeClass} ${variantClass} ${className}`}
    >
      <Volume2 className={`${size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} ${speaking ? 'animate-pulse' : ''}`} />
      {label && <span>{label}</span>}
    </button>
  );
}
