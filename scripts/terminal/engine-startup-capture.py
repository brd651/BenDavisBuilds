#!/usr/bin/env python3
"""Drain engine startup output into a capped file in the private runtime directory."""
import os
import pathlib
import re
import subprocess
import sys

runtime = pathlib.Path('/run/user') / str(os.getuid())
generation = os.environ.get('BDB_ENGINE_PREFLIGHT_GENERATION', '')
if not re.fullmatch('[a-f0-9]{32}', generation):
    raise SystemExit('Explicit operator generation required')
fd = os.open(runtime / f'bdb-engine-startup.{generation}.log',
             os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
with os.fdopen(fd, 'wb', buffering=0) as evidence:
    with subprocess.Popen(
        ['/opt/bdb-terminal/bin/dockerd-rootless.sh',
         '--config-file=/var/lib/bdb-terminal/.config/docker/daemon.json'],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    ) as engine:
        remaining = 8192
        while chunk := engine.stdout.read1(4096):
            if remaining:
                remaining -= evidence.write(chunk[:remaining])
        sys.exit(engine.wait())
