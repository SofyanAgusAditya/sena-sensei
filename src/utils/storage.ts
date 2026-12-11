import type { ReviewRecord, UserProgress } from '../types/learning';

export const STORAGE_KEY = 'nihongo_pwa_state_v1';
export const CURRENT_PROGRESS_VERSION = 1;

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateString(dt);
}

export function createDefaultProgress(): UserProgress {
  return {
    version: CURRENT_PROGRESS_VERSION,
    userName: 'Pelajar Nihongo',
    darkMode: false,
    showFurigana: true,
    speechRate: 0.95,
    xp: 0,
    streak: 1,
    lastActiveDate: getLocalDateString(),
    completedChapters: [],
    completedChoukaiIds: [],
    completedDokkaiIds: [],
    bookmarkedVocabIds: [],
    reviewedItems: {},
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
      : today;

  let streak =
    typeof raw.streak === 'number' && Number.isFinite(raw.streak) && raw.streak >= 1
      ? Math.floor(raw.streak)
      : 1;

  if (lastActive !== today) {
    if (lastActive === yesterday) {
      streak += 1;
    } else {
      streak = 1;
    }
  }

  const speechRate =
    typeof raw.speechRate === 'number' && raw.speechRate >= 0.5 && raw.speechRate <= 1.5
      ? raw.speechRate
      : defaults.speechRate;

  const avatarDataUrl = sanitizeAvatarDataUrl(raw.avatarDataUrl);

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
    xp:
      typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0
        ? Math.floor(raw.xp)
        : defaults.xp,
    streak,
    lastActiveDate: today,
    completedChapters: sanitizeNumberArray(raw.completedChapters),
    completedChoukaiIds: sanitizeStringArray(raw.completedChoukaiIds),
    completedDokkaiIds: sanitizeStringArray(raw.completedDokkaiIds),
    bookmarkedVocabIds: sanitizeStringArray(raw.bookmarkedVocabIds),
    reviewedItems: sanitizeReviewedItems(raw.reviewedItems),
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

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function validateAndParseBackup(
  rawJson: string,
): { ok: true; data: UserProgress } | { ok: false; error: string } {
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
    return { ok: true, data: normalized };
  } catch {
    return {
      ok: false,
      error: 'Gagal membaca file JSON. Pastikan file tidak rusak.',
    };
  }
}
