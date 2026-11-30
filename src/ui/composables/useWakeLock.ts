/**
 * Keeps the tablet screen on while practising. The browser drops the lock when
 * the page is hidden, so it is re-acquired when the page becomes visible again.
 */
export function createWakeLock() {
  let sentinel: WakeLockSentinel | null = null
  let wanted = false

  async function acquire() {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
    try {
      sentinel = await navigator.wakeLock.request('screen')
    } catch {
      // Not critical: e.g. battery saver may refuse the lock.
    }
  }

  function onVisibilityChange() {
    if (wanted && document.visibilityState === 'visible') void acquire()
  }

  return {
    async enable() {
      wanted = true
      document.addEventListener('visibilitychange', onVisibilityChange)
      await acquire()
    },
    async disable() {
      wanted = false
      document.removeEventListener('visibilitychange', onVisibilityChange)
      await sentinel?.release()
      sentinel = null
    },
  }
}
