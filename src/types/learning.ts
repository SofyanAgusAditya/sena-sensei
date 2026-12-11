export type MinnaLevel = 1 | 2;

export type VocabCategory = 'main' | 'reference';

export interface VocabItem {
  id: string;
  minnaLevel: MinnaLevel;
  chapter: number;
  category: VocabCategory;
  japanese: string;
  furigana: string;
  meaning: string;
  notes?: string;
  isCustom?: boolean;
}

export interface BunpoExample {
  japanese: string;
  furigana: string;
  meaning: string;
}

export interface BunpoItem {
  id: string;
  minnaLevel: MinnaLevel;
  chapter: number;
  pattern: string;
  meaning: string;
  explanation: string;
  examples: BunpoExample[];
  isCustom?: boolean;
}

export type KanjiLevel = 'N5' | 'N4' | 'N3';

export interface KanjiExample {
  word: string;
  reading: string;
  meaning: string;
}

export interface KanjiItem {
  id: string;
  character: string;
  level: KanjiLevel;
  meaning: string;
  onyomi: string[];
  kunyomi: string[];
  examples: KanjiExample[];
  chapter?: number;
  mnemonic?: string;
  isCustom?: boolean;
}

export interface CustomLearningData {
  vocab: VocabItem[];
  kanji: KanjiItem[];
  bunpo: BunpoItem[];
}

export interface LearningDataPool {
  vocab: VocabItem[];
  kanji: KanjiItem[];
  bunpo: BunpoItem[];
}

export interface ChoukaiItem {
  id: string;
  minnaLevel: MinnaLevel;
  chapter: number;
  title: string;
  japanese: string;
  furigana: string;
  meaning: string;
  question: string;
  options: string[];
  correctIndex: number;
  hint?: string;
}

export interface DokkaiSentence {
  japanese: string;
  furigana: string;
  meaning: string;
}

export interface DokkaiItem {
  id: string;
  minnaLevel: MinnaLevel;
  chapter: number;
  title: string;
  subtitle: string;
  sentences: DokkaiSentence[];
  question: string;
  options: string[];
  correctIndex: number;
}

export interface SessionsData {
  choukai: ChoukaiItem[];
  dokkai: DokkaiItem[];
}

export interface ChapterMeta {
  minnaLevel: MinnaLevel;
  chapter: number;
  title: string;
  jpTheme: string;
}

export interface ReviewRecord {
  lastReviewed: string;
  count: number;
  needsReview?: boolean;
}

export interface UserProgress {
  version: number;
  userName: string;
  avatarDataUrl?: string;
  darkMode: boolean;
  showFurigana: boolean;
  speechRate: number;
  xp: number;
  streak: number;
  lastActiveDate: string;
  completedChapters: number[];
  completedChoukaiIds: string[];
  completedDokkaiIds: string[];
  bookmarkedVocabIds: string[];
  reviewedItems: Record<string, ReviewRecord>;
}

export type TabId = 'home' | 'path' | 'quiz' | 'kana' | 'profile';

export type ChapterSubTab = 'kotoba' | 'bunpo' | 'kanji' | 'latihan';

export type SrsItemType = 'vocab' | 'kanji' | 'bunpo';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsItemState {
  itemId: string;
  itemType: SrsItemType;
  interval: number;
  easeFactor: number;
  repetitions: number;
  nextReviewDate: string;
  wrongCount: number;
  lastReviewed?: string;
}

export type SrsStoreMap = Record<string, SrsItemState>;

export type QuizCategory =
  | 'mixed'
  | 'vocab_main'
  | 'vocab_reference'
  | 'kanji'
  | 'bunpo';

export type QuizSourceMode = 'chapters' | 'wrong';

export type SubView =
  | { type: 'chapter'; chapter: number; initialTab?: ChapterSubTab }
  | { type: 'choukai'; chapterFilter?: number }
  | { type: 'dokkai'; chapterFilter?: number }
  | { type: 'review' }
  | { type: 'kanji' }
  | { type: 'vocab' }
  | { type: 'bunpo' };
