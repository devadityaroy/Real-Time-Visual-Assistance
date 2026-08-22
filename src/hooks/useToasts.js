// useToasts.js — transient on-screen notifications (battery low, went offline,
// permission denied, VQA degraded to offline…). Auto-dismiss after a TTL; critical
// ones can be made sticky by passing ttl: 0. Kept tiny and self-contained.

import { useState, useCallback, useRef } from '../html.js';

let counter = 0;

export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const handle = timers.current.get(id);
    if (handle) {
      clearTimeout(handle);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (msg, { level = 'info', ttl = 4000 } = {}) => {
      const id = ++counter;
      setToasts((list) => [...list.filter((t) => t.msg !== msg), { id, msg, level }]);
      if (ttl > 0) timers.current.set(id, setTimeout(() => dismiss(id), ttl));
      return id;
    },
    [dismiss]
  );

  return { toasts, push, dismiss };
}
