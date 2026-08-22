// storage.js — a defensive localStorage wrapper. Every read/write is wrapped in
// try/catch because localStorage throws in private mode, when quota is exceeded,
// or when a value is corrupt. Keys are namespaced and versioned so an old schema
// can be invalidated by bumping STORAGE.v. Falls back to an in-memory Map when
// localStorage is unavailable (e.g. Node, or a locked-down browser), which keeps
// the app functional — settings just won't persist.

import { STORAGE } from '../config.js';

function memoryBackend() {
  const m = new Map();
  return {
    __memory: true,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k)
  };
}

function defaultBackend() {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = '__seeforme_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    /* private mode / storage disabled → fall through to memory */
  }
  return memoryBackend();
}

/**
 * @param {{backend?:object, prefix?:string, version?:number}} [opts]
 */
export function createStore(opts = {}) {
  const be = opts.backend || defaultBackend();
  const prefix = opts.prefix || STORAGE.prefix;
  const version = opts.version || STORAGE.v;
  const key = (name) => `${prefix}:v${version}:${name}`;
  return {
    key,
    persistent: !be.__memory,
    load(name, fallback) {
      try {
        const raw = be.getItem(key(name));
        if (raw == null) return fallback;
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    save(name, value) {
      try {
        be.setItem(key(name), JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(name) {
      try {
        be.removeItem(key(name));
        return true;
      } catch {
        return false;
      }
    }
  };
}

/** Shared singleton for app code. Tests build their own via createStore(). */
export const store = createStore();
