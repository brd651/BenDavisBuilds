#!/usr/bin/env python3
"""No-op namespace probe payload: reads only its identity, label and namespace IDs."""
import json, os, pathlib

result = {'version': 1, 'uid': os.getuid(), 'gid': os.getgid()}
for key, name in [('uid_map', 'uid_map'), ('gid_map', 'gid_map'), ('apparmor_label', 'attr/current')]:
    result[key] = pathlib.Path('/proc/self', name).read_text().strip()[:1000]
try:
    result['helper_apparmor_label'] = pathlib.Path(f'/proc/{os.getppid()}/attr/current').read_text().strip()[:1000]
except (OSError, PermissionError):
    result['helper_apparmor_label'] = None
result['user_namespace'] = os.readlink('/proc/self/ns/user')
result['network_namespace'] = os.readlink('/proc/self/ns/net')
print(json.dumps(result))
