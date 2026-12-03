#!/usr/bin/env python3
"""Two-phase analytics retirement. Run only through the reviewed Ansible play."""
import argparse
import grp
import hashlib
import json
import os
from pathlib import Path
import pwd
import re
import shutil
import sqlite3
import subprocess
import tarfile
import tempfile
import urllib.request

UNITS = ['bdb-sheets.timer', 'bdb-maintenance.timer', 'bdb-sheets.service', 'bdb-maintenance.service', 'bdb-analytics.service']
STATE = Path('/var/lib/bdb-analytics')
SERVICES = Path('/srv/bendavisbuilds-services')
CADDY = Path('/etc/caddy/Caddyfile')
CONTACT_UNIT = Path('/etc/systemd/system/bdb-contact.service')
ALLOWED = {'analyticsd', 'contactd', 'sheetsexport', 'maintenance.sh', 'routes.json', 'SHA256SUMS', 'source-commit.txt'}


def run(*args):
    return subprocess.check_output(args, text=True, stderr=subprocess.PIPE).strip()


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def contact_state():
    data = json.loads(urllib.request.urlopen('http://127.0.0.1:8092/healthz', timeout=10).read())
    if not data.get('delivery_enabled'):
        raise RuntimeError('Contact mail is not enabled; investigate before proceeding')
    return {str(p): digest(p) for p in [SERVICES / 'current/contactd', Path('/etc/bdb/contact/service.env'), Path('/etc/bdb/contact/contact.key'), Path('/etc/bdb/contact/mail.json')]}


def safe_directory(path):
    for part in [path, *path.parents]:
        if part.is_symlink():
            raise RuntimeError('Unexpected directory symlink')


def release_inventory():
    releases = SERVICES / 'releases'
    safe_directory(releases)
    result = []
    for release in releases.iterdir():
        if release.is_symlink() or not release.is_dir():
            raise RuntimeError('Unexpected backend release entry')
        if set(p.name for p in release.iterdir()) - ALLOWED or any(p.is_symlink() or not p.is_file() for p in release.iterdir()):
            raise RuntimeError('Unexpected backend release content')
        if any((release / name).exists() for name in ['analyticsd', 'sheetsexport', 'maintenance.sh', 'routes.json']):
            if not (release / 'contactd').is_file():
                raise RuntimeError('Mixed release lacks its Contact rollback binary')
            result.append(release)
    return result


def protected_configuration():
    paths = [CADDY, CONTACT_UNIT, *[Path('/etc/systemd/system', unit) for unit in UNITS]]
    if any(path.is_symlink() for path in paths):
        raise RuntimeError('Unexpected configuration symlink')
    return {str(path): digest(path) if path.exists() else None for path in paths}


def verify_bundle(bundle, directory):
    with tarfile.open(bundle, 'r:gz') as archive:
        member = archive.extractfile('analytics.sqlite')
        if member is None:
            raise RuntimeError('Archive lacks canonical snapshot')
        with tempfile.TemporaryDirectory(dir=directory) as temporary:
            database = Path(temporary) / 'check.sqlite'
            with database.open('wb') as output:
                shutil.copyfileobj(member, output, length=1024 * 1024)
            db = sqlite3.connect('file:' + str(database) + '?mode=ro', uri=True)
            try:
                if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok' or db.execute('PRAGMA foreign_key_check').fetchone() is not None:
                    raise RuntimeError('Archive snapshot integrity failure')
            finally:
                db.close()


def require_contact_pid(destination):
    expected = (destination / 'contact-pid.txt').read_text().strip()
    actual = run('systemctl', 'show', 'bdb-contact', '-p', 'MainPID', '--value')
    if actual != expected or actual == '0':
        raise RuntimeError('Contact PID changed during retirement; uninterrupted service not verified')


