export type HapticPattern = 'success' | 'error' | 'light';

/**
 * Check whether the browser supports the Vibration API.
 */
export function isHapticSupported(): boolean {
  return (
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
  );
}

/**
 * Trigger a short tactile vibration when haptic feedback is enabled.
 */
export function triggerHaptic(pattern: HapticPattern, enabled: boolean): void {
  if (!enabled || !isHapticSupported()) return;

  try {
    switch (pattern) {
      case 'success':
        navigator.vibrate(25);
        break;
      case 'error':
        navigator.vibrate([30, 45, 30]);
        break;
      case 'light':
        navigator.vibrate(12);
        break;
    }
  } catch {
    // Ignore vibration errors in restricted browser contexts
  }
}
