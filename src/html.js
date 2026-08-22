// html.js — the one place React enters the app.
//
// React, ReactDOM and htm are loaded as classic UMD <script> globals in
// index.html (the "CDN scripts + native ES modules, no build step" approach).
// Here we bind htm to React.createElement so every component can write JSX-like
// tagged-template markup:  html`<div class=${x}>${child}</div>`  with zero
// transpilation. Components import React + hooks from THIS module, so if the
// runtime ever changes there is a single seam to edit.

const React = globalThis.React;
const ReactDOM = globalThis.ReactDOM;
const htm = globalThis.htm;

// Defensive: main.js runs a dependency health-check before importing anything that
// pulls this in, so this should never fire in practice — but a clear throw beats a
// cryptic "cannot read properties of undefined" if the load order is ever broken.
if (!React || !ReactDOM || !htm) {
  throw new Error(
    'SeeForMe runtime missing: React/ReactDOM/htm globals not found. ' +
      'Check the CDN <script> tags in index.html.'
  );
}

export const html = htm.bind(React.createElement);
export { React, ReactDOM };
export const {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
  useContext,
  useReducer,
  createContext,
  Fragment,
  memo
} = React;
