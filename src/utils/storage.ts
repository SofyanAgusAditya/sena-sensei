import type {
  ActivityCategory,
  CategoryAccuracyStat,
  DailyActivityRecord,
  ReviewRecord,
  UserProgress,
} from '../types/learning';

export const STORAGE_KEY = 'nihongo_pwa_state_v1';
export const CURRENT_PROGRESS_VERSION = 1;
export const DEFAULT_DAILY_NEW_CARD_LIMIT = 15;
export const DEFAULT_MAX_REVIEW_PER_SESSION = 50;
export const DAILY_NEW_CARD_LIMIT_OPTIONS = [5, 10, 15, 20, 30, null] as const;
export const MAX_REVIEW_PER_SESSION_OPTIONS = [20, 50, 100, null] as const;
export const BACKUP_REMINDER_INTERVAL_DAYS = 14;
export const BACKUP_REMINDER_DISMISSED_KEY = 'sena_backup_reminder_dismissed_v1';
export const ACTIVITY_HISTORY_MAX_DAYS = 365;
export const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
  'vocab',
  'kanji',
  'bunpo',
  'kana',
  'conjugation',
  'numbers',
] as const;

const ACTIVITY_CATEGORY_SET = new Set<string>(ACTIVITY_CATEGORIES);
const DATE_STRING_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;
const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ags',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNewCardsIntroducedToday(
  progress: Pick<UserProgress, 'newCardsTodayCount' | 'newCardsTodayDate'>,
  today: string = getLocalDateString(),
): number {
  return progress.newCardsTodayDate === today
    ? Math.max(0, Math.floor(progress.newCardsTodayCount))
    : 0;
}

export function getPreviousDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateString(dt);
}

/**
 * Compute whole calendar days between two YYYY-MM-DD local date strings.
 * Returns null when either date string is malformed.
 */
export function getDaysBetweenDates(
  fromDateStr: string,
  toDateStr: string = getLocalDateString(),
): number | null {
  if (!DATE_STRING_RE.test(fromDateStr) || !DATE_STRING_RE.test(toDateStr)) {
    return null;
  }
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((toUtc - fromUtc) / MS_PER_DAY);
}

/**
 * Return true once the user has meaningful learning progress worth backing up.
 */
export function hasLearningProgress(
  progress: UserProgress,
  srsCount = 0,
): boolean {
  return (
    progress.xp > 0 ||
    progress.completedChapters.length > 0 ||
    progress.completedChoukaiIds.length > 0 ||
    progress.completedDokkaiIds.length > 0 ||
    progress.bookmarkedVocabIds.length > 0 ||
    Object.keys(progress.reviewedItems).length > 0 ||
    Object.keys(progress.dailyActivity).length > 0 ||
    srsCount > 0
  );
}

/**
 * Determine whether the backup reminder banner should be displayed.
 */
export function shouldShowBackupReminder(
  progress: UserProgress,
  srsCount = 0,
  today: string = getLocalDateString(),
): boolean {
  if (!hasLearningProgress(progress, srsCount)) return false;
  if (!progress.lastBackupDate) return true;
  const daysSince = getDaysBetweenDates(progress.lastBackupDate, today);
  return daysSince === null || daysSince > BACKUP_REMINDER_INTERVAL_DAYS;
}

/**
 * Format a YYYY-MM-DD date string into a readable Indonesian label (e.g. "11 Des 2026").
 */
