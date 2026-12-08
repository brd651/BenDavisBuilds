#!/usr/bin/env python3
"""Read-only pre-write gate for this stack's fixed configuration directories."""
import os, pathlib, pwd, stat

if os.geteuid() != 0:
    raise SystemExit('Administrator execution required')
user = pwd.getpwnam('bdb-terminal')
if user.pw_uid == 0 or user.pw_dir != '/var/lib/bdb-terminal' or user.pw_shell != '/usr/sbin/nologin':
    raise SystemExit('Unexpected runtime identity')
roots = [pathlib.Path('/opt/bdb-terminal'), pathlib.Path('/opt/bdb-terminal/bin'),
         pathlib.Path(user.pw_dir)/'.config/docker', pathlib.Path(user.pw_dir)/'.config/systemd/user']
for root in roots:
    for entry in [*reversed(root.parents), root]:
        details = entry.lstat()
        private = entry == pathlib.Path(user.pw_dir) or pathlib.Path(user.pw_dir) in entry.parents
        if not stat.S_ISDIR(details.st_mode) or details.st_uid not in ({0, user.pw_uid} if private else {0}) or details.st_mode & 0o022:
            raise SystemExit('Configuration parent is redirected, non-directory, misowned or writable by another account')
print('Verified all fixed configuration directory components before root-owned writes')
