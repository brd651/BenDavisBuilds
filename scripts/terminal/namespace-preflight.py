#!/usr/bin/env python3
"""Privileged, bounded rootless prerequisite probe. Never starts Docker or admission."""
import json, os, pathlib, pwd, subprocess, time

if os.geteuid() != 0:
    raise SystemExit('Run through the reviewed administrator Ansible flow')
account = pwd.getpwnam('bdb-terminal')
if account.pw_uid == 0 or account.pw_dir != '/var/lib/bdb-terminal' or account.pw_shell != '/usr/sbin/nologin':
    raise SystemExit('Unexpected runtime identity')
marker = pathlib.Path('/opt/bdb-terminal/owned-install-v1')
if marker.is_symlink() or marker.read_text().strip() != 'restricted-terminal-v1':
    raise SystemExit('Missing dedicated-install marker')

def run(argv, timeout=15):
    return subprocess.run(argv, capture_output=True, text=True, timeout=timeout, check=True)

uid = account.pw_uid
unit = f'user@{uid}.service'
previous = subprocess.run(['systemctl', 'is-active', '--quiet', unit]).returncode == 0
report = {'public_activation_verified': False, 'engine_started': None, 'uid': uid}
user_env = [f'XDG_RUNTIME_DIR=/run/user/{uid}', f'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/{uid}/bus']
def user_systemctl(*args):
    return subprocess.run(['runuser', '-u', account.pw_name, '--', 'env', *user_env,
                           'systemctl', '--user', *args], capture_output=True, text=True, timeout=10)

def require_engine_inactive():
    for service in ['docker.service', 'stack.service']:
        state = user_systemctl('is-active', service)
        if state.returncode == 0 or state.stdout.strip() not in ['inactive', 'failed', 'unknown']:
            raise RuntimeError(f'Dedicated {service} is active or its state cannot be established')
    report['engine_started'] = False

try:
    # A user manager starts default.target. Refuse enabled app units BEFORE
    # starting it; otherwise this diagnostic could accidentally activate a stack.
    roots = [pathlib.Path(account.pw_dir)/'.config/systemd/user',
             pathlib.Path('/etc/systemd/user'), pathlib.Path('/usr/local/lib/systemd/user'),
             pathlib.Path('/usr/lib/systemd/user'), pathlib.Path(f'/run/user/{uid}/systemd/user'),
             pathlib.Path('/run/systemd/user')]
    for root in roots:
        if not root.exists():
            continue
        for link in root.rglob('*'):
            if (link.parent.name.endswith(('.wants', '.requires')) and
                (link.name in ['docker.service', 'stack.service'] or
                 (link.is_symlink() and link.resolve().name in ['docker.service', 'stack.service']))):
                raise RuntimeError('A dedicated application unit is wanted/enabled; diagnostic refuses to start its manager')
    for service in ['docker.service', 'stack.service']:
        enabled = subprocess.run(['systemctl', '--global', 'is-enabled', service],
                                 capture_output=True, text=True, timeout=10)
        if enabled.returncode == 0 or enabled.stdout.strip() in ['enabled', 'enabled-runtime', 'linked', 'linked-runtime']:
            raise RuntimeError('A global application user unit is enabled; prerequisite probe stopped')
    if previous:
        require_engine_inactive()
    run(['systemctl', 'start', unit])
    require_engine_inactive()
    group = pathlib.Path(f'/sys/fs/cgroup/user.slice/user-{uid}.slice')
    expected = {'memory.max': '536870912', 'memory.high': '402653184',
                'memory.swap.max': '0', 'pids.max': '256', 'cpu.max': '30000 100000'}
    effective = {name: (group/name).read_text().strip() for name in expected}
    report['aggregate_limits'] = effective
    if effective != expected:
        raise RuntimeError('Effective aggregate limits differ from approved ceilings')
    subtree = (group/'cgroup.subtree_control').read_text().split()
    if not {'cpu', 'memory', 'pids'}.issubset(subtree):
        raise RuntimeError('Required controllers are not delegated inside the capped slice')
    pid = int(run(['systemctl', 'show', unit, '--property=MainPID', '--value']).stdout.strip())
    if f'/user.slice/user-{uid}.slice/' not in pathlib.Path(f'/proc/{pid}/cgroup').read_text():
        raise RuntimeError('Dedicated manager is outside the capped slice')
    report['manager_inside_budget'] = True
    # The transient user service inherits the parent budget. It has no networking,
    # no image, no published port, no persistent application state, and no shell.
    command = ['runuser', '-u', account.pw_name, '--', 'env',
               f'XDG_RUNTIME_DIR=/run/user/{uid}', f'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/{uid}/bus',
               'systemd-run', '--user', '--wait', '--pipe', '--collect',
               '--unit=bdb-namespace-preflight', '--property=MemoryMax=64M',
               '--property=TasksMax=32', '--property=RuntimeMaxSec=12',
               '/usr/bin/rootlesskit', '--net=none',
               f'--state-dir=/run/user/{uid}/bdb-namespace-preflight',
               '/usr/bin/python3', '-I', '/opt/bdb-terminal/namespace-evidence.py']
    started = int(time.time())
    host_user_ns = os.readlink('/proc/self/ns/user')
    result = subprocess.run(command, capture_output=True, text=True, timeout=20)
    report['rootless_namespace_probe'] = {'exit_code': result.returncode,
                                        'output': (result.stdout+result.stderr)[-6000:]}
    report['namespace_ready'] = False
    if result.returncode == 0:
        evidence = json.loads(result.stdout)
        report['namespace_evidence'] = evidence
        require_label = 'rootlesskit' in (evidence.get('helper_apparmor_label') or evidence.get('apparmor_label', ''))
        report['namespace_ready'] = (evidence.get('version') == 1 and evidence.get('uid') == 0 and
                                     evidence.get('user_namespace') != host_user_ns and require_label)
        if not report['namespace_ready']:
            report['blocker'] = 'Namespace/helper label evidence did not match the expected vendor-policy execution'
    audit = subprocess.run(['journalctl', '-k', '--since', f'@{started}', '--no-pager', '-o', 'cat',
                            '--grep=apparmor=.+DENIED.+(rootlesskit|userns_create)', '-n', '20'],
                           capture_output=True, text=True, timeout=5)
    report['relevant_kernel_denials'] = audit.stdout[-6000:]

    if result.returncode != 0:
        report['blocker'] = 'RootlessKit namespace probe failed; inspect helper AppArmor policy and namespace prerequisites. Do not weaken host policy.'
    report['observed_memory_bytes'] = int((group/'memory.current').read_text())
    report['observed_tasks'] = int((group/'pids.current').read_text())
    require_engine_inactive()
except Exception as error:
    report['namespace_ready'] = False
    report['blocker'] = str(error)[:1000]
finally:
    # Do not leave a new service or manager resident after a diagnostic.
    if not previous:
        try:
            cleanup = subprocess.run(['systemctl', 'stop', unit], capture_output=True, timeout=15)
            stopped = subprocess.run(['systemctl', 'is-active', '--quiet', unit], timeout=5).returncode != 0
            report['manager_cleanup_verified'] = cleanup.returncode == 0 and stopped
            if not report['manager_cleanup_verified']:
                report['namespace_ready'] = False
                report['blocker'] = 'Dedicated manager cleanup failed; administrator must inspect the scoped user manager before continuing'
        except subprocess.TimeoutExpired:
            report['manager_cleanup_verified'] = False
            report['namespace_ready'] = False
            report['blocker'] = 'Dedicated manager cleanup timed out; no public activation permitted'
    print(json.dumps(report, indent=2))