export function formatBackupDateId(dateStr: string): string {
  if (!DATE_STRING_RE.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const monthLabel = MONTH_NAMES_ID[m - 1];
  if (!monthLabel) return dateStr;
  return `${d} ${monthLabel} ${y}`;
}

/**
 * Format a YYYY-MM-DD date string with Indonesian short weekday (e.g. "Jum, 11 Des 2026").
 */
export function formatDateWithDayId(dateStr: string): string {
  if (!DATE_STRING_RE.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dayLabel = DAY_NAMES_ID[dt.getDay()] ?? '';
  const monthLabel = MONTH_NAMES_ID[m - 1];
  if (!monthLabel) return dateStr;
  return `${dayLabel}, ${d} ${monthLabel} ${y}`;
}

/**
 * Format an estimated study duration in minutes into a concise Indonesian label.
 */
export function formatStudyDurationId(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '0 mnt';
  if (totalMinutes < 1) return '< 1 mnt';
  const rounded = Math.round(totalMinutes);
  if (rounded < 60) return `${rounded} mnt`;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins === 0 ? `${hours} jam` : `${hours} jam ${mins} mnt`;
}

export interface DailyActivityDelta {
  cardsReviewed?: number;
  quizAnswered?: number;
  quizCorrect?: number;
  studyMinutesDelta?: number;
  category?: ActivityCategory;
  categoryCorrect?: boolean;
}

function roundMinutes2(minutes: number): number {
  return Math.min(1440, Math.max(0, Math.round(minutes * 100) / 100));
}

function toNonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

/**
 * Keep only daily activity entries within the last ACTIVITY_HISTORY_MAX_DAYS (365 days).
 */
export function pruneDailyActivity(
  map: Record<string, DailyActivityRecord>,
  today: string = getLocalDateString(),
): Record<string, DailyActivityRecord> {
  const result: Record<string, DailyActivityRecord> = {};
  for (const record of Object.values(map)) {
    if (!DATE_STRING_RE.test(record.date)) continue;
    const daysAgo = getDaysBetweenDates(record.date, today);
    if (daysAgo === null || daysAgo >= ACTIVITY_HISTORY_MAX_DAYS) continue;
    result[record.date] = record;
  }
  return result;
}

/**
 * Safely parse and prune dailyActivity from localStorage or JSON backup.
 */
export function sanitizeDailyActivity(
  raw: unknown,
  today: string = getLocalDateString(),
): Record<string, DailyActivityRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const entries: [string, unknown][] = Array.isArray(raw)
    ? raw.map((item, idx) => [String(idx), item])
    : Object.entries(raw);

  const collected: Record<string, DailyActivityRecord> = {};

  for (const [key, value] of entries) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const rec = value as Record<string, unknown>;
    const date =
      typeof rec.date === 'string' && DATE_STRING_RE.test(rec.date)
        ? rec.date
        : DATE_STRING_RE.test(key)
          ? key
          : null;
    if (!date) continue;

    const cardsReviewed = toNonNegInt(rec.cardsReviewed);
    const quizAnswered = toNonNegInt(rec.quizAnswered);
    const quizCorrect = Math.min(quizAnswered, toNonNegInt(rec.quizCorrect));
    const studyMinutes =
      typeof rec.studyMinutes === 'number' &&
      Number.isFinite(rec.studyMinutes) &&
      rec.studyMinutes >= 0
        ? roundMinutes2(rec.studyMinutes)
        : 0;

    const categories: Partial<Record<ActivityCategory, CategoryAccuracyStat>> =
      {};
    if (
      rec.categories &&
      typeof rec.categories === 'object' &&
      !Array.isArray(rec.categories)
    ) {
      for (const [catKey, catVal] of Object.entries(rec.categories)) {
        if (!ACTIVITY_CATEGORY_SET.has(catKey)) continue;
        if (!catVal || typeof catVal !== 'object' || Array.isArray(catVal)) {
          continue;
        }
        const stat = catVal as Record<string, unknown>;
        const total = toNonNegInt(stat.total);
        const correct = Math.min(total, toNonNegInt(stat.correct));
        if (total > 0) {
          categories[catKey as ActivityCategory] = { correct, total };
        }
      }
    }

    collected[date] = {
      date,
      cardsReviewed,
      quizAnswered,
      quizCorrect,
      studyMinutes,
      categories,
    };
  }

  return pruneDailyActivity(collected, today);
}

/**
 * Record an activity increment onto the given date's DailyActivityRecord and prune > 365 days.
 */
export function recordDailyActivityEntry(
  prevMap: Record<string, DailyActivityRecord>,
  delta: DailyActivityDelta,
  today: string = getLocalDateString(),
): Record<string, DailyActivityRecord> {
  const existing = prevMap[today] ?? {
    date: today,
    cardsReviewed: 0,
    quizAnswered: 0,
    quizCorrect: 0,
    studyMinutes: 0,
    categories: {},
  };

  const nextCategories: Partial<
    Record<ActivityCategory, CategoryAccuracyStat>
  > = { ...existing.categories };

  if (delta.category) {
    const prevCat = existing.categories[delta.category] ?? {
      correct: 0,
      total: 0,
    };
    nextCategories[delta.category] = {
      correct: prevCat.correct + (delta.categoryCorrect ? 1 : 0),
      total: prevCat.total + 1,
    };
  }

  const nextRecord: DailyActivityRecord = {
    date: today,
    cardsReviewed: existing.cardsReviewed + Math.max(0, delta.cardsReviewed ?? 0),
    quizAnswered: existing.quizAnswered + Math.max(0, delta.quizAnswered ?? 0),
    quizCorrect: existing.quizCorrect + Math.max(0, delta.quizCorrect ?? 0),
    studyMinutes: roundMinutes2(
      existing.studyMinutes + Math.max(0, delta.studyMinutesDelta ?? 0),
    ),
    categories: nextCategories,
  };

  return pruneDailyActivity(
    {
      ...prevMap,
      [today]: nextRecord,
    },
    today,
  );
}

