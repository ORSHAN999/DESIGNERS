#!/usr/bin/env bash
# Puts the last committed version of the site online at duebelledesign.com.
#   deploy/deploy.sh            put it online
#   deploy/deploy.sh --build D  only build into folder D, for local testing
# Needs a Cloudflare API token ("Edit Cloudflare Workers"). In the cloud
# session the network adds the saved token, so a placeholder is enough here.
# The files travel inside the Worker because that needs only the saved token;
# Cloudflare's separate static-asset upload uses a second, temporary one.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain)" ]; then echo "Commit the changes first." >&2; exit 1; fi
if [ "${1:-}" = "--build" ]; then out=$2; mkdir -p "$out"; else out=$(mktemp -d); trap 'rm -rf "$out"' EXIT; fi
mkdir -p "$out/src"
git archive HEAD | tar -x -C "$out/src"
python3 -I - "$out" <<'PY'
import hashlib, json, pathlib, shutil, sys
out = pathlib.Path(sys.argv[1]); src = out / 'src'; blobs = out / 'blobs'; blobs.mkdir(exist_ok=True)
TYPES = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
         '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
         '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml'}
found = sorted([*src.glob('*.html'), *src.glob('*.txt'), *src.glob('*.xml'), *src.glob('*.ico'),
                *(p for d in ('css', 'js', 'images') for p in (src / d).rglob('*') if p.is_file())])
imports, rows = [], []
for i, p in enumerate(found):
    data = p.read_bytes(); digest = hashlib.sha256(data).hexdigest()[:32]
    (blobs / f'{digest}.bin').write_bytes(data)
    imports.append(f"import f{i} from './blobs/{digest}.bin';")
    rows.append(f"  {json.dumps('/' + p.relative_to(src).as_posix())}: {{ type: {json.dumps(TYPES[p.suffix])}, etag: '\"{digest}\"', body: f{i} }},")
(out / 'files.mjs').write_text('\n'.join(imports) + '\nexport default {\n' + '\n'.join(rows) + '\n};\n')
shutil.copy(src / 'deploy/server.mjs', out / 'server.mjs')
(out / 'wrangler.json').write_text(json.dumps({
    'name': 'duebelle', 'main': 'server.mjs', 'compatibility_date': '2026-12-24',
    'workers_dev': True, 'preview_urls': False,
    'rules': [{'type': 'Data', 'globs': ['**/*.bin'], 'fallthrough': False}]}))
print(len(found), 'files')
PY
[ "${1:-}" = "--build" ] && exit 0
cd "$out"
export CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-19f97e4638985307476ad1eb4b013883}"
export CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-proxy-injected}"
WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true CI=1 npx --yes wrangler@4 deploy
