#!/bin/sh
# Bundles src/ into public/app/. Run after any change in src/.
cd "$(dirname "$0")" && rm -rf public/app && npx esbuild src/main.js --bundle --splitting --format=esm --minify --target=es2022 --outdir=public/app
