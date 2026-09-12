#!/usr/bin/env bash
# Deploy local dist/ to Cloudflare Pages (errl-portal → errl.wtf).
# Requires: npx wrangler login  OR  CLOUDFLARE_API_TOKEN in env.
set -euo pipefail
cd "$(dirname "$0")/../.."

echo "==> Building..."
npm run portal:build

# Cloudflare Pages rejects any single file > 25 MiB.
DEPLOY_DIR="$(mktemp -d)"
trap 'rm -rf "$DEPLOY_DIR"' EXIT
rsync -a dist/ "$DEPLOY_DIR/"
while IFS= read -r -d '' f; do
  echo "    skip (>25 MiB): ${f#"$DEPLOY_DIR"/}"
  rm -f "$f"
done < <(find "$DEPLOY_DIR" -type f -size +25M -print0)

echo "==> Deploying to Cloudflare Pages (errl-portal)..."
npx wrangler pages deploy "$DEPLOY_DIR" \
  --project-name=errl-portal \
  --branch=main \
  --commit-dirty=true

echo "==> Done. Check https://errl.wtf/"
echo "    index.html uses public/_headers (no-cache). Hard refresh once if layout looks stale."
