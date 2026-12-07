#!/usr/bin/env python3
"""Dedicated runtime-account orchestrator. Never available to application containers."""
import collections,datetime,hashlib,json,os,pathlib,pwd,re,select,subprocess,sys,time
HOME=pathlib.Path('/var/lib/bdb-terminal')
BIN='/opt/bdb-terminal/bin/'
CONFIG=HOME/'stack.json'
NAMES=('bdb-terminal-gateway','bdb-terminal-cowrie')

def docker(*args,check=True,input=None):
    user=pwd.getpwnam('bdb-terminal')
    if os.getuid()!=user.pw_uid:raise RuntimeError('dedicated account required')
    os.environ['DOCKER_HOST']=f'unix:///run/user/{user.pw_uid}/docker.sock'
    return subprocess.run([BIN+'docker',*args],input=input,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,check=check).stdout

def inspect(name): return json.loads(docker('inspect',name))[0]
def stop():
    for name in NAMES: docker('rm','--force',name,check=False)

def safe_log(line):
    try:
        event=json.loads(line)
        if not isinstance(event,dict) or event.get('source')!='portfolio_terminal' or set(event)-{'source','session','kind','command','outcome'}:return None
        if not all(isinstance(value,str) and len(value)<=600 for value in event.values()):return None
        if not re.fullmatch(r'[A-Za-z0-9_-]{32}',event.get('session','')):return None
        if re.search(r'password|passwd|secret|token|api.?key|authorization|bearer|private.?key|sk-|gh[pousr]_|AKIA',event.get('command',''),re.I):event['command']='[redacted]'
        if event.get('kind') not in {'accepted','closed','backend_unavailable','command','complete','portfolio_action','input_limit','output_limit','idle_timeout'}:return None
        if event.get('outcome','') not in {'','unknown','success','failure'}:return None
        if 'command' in event and event['command'] not in {'[redacted]','[unsupported]'}:
            name=event['command'].split()[0] if event['command'].split() else ''
            allowed=set('? help man commands about projects writing labs contact page home neofetch whoami uname uptime ls cd pwd cat tree echo date history clear reset boot visitor split focus resize close zoom window mkdir touch rm rmdir head tail wc true false cowsay fortune matrix ping sudo'.split())
            event['command']=name if name in allowed else '[unsupported]'
        for key,value in event.items():event[key]=''.join(c for c in value if c.isprintable())
        return (json.dumps(event,separators=(',',':'))+'\n').encode()
    except (ValueError,TypeError):return None

def logs(process):
    directory=HOME/'operator-logs';directory.mkdir(mode=0o700,exist_ok=True)
    last_prune=0
    while process.poll() is None:
        now=time.time()
        if now-last_prune>30:
            files=sorted(directory.glob('*.jsonl'),key=lambda p:p.stat().st_mtime,reverse=True)
            for n,path in enumerate(files):
                if n>=9 or now-path.stat().st_mtime>7*86400:path.unlink(missing_ok=True)
            last_prune=now
        if any(not inspect(name)['State']['Running'] for name in NAMES):break
        if not select.select([process.stdout],[],[],1)[0]:continue
        line=process.stdout.readline(4097)
        if not line:break
        if len(line)>4096:continue
        output=safe_log(line)
        if output:
            paths=sorted(directory.glob('*.jsonl'),key=lambda p:p.stat().st_mtime,reverse=True)
            path=paths[0] if paths and paths[0].stat().st_size+len(output)<=5*1024*1024 else directory/(str(time.time_ns())+'.jsonl')
            # Prune BEFORE a new segment: at most ten 5MiB files, max age7days.
            while len(paths)>=10:paths.pop().unlink(missing_ok=True)
            fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_APPEND,0o600)
            with os.fdopen(fd,'ab') as f:f.write(output)
        if any(not inspect(name)['State']['Running'] for name in NAMES):break

