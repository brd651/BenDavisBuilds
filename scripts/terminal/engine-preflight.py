#!/usr/bin/env python3
"""Bounded dedicated-engine check with an optional networkless runsc probe."""
import hashlib, json, os, pathlib, pwd, re, shlex, stat, subprocess, time

HOME = pathlib.Path('/var/lib/bdb-terminal')
USER = pwd.getpwnam('bdb-terminal')
if os.getuid() != USER.pw_uid:
    raise SystemExit('Dedicated runtime account required')
generation = os.environ.get('BDB_ENGINE_PREFLIGHT_GENERATION', '')
if not re.fullmatch('[a-f0-9]{32}', generation):
    raise SystemExit('Explicit operator generation required')
report = {'version': 1, 'generation': generation, 'engine_ready': False,
          'public_activation_verified': False, 'application_containers_started': False}
env = {**os.environ, 'DOCKER_HOST': f'unix:///run/user/{USER.pw_uid}/docker.sock',
       'XDG_RUNTIME_DIR': f'/run/user/{USER.pw_uid}',
       'DBUS_SESSION_BUS_ADDRESS': f'unix:path=/run/user/{USER.pw_uid}/bus'}


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(argv, timeout=12):
    return subprocess.run(argv, env=env, capture_output=True, text=True, check=True, timeout=timeout)


def docker(*args):
    return run(['/opt/bdb-terminal/bin/docker', *args]).stdout


def observed_kernel_units(candidates):
    """Identify kernel-observed units with no systemd configuration attached."""
    candidates = sorted(name for name in candidates if name.endswith(('.device', '.mount', '.swap')))
    if not candidates:
        return set()
    # Names includes systemd's aliases for the same observed device or swap.
    output = run(['systemctl', '--user', 'show', '--all',
                  '--property=Names,FragmentPath,SourcePath,DropInPaths,Where',
                  '--', *candidates]).stdout
    mountpoints = {
        re.sub(r'\\([0-7]{3})', lambda match: chr(int(match[1], 8)), line.split()[4])
        for line in pathlib.Path('/proc/self/mountinfo').read_text().splitlines()
    }
    observed = set()
    for block in output.strip().split('\n\n'):
        fields = dict(line.split('=', 1) for line in block.splitlines() if '=' in line)
        if fields.get('FragmentPath') != '' or fields.get('DropInPaths') != '':
            continue
        source = fields.get('SourcePath')
        for name in shlex.split(fields.get('Names', '')):
            if (name.endswith(('.device', '.swap')) and source == '') or (
                name.endswith('.mount') and source in {'', '/proc/self/mountinfo'}
                and fields.get('Where') in mountpoints
            ):
                observed.add(name)
    return observed.intersection(candidates)