def stage(destination, refresh=False):
    safe_directory(destination)
    destination.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(destination, 0o700)
    bundle = destination / 'analytics-recovery.tar.gz'
    if bundle.exists() and not refresh:
        verify_bundle(bundle, destination)
        actual = digest(bundle)
        checksum = destination / 'SHA256'
        pending = destination / 'SHA256.pending'
        if checksum.exists() and actual != checksum.read_text().strip():
            if not pending.exists() or pending.read_text().strip() != actual:
                raise RuntimeError('Existing archive hash mismatch')
            pending.replace(checksum)
        checksum.write_text(actual + '\n')
        print(json.dumps({'sha256': actual, 'archive': str(bundle)}))
        return
    baseline = contact_state()
    release_inventory()
    safe_directory(STATE)
    if not (STATE / 'analytics.sqlite').is_file():
        raise RuntimeError('Expected live analytics database missing; refuse removal')
    if any(path.is_symlink() for path in STATE.rglob('*')):
        raise RuntimeError('Unexpected link in analytics state')
    if not refresh:
        (destination / 'contact-baseline.json').write_text(json.dumps(baseline))
        (destination / 'contact-pid.txt').write_text(run('systemctl', 'show', 'bdb-contact', '-p', 'MainPID', '--value'))
        states = {unit: run('systemctl', 'show', unit, '-p', 'ActiveState', '-p', 'UnitFileState') for unit in UNITS}
        (destination / 'unit-states.json').write_text(json.dumps(states))
        (destination / 'protected-config.json').write_text(json.dumps(protected_configuration()))
        shutil.copy2(CADDY, destination / 'Caddyfile.before')
        shutil.copy2(CONTACT_UNIT, destination / 'contact.service.before')
    elif baseline != json.loads((destination / 'contact-baseline.json').read_text()):
        raise RuntimeError('Contact changed after initial archive')
    snapshot_path = destination / 'analytics.sqlite'
    source = sqlite3.connect('file:' + str(STATE / 'analytics.sqlite') + '?mode=ro', uri=True)
    snapshot = sqlite3.connect(snapshot_path)
    try:
        source.backup(snapshot)
        if snapshot.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('Analytics snapshot integrity check failed')
    finally:
        snapshot.close()
        source.close()
    os.chmod(snapshot_path, 0o600)
    temporary = destination / 'analytics-recovery.pending'
    try:
        with tarfile.open(temporary, 'w:gz') as archive:
            for name in ['analytics.sqlite', 'Caddyfile.before', 'contact.service.before', 'unit-states.json', 'contact-baseline.json', 'contact-pid.txt', 'protected-config.json']:
                archive.add(destination / name, arcname=name)
            # Only the online canonical snapshot is authoritative; do not copy a
            # potentially live SQLite/WAL pair into the historical state tree.
            archive.add(STATE, arcname='historical-state', filter=lambda member: None if Path(member.name).name.startswith('analytics.sqlite') else member)
            archive.add(SERVICES / 'releases', arcname='backend-releases')
            for unit in UNITS:
                path = Path('/etc/systemd/system', unit)
                if path.exists():
                    archive.add(path, arcname='units/' + unit)
            for name in ['analytics', 'sheets', 'maintenance']:
                path = Path('/etc/bdb', name, 'service.env')
                if path.exists():
                    archive.add(path, arcname='environment/' + name + '.env')
        os.chmod(temporary, 0o600)
        verify_bundle(temporary, destination)
        checksum = destination / 'SHA256.pending'
        checksum.write_text(digest(temporary) + '\n')
        temporary.replace(bundle)
        checksum.replace(destination / 'SHA256')
    finally:
        temporary.unlink(missing_ok=True)
    require_contact_pid(destination)
    if contact_state() != baseline:
        raise RuntimeError('Contact changed during archival; cleanup refused')
    print(json.dumps({'sha256': digest(bundle), 'archive': str(bundle)}))


def quiesce(destination, confirmed):
    bundle = destination / 'analytics-recovery.tar.gz'
    if digest(bundle) != confirmed:
        raise RuntimeError('Verified initial controller archive required before stopping units')
    if (destination / 'completed.json').exists():
        print(json.dumps({'sha256': digest(bundle), 'archive': str(bundle)}))
        return
    if (destination / 'quiesced.json').exists():
        active = any(run('systemctl', 'show', unit, '-p', 'ActiveState', '--value') in ['active', 'activating'] for unit in UNITS)
        if not active:
            print(json.dumps({'sha256': digest(bundle), 'archive': str(bundle)}))
            return
        (destination / 'quiesced.json').unlink()
    require_contact_pid(destination)
    if protected_configuration() != json.loads((destination / 'protected-config.json').read_text()):
        raise RuntimeError('Configuration drift before quiescing')
    # An initial verified controller copy already exists. Capture the final writes
    # after stopping, then require another controller verification before deletion.
    (destination / 'quiescing').touch(mode=0o600)
    shutil.copy2(bundle, destination / 'analytics-recovery-initial.tar.gz')
    for unit in UNITS:
        if Path('/etc/systemd/system', unit).exists():
            run('systemctl', 'stop', unit)
    stage(destination, refresh=True)
    (destination / 'quiesced.json').write_text(json.dumps({'sha256': digest(bundle)}))


