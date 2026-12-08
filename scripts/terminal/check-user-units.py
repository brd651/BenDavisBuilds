#!/usr/bin/env python3
"""Administrator-only audit of this dedicated account's systemd activation surface."""
import hashlib, json, os, pathlib, pwd, re, stat, subprocess


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def immutable(path):
    details = path.lstat()
    require(stat.S_ISREG(details.st_mode) and details.st_uid == 0 and not details.st_mode & 0o022,
            f'Untrusted system unit/policy file: {path}')


def vendor(path):
    immutable(path)
    for parent in path.parents:
        details = parent.stat()
        require(details.st_uid == 0 and not details.st_mode & 0o022, 'Writable vendor unit parent')
    owner = subprocess.check_output(['dpkg-query', '-S', str(path)], text=True, timeout=5).strip().rsplit(': ', 1)[0]
    require('/' not in owner and '\n' not in owner and owner, 'Unexpected vendor package owner')
    sums = pathlib.Path('/var/lib/dpkg/info')/(owner+'.md5sums')
    immutable(sums)
    expected = [line.split()[0] for line in sums.read_text().splitlines()
                if line.split()[1:] == [str(path).lstrip('/')]]
    if not expected:
        conffiles = subprocess.check_output(['dpkg-query', '-W', '-f=${Conffiles}', owner], text=True, timeout=5)
        expected = [line.split()[1] for line in conffiles.splitlines() if line.split()[:1] == [str(path)] and len(line.split()) == 2]
    require(len(expected) == 1 and hashlib.md5(path.read_bytes(), usedforsecurity=False).hexdigest() == expected[0],
            f'Vendor user unit/generator differs from package metadata: {path}')


require(os.geteuid() == 0, 'Administrator audit required')
user = pwd.getpwnam('bdb-terminal')
config = pathlib.Path('/var/lib/bdb-terminal/.config/systemd/user')
policy_path = pathlib.Path('/opt/bdb-terminal/user-unit-policy.json')
immutable(policy_path)
policy = json.loads(policy_path.read_text())
masks = set(policy['masks'])
allowed = set(policy['managed_units'])
require(subprocess.run(['pgrep', '-u', str(user.pw_uid)], capture_output=True, timeout=5).returncode == 1,
        'Dedicated account must be inactive during activation audit')
for name in masks:
    path = config/name
    require(path.is_symlink() and path.lstat().st_uid == 0 and os.readlink(path) == '/dev/null',
            'Missing exact root-owned account-local unused-unit mask')
require(not config.is_symlink() and config.is_dir(), 'Private unit root must be a real directory')
for sibling in config.parent.iterdir():
    require(sibling.name == 'user', 'Unexpected account-local systemd configuration')
for entry in config.rglob('*'):
    if entry.is_dir() and not entry.is_symlink():
        raise SystemExit('Unexpected account-local unit directory/drop-in')
    require(entry.parent == config and entry.name in allowed | masks, 'Unexpected account-local unit file/alias')
    if entry.name in allowed:
        details = entry.lstat()
        require(stat.S_ISREG(details.st_mode) and details.st_uid in [0, user.pw_uid] and not details.st_mode & 0o077,
                'Unexpected managed user unit ownership/mode')
# Alternate per-account unit/config/generator paths must not contribute files.
for relative in ['.local/share/systemd', '.config/environment.d', '.config/systemd/user-generators',
                 '.config/systemd/user-environment-generators', '.config/autostart', '.config/systemd/user.control', '.config/systemd/user.attached', '.pam_environment']:
    path = pathlib.Path(user.pw_dir)/relative
    require(not path.exists() and not path.is_symlink(), 'Unexpected account-local activation configuration')
roots = ['/etc/systemd/user', '/etc/xdg/systemd/user', '/usr/local/lib/systemd/user',
         '/usr/local/share/systemd/user', '/usr/lib/systemd/user', '/usr/share/systemd/user',
         '/var/lib/snapd/desktop/systemd/user',
         '/run/systemd/user', f'/run/user/{user.pw_uid}/systemd/user',
         f'/run/user/{user.pw_uid}/systemd/transient', f'/run/user/{user.pw_uid}/systemd/generator',
         f'/run/user/{user.pw_uid}/systemd/generator.early', f'/run/user/{user.pw_uid}/systemd/generator.late']
def safe_root(path):
    for entry in [*reversed(path.parents), path]:
        details = entry.lstat()
        if stat.S_ISLNK(details.st_mode):
            require(str(entry) == '/etc/xdg/systemd/user' and details.st_uid == 0 and
                    entry.resolve() == pathlib.Path('/etc/systemd/user'), 'Unexpected unit-root alias')
            continue
        private_runtime = str(entry).startswith(f'/run/user/{user.pw_uid}')
        require(stat.S_ISDIR(details.st_mode) and details.st_uid == (user.pw_uid if private_runtime else 0)
                and not details.st_mode & 0o022, 'Unsafe unit-root directory ownership or mode')


