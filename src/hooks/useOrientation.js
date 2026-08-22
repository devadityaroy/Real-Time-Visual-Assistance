// useOrientation.js — detects portrait vs landscape so the app can nudge the user
// to hold the phone upright (the detection model and centering guidance assume a
// roughly upright frame). Uses a matchMedia query, with the older addListener
// fallback for Safari versions that lack addEventListener on MediaQueryList.

import { useState, useEffect } from '../html.js';

function isPortrait() {
  return typeof matchMedia !== 'undefined' ? matchMedia('(orientation: portrait)').matches : true;
}

export function useOrientation() {
  const [portrait, setPortrait] = useState(isPortrait);

  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const mq = matchMedia('(orientation: portrait)');
    const onChange = () => setPortrait(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);

  return { portrait, landscape: !portrait };
}
