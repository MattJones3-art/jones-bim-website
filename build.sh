#!/bin/sh
# Bundles src/ into public/app/ (home page) and public/homes/app/ (the "Five mistakes" house). Run after any change in src/.
cd "$(dirname "$0")" && rm -rf public/app public/homes/app && npx esbuild src/main.js --bundle --splitting --format=esm --minify --target=es2022 --outdir=public/app &&
npx esbuild src/homes/app.js --alias:three=three-180 --bundle --splitting --format=esm --minify --target=es2022 --outdir=public/homes/app &&
rm -rf public/shared/track && npx esbuild src/services.js --bundle --splitting --format=esm --minify --target=es2022 --outdir=public/shared/track