seen = set()
for raw in roots:
    directory = pathlib.Path(raw)
    if not directory.exists():
        continue
    safe_root(directory)
    real = directory.resolve()
    if real in seen:
        continue
    seen.add(real)
    for entry in directory.rglob('*'):
        if entry.name.endswith('.d') or entry.parent.name.endswith('.d'):
            raise SystemExit('Unexpected global/vendor user-unit drop-in requires review')
        if entry.is_symlink() and entry.is_dir():
            raise SystemExit('Redirected unit dependency directory requires review')
        if entry.parent.name.endswith(('.wants', '.requires')):
            require(entry.is_symlink() and entry.lstat().st_uid == 0, 'Untrusted enabled unit/dependency')
            require(entry.name in masks | {'dbus.socket', 'systemd-ask-password.socket'}, 'Unknown enabled user unit')
            resolved = entry.resolve()
            require(resolved == pathlib.Path('/usr/lib/systemd/user')/entry.name, 'Unexpected enabled unit alias target')
            vendor(resolved)
        elif entry.is_symlink():
            raise SystemExit('Unexpected global/vendor user-unit alias requires review')
        elif entry.is_file():
            require(real == pathlib.Path('/usr/lib/systemd/user'),
                    'Unexpected high-priority user-unit/config override')
            vendor(entry.resolve())
# Only these package-verified vendor generators may run. Site/local generators fail closed.
expected_generators = {
    '/usr/lib/systemd/user-generators': {'systemd-xdg-autostart-generator'},
    '/usr/lib/systemd/user-environment-generators': {'30-systemd-environment-d-generator'},
}
for root in ['/etc/systemd/user-generators', '/etc/systemd/user-environment-generators',
             '/usr/local/lib/systemd/user-generators', '/usr/local/lib/systemd/user-environment-generators',
             '/run/systemd/user-generators', '/run/systemd/user-environment-generators', *expected_generators]:
    directory = pathlib.Path(root)
    if directory.exists():
        entries = list(directory.iterdir())
        require({entry.name for entry in entries} <= expected_generators.get(root, set()), 'Unexpected user generator')
        for entry in entries:
            vendor(entry)
# Ubuntu's package-verified Snapd environment file extends the standard data
# roots by one known path. That path is included in the unit-root audit above.
SNAP_ENVIRONMENT_LINE = 'XDG_DATA_DIRS=${XDG_DATA_DIRS:-/usr/local/share/:/usr/share/}:/var/lib/snapd/desktop'
LOAD_PATH_KEYS = r'\b(SYSTEMD_(UNIT_PATH|GENERATOR_PATH|ENVIRONMENT_GENERATOR_PATH)|XDG_(CONFIG|DATA)_(HOME|DIRS))\b'


def permitted_environment_line(file, line):
    if line.lstrip().startswith('#') or not re.search(LOAD_PATH_KEYS, line):
        return True
    if file != pathlib.Path('/usr/lib/environment.d/990-snapd.conf') or line != SNAP_ENVIRONMENT_LINE:
        return False
    # A filename or plausible-looking value alone never grants an exception.
    vendor(file)
    safe_root(file.parent)
    ancestor = pathlib.Path('/var/lib/snapd/desktop')
    while not ancestor.exists() and not ancestor.is_symlink():
        ancestor = ancestor.parent
    safe_root(ancestor)
    return True


# The allowed environment generator must not redirect lookup to an unaudited tree.
environment_files = [pathlib.Path('/etc/environment'), pathlib.Path('/etc/security/pam_env.conf')]
manager_files = [pathlib.Path('/etc/systemd/user.conf'), pathlib.Path('/usr/lib/systemd/user.conf')]
for root in ['/etc/systemd/user.conf.d', '/run/systemd/user.conf.d',
             '/usr/local/lib/systemd/user.conf.d', '/usr/lib/systemd/user.conf.d']:
    directory = pathlib.Path(root)
    if directory.exists():
        safe_root(directory)
        manager_files.extend(directory.rglob('*.conf'))
for file in manager_files:
    if file.exists():
        vendor(file)
        environment_files.append(file)
for root in ['/etc/environment.d', '/run/environment.d', '/usr/local/lib/environment.d', '/usr/lib/environment.d']:
    directory = pathlib.Path(root)
    if directory.exists():
        environment_files.extend(directory.rglob('*.conf'))
for file in environment_files:
    if not file.exists():
        continue
    if file.is_symlink():
        require(file.lstat().st_uid == 0 and file.resolve() == pathlib.Path('/etc/environment'),
                'Unexpected environment configuration alias')
        file = file.resolve()
    immutable(file)
    for line in file.read_text().splitlines():
        require(permitted_environment_line(file, line),
                f'Environment redirects the audited user-unit activation paths: {file}')
print(json.dumps({'unit_activation_audit': True, 'account_masks': sorted(masks), 'public_activation_verified': False}))
