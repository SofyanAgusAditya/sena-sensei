import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
}

/**
 * Full-screen animated splash screen displayed once when the app opens.
 * Fades out smoothly after ~1.4s and unmounts at 1.8s.
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setIsFadingOut(true);
    }, 1400);

    const finishTimer = window.setTimeout(() => {
      onFinish();
    }, 1800);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish]);

  return (
    <div
      role="status"
      aria-label="Memuat aplikasi セナ先生 (Sena Sensei)"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none bg-linear-to-br from-[#00BFA6] via-[#00A896] to-[#00897B] dark:from-[#042F2E] dark:via-[#0B4F4A] dark:to-[#0F172A] transition-all duration-400 ease-out ${
        isFadingOut
          ? 'opacity-0 scale-[1.02] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle ambient shapes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-white/10 dark:bg-[#00BFA6]/10 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-80 h-80 rounded-full bg-teal-950/15 dark:bg-teal-400/10 blur-2xl"
      />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Soft halo glow behind logo */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[36px] bg-white/25 dark:bg-[#00BFA6]/20 blur-xl"
          />
          <div className="relative animate-splash-logo w-32 h-32 sm:w-36 sm:h-36 rounded-3xl shadow-xl bg-white ring-4 ring-white/30 dark:ring-[#00BFA6]/30 overflow-hidden">
            <img
              src={`${import.meta.env.BASE_URL}sena-logo.jpg`}
              alt="Logo セナ先生 (Sena Sensei)"
              loading="eager"
              decoding="sync"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* App title & subtitle */}
        <div className="animate-splash-fade-up mt-6 space-y-1.5">
          <h1 className="font-jp text-3xl sm:text-4xl font-bold tracking-wide text-white drop-shadow-xs">
            セナ先生
          </h1>
          <p className="text-sm font-semibold tracking-wider text-teal-50/95 dark:text-teal-200/90">
            Sena Sensei
          </p>
          <p className="text-xs font-medium text-teal-100/80 dark:text-teal-300/75">
            Belajar Bahasa Jepang
          </p>
        </div>

        {/* Loading bar & subtle dots */}
        <div className="animate-splash-fade-up-delay mt-9 flex flex-col items-center gap-3">
          <div className="w-40 h-1.5 rounded-full bg-white/25 dark:bg-teal-950/70 overflow-hidden">
            <div className="h-full w-full rounded-full bg-white/95 dark:bg-[#00BFA6] animate-splash-progress" />
          </div>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span
              className="w-1.5 h-1.5 rounded-full bg-white/90 dark:bg-[#00BFA6] animate-splash-dot"
              style={{ animationDelay: '0ms' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-white/90 dark:bg-[#00BFA6] animate-splash-dot"
              style={{ animationDelay: '160ms' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-white/90 dark:bg-[#00BFA6] animate-splash-dot"
              style={{ animationDelay: '320ms' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
