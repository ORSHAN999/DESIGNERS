#!/usr/bin/env bash
# Puts the last committed version of the site online at duebelledesign.com.
# Needs a Cloudflare API token ("Edit Cloudflare Workers"). In the cloud
# session the network adds the saved token, so a placeholder is enough here.
set -euo pipefail
cd "$(dirname "$0")"
if [ -n "$(git status --porcelain)" ]; then echo "Commit the changes first." >&2; exit 1; fi
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
git archive HEAD | tar -x -C "$tmp"
cd "$tmp"
export CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-19f97e4638985307476ad1eb4b013883}"
export CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-proxy-injected}"
WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true CI=1 npx --yes wrangler@4 deploy "$@"
