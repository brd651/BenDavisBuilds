#!/usr/bin/env python3
import hashlib,json,pathlib,sys
base=pathlib.Path(sys.argv[1]).resolve()
manifest=json.loads((base/'artifact-manifest.json').read_text())
if any(p.is_symlink() for p in (base/'bin').rglob('*')):raise SystemExit('Symlinks are not runtime artifacts')
files={str(p.relative_to(base)) for p in (base/'bin').rglob('*') if p.is_file()}
if files!=set(manifest):raise SystemExit('Unexpected/missing runtime artifact')
for name,digest in manifest.items():
    path=base/name
    if not path.resolve().is_relative_to(base/'bin') or path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise SystemExit('Runtime artifact verification failed')
print('Verified private runtime tools and compiled helpers.')
