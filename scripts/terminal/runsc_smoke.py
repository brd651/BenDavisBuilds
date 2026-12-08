#!/usr/bin/env python3
"""One networkless runsc probe using a pinned archive and a packaged sleep binary."""
import hashlib
import json
import os
import pathlib
import re
import shutil
import stat
import subprocess


class RunscSmoke:
    def __init__(self, generation, env):
        self.env = env
        self.generation = generation
        self.name = 'bdb-runsc-probe-' + generation
        self.path = pathlib.Path('/var/lib/bdb-terminal') / f'runsc-probe.{generation}.tar'
        self.images = {
            'cowrie': env['BDB_PROBE_COWRIE'],
            'gateway': env['BDB_PROBE_GATEWAY'],
        }
        if not all(re.fullmatch(r'sha256:[a-f0-9]{64}', item) for item in self.images.values()):
            raise RuntimeError('Probe needs two pinned image IDs')
        self.entered_load = False
        self.created = False

    def docker(self, *args, timeout=12):
        result = subprocess.run(['/opt/bdb-terminal/bin/docker', *args], env=self.env,
                                capture_output=True, text=True, timeout=timeout)
        if result.returncode:
            raise RuntimeError(f'Docker {args[0]} failed: {result.stderr[-1500:]}')
        return result.stdout

    def start(self):
        if shutil.disk_usage(self.path.parent).free < 1024**3:
            raise RuntimeError('Insufficient free space for the disposable archive import')
        details = self.path.lstat()
        if not (stat.S_ISREG(details.st_mode) and details.st_uid == 0
                and stat.S_IMODE(details.st_mode) == 0o640 and 0 < details.st_size <= 100 * 1024**2):
            raise RuntimeError('Smoke archive does not meet file policy')
        expected = self.env['BDB_PROBE_ARCHIVE_SHA256']
        with self.path.open('rb') as stream:
            if hashlib.file_digest(stream, 'sha256').hexdigest() != expected:
                raise RuntimeError('Smoke archive checksum mismatch')
        self.entered_load = True
        self.cleanup_marker.touch(mode=0o600, exist_ok=False)
        self.docker('load', '--input', str(self.path), timeout=55)
        loaded = set(self.docker('image', 'ls', '--no-trunc', '--quiet').split())
        if loaded != set(self.images.values()):
            raise RuntimeError('Loaded store differs from the pinned archive identities')
        for expected_id in self.images.values():
            item, = json.loads(self.docker('image', 'inspect', expected_id))
            if item['Id'] != expected_id or item['Config'].get('Volumes'):
                raise RuntimeError('Imported image failed identity or volume verification')
        self.created = True
        self.docker('run', '--detach', '--rm', '--pull=never', '--name', self.name,
                    '--restart=no', '--runtime=bdb-runsc', '--network=none',
                    '--read-only', '--cap-drop=ALL', '--security-opt=no-new-privileges=true',
                    '--user=10001:10001', '--memory=256m', '--memory-swap=256m',
                    '--cpus=.2', '--pids-limit=96', '--shm-size=1m', '--log-driver=none',
                    '--tmpfs=/tmp:rw,nosuid,nodev,noexec,size=7m,mode=0700,uid=10001,gid=10001',
                    '--tmpfs=/state:rw,nosuid,nodev,noexec,size=24m,mode=0700,uid=10001,gid=10001',
                    '--entrypoint=/usr/bin/sleep', self.images['cowrie'], '35')
        probe, = json.loads(self.docker('inspect', self.name))
        h = probe['HostConfig']
        if not (probe['State']['Running'] and probe['Image'] == self.images['cowrie']
                and h['Runtime'] == 'bdb-runsc' and h['NetworkMode'] == 'none'
                and h['ReadonlyRootfs'] and not h['Privileged'] and not h['PortBindings']
                and h['CapDrop'] == ['ALL'] and h['Memory'] == h['MemorySwap'] == 256 * 1024**2
                and h['NanoCpus'] == 200000000 and h['PidsLimit'] == 96
                and not h.get('Binds') and all(item['Type'] == 'tmpfs' for item in probe['Mounts'])):
            raise RuntimeError('Smoke container does not match the requested Docker spec')
        return {'host_pid': probe['State']['Pid'], 'image': probe['Image'],
                'runtime': h['Runtime'], 'network': h['NetworkMode'], 'ports': h['PortBindings']}

    def container_pid(self):
        return int(self.docker('inspect', '--format={{.State.Pid}}', self.name))

    @property
    def cleanup_marker(self):
        return pathlib.Path(self.env['XDG_RUNTIME_DIR']) / f'bdb-runsc-cleanup.{self.generation}'

    def cleanup(self):
        if self.created and self.docker('ps', '-aq', '--filter', f'name=^/{self.name}$').strip():
            self.docker('rm', '--force', self.name)
        if self.entered_load:
            loaded = set(self.docker('image', 'ls', '--no-trunc', '--quiet').split())
            for image in loaded.intersection(self.images.values()):
                self.docker('image', 'rm', image)
        if self.docker('ps', '-aq').strip() or self.docker('image', 'ls', '-q').strip():
            raise RuntimeError('Probe cleanup did not leave an empty store')
        if self.entered_load:
            self.cleanup_marker.unlink(missing_ok=True)


if __name__ == '__main__':
    # Independent systemd stop hook for an interrupted or killed worker.
    generation = os.environ.get('BDB_ENGINE_PREFLIGHT_GENERATION', '')
    if not re.fullmatch('[a-f0-9]{32}', generation):
        raise SystemExit('Explicit operator generation required')
    probe = RunscSmoke(generation, os.environ)
    if probe.cleanup_marker.is_file():
        probe.entered_load = True
        probe.created = True
        probe.cleanup()