def restore_before_cleanup(destination):
    if not (destination / 'quiescing').exists() or (destination / 'destructive-started').exists():
        print('No pre-cleanup unit restoration needed')
        return
    started = destination / 'cleanup-started.json'
    if started.exists():
        recorded = json.loads(started.read_text())
        if digest(CADDY) not in [recorded['caddy_before'], recorded['caddy_after']] or digest(CONTACT_UNIT) not in [recorded['unit_before'], recorded['unit_after']]:
            raise RuntimeError('Configuration drift prevents automatic pre-delete recovery')
        current = (SERVICES / 'current').resolve(strict=True)
        allowed = {recorded['previous_release'], *[item['new'] for item in recorded['plan']]}
        if current.parent != SERVICES / 'releases' or current.name not in allowed:
            raise RuntimeError('Unexpected backend pointer prevents automatic recovery')
        previous = SERVICES / 'releases' / recorded['previous_release']
        if digest(previous / 'contactd') != json.loads((destination / 'contact-baseline.json').read_text())[str(SERVICES / 'current/contactd')]:
            raise RuntimeError('Previous Contact recovery binary changed')
        temporary = SERVICES / 'current.retirement-recovery'
        if temporary.exists() or temporary.is_symlink():
            raise RuntimeError('Unexpected recovery pointer')
        temporary.symlink_to(previous)
        temporary.replace(SERVICES / 'current')
        if digest(CADDY) != recorded['caddy_before']:
            atomic_config(CADDY, (destination / 'Caddyfile.before').read_text(), 0o640, 'caddy')
            run('systemctl', 'reload', 'caddy')
        if digest(CONTACT_UNIT) != recorded['unit_before']:
            atomic_config(CONTACT_UNIT, (destination / 'contact.service.before').read_text(), 0o644, 'root')
            run('systemctl', 'daemon-reload')
        require_contact_pid(destination)
        started.unlink()
    states = json.loads((destination / 'unit-states.json').read_text())
    for unit in reversed(UNITS):
        if not Path('/etc/systemd/system', unit).exists():
            continue
        if 'ActiveState=active' in states[unit] or 'ActiveState=activating' in states[unit]:
            run('systemctl', 'start', unit)
    (destination / 'quiesced.json').unlink(missing_ok=True)
    (destination / 'quiescing').unlink(missing_ok=True)
    print('Restored originally active/enabled units after a pre-cleanup failure')


