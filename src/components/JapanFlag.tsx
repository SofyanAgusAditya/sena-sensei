interface JapanFlagProps {
  className?: string;
}

export function JapanFlag({ className = 'w-6 h-4' }: JapanFlagProps) {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-[4px] border border-slate-200 dark:border-slate-600 bg-white shadow-2xs shrink-0 ${className}`}
      aria-label="Bendera Jepang"
      title="Bahasa Jepang"
    >
      <svg viewBox="0 0 36 24" className="w-full h-full">
        <rect width="36" height="24" fill="#FFFFFF" />
        <circle cx="18" cy="12" r="6.5" fill="#DC2626" />
      </svg>
    </span>
  );
}
