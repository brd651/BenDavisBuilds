#!/usr/bin/env python3
"""Operator-only network policy inside this dedicated rootless namespace."""
import json,os,pathlib,pwd,subprocess,sys
user=pwd.getpwnam('bdb-terminal')
if os.getuid()!=user.pw_uid:raise SystemExit('Dedicated runtime account required')
env={**os.environ,'DOCKER_HOST':f'unix:///run/user/{user.pw_uid}/docker.sock','XDG_RUNTIME_DIR':f'/run/user/{user.pw_uid}'}
docker=['/opt/bdb-terminal/bin/docker']
if subprocess.check_output(docker+['ps','-aq'],env=env).strip():raise SystemExit('Remove only this stack before changing its namespace policy')
pid=int(pathlib.Path(f'/run/user/{user.pw_uid}/dockerd-rootless/child_pid').read_text())
proc=pathlib.Path('/proc')/str(pid)
if proc.stat().st_uid!=user.pw_uid or os.readlink(proc/'ns/net')==os.readlink('/proc/1/ns/net'):raise SystemExit('Refuse host or foreign namespace')
enter=['/usr/bin/nsenter','--user='+str(proc/'ns/user'),'--net='+str(proc/'ns/net'),'--preserve-credentials']
# nsenter must obtain namespace capabilities through its supported userns mapping;
# no --rootless runsc mode, host firewall commands or app NET_ADMIN are involved.
enter=[arg for arg in enter if arg!='--preserve-credentials']
existing=subprocess.run(docker+['network','inspect','bdb-terminal'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0
if not existing:subprocess.run(docker+['network','create','--internal','--subnet=172.30.253.0/29','--gateway=172.30.253.1','--opt=com.docker.network.bridge.name=br-bdb','bdb-terminal'],env=env,check=True)
for family,name in [('inet','bdb_terminal'),('bridge','bdb_terminal_l2')]:subprocess.run(enter+['/usr/sbin/nft','delete','table',family,name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
subprocess.run(enter+['/usr/sbin/nft','-f','/opt/bdb-terminal/network.nft'],check=True)
result=subprocess.check_output(enter+['/usr/sbin/nft','-j','list','ruleset'])
p=pathlib.Path('/var/lib/bdb-terminal/network-policy.json');p.write_bytes(result);p.chmod(0o600)
print('Namespace policy installed. Packet-path diagnostics still required before public activation.')
