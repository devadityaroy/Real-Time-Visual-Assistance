#!/usr/bin/env bash
# Verify that every runtime CDN dependency actually resolves before you rely on
# it. The app loads these as classic <script> globals; if one 404s the app shows
# a dependency-health error instead of white-screening, but it is nicer to catch
# a bad/pinned URL here first. Requires network access (the app's browser needs
# it too on first load; the service worker caches afterwards).
set -u
urls=(
  "https://unpkg.com/react@18.3.1/umd/react.production.min.js"
  "https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"
  "https://unpkg.com/htm@3.1.1/dist/htm.umd.js"
  "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js"
  "https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js"
  "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"
)
fail=0
for u in "${urls[@]}"; do
  code=$(curl -s -o /dev/null -I -w "%{http_code}" -m 20 "$u")
  if [ "$code" = "200" ]; then
    printf 'ok   %s\n' "$u"
  else
    printf 'FAIL %s (HTTP %s)\n' "$u" "$code"
    fail=1
  fi
done
[ "$fail" = "0" ] && echo "All CDN dependencies resolve." || echo "One or more CDN URLs failed."
exit $fail
