#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
source_dir=${1:?provide render output}
test "$(grep -c 'FRAME .*SUCCESS' "${source_dir%/public/assets/world}/render.log")" = 48
pack=world-map-v3/24v-rc1/assets/shared-world-continuity-v2
hashes=$(python tools/world-continuity-v2/pack_near_matrix.py "$source_dir" "$pack")
python - "$hashes" <<'PY'
from pathlib import Path
import json,re,sys
hashes=json.loads(sys.argv[1])
p=Path('world-map-v3/24v-rc1/js/main.js');s=p.read_text()
s,n=re.subn(r'const continuityDigests=\{[^\n]+?\};','const continuityDigests='+json.dumps(hashes,separators=(',',':'))+';',s)
assert n==1
p.write_text(s)
PY
test "$(find "$pack" -maxdepth 1 -name '*-near-v2-*.webp' | wc -l)" = 192
python tools/world-continuity-v2/verify_coverage.py "$pack"
