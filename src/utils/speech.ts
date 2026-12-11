export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceURI?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export interface JapaneseVoiceState {
  supported: boolean;
  voicesReady: boolean;
  voices: SpeechSynthesisVoice[];
  hasJapaneseVoice: boolean;
}

export const MISSING_JA_VOICE_HINT =
  'Suara bahasa Jepang (ja-JP) belum terpasang di perangkat ini. Di Android, buka Pengaturan → Sistem / Manajemen Umum → Bahasa & Input → Text-to-Speech (Pengucapan Teks) → Layanan Ucapan Google → unduh data suara Bahasa Jepang, lalu muat ulang aplikasi.';

export const MISSING_JA_VOICE_SHORT_TIP =
  'Suara bahasa Jepang (ja-JP) belum terpasang. Pasang di Pengaturan Android → Text-to-Speech → Bahasa Jepang.';

let activePreferredVoiceURI: string | undefined;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let voicesInitialized = false;
let fallbackTimerId: number | null = null;
let lastVoiceSignature = '';
const voiceListeners = new Set<() => void>();

let cachedVoiceState: JapaneseVoiceState = {
  supported: isSpeechSupported(),
  voicesReady: !isSpeechSupported(),
  voices: [],
  hasJapaneseVoice: false,
};

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeech(): void {
  activeUtterance = null;
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors from browser speech engine teardown
  }
}

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/[〜～]/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/―/g, '、')
    .trim();
}

/**
 * Prioritize kana reading (furigana) for TTS pronunciation so kanji readings
 * such as 一日 (ついたち) are spoken accurately, falling back to original text.
 */
export function resolveSpeechText(
  furigana: string | null | undefined,
  fallback: string,
): string {
  if (typeof furigana === 'string') {
    const trimmed = furigana.trim();
    if (trimmed.length > 0 && cleanSpeechText(trimmed).length > 0) {
      return trimmed;
    }
  }
  return fallback;
}

function normalizeLang(lang: string): string {
  return lang.toLowerCase().replace('_', '-');
}

function isJapaneseVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = normalizeLang(voice.lang);
  return lang === 'ja' || lang === 'ja-jp' || lang.startsWith('ja-');
}

function sortJapaneseVoices(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice[] {
  return [...voices].sort((a, b) => {
    const aExact = normalizeLang(a.lang) === 'ja-jp' ? 0 : 1;
    const bExact = normalizeLang(b.lang) === 'ja-jp' ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    const aLocal = a.localService ? 0 : 1;
    const bLocal = b.localService ? 0 : 1;
    if (aLocal !== bLocal) return aLocal - bLocal;
    return a.name.localeCompare(b.name);
  });
}

function buildVoiceSignature(voices: SpeechSynthesisVoice[]): string {
  return voices.map((v) => `${v.voiceURI}|${v.name}|${v.lang}`).join(';;');
}

function notifyVoiceListeners(): void {
  for (const listener of voiceListeners) {
    listener();
  }
}

function refreshVoices(forceReady: boolean): void {
  const supported = isSpeechSupported();
  if (!supported) {
    if (!cachedVoiceState.supported && cachedVoiceState.voicesReady) return;
    cachedVoiceState = {
      supported: false,
      voicesReady: true,
      voices: [],
      hasJapaneseVoice: false,
    };
    lastVoiceSignature = '';
    notifyVoiceListeners();
    return;
  }

  let allVoices: SpeechSynthesisVoice[] = [];
  try {
    allVoices = window.speechSynthesis.getVoices();
  } catch {
    allVoices = [];
  }

  const jaVoices = sortJapaneseVoices(allVoices.filter(isJapaneseVoice));
  const nextReady = forceReady || allVoices.length > 0;
  const nextSignature = buildVoiceSignature(jaVoices);

  if (nextReady && fallbackTimerId !== null) {
    window.clearTimeout(fallbackTimerId);
    fallbackTimerId = null;
  }

  if (
    cachedVoiceState.supported === supported &&
    cachedVoiceState.voicesReady === nextReady &&
    lastVoiceSignature === nextSignature
  ) {
    return;
  }

  lastVoiceSignature = nextSignature;
  cachedVoiceState = {
    supported: true,
    voicesReady: nextReady,
    voices: jaVoices,
    hasJapaneseVoice: jaVoices.length > 0,
  };
  notifyVoiceListeners();
}

function ensureVoicesInitialized(): void {
  if (voicesInitialized) return;
  voicesInitialized = true;

  if (!isSpeechSupported()) {
    refreshVoices(true);
    return;
  }

  refreshVoices(false);

  const handleVoicesChanged = () => {
    refreshVoices(true);
  };

  try {
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener(
        'voiceschanged',
        handleVoicesChanged,
      );
    } else {
      window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
    }
  } catch {
    // Ignore listener registration errors in restricted browsers
  }

  // Some mobile browsers do not emit voiceschanged when zero voices exist
  if (!cachedVoiceState.voicesReady) {
    fallbackTimerId = window.setTimeout(() => {
      fallbackTimerId = null;
      refreshVoices(true);
    }, 1200);
  }
}

export function getJapaneseVoices(): SpeechSynthesisVoice[] {
  ensureVoicesInitialized();
  return cachedVoiceState.voices;
}

export function getJapaneseVoiceState(): JapaneseVoiceState {
  ensureVoicesInitialized();
  return cachedVoiceState;
}

export function subscribeJapaneseVoices(listener: () => void): () => void {
  ensureVoicesInitialized();
  voiceListeners.add(listener);
  return () => {
    voiceListeners.delete(listener);
  };
}

export function setPreferredJapaneseVoiceURI(voiceURI?: string): void {
  const trimmed = voiceURI?.trim();
  activePreferredVoiceURI = trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export function getPreferredJapaneseVoiceURI(): string | undefined {
  return activePreferredVoiceURI;
}

function findJapaneseVoice(
  preferredVoiceURI?: string,
): SpeechSynthesisVoice | undefined {
  const jaVoices = getJapaneseVoices();
  if (!jaVoices.length) return undefined;

  const targetURI = preferredVoiceURI?.trim() || activePreferredVoiceURI;
  if (targetURI) {
    const matched = jaVoices.find(
      (v) => v.voiceURI === targetURI || v.name === targetURI,
    );
    if (matched) return matched;
  }

  return (
    jaVoices.find((v) => normalizeLang(v.lang) === 'ja-jp') ?? jaVoices[0]
  );
}

export function speakJapanese(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSupported()) {
    options.onError?.();
    return false;
  }

  const cleaned = cleanSpeechText(text);
  if (!cleaned) {
    options.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'ja-JP';
    utterance.rate = options.rate ?? 0.95;
    utterance.pitch = options.pitch ?? 1;

    const jaVoice = findJapaneseVoice(options.voiceURI);
    if (jaVoice) {
      utterance.voice = jaVoice;
      utterance.lang = jaVoice.lang || 'ja-JP';
    }

    activeUtterance = utterance;
    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      options.onEnd?.();
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      options.onError?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    activeUtterance = null;
    options.onError?.();
    return false;
  }
}
