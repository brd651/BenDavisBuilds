#!/usr/bin/env python3
"""Observe the running preflight from the administrator side of /proc."""
import json
import os
import pathlib
import pwd
import re
import stat
import sys
import time


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def audit():
    require(os.geteuid() == 0 and len(sys.argv) == 2 and re.fullmatch('[0-9a-f]{32}', sys.argv[1]),
            'Administrator and explicit diagnostic generation required')
    generation = sys.argv[1]
    user = pwd.getpwnam('bdb-terminal')
    runtime = pathlib.Path('/run/user') / str(user.pw_uid)
    ready = runtime / f'bdb-engine-audit.{generation}'
    final_report = pathlib.Path('/var/lib/bdb-terminal') / f'engine-preflight.{generation}.json'
    deadline = time.monotonic() + 65
    while not ready.exists() and not final_report.exists() and time.monotonic() < deadline:
        time.sleep(0.2)
    require(ready.exists(), 'Engine never reached the process audit')
    marker = ready.lstat()
    require(stat.S_ISREG(marker.st_mode) and marker.st_uid == user.pw_uid
            and stat.S_IMODE(marker.st_mode) == 0o600, 'Unexpected process-audit marker')
    offset_ranges = []
    for line in pathlib.Path('/etc/subuid').read_text().splitlines():
        name, start, count = line.split(':')
        if name in {user.pw_name, str(user.pw_uid)}:
            offset_ranges.append(range(int(start), int(start) + int(count)))
    require(offset_ranges, 'Runtime subordinate IDs missing')
    expected_slice = f'/user.slice/user-{user.pw_uid}.slice'
    processes = []
    helpers = []
    for proc in pathlib.Path('/proc').glob('[0-9]*'):
        try:
            status = (proc/'status').read_text()
            uid_line = re.search(r'^Uid:[ \t]+([^\n]+)$', status, re.M)
            require(uid_line, 'Unable to identify a process UID from /proc')
            uids = [int(value) for value in uid_line[1].split()]
            if not any(uid == user.pw_uid or any(uid in ids for ids in offset_ranges) for uid in uids):
                continue
            group = (proc/'cgroup').read_text().strip()
            require(group == '0::'+expected_slice or group.startswith('0::'+expected_slice+'/'),
                    'Runtime identity has a process outside the capped slice')
            if re.search(r'^State:\s+Z\b', status, re.M):
                continue
            exe = os.readlink(proc/'exe')
            processes.append({'pid': int(proc.name), 'cgroup': group, 'executable': exe})
            if exe == '/usr/bin/rootlesskit':
                helpers.append({'pid': int(proc.name), 'apparmor_label': (proc/'attr/current').read_text().strip()})
        except (FileNotFoundError, ProcessLookupError):
            continue
    require(helpers and all(item['apparmor_label'] == 'rootlesskit (unconfined)' for item in helpers),
            'Canonical RootlessKit helper and its expected vendor label were not observed')
    for name in ('dockerd', 'containerd'):
        require(any(item['executable'] == f'/opt/bdb-terminal/bin/{name}' for item in processes),
                f'Pinned {name} process was not observed')
    require(ready.lstat().st_ino == marker.st_ino, 'Engine ended during the process audit')
    return {'passed': True, 'processes_in_parent': processes, 'helpers': helpers}


try:
    print(json.dumps(audit()))
except (OSError, RuntimeError, ValueError) as error:
    print(json.dumps({'passed': False, 'blocker': str(error)[:500]}))
