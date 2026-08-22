// useBattery.js — surfaces battery level/charging state and keeps a thinned history
// log for the battery chart. All the log math is the pure, tested battery service;
// this hook only wires the observer's callbacks into React state and throttles how
// often we append a chart sample.

import { useState, useEffect, useRef } from '../html.js';
import { observeBattery, appendSample, isLow } from '../services/battery.js';
import { BATTERY } from '../config.js';

export function useBattery() {
  const [state, setState] = useState({ level: null, charging: null, supported: true });
  const [log, setLog] = useState([]);
  const lastLoggedAt = useRef(0);

  useEffect(() => {
    let unsubscribe = null;
    let cancelled = false;

    observeBattery(({ level, charging, t }) => {
      setState({ level, charging, supported: true });
      if (lastLoggedAt.current === 0 || t - lastLoggedAt.current >= BATTERY.logIntervalMs) {
        lastLoggedAt.current = t;
        setLog((l) => appendSample(l, { t, level }));
      }
    }).then((unsub) => {
      if (cancelled) {
        if (unsub) unsub();
      } else if (unsub) {
        unsubscribe = unsub;
      } else {
        setState((s) => ({ ...s, supported: false }));
      }
    });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return { ...state, low: isLow(state.level), log };
}