def atomic_config(path, content, mode, group):
    fd, name = tempfile.mkstemp(dir=path.parent, prefix='.decommission-')
    try:
        with os.fdopen(fd, 'w') as stream:
            stream.write(content)
        os.chmod(name, mode)
        os.chown(name, 0, grp.getgrnam(group).gr_gid)
        if path == CADDY:
            run('/usr/bin/caddy', 'validate', '--config', name, '--adapter', 'caddyfile')
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def cleanup(destination, confirmed):
    bundle = destination / 'analytics-recovery.tar.gz'
    if not re.fullmatch('[a-f0-9]{64}', confirmed) or digest(bundle) != confirmed:
        raise RuntimeError('Verified controller archive confirmation required before cleanup')
    if (destination / 'completed.json').exists():
        contact_state()
        print('Already retired; archive retained')
        return
    final_marker = destination / 'quiesced.json'
    if not final_marker.exists() or json.loads(final_marker.read_text())['sha256'] != confirmed:
        raise RuntimeError('Confirmed final quiesced snapshot required')
    for unit in UNITS:
        if run('systemctl', 'show', unit, '-p', 'ActiveState', '--value') in ['active', 'activating']:
            raise RuntimeError('Analytics became active after final archival; refuse removal')
    require_contact_pid(destination)
    baseline = json.loads((destination / 'contact-baseline.json').read_text())
    if contact_state() != baseline:
        raise RuntimeError('Contact changed since archival; investigate before cleanup')
    config = CADDY.read_text()
    new_config, removed = re.subn(r'(?ms)^        @telemetry path /api/telemetry\r?\n        handle @telemetry \{.*?^        \}\r?\n', '', config)
    new_config = new_config.replace(' /analytics-routes.json', '')
    started = destination / 'cleanup-started.json'
    if not started.exists():
        if protected_configuration() != json.loads((destination / 'protected-config.json').read_text()):
            raise RuntimeError('Configuration drift since archival')
        if removed != 1 or '/api/telemetry' in new_config:
            raise RuntimeError('Expected exactly one known telemetry route')
        plan = [{'old': p.name, 'new': p.name + '-contact-only', 'sha256': digest(p / 'contactd')} for p in release_inventory()]
        expected_unit = 'InaccessiblePaths=/etc/bdb/analytics /etc/bdb/sheets /var/lib/bdb-analytics\n'
        if CONTACT_UNIT.read_text().count(expected_unit) != 1:
            raise RuntimeError('Unexpected Contact sandbox')
        state = {'plan': plan, 'caddy_before': digest(CADDY), 'caddy_after': hashlib.sha256(new_config.encode()).hexdigest(), 'unit_before': digest(CONTACT_UNIT), 'unit_after': hashlib.sha256(CONTACT_UNIT.read_text().replace(expected_unit, '').encode()).hexdigest()}
    else:
        state = json.loads(started.read_text())
        plan = state['plan']
        if digest(CADDY) not in [state['caddy_before'], state['caddy_after']] or digest(CONTACT_UNIT) not in [state['unit_before'], state['unit_after']]:
            raise RuntimeError('Unexpected configuration change during a retirement retry')
        original = json.loads((destination / 'protected-config.json').read_text())
        for unit in UNITS:
            path = Path('/etc/systemd/system', unit)
            if path.exists() and digest(path) != original[str(path)]:
                raise RuntimeError('Retiring unit changed during retry')
    if {item['new'] for item in plan} & {item['old'] for item in plan}:
        raise RuntimeError('Contact-only target collides with a retiring release')
    releases = SERVICES / 'releases'
    safe_directory(releases)
    safe_directory(STATE)
    current = (SERVICES / 'current').resolve(strict=True)
    if current.parent != releases:
        raise RuntimeError('Unexpected backend pointer')
    mixed = [releases / item['old'] for item in plan]
    for item in plan:
        if not re.fullmatch('[A-Za-z0-9][A-Za-z0-9_-]{0,100}', item['old']) or item['new'] != item['old'] + '-contact-only':
            raise RuntimeError('Invalid recorded release plan')
        for name in [item['old'], item['new']]:
            path = releases / name
            safe_directory(path)
            if path.exists() and (set(p.name for p in path.iterdir()) - ALLOWED or any(p.is_symlink() or not p.is_file() for p in path.iterdir())):
                raise RuntimeError('Unexpected release contents during cleanup')
        new_binary = releases / item['new'] / 'contactd'
        if new_binary.exists() and digest(new_binary) != item['sha256']:
            raise RuntimeError('Contact-only release drift')
    for name in ['analytics', 'sheets', 'maintenance']:
        path = Path('/etc/bdb', name)
        safe_directory(path)
    for group in ['bdb-reporting', 'bdb-analytics', 'bdb-sheets']:
        try:
            info = grp.getgrnam(group)
        except KeyError:
            continue
        if set(info.gr_mem) - {'bdb-analytics', 'bdb-sheets'}:
            raise RuntimeError('Analytics group is shared with another account')
        if any(user.pw_gid == info.gr_gid and user.pw_name not in ['bdb-analytics', 'bdb-sheets'] for user in pwd.getpwall()):
            raise RuntimeError('Analytics primary group is shared')
    # Keep Contact versions byte-identical in clean, contact-only releases.
    if not started.exists():
        state['previous_release'] = current.name
        started.write_text(json.dumps(state))
    replacement = current
    for item in plan:
        old, new = releases / item['old'], releases / item['new']
        new.mkdir(mode=0o755, exist_ok=True)
        os.chmod(new, 0o755)
        os.chown(new, 0, 0)
        if not (new / 'contactd').exists():
            if not (old / 'contactd').exists() or digest(old / 'contactd') != item['sha256']:
                raise RuntimeError('Missing verified Contact recovery binary')
            shutil.copy2(old / 'contactd', new / 'contactd')
        os.chmod(new / 'contactd', 0o755)
        os.chown(new / 'contactd', 0, 0)
        if (old / 'source-commit.txt').exists():
            shutil.copy2(old / 'source-commit.txt', new / 'source-commit.txt')
        (new / 'SHA256SUMS').write_text(item['sha256'] + '  contactd\n')
        if old == current:
            replacement = new
    if new_config != config:
        atomic_config(CADDY, new_config, 0o640, 'caddy')
        try:
            run('systemctl', 'reload', 'caddy')
        except Exception:
            atomic_config(CADDY, config, 0o640, 'caddy')
            run('systemctl', 'reload', 'caddy')
            raise
    unit = CONTACT_UNIT.read_text()
    expected = 'InaccessiblePaths=/etc/bdb/analytics /etc/bdb/sheets /var/lib/bdb-analytics\n'
    if 'InaccessiblePaths=' in unit and expected not in unit:
        raise RuntimeError('Unexpected Contact sandbox; refuse editing')
    if expected in unit:
        atomic_config(CONTACT_UNIT, unit.replace(expected, ''), 0o644, 'root')
    if replacement != current:
        next_link = SERVICES / 'current.retiring'
        if next_link.exists() or next_link.is_symlink():
            raise RuntimeError('Unexpected staged backend pointer')
        next_link.symlink_to(replacement)
        next_link.replace(SERVICES / 'current')
    run('systemctl', 'daemon-reload')
    require_contact_pid(destination)
    if contact_state() != baseline:
        raise RuntimeError('Contact state changed; preserve archive and investigate')
    # Only now delete analytics-specific live state and executables.
    (destination / 'destructive-started').touch(mode=0o600)
    for unit_name in UNITS:
        path = Path('/etc/systemd/system', unit_name)
        if path.exists():
            run('systemctl', 'disable', '--now', unit_name)
            path.unlink()
    for path in [STATE, Path('/etc/bdb/analytics'), Path('/etc/bdb/sheets'), Path('/etc/bdb/maintenance')]:
        if path.exists():
            shutil.rmtree(path)
    for old in mixed:
        if old.exists():
            shutil.rmtree(old)
    for user in ['bdb-analytics', 'bdb-sheets']:
        try:
            pwd.getpwnam(user)
        except KeyError:
            continue
        run('userdel', user)
    for group in ['bdb-analytics', 'bdb-sheets', 'bdb-reporting']:
        try:
            grp.getgrnam(group)
        except KeyError:
            continue
        run('groupdel', group)
    run('systemctl', 'daemon-reload')
    require_contact_pid(destination)
    if contact_state() != baseline:
        raise RuntimeError('Contact health/configuration changed after cleanup')
    result = {'sha256': confirmed, 'contact_pid_before': (destination / 'contact-pid.txt').read_text(), 'contact_pid_after': run('systemctl', 'show', 'bdb-contact', '-p', 'MainPID', '--value'), 'contact_preserved': True}
    (destination / 'completed.json').write_text(json.dumps(result))
    print(json.dumps(result))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=['stage', 'quiesce', 'cleanup', 'restore'])
    parser.add_argument('identifier')
    parser.add_argument('--confirmed-sha256', default='')
    args = parser.parse_args()
    if os.geteuid() != 0 or not re.fullmatch('[A-Za-z0-9][A-Za-z0-9_-]{0,79}', args.identifier):
        raise RuntimeError('Administrator execution and a valid archive identifier required')
    destination = Path('/var/backups/bdb-retired-analytics') / args.identifier
    if args.phase == 'stage':
        stage(destination)
    elif args.phase == 'quiesce':
        quiesce(destination, args.confirmed_sha256)
    elif args.phase == 'restore':
        restore_before_cleanup(destination)
    else:
        cleanup(destination, args.confirmed_sha256)


if __name__ == '__main__':
    main()
