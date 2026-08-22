#!/usr/bin/env bash
# Optional: download pinned copies of every CDN library into ./vendor so the app
# can run with zero third-party network requests (air-gapped / hard-offline).
# After running this, set  window.SEEFORME_USE_VENDOR = true  in index.html (see
# the commented block there) to load from ./vendor instead of the CDN.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p vendor
dl() { echo "→ $2"; curl -fsSL -m 60 "$1" -o "vendor/$2"; }

dl "https://unpkg.com/react@18.3.1/umd/react.production.min.js"                       react.production.min.js
dl "https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"               react-dom.production.min.js
dl "https://unpkg.com/htm@3.1.1/dist/htm.umd.js"                                      htm.umd.js
dl "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js"              tf.min.js
dl "https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js" coco-ssd.min.js
dl "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"            tesseract.min.js

echo "Vendored into ./vendor. Flip window.SEEFORME_USE_VENDOR to true in index.html."
