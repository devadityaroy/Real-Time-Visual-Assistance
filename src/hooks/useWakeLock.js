// useWakeLock.js — keep the screen awake while the assistant is actively running,
// so it doesn't sleep mid-walk. The Screen Wake Lock API is re-acquired when the
// tab becomes visible again (the lock is automatically released when hidden).
// Entirely feature-detected; a no-op where unsupported.

import { useEffect, useRef } from '../html.js';

export function useWakeLock(active) {
  const lockRef = useRef(null);

  useEffect(() => {
    let released = false;

    async function acquire() {
      try {
        if (active && typeof navigator !== 'undefined' && navigator.wakeLock && navigator.wakeLock.request) {
          lockRef.current = await navigator.wakeLock.request('screen');
        }
      } catch {
        /* user gesture may be required, or unsupported — ignore */
      }
    }

    function onVisibility() {
      if (!released && active && document.visibilityState === 'visible') acquire();
    }

    if (active) {
      acquire();
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', onVisibility);
      try {
        if (lockRef.current && lockRef.current.release) lockRef.current.release();
      } catch {
        /* ignore */
      }
      lockRef.current = null;
    };
  }, [active]);
}
