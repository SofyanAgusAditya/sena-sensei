export interface ShuffledOption {
  text: string;
  originalIndex: number;
}

export interface ShuffledQuestionOptions {
  options: ShuffledOption[];
  correctIndex: number;
}

/**
 * Shuffle multiple-choice options once using Fisher-Yates and track the mapped correct index.
 */
export function shuffleQuestionOptions(
  options: string[],
  correctIndex: number,
): ShuffledQuestionOptions {
  const mapped: ShuffledOption[] = options.map((text, originalIndex) => ({
    text,
    originalIndex,
  }));

  for (let i = mapped.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mapped[i], mapped[j]] = [mapped[j], mapped[i]];
  }

  const nextCorrectIndex = mapped.findIndex(
    (opt) => opt.originalIndex === correctIndex,
  );

  return {
    options: mapped,
    correctIndex: nextCorrectIndex,
  };
}

/**
 * Build a stable per-session map of shuffled options keyed by exercise ID.
 */
export function buildShuffledOptionsMap<
  T extends { id: string; options: string[]; correctIndex: number },
>(items: T[]): Record<string, ShuffledQuestionOptions> {
  const map: Record<string, ShuffledQuestionOptions> = {};
  for (const item of items) {
    map[item.id] = shuffleQuestionOptions(item.options, item.correctIndex);
  }
  return map;
}

export function resolveShuffledOptions<
  T extends { id: string; options: string[]; correctIndex: number },
>(
  map: Record<string, ShuffledQuestionOptions>,
  item: T,
): ShuffledQuestionOptions {
  return (
    map[item.id] ?? {
      options: item.options.map((text, originalIndex) => ({
        text,
        originalIndex,
      })),
      correctIndex: item.correctIndex,
    }
  );
}
