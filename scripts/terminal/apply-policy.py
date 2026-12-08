#!/usr/bin/env python3
"""Install terminal rules only in the dedicated RootlessKit network namespace."""
import fcntl
import json
import os
import pathlib
import pwd
import stat
import subprocess
from contextlib import ExitStack

# Linux nsfs ioctl returning an FD for the user namespace that owns this namespace.
NS_GET_USERNS = 0xB701


def identity(fd):
    info = os.fstat(fd)
    return info.st_dev, info.st_ino


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def main():
    require(os.geteuid() == 0, 'Administrator is required to inspect the detached namespaces')
    account = pwd.getpwnam('bdb-terminal')
    require(account.pw_uid != 0 and account.pw_dir == '/var/lib/bdb-terminal',
            'Unexpected dedicated runtime identity')
    runtime = pathlib.Path('/run/user') / str(account.pw_uid)
    state = runtime / 'dockerd-rootless'
    pid = int((state / 'child_pid').read_text())
    require(pid > 1, 'Invalid RootlessKit child PID')
    child = pathlib.Path('/proc') / str(pid)
    docker = ['/usr/sbin/runuser', '-u', account.pw_name, '--', '/usr/bin/env', '-i',
              f'DOCKER_HOST=unix://{runtime}/docker.sock', f'XDG_RUNTIME_DIR={runtime}',
              f'DOCKER_CONFIG={runtime}/bdb-policy-docker-config',
              '/opt/bdb-terminal/bin/docker']
    if subprocess.check_output(docker + ['ps', '-aq'], timeout=10).strip():
        raise SystemExit('Stop and remove the dedicated containers before changing their policy')

    # The detached handle is visible only through the child mount namespace.
    # Hold references open across all checks and nft calls so PID/paths cannot
    # redirect a later command. Execute the validator and nft from the host FS.
    with ExitStack() as stack:
        def hold(fd):
            stack.callback(os.close, fd)
            return fd

        proc_fd = hold(os.open(child, os.O_RDONLY | os.O_DIRECTORY | os.O_CLOEXEC))

        def process_setting(name):
            with os.fdopen(os.open(name, os.O_RDONLY | os.O_CLOEXEC, dir_fd=proc_fd)) as stream:
                return stream.read(8192)

        cgroup = process_setting('cgroup').strip()
        expected_parent = f'0::/user.slice/user-{account.pw_uid}.slice/'
        require(cgroup.startswith(expected_parent) and cgroup.endswith('/docker.service'),
                'RootlessKit child does not belong to the capped dedicated engine service')
        require(os.readlink('exe', dir_fd=proc_fd) in {'/usr/bin/rootlesskit', '/opt/bdb-terminal/bin/dockerd'},
                'RootlessKit state did not identify the canonical helper or its daemon')
        uid_map = process_setting('uid_map').splitlines()
        require(bool(uid_map) and uid_map[0].split() == ['0', str(account.pw_uid), '1'],
                'RootlessKit user namespace does not map to the dedicated account')

        user_fd = hold(os.open('ns/user', os.O_RDONLY | os.O_CLOEXEC, dir_fd=proc_fd))
        net_fd = hold(os.open(pathlib.Path('root') / state.relative_to('/') / 'netns',
                              os.O_RDONLY | os.O_CLOEXEC | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=proc_fd))
        host_net = hold(os.open('/proc/1/ns/net', os.O_RDONLY | os.O_CLOEXEC))
        host_user = hold(os.open('/proc/1/ns/user', os.O_RDONLY | os.O_CLOEXEC))
        require(identity(net_fd) != identity(host_net) and identity(user_fd) != identity(host_user),
                'Refuse host network or user namespace')
        net_owner = hold(fcntl.ioctl(net_fd, NS_GET_USERNS))
        require(identity(net_owner) == identity(user_fd), 'Detached network belongs to another user namespace')

        enter = ['/usr/bin/nsenter', f'--user=/proc/self/fd/{user_fd}',
                 f'--net=/proc/self/fd/{net_fd}', '--', '/usr/sbin/nft']
        def nft(*args, **kwargs):
            return subprocess.run(enter + list(args), timeout=12, pass_fds=(user_fd, net_fd),
                                  check=True, capture_output=True, **kwargs)

        # Delete and install in one nft transaction, avoiding a policy gap.
        conf = pathlib.Path('/opt/bdb-terminal/network.nft')
        details = conf.lstat()
        require(stat.S_ISREG(details.st_mode) and details.st_uid == 0 and not details.st_mode & 0o022,
                'Untrusted nft policy source')
        commands = b'destroy table inet bdb_terminal\ndestroy table bridge bdb_terminal_l2\n' + conf.read_bytes()
        nft('-c', '-f', '-', input=commands)
        networks = subprocess.check_output(docker + ['network', 'ls', '--format={{.Name}}'], timeout=10).splitlines()
        if b'bdb-terminal' not in networks:
            subprocess.run(docker + ['network', 'create', '--internal', '--subnet=172.30.253.0/29',
                                     '--gateway=172.30.253.1', '--opt=com.docker.network.bridge.name=br-bdb',
                                     'bdb-terminal'], timeout=12, check=True, capture_output=True)
        network, = json.loads(subprocess.check_output(docker + ['network', 'inspect', 'bdb-terminal'], timeout=10))
        require(network['Internal'] and not network['EnableIPv6'] and network['Driver'] == 'bridge'
                and not network['Containers'] and network['Options'] == {'com.docker.network.bridge.name': 'br-bdb'}
                and [(entry.get('Subnet'), entry.get('Gateway')) for entry in network['IPAM']['Config']]
                == [('172.30.253.0/29', '172.30.253.1')], 'Dedicated network configuration has drifted')
        nft('-f', '-', input=commands)
        result = {
            'network_namespace_inode': identity(net_fd)[1],
            'inet': json.loads(nft('-j', 'list', 'table', 'inet', 'bdb_terminal').stdout),
            'bridge': json.loads(nft('-j', 'list', 'table', 'bridge', 'bdb_terminal_l2').stdout),
            'packet_path_verified': False,
        }
        # Emit evidence to the administrator/controller. Never root-write a
        # report into the runtime account's writable home.
        print(json.dumps(result))


if __name__ == '__main__':
    main()
