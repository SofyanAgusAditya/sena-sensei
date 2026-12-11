export type SenaMascotPose =
  | 'semangat'
  | 'kagum'
  | 'sedih'
  | 'marah'
  | 'bingung'
  | 'tersipu';

export type SenaMascotSize = 'sm' | 'md' | 'lg';

interface SenaMascotProps {
  pose: SenaMascotPose;
  size?: SenaMascotSize;
  className?: string;
  alt?: string;
}

const POSE_META: Record<SenaMascotPose, { file: string; alt: string }> = {
  semangat: {
    file: 'sena-semangat.jpg',
    alt: 'Sena Sensei berpose semangat',
  },
  kagum: {
    file: 'sena-kagum.jpg',
    alt: 'Sena Sensei berpose kagum',
  },
  sedih: {
    file: 'sena-sedih.jpg',
    alt: 'Sena Sensei berpose sedih menyemangati',
  },
  marah: {
    file: 'sena-marah.jpg',
    alt: 'Sena Sensei berpose tegas menaklukkan kartu bandel',
  },
  bingung: {
    file: 'sena-bingung.jpg',
    alt: 'Sena Sensei berpose bingung mencari data',
  },
  tersipu: {
    file: 'sena-tersipu.jpg',
    alt: 'Sena Sensei berpose tersipu',
  },
};

const SIZE_CLASSES: Record<SenaMascotSize, string> = {
  sm: 'w-14 h-14',
  md: 'w-24 h-24',
  lg: 'w-28 h-28 sm:w-32 sm:h-32',
};

/**
 * Menampilkan gambar maskot chibi Sena Sensei dalam bingkai membulat seragam.
 */
export function SenaMascot({
  pose,
  size = 'md',
  className = '',
  alt,
}: SenaMascotProps) {
  const meta = POSE_META[pose];

  return (
    <img
      src={`${import.meta.env.BASE_URL}mascot/${meta.file}`}
      alt={alt ?? meta.alt}
      width={320}
      height={320}
      decoding="async"
      className={`rounded-2xl object-cover shadow-md ring-2 ring-[#00BFA6]/25 select-none shrink-0 ${SIZE_CLASSES[size]} ${className}`.trim()}
    />
  );
}

/**
 * Memilih pose maskot dan pesan kontekstual berdasarkan persentase skor kuis.
 */
export function getQuizScoreMascot(accuracy: number): {
  pose: SenaMascotPose;
  message: string;
} {
  if (accuracy >= 90) {
    return {
      pose: 'kagum',
      message: 'Sugoi! Sena Sensei kagum dengan hasilmu yang luar biasa!',
    };
  }
  if (accuracy >= 60) {
    return {
      pose: 'semangat',
      message: 'Bagus! Terus pertahankan semangat belajarmu!',
    };
  }
  return {
    pose: 'sedih',
    message:
      'Jangan menyerah ya! Ulangi soal yang salah pelan-pelan, kamu pasti bisa!',
  };
}