smoke = None
try:
    base = pathlib.Path(f'/sys/fs/cgroup/user.slice/user-{USER.pw_uid}.slice')
    expected = {'memory.max': '536870912', 'memory.high': '402653184', 'memory.swap.max': '0',
                'cpu.max': '30000 100000', 'pids.max': '256'}
    report['aggregate_limits'] = {key: (base/key).read_text().strip() for key in expected}
    require(report['aggregate_limits'] == expected, 'Parent cgroup limits differ from approved ceilings')
    config = json.loads((HOME/'.config/docker/daemon.json').read_text())
    required_args = ['--platform=systrap', '--network=sandbox', '--directfs=false', '--overlay2=none']
    require(config['runtimes']['bdb-runsc'] == {'path': '/opt/bdb-terminal/bin/runsc', 'runtimeArgs': required_args},
            'Dedicated gVisor runtime registration changed')
    manifest_path = pathlib.Path('/opt/bdb-terminal/artifact-manifest.json')
    metadata = manifest_path.lstat()
    require(stat.S_ISREG(metadata.st_mode) and metadata.st_uid == 0 and not metadata.st_mode & 0o022,
            'Runtime artifact manifest must be a root-owned regular file')
    manifest = json.loads(manifest_path.read_text())
    require({'bin/docker', 'bin/dockerd', 'bin/runsc', 'bin/rootlesskit', 'bin/containerd'} <= set(manifest),
            'Required pinned runtime artifacts missing')
    for relative, digest in manifest.items():
        require(re.fullmatch(r'bin/[A-Za-z0-9_.\-/]+', relative) is not None and '..' not in relative.split('/'),
                'Invalid runtime artifact path')
        artifact = pathlib.Path('/opt/bdb-terminal')/relative
        details = artifact.lstat()
        require(stat.S_ISREG(details.st_mode) and details.st_uid == 0 and not details.st_mode & 0o022,
                'Runtime artifact is not immutable to the account')
        with artifact.open('rb') as stream:
            require(hashlib.file_digest(stream, 'sha256').hexdigest() == digest, 'Installed runtime artifact hash mismatch')
    report['verified_artifact_count'] = len(manifest)
    policy_path = pathlib.Path('/opt/bdb-terminal/user-unit-policy.json')
    policy_stat = policy_path.lstat()
    require(stat.S_ISREG(policy_stat.st_mode) and policy_stat.st_uid == 0 and not policy_stat.st_mode & 0o022,
            'Unexpected active-unit policy ownership')
    unit_policy = json.loads(policy_path.read_text())
    active = json.loads(run(['systemctl', '--user', 'list-units', '--state=active,activating', '--all', '--no-pager', '--output=json']).stdout)
    report['active_units_before_engine'] = [item['unit'] for item in active]
    unexpected = set(report['active_units_before_engine']) - set(unit_policy['active_before_engine'])
    observed = observed_kernel_units(unexpected)
    report['observed_kernel_units'] = sorted(observed)
    report['unexpected_active_units'] = sorted(unexpected - observed)
    require(not report['unexpected_active_units'],
            'Unexpected active user unit; engine startup refused')
    # The user unit and every subprocess inherit the already verified capped slice.
    run(['systemctl', '--user', 'start', 'docker.service'], timeout=55)
    report['engine_started'] = True
    info = json.loads(docker('info', '--format', '{{json .}}'))
    require(info.get('ServerVersion') == '29.10.1', 'Pinned engine version mismatch')
    require(any('rootless' in value for value in info.get('SecurityOptions', [])), 'Engine is not rootless')
    require(info.get('CgroupVersion') == '2' and info.get('CgroupDriver') == 'systemd', 'Unsupported cgroup integration')
    require(all(info.get(key) is True for key in ['MemoryLimit', 'SwapLimit', 'CpuCfsQuota', 'PidsLimit']),
            'Engine reports missing resource-controller support')
    require('bdb-runsc' in info.get('Runtimes', {}), 'Pinned runtime is not registered with the engine')
    require(not docker('ps', '-aq').strip(), 'Dedicated engine unexpectedly contains containers')
    require(not docker('image', 'ls', '-q').strip(), 'Engine-only probe refuses a pre-existing image store')
    report['engine'] = {key: info.get(key) for key in ['ServerVersion', 'CgroupVersion', 'CgroupDriver',
                         'SecurityOptions', 'MemoryLimit', 'SwapLimit', 'CpuCfsQuota', 'PidsLimit', 'Warnings']}
    report['observed_engine_only'] = {key: (base/key).read_text().strip()
                                     for key in ['memory.current', 'memory.peak', 'pids.current', 'cpu.stat']}
    report['runtime_registered_not_executed'] = True
    if env.get('BDB_PROBE_ARCHIVE_SHA256'):
        from runsc_smoke import RunscSmoke
        smoke = RunscSmoke(generation, env)
        report['runtime_probe'] = smoke.start()
        report['runtime_registered_not_executed'] = False
    audit_ready = pathlib.Path(env['XDG_RUNTIME_DIR'])/f'bdb-engine-audit.{generation}'
    audit_pending = audit_ready.with_suffix('.pending.' + generation)
    probe_pid = smoke.container_pid() if smoke else ''
    fd = os.open(audit_pending, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'w') as marker:
        marker.write(str(probe_pid))
    os.replace(audit_pending, audit_ready)
    try:
        # Ansible's administrator process observes the live daemon while it is capped.
        time.sleep(20)
        report['engine_checks_passed'] = True
    finally:
        audit_ready.unlink()
    report['remaining'] = ['actual gVisor/container cgroups, mounts and syscall boundary',
                           'namespace packet-path isolation', 'real Cowrie/gateway integration',
                           'three-session resource/load and proxy verification']
except Exception as error:
    report['blocker'] = str(error)[:2000]
    try:
        report['engine_unit_failure'] = run(['systemctl', '--user', 'show', 'docker.service',
                                            '--property=ActiveState,SubState,Result,ExecMainStatus'], timeout=5).stdout[:2000]
    except Exception:
        report['engine_unit_failure'] = 'unavailable'
finally:
    deferred_cleanup = False
    if smoke:
        try:
            smoke.cleanup()
            report['runtime_probe_cleanup_verified'] = True
        except Exception as error:
            deferred_cleanup = True
            report['runtime_probe_cleanup_verified'] = False
            report['engine_checks_passed'] = False
            report['cleanup_blocker'] = str(error)[:2000]
    try:
        # Leave the API available for ExecStopPost's independent cleanup attempt.
        if not deferred_cleanup:
            run(['systemctl', '--user', 'stop', 'docker.service'], timeout=20)
        stopped = not deferred_cleanup and subprocess.run(
            ['systemctl', '--user', 'is-active', '--quiet', 'docker.service'], env=env,
            capture_output=True, timeout=5).returncode != 0
        report['engine_cleanup_verified'] = stopped
        if not stopped:
            report['engine_ready'] = False
            report['blocker'] = ('Probe cleanup deferred to systemd stop hook; empty store not verified'
                                 if deferred_cleanup else
                                 'Dedicated engine did not stop; administrator cleanup required')
    except Exception:
        report['engine_cleanup_verified'] = False
        report['engine_ready'] = False
        report['blocker'] = 'Dedicated engine cleanup failed; administrator cleanup required'
    try:
        log = pathlib.Path(env['XDG_RUNTIME_DIR'])/f'bdb-engine-startup.{generation}.log'
        fd = os.open(log, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, 'rb') as stream:
            metadata = os.fstat(stream.fileno())
            if stat.S_ISREG(metadata.st_mode) and metadata.st_uid == USER.pw_uid:
                report['startup_output'] = stream.read(8192).decode(errors='replace')
                log.unlink()
    except FileNotFoundError:
        pass
    except OSError:
        report['startup_output'] = 'Private startup output could not be read safely'
    target = HOME/('engine-preflight.'+generation+'.json')
    temporary = HOME/('engine-preflight.'+generation+'.tmp')
    fd = os.open(temporary, os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'w') as stream:
        stream.write(json.dumps(report, indent=2)+'\n')
    os.replace(temporary, target)