export function createDefaultProgress(): UserProgress {
  return {
    version: CURRENT_PROGRESS_VERSION,
    userName: 'Pelajar Nihongo',
    darkMode: false,
    showFurigana: true,
    speechRate: 0.95,
    hapticEnabled: true,
    xp: 0,
    streak: 0,
    longestStreak: 0,
    lastActiveDate: '',
    dailyNewCardLimit: DEFAULT_DAILY_NEW_CARD_LIMIT,
    maxReviewPerSession: DEFAULT_MAX_REVIEW_PER_SESSION,
    newCardsTodayCount: 0,
    newCardsTodayDate: '',
    completedChapters: [],
    completedChoukaiIds: [],
    completedDokkaiIds: [],
    bookmarkedVocabIds: [],
    reviewedItems: {},
    dailyActivity: {},
  };
}

function sanitizeReviewedItems(
  raw: unknown,
): Record<string, ReviewRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, ReviewRecord> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Record<string, unknown>;
    if (typeof rec.lastReviewed === 'string' && typeof rec.count === 'number') {
      result[key] = {
        lastReviewed: rec.lastReviewed,
        count: Math.max(0, Math.floor(rec.count)),
        needsReview: Boolean(rec.needsReview),
      };
    }
  }
  return result;
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((item): item is string => typeof item === 'string')));
}

function sanitizeNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter(
        (item): item is number =>
          typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 50,
      ),
    ),
  ).sort((a, b) => a - b);
}

function sanitizeAvatarDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  if (raw.length > 300_000) return undefined;
  if (
    !/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(raw)
  ) {
    return undefined;
  }
  return raw;
}

export function normalizeProgress(raw: Record<string, unknown>): UserProgress {
  const defaults = createDefaultProgress();
  const today = getLocalDateString();
  const yesterday = getPreviousDateString(today);

  const lastActive =
    typeof raw.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastActiveDate)
      ? raw.lastActiveDate
      : '';

  const rawStreak =
    typeof raw.streak === 'number' && Number.isFinite(raw.streak) && raw.streak >= 0
      ? Math.floor(raw.streak)
      : 0;

  let streak = rawStreak;

  if (!lastActive || lastActive < yesterday) {
    streak = 0;
  }

  const rawLongestStreak =
    typeof raw.longestStreak === 'number' &&
    Number.isFinite(raw.longestStreak) &&
    raw.longestStreak >= 0
      ? Math.floor(raw.longestStreak)
      : 0;
  const longestStreak = Math.max(rawLongestStreak, rawStreak, streak);

  const dailyActivity = sanitizeDailyActivity(raw.dailyActivity, today);

  const speechRate =
    typeof raw.speechRate === 'number' && raw.speechRate >= 0.5 && raw.speechRate <= 1.5
      ? raw.speechRate
      : defaults.speechRate;

  const dailyNewCardLimit =
    raw.dailyNewCardLimit === null
      ? null
      : typeof raw.dailyNewCardLimit === 'number' &&
          Number.isInteger(raw.dailyNewCardLimit) &&
          raw.dailyNewCardLimit > 0
        ? raw.dailyNewCardLimit
        : defaults.dailyNewCardLimit;

  const maxReviewPerSession =
    raw.maxReviewPerSession === null
      ? null
      : typeof raw.maxReviewPerSession === 'number' &&
          Number.isInteger(raw.maxReviewPerSession) &&
          raw.maxReviewPerSession > 0
        ? raw.maxReviewPerSession
        : defaults.maxReviewPerSession;

  const rawNewCardsDate =
    typeof raw.newCardsTodayDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.newCardsTodayDate)
      ? raw.newCardsTodayDate
      : '';

  const rawNewCardsCount =
    typeof raw.newCardsTodayCount === 'number' &&
    Number.isFinite(raw.newCardsTodayCount) &&
    raw.newCardsTodayCount >= 0
      ? Math.floor(raw.newCardsTodayCount)
      : 0;

  const newCardsTodayDate = rawNewCardsDate === today ? today : '';
  const newCardsTodayCount = rawNewCardsDate === today ? rawNewCardsCount : 0;

  const avatarDataUrl = sanitizeAvatarDataUrl(raw.avatarDataUrl);

  const preferredVoiceURI =
    typeof raw.preferredVoiceURI === 'string' &&
    raw.preferredVoiceURI.trim().length > 0
      ? raw.preferredVoiceURI.trim().slice(0, 200)
      : undefined;

  const lastBackupDate =
    typeof raw.lastBackupDate === 'string' &&
    DATE_STRING_RE.test(raw.lastBackupDate)
      ? raw.lastBackupDate
      : undefined;

  return {
    version: CURRENT_PROGRESS_VERSION,
    userName:
      typeof raw.userName === 'string' && raw.userName.trim().length > 0
        ? raw.userName.trim().slice(0, 40)
        : defaults.userName,
    ...(avatarDataUrl ? { avatarDataUrl } : {}),
    darkMode: typeof raw.darkMode === 'boolean' ? raw.darkMode : defaults.darkMode,
    showFurigana:
      typeof raw.showFurigana === 'boolean' ? raw.showFurigana : defaults.showFurigana,
    speechRate,
    ...(preferredVoiceURI ? { preferredVoiceURI } : {}),
    hapticEnabled:
      typeof raw.hapticEnabled === 'boolean'
        ? raw.hapticEnabled
        : defaults.hapticEnabled,
    ...(lastBackupDate ? { lastBackupDate } : {}),
    xp:
      typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0
        ? Math.floor(raw.xp)
        : defaults.xp,
    streak,
    longestStreak,
    lastActiveDate: lastActive,
    dailyNewCardLimit,
    maxReviewPerSession,
    newCardsTodayCount,
    newCardsTodayDate,
    completedChapters: sanitizeNumberArray(raw.completedChapters),
    completedChoukaiIds: sanitizeStringArray(raw.completedChoukaiIds),
    completedDokkaiIds: sanitizeStringArray(raw.completedDokkaiIds),
    bookmarkedVocabIds: sanitizeStringArray(raw.bookmarkedVocabIds),
    reviewedItems: sanitizeReviewedItems(raw.reviewedItems),
    dailyActivity,
  };
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultProgress();
      saveProgress(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createDefaultProgress();
    }
    const normalized = normalizeProgress(parsed as Record<string, unknown>);
    saveProgress(normalized);
    return normalized;
  } catch {
    return createDefaultProgress();
  }
}

