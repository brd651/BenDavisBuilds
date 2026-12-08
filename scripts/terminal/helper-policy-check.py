#!/usr/bin/env python3
"""Validate the vendor helper; optionally repair one fully verified partial-install group."""
import grp, hashlib, json, os, pathlib, pwd, re, stat, subprocess, sys


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def regular_root_file(path):
    details = path.lstat()
    require(stat.S_ISREG(details.st_mode) and details.st_uid == 0 and not details.st_mode & 0o022,
            f'Refuse non-regular, non-root-owned or writable file: {path}')
    return details


require(os.geteuid() == 0, 'Administrator execution required')
require(len(sys.argv) in [2, 3] and re.fullmatch('[0-9a-f]{64}', sys.argv[1]), 'Expected a pinned helper SHA256')
repair_root_group = len(sys.argv) == 3
require(not repair_root_group or sys.argv[2] == '--repair-root-group', 'Unknown helper operation')
repaired_root_group = False
expected = sys.argv[1]
account = pwd.getpwnam('bdb-terminal')
require(account.pw_uid != 0 and account.pw_dir == '/var/lib/bdb-terminal' and
        account.pw_shell == '/usr/sbin/nologin' and account.pw_gid != 0, 'Unexpected runtime account')
private_group = grp.getgrgid(account.pw_gid)
require(private_group.gr_name == account.pw_name and set(private_group.gr_mem) <= {account.pw_name},
        'Runtime helper group must not grant execution to other supplementary members')
require([entry.pw_name for entry in pwd.getpwall() if entry.pw_gid == account.pw_gid] == [account.pw_name],
        'Runtime helper group must have exactly one primary-GID account')
require(set(os.getgrouplist(account.pw_name, account.pw_gid)) == {account.pw_gid},
        'Runtime account must have no supplemental groups')
require(subprocess.run(['pgrep', '-u', str(account.pw_uid)], capture_output=True, timeout=5).returncode == 1,
        'Runtime account must have no active processes before helper reconciliation')
require(pathlib.Path('/sys/module/apparmor/parameters/enabled').read_text().strip() == 'Y', 'AppArmor is not active')
require(pathlib.Path('/proc/sys/kernel/apparmor_restrict_unprivileged_userns').read_text().strip() == '1',
        'Expected namespace restriction must remain enabled')
source = pathlib.Path('/opt/bdb-terminal/bin/rootlesskit')
regular_root_file(source)
require(hashlib.sha256(source.read_bytes()).hexdigest() == expected, 'Pinned installed helper mismatch')
profile = pathlib.Path('/etc/apparmor.d/rootlesskit')
regular_root_file(profile)
require(not pathlib.Path('/etc/apparmor.d/disable/rootlesskit').exists() and
        not pathlib.Path('/etc/apparmor.d/disable/rootlesskit').is_symlink(), 'Vendor helper policy is disabled')
owner = subprocess.check_output(['dpkg-query', '-S', str(profile)], text=True, timeout=5).strip()
require(owner == 'apparmor: /etc/apparmor.d/rootlesskit', 'Helper policy is not owned by the expected Ubuntu package')
conffiles = subprocess.check_output(['dpkg-query', '-W', '-f=${Conffiles}', 'apparmor'], text=True, timeout=5)
entries = [line.split() for line in conffiles.splitlines() if line.split()[:1] == [str(profile)]]
require(len(entries) == 1 and len(entries[0]) == 2 and
        entries[0][1] == hashlib.md5(profile.read_bytes(), usedforsecurity=False).hexdigest(),
        'Vendor helper policy differs from its installed package manifest')
text = profile.read_text()
require(re.search(r'profile\s+rootlesskit\s+/usr/bin/rootlesskit\s+flags=\(unconfined\)', text) is not None and
        re.search(r'^\s*userns,\s*$', text, re.M) is not None, 'Unexpected vendor helper policy; review before use')
# A modified local include would change effective policy even if the vendor file matches.
local = pathlib.Path('/etc/apparmor.d/local/rootlesskit')
if local.exists():
    regular_root_file(local)
    require(all(not line.strip() or line.lstrip().startswith('#') for line in local.read_text().splitlines()),
            'Local helper policy overrides require separate review')
loaded = pathlib.Path('/sys/kernel/security/apparmor/profiles').read_text().splitlines()
require('rootlesskit (unconfined)' in loaded, 'Existing Ubuntu helper policy is not loaded; no policy reload performed')
canonical = pathlib.Path('/usr/bin/rootlesskit')
marker = pathlib.Path('/opt/bdb-terminal/rootlesskit-vendor-path.json')
for parent in canonical.parents:
    details = parent.lstat()
    require(stat.S_ISDIR(details.st_mode) and details.st_uid == 0 and not details.st_mode & 0o022,
            'Unsafe canonical helper parent')
if canonical.exists() or canonical.is_symlink():
    details = regular_root_file(canonical)
    regular_root_file(marker)
    require(json.loads(marker.read_text()) == {'sha256': expected, 'path': str(canonical)}, 'Unowned existing helper; refusing replacement')
    require(stat.S_IMODE(details.st_mode) == 0o750, 'Existing managed helper mode changed')
    require(hashlib.sha256(canonical.read_bytes()).hexdigest() == expected, 'Existing managed helper checksum changed')
else:
    require(not marker.exists() and not marker.is_symlink(), 'Incomplete managed-helper state needs operator inspection')
alias = pathlib.Path('/opt/bdb-terminal/bin/docker-rootlesskit')
if alias.exists() or alias.is_symlink():
    require(alias.is_symlink() and alias.lstat().st_uid == 0 and os.readlink(alias) == str(canonical),
            'Refuse an existing unowned private helper alias')
# The old symlink task followed its target and changed only its group to root.
# Restore that stricter partial-install state only after every identity, policy,
# inactivity, marker, checksum, mode, parent-path and alias check above has passed.
if canonical.exists():
    details = canonical.lstat()
    if details.st_gid != account.pw_gid:
        require(repair_root_group and details.st_gid == 0 and alias.is_symlink(),
                'Existing managed helper group changed; no approved recovery applies')
        os.chown(canonical, 0, account.pw_gid, follow_symlinks=False)
        repaired_root_group = True
    require(canonical.lstat().st_gid == account.pw_gid, 'Managed helper group verification failed')
print(json.dumps({'vendor_profile': 'rootlesskit', 'vendor_profile_mode': 'unconfined',
                  'vendor_profile_package_verified': True, 'vendor_profile_loaded': True,
                  'helper_sha256': expected, 'namespace_restriction_enabled': True,
                  'application_containers_started': False, 'private_group_verified': True,
                  'repaired_root_group': repaired_root_group}))
