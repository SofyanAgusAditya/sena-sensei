import { useCallback, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'offline'
  | 'error';

export interface PwaUpdateController {
  needRefresh: boolean;
  showPrompt: boolean;
  isUpdating: boolean;
  checkStatus: UpdateCheckStatus;
  statusMessage: string | null;
  checkForUpdate: () => Promise<void>;
  applyUpdate: () => Promise<void>;
  dismissPrompt: () => void;
}

const BACKGROUND_CHECK_COOLDOWN_MS = 30_000;
const INSTALL_WAIT_TIMEOUT_MS = 15_000;
const RELOAD_FALLBACK_TIMEOUT_MS = 4_000;

function waitForInstallingWorker(
  worker: ServiceWorker,
  timeoutMs = INSTALL_WAIT_TIMEOUT_MS,
): Promise<'installed' | 'redundant' | 'timeout'> {
  if (worker.state === 'installed') return Promise.resolve('installed');
  if (worker.state === 'redundant') return Promise.resolve('redundant');

  return new Promise((resolve) => {
    let settled = false;

    const finish = (result: 'installed' | 'redundant' | 'timeout') => {
      if (settled) return;
      settled = true;
      worker.removeEventListener('statechange', handleStateChange);
      window.clearTimeout(timerId);
      resolve(result);
    };

    const handleStateChange = () => {
      if (worker.state === 'installed') {
        finish('installed');
      } else if (worker.state === 'redundant') {
        finish('redundant');
      }
    };

    const timerId = window.setTimeout(() => finish('timeout'), timeoutMs);
    worker.addEventListener('statechange', handleStateChange);
  });
}

export function usePwaUpdate(): PwaUpdateController {
  const [isPromptDismissed, setIsPromptDismissed] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(
    undefined,
  );
  const needRefreshRef = useRef(false);
  const isCheckingRef = useRef(false);
  const isUpdatingRef = useRef(false);
  const lastBackgroundCheckRef = useRef(0);
  const reloadFallbackTimerRef = useRef<number | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_swScriptUrl, registration) {
      registrationRef.current = registration;
      if (registration?.waiting) {
        needRefreshRef.current = true;
        setNeedRefresh(true);
        setIsPromptDismissed(false);
        setCheckStatus('update-available');
        setStatusMessage('Update tersedia!');
      }
    },
    onNeedRefresh() {
      needRefreshRef.current = true;
      setIsPromptDismissed(false);
      setCheckStatus('update-available');
      setStatusMessage('Update tersedia!');
    },
    onRegisterError(_error) {
      // Abaikan error registrasi SW di mode pengembangan atau browser yang membatasi SW
    },
  });

  useEffect(() => {
    needRefreshRef.current = needRefresh;
  }, [needRefresh]);

  useEffect(() => {
    return () => {
      if (reloadFallbackTimerRef.current !== null) {
        window.clearTimeout(reloadFallbackTimerRef.current);
      }
    };
  }, []);

  const resolveRegistration = useCallback(async () => {
    if (registrationRef.current) return registrationRef.current;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return undefined;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      registrationRef.current = reg;
      return reg;
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    const runBackgroundCheck = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const now = Date.now();
      if (now - lastBackgroundCheckRef.current < BACKGROUND_CHECK_COOLDOWN_MS) {
        return;
      }
      lastBackgroundCheckRef.current = now;

      try {
        const reg = await resolveRegistration();
        await reg?.update();
      } catch {
        // Pengecekan latar belakang tidak boleh mengganggu pengalaman pengguna
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runBackgroundCheck();
      }
    };

    const handleOnline = () => {
      void runBackgroundCheck();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
    };
  }, [resolveRegistration]);

  const checkForUpdate = useCallback(async () => {
    if (isCheckingRef.current || isUpdatingRef.current) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCheckStatus('offline');
      setStatusMessage('Sedang offline — hubungkan internet untuk cek update');
      return;
    }

    if (needRefreshRef.current) {
      setCheckStatus('update-available');
      setStatusMessage('Update tersedia!');
      return;
    }

    isCheckingRef.current = true;
    setCheckStatus('checking');
    setStatusMessage('Mengecek...');

    try {
      const registration = await resolveRegistration();
      if (!registration) {
        setCheckStatus('up-to-date');
        setStatusMessage('Aplikasi sudah versi terbaru');
        return;
      }

      await registration.update();

      if (registration.waiting || needRefreshRef.current) {
        needRefreshRef.current = true;
        setNeedRefresh(true);
        setCheckStatus('update-available');
        setStatusMessage('Update tersedia!');
        return;
      }

      if (registration.installing) {
        const outcome = await waitForInstallingWorker(registration.installing);
        if (
          outcome === 'installed' &&
          (navigator.serviceWorker.controller || registration.waiting)
        ) {
          needRefreshRef.current = true;
          setNeedRefresh(true);
          setCheckStatus('update-available');
          setStatusMessage('Update tersedia!');
          return;
        }
        if (outcome === 'redundant') {
          setCheckStatus('error');
          setStatusMessage('Gagal mengecek update. Coba lagi beberapa saat.');
          return;
        }
        if (registration.waiting || needRefreshRef.current) {
          needRefreshRef.current = true;
          setNeedRefresh(true);
          setCheckStatus('update-available');
          setStatusMessage('Update tersedia!');
          return;
        }
      }

      setCheckStatus('up-to-date');
      setStatusMessage('Aplikasi sudah versi terbaru');
    } catch {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCheckStatus('offline');
        setStatusMessage(
          'Sedang offline — hubungkan internet untuk cek update',
        );
      } else {
        setCheckStatus('error');
        setStatusMessage(
          'Gagal mengecek update. Periksa koneksi internet lalu coba lagi.',
        );
      }
    } finally {
      isCheckingRef.current = false;
    }
  }, [resolveRegistration, setNeedRefresh]);

  const applyUpdate = useCallback(async () => {
    if (isUpdatingRef.current) return;
    isUpdatingRef.current = true;
    setIsUpdating(true);

    try {
      await updateServiceWorker(true);

      if (reloadFallbackTimerRef.current !== null) {
        window.clearTimeout(reloadFallbackTimerRef.current);
      }
      reloadFallbackTimerRef.current = window.setTimeout(() => {
        const waiting = registrationRef.current?.waiting;
        if (waiting) {
          waiting.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => window.location.reload(), 300);
          return;
        }
        window.location.reload();
      }, RELOAD_FALLBACK_TIMEOUT_MS);
    } catch {
      if (reloadFallbackTimerRef.current !== null) {
        window.clearTimeout(reloadFallbackTimerRef.current);
        reloadFallbackTimerRef.current = null;
      }
      isUpdatingRef.current = false;
      setIsUpdating(false);
      setCheckStatus('error');
      setStatusMessage('Gagal memasang update. Silakan muat ulang halaman.');
    }
  }, [updateServiceWorker]);

  const dismissPrompt = useCallback(() => {
    if (isUpdatingRef.current) return;
    setIsPromptDismissed(true);
  }, []);

  return {
    needRefresh,
    showPrompt: needRefresh && !isPromptDismissed,
    isUpdating,
    checkStatus,
    statusMessage,
    checkForUpdate,
    applyUpdate,
    dismissPrompt,
  };
}
