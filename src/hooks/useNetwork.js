// useNetwork.js — online/offline awareness so the UI can show a status pill and the
// VQA layer can prefer the offline synthesizer proactively. navigator.onLine is
// imperfect (it only knows about the network interface, not real reachability) but
// it's the honest, dependency-free signal available in the browser.

import { useState, useEffect } from '../html.js';

export function useNetwork() {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return online;
}