export interface StorageQuotaWarning {
  code: 'quota_exceeded' | 'write_failed';
  storageKey: string;
  message: string;
  timestamp: number;
}

let activeStorageWarning: StorageQuotaWarning | null = null;
const storageWarningListeners = new Set<() => void>();

function notifyStorageWarningListeners(): void {
  for (const listener of storageWarningListeners) {
    listener();
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: unknown; code?: unknown };
  return (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    candidate.code === 22 ||
    candidate.code === 1014
  );
}

export function reportStorageWriteError(storageKey: string, err: unknown): void {
  const quotaExceeded = isQuotaExceededError(err);
  activeStorageWarning = {
    code: quotaExceeded ? 'quota_exceeded' : 'write_failed',
    storageKey,
    message: quotaExceeded
      ? 'Penyimpanan browser penuh sehingga perubahan terbaru gagal disimpan. Segera lakukan Export Backup JSON atau hapus/ganti foto profil dengan ukuran lebih kecil.'
      : 'Gagal menyimpan data ke penyimpanan browser. Segera lakukan Export Backup JSON agar progres belajarmu tetap aman.',
    timestamp: Date.now(),
  };
  notifyStorageWarningListeners();
}

export function clearStorageWriteWarning(storageKey?: string): void {
  if (!activeStorageWarning) return;
  if (storageKey && activeStorageWarning.storageKey !== storageKey) return;
  activeStorageWarning = null;
  notifyStorageWarningListeners();
}

export function getStorageWriteWarning(): StorageQuotaWarning | null {
  return activeStorageWarning;
}

export function subscribeStorageWriteWarning(listener: () => void): () => void {
  storageWarningListeners.add(listener);
  return () => {
    storageWarningListeners.delete(listener);
  };
}

export function safeLocalStorageSetItem(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, value);
    clearStorageWriteWarning(key);
    return true;
  } catch (err) {
    reportStorageWriteError(key, err);
    return false;
  }
}

export function saveProgress(progress: UserProgress): void {
  safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(progress));
}

export function validateAndParseBackup(
  rawJson: string,
):
  | { ok: true; data: UserProgress; raw: Record<string, unknown> }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        error: 'Format file JSON tidak valid. Pastikan memilih file backup セナ先生 (Sena Sensei) yang benar.',
      };
    }

    const obj = parsed as Record<string, unknown>;
    const hasExpectedKeys =
      'completedChapters' in obj || 'xp' in obj || 'streak' in obj || 'version' in obj;
    if (!hasExpectedKeys) {
      return {
        ok: false,
        error: 'File JSON tidak mengandung struktur data progres belajar セナ先生 (Sena Sensei).',
      };
    }

    const normalized = normalizeProgress(obj);
    return { ok: true, data: normalized, raw: obj };
  } catch {
    return {
      ok: false,
      error: 'Gagal membaca file JSON. Pastikan file tidak rusak.',
    };
  }
}
