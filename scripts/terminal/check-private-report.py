#!/usr/bin/env python3
"""Controller-only guard: private diagnostic destinations cannot point into Git."""
import os, pathlib, stat, subprocess, sys

if len(sys.argv) != 2:
    raise SystemExit('Pass one private JSON report destination')
candidate = pathlib.Path(sys.argv[1])
if not candidate.is_absolute():
    raise SystemExit('Report destination must be absolute')
docs = pathlib.Path.home()/'Website-LocalDocs'
for path in [candidate, *candidate.parents, docs, *docs.parents]:
    if path.is_symlink():
        raise SystemExit('Report destination and ancestors must not be symlinks')
resolved = candidate.resolve()
private = docs.resolve()
repo = pathlib.Path(__file__).resolve().parents[2]
common = pathlib.Path(subprocess.check_output(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], cwd=repo, text=True).strip()).parent
for git_root in [repo, common]:
    if resolved == git_root or git_root in resolved.parents:
        raise SystemExit('Private report cannot be inside a source repository')
if private not in resolved.parents or not candidate.parent.is_dir() or candidate.suffix != '.json':
    raise SystemExit('Use a JSON file under the existing real Website-LocalDocs directory')
if candidate.exists():
    details = candidate.lstat()
    if not stat.S_ISREG(details.st_mode) or details.st_uid != os.getuid() or details.st_nlink != 1:
        raise SystemExit('Existing report must be a singly linked regular file owned by the controller user')
print('Verified private controller report destination')
