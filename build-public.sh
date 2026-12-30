#!/bin/sh
# Builds the landing page into public/, which Cloudflare serves. Deploy after it: npx wrangler deploy
set -e
cd "$(dirname "$0")"
site=$(mktemp -d)
trap 'rm -rf "$site"' EXIT
JEKYLL_ENV=production bundle exec jekyll build -d "$site"
rm -rf public
mkdir -p public/assets/fonts
cp "$site/index.html" public/
for file in landing.css landing.js custom-widget-icon.png moloko-icon.png social.png; do cp "$site/assets/$file" public/assets/; done
cp "$site"/assets/fonts/*.woff2 public/assets/fonts/