def main():
    user=pwd.getpwnam('bdb-terminal')
    if os.getuid()!=user.pw_uid:raise SystemExit('Run only as the dedicated runtime account')
    os.environ['DOCKER_HOST']=f'unix:///run/user/{user.pw_uid}/docker.sock'
    os.environ['XDG_RUNTIME_DIR']=f'/run/user/{user.pw_uid}'
    if sys.argv[1:]==['stop']:stop();return
    cfg=json.loads(CONFIG.read_text())
    if not cfg.get('private_preflight_approved'):raise SystemExit('Private host preflight and namespace policy have not been approved')
    info=json.loads(docker('info','--format','{{json .}}'))
    if not any('rootless' in s for s in info.get('SecurityOptions',[])) or info.get('CgroupVersion')!='2' or info.get('CgroupDriver')!='systemd':raise SystemExit('Required rootless cgroup engine unavailable')
    if info.get('ServerVersion')!='29.10.1':raise SystemExit('Engine version mismatch')
    for key in ('gateway_image','cowrie_image'):
        if not re.fullmatch(r'sha256:[0-9a-f]{64}',cfg.get(key,'')):raise SystemExit('Use verified built immutable image IDs')
        image=inspect(cfg[key])
        if image['Config'].get('Volumes'):raise SystemExit('Image declares volumes')
    # No automatic restart. A new generation always removes both old containers.
    stop()
    network=json.loads(docker('network','inspect','bdb-terminal'))[0]
    if not network['Internal'] or network.get('EnableIPv6') or network.get('Containers'):raise SystemExit('Private empty network required')
    common=['--detach','--pull=never','--restart=no','--runtime=bdb-runsc','--network=bdb-terminal','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges=true','--dns=127.0.0.1','--log-driver=none','--shm-size=1m','--ulimit=nofile=128:128','--ulimit=core=0','--stop-timeout=3']
    docker('run',*common,'--name',NAMES[1],'--ip=172.30.253.3','--user=10001:10001','--memory=256m','--memory-swap=256m','--cpus=.2','--pids-limit=96','--tmpfs=/state:rw,nosuid,nodev,noexec,size=24m,mode=0700,uid=10001,gid=10001','--tmpfs=/tmp:rw,nosuid,nodev,noexec,size=7m,mode=0700,uid=10001,gid=10001',cfg['cowrie_image'])
    # Dedicated ed25519 generation stays in pipe/controller memory, never argv/env.
    generation=json.loads(subprocess.check_output([BIN+'terminal-keygen']))
    docker('exec','-i',NAMES[1],'python','/app/entrypoint.py','provision',input=generation.pop('private').encode())
    for attempt in range(20):
        ready=subprocess.run([BIN+'docker','exec',NAMES[1],'python','-c',"import pathlib,sys;sys.exit(0 if pathlib.Path('/state/listening').is_file() else 1)"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0
        if ready:break
        time.sleep(.25)
    else:raise SystemExit('Cowrie key generation did not become ready')
    env=['BDB_TERMINAL_ORIGIN='+cfg['origin'],'BDB_TERMINAL_HOST_PIN='+generation['public'].strip(),'BDB_TERMINAL_BACKEND=172.30.253.3:2222','BDB_TERMINAL_ENABLED=true']
    # Trusted hop configuration is private, reviewed against the actual frontend.
    for key in ('BDB_VISITOR_ADDRESS_MODE','BDB_VISITOR_TRUSTED_PROXY_CIDRS','BDB_VISITOR_PROXY_HOPS'):
        if not cfg.get(key):raise SystemExit('Missing verified source trust configuration')
        env.append(key+'='+str(cfg[key]))
    args=[value for item in env for value in ('--env',item)]
    docker('run',*common,'--name',NAMES[0],'--ip=172.30.253.2','--user=10002:10002','--memory=128m','--memory-swap=128m','--cpus=.1','--pids-limit=64','--tmpfs=/tmp:rw,nosuid,nodev,noexec,size=7m,mode=0700,uid=10002,gid=10002','--publish=127.0.0.1:18093:8080',*args,cfg['gateway_image'])
    # Always inspect the effective spec before any public frontend is enabled.
    subprocess.run([sys.executable,'/opt/bdb-terminal/verify.py','--effective'],check=True)
    process=subprocess.Popen([BIN+'docker','attach','--no-stdin','--sig-proxy=false',NAMES[0]],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,bufsize=0)
    try:logs(process)
    finally:process.terminate();stop()

if __name__=='__main__':
    try:main()
    except Exception:
        # No raw exception/config/stdout can reach durable logs.
        try:stop()
        except Exception:pass
        raise SystemExit('Restricted terminal start stopped; inspect private verification evidence.')
