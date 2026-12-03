#!/usr/bin/env python3
"""Verify the fetched recovery bundle before authorizing remote data removal."""
import hashlib
from pathlib import Path
import sqlite3
import sys
import shutil
import os
import subprocess
import tarfile
import tempfile

if sys.argv[1] == '--prepare':
    target = Path(sys.argv[2])
    if not target.is_absolute():
        raise RuntimeError('Private archive destination must be absolute')
    for component in [target, *target.parents]:
        if component.is_symlink():
            raise RuntimeError('Private archive path contains a symlink')
    roots = [Path(subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], cwd=Path(__file__).resolve().parents[2], text=True).strip()).resolve(), Path(subprocess.check_output(['git', 'rev-parse', '--git-common-dir'], cwd=Path(__file__).resolve().parents[2], text=True).strip()).resolve().parent]
    if any(target.resolve().is_relative_to(root) for root in roots):
        raise RuntimeError('Private archive destination is inside Git')
    target.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(target, 0o700)
    if any((target / name).is_symlink() for name in ['analytics-recovery.tar.gz', 'analytics-recovery-initial.tar.gz', 'completion.txt']):
        raise RuntimeError('Private archive filename is redirected')
    sys.exit(0)

path = Path(sys.argv[1])
expected = sys.argv[2]
with path.open('rb') as stream:
    actual = hashlib.file_digest(stream, 'sha256').hexdigest()
if actual != expected:
    raise RuntimeError('Fetched archive checksum mismatch')
with tarfile.open(path, 'r:gz') as archive:
    for member in archive.getmembers():
        if member.issym() or member.islnk() or member.name.startswith('/') or '..' in Path(member.name).parts:
            raise RuntimeError('Unsafe recovery archive member')
    snapshot = archive.extractfile('analytics.sqlite')
    if snapshot is None:
        raise RuntimeError('Canonical historical snapshot missing')
    with tempfile.TemporaryDirectory(dir=path.parent) as directory:
        database = Path(directory) / 'analytics.sqlite'
        with database.open('wb') as output:
            shutil.copyfileobj(snapshot, output, length=1024 * 1024)
        connection = sqlite3.connect('file:' + str(database) + '?mode=ro', uri=True)
        if connection.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('Fetched historical snapshot is corrupt')
        if connection.execute('PRAGMA foreign_key_check').fetchone() is not None:
            raise RuntimeError('Fetched snapshot has invalid foreign keys')
        tables = {row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if not {'events', 'sessions', 'visitors'}.issubset(tables):
            raise RuntimeError('Wrong database in archive')
        connection.close()
print(actual)
