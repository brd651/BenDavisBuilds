#!/usr/bin/env python3
"""Fail-closed effective-spec verifier. Does not assert absent external evidence."""
import json,os,pathlib,pwd,re,subprocess,sys
HOME=pathlib.Path('/var/lib/bdb-terminal')
USER=pwd.getpwnam('bdb-terminal')
if os.getuid()!=USER.pw_uid:raise SystemExit('Dedicated runtime account required')
ENV={**os.environ,'DOCKER_HOST':f'unix:///run/user/{USER.pw_uid}/docker.sock','XDG_RUNTIME_DIR':f'/run/user/{USER.pw_uid}'}
def docker(*args):return subprocess.check_output(['/opt/bdb-terminal/bin/docker',*args],env=ENV,stderr=subprocess.DEVNULL)
def require(ok,message):
    if not ok:raise SystemExit(message)
info=json.loads(docker('info','--format','{{json .}}'))
require(any('rootless' in x for x in info.get('SecurityOptions',[])),'Rootless engine required')
require(info.get('ServerVersion')=='29.10.1' and info.get('CgroupVersion')=='2' and info.get('CgroupDriver')=='systemd','Engine/cgroup pin mismatch')
base=pathlib.Path(f'/sys/fs/cgroup/user.slice/user-{USER.pw_uid}.slice')
expected={'memory.max':str(512*1024*1024),'memory.high':str(384*1024*1024),'memory.swap.max':'0','pids.max':'256','cpu.max':'30000 100000'}
for name,value in expected.items():require((base/name).read_text().strip()==value,'Ineffective parent '+name)
subuids=[]
for line in pathlib.Path('/etc/subuid').read_text().splitlines():
    name,start,count=line.split(':')
    if name=='bdb-terminal':subuids.append((int(start),int(start)+int(count)))
require(len(subuids)==1 and subuids[0][1]-subuids[0][0]>=65536,'Subuid mapping required')
# Account catches engine/network/runtime helpers, and mapped application UIDs.
processes=[]
for proc in pathlib.Path('/proc').glob('[0-9]*'):
    try:
        uid=proc.stat().st_uid
        if uid==USER.pw_uid or any(a<=uid<b for a,b in subuids):
            groups=(proc/'cgroup').read_text();require(f'/user-{USER.pw_uid}.slice/' in groups,'Added process outside aggregate cgroup')
            processes.append(int(proc.name))
    except (FileNotFoundError,PermissionError):continue
runtime_args=[]
for pid in processes:
    try:
        args=(pathlib.Path('/proc')/str(pid)/'cmdline').read_bytes().replace(b'\x00',b' ').decode(errors='replace')
        if 'gvisor' in args or '/runsc' in args:
            runtime_args.append(args)
    except (FileNotFoundError,PermissionError):pass
required=['--platform=systrap','--network=sandbox','--directfs=false','--overlay2=none']
require(all(any(flag in args for args in runtime_args) for flag in required),'Effective runsc flags not observed; do not activate')
cfg=json.loads((HOME/'.config/docker/daemon.json').read_text())
require(cfg['runtimes']['bdb-runsc']['runtimeArgs']==['--platform=systrap','--network=sandbox','--directfs=false','--overlay2=none'],'Runtime policy changed')
report={'version':1,'effective_spec':True,'public_activation_verified':False,'runtime_argv':runtime_args,'processes_in_parent':processes,'parent':{k:(base/k).read_text().strip() for k in [*expected,'memory.current','memory.peak','pids.current','cpu.stat']},'services':{},'remaining':['trusted diagnostic socket/mount/tmpfs checks','external IPv4/IPv6 listener check','host-key mismatch and restart check','three-session budget and normal-page responsiveness','bounded log/redaction checks','reviewed source-proxy metadata and CDN bypass']}
for name,uid,memory,pids in [('bdb-terminal-cowrie',10001,256,96),('bdb-terminal-gateway',10002,128,64)]:
    item=json.loads(docker('inspect',name))[0];h=item['HostConfig'];c=item['Config']
    require(h['Runtime']=='bdb-runsc' and h['ReadonlyRootfs'] and not h['Privileged'],'Runtime/root policy')
    require(c['User']==f'{uid}:{uid}' and not c.get('Volumes'),'Application user/volume policy')
    require(h['Memory']==memory*1024*1024 and h['MemorySwap']==h['Memory'] and h['PidsLimit']==pids,'Container limits ineffective')
    require(h.get('CapDrop')==['ALL'] and 'no-new-privileges' in ' '.join(h['SecurityOpt']),'Capabilities policy')
    require(h['NetworkMode']=='bdb-terminal' and h['PidMode']=='' and h['IpcMode'] not in ['host','container'] and not h.get('Devices'),'Namespace/device policy')
    require(h['LogConfig']['Type']=='none' and h['RestartPolicy']['Name']=='no','Unbounded logs or autonomous restart')
    require(not any(m['Type']!='tmpfs' for m in item.get('Mounts',[])),'Unexpected effective mount')
    require(set(h.get('Tmpfs',{}))==({'/state','/tmp'} if uid==10001 else {'/tmp'}),'Unexpected tmpfs')
    for path,options in h.get('Tmpfs',{}).items():require(all(x in options.split(',') for x in ['noexec','nosuid','nodev']),'Tmpfs restrictions')
    total=h['ShmSize']
    for options in h.get('Tmpfs',{}).values():
        value=next((v.split('=',1)[1] for v in options.split(',') if v.startswith('size=')), '')
        match=re.fullmatch(r'([0-9]+)([kKmM]?)',value)
        require(bool(match),'Unbounded tmpfs size')
        total+=int(match.group(1))*({'':1,'k':1024,'m':1048576}[match.group(2).lower()])
    require(total<=(32 if uid==10001 else 8)*1048576,'Writable tmpfs exceeds ceiling')
    require(h['ShmSize']==1048576,'Shared-memory size')
    require(h.get('NanoCpus')==(200000000 if uid==10001 else 100000000),'Container CPU quota')
    pid=item['State']['Pid']
    path=(pathlib.Path('/proc')/str(pid)/'cgroup').read_text().strip().split('::',1)[1]
    child=pathlib.Path('/sys/fs/cgroup')/path.lstrip('/')
    require((child/'memory.max').read_text().strip()==str(h['Memory']),'Actual child memory cap missing')
    require((child/'memory.swap.max').read_text().strip()=='0','Actual child swap cap missing')
    require((child/'pids.max').read_text().strip()==str(pids),'Actual child task cap missing')
    # Image IDs, actual OCI/runtime mountinfo and cgroup paths remain private evidence.
    report['services'][name]={'image':item['Image'],'runtime':h['Runtime'],'mounts':item.get('Mounts',[]),'tmpfs':h['Tmpfs'],'pid':item['State']['Pid'],'apparmor':item.get('AppArmorProfile',''),'memory':h['Memory'],'pids':h['PidsLimit'],'ports':h['PortBindings']}
    if uid==10001:require(not h['PortBindings'],'Cowrie port published')
    else:require(h['PortBindings']=={'8080/tcp':[{'HostIp':'127.0.0.1','HostPort':'18093'}]},'Gateway must be loopback-only')
report_path=HOME/'effective-verification.json';report_path.write_text(json.dumps(report,indent=2)+'\n');report_path.chmod(0o600)
print('Effective static settings verified; public activation remains gated by diagnostic/load evidence.')
