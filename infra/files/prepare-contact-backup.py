#!/usr/bin/env python3
"""Prepare private Contact recovery storage, refusing Git and redirected paths."""
from pathlib import Path
import os
import subprocess
import sys

target = Path(sys.argv[1])
repository = Path(__file__).resolve().parents[2]
if not target.is_absolute() or any(path.is_symlink() for path in [target, *target.parents]):
    raise RuntimeError('Private backup path must be absolute and contain no symlinks')
roots = [repository, (repository / subprocess.check_output(['git', 'rev-parse', '--git-common-dir'], cwd=repository, text=True).strip()).resolve().parent]
if any(target.resolve().is_relative_to(root) for root in roots):
    raise RuntimeError('Private Contact backup cannot be inside Git')
target.mkdir(parents=True, exist_ok=True, mode=0o700)
os.chmod(target, 0o700)
if any(path.is_symlink() for path in target.iterdir()):
    raise RuntimeError('Private backup filename is redirected')
