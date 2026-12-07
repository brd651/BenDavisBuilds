#!/usr/bin/env python3
"""Prepare verified tools OFF the VPS. No daemon installation/start."""
import hashlib,json,pathlib,shutil,subprocess,sys,tarfile,urllib.request
root=pathlib.Path(__file__).resolve().parents[2]
dest=pathlib.Path(sys.argv[1]).resolve();git=pathlib.Path(subprocess.check_output(['git','rev-parse','--show-toplevel'],cwd=root,text=True).strip()).resolve()
if dest==git or git in dest.parents or dest.is_symlink():raise SystemExit('Private real artifact directory outside Git required')
dest.mkdir(mode=0o700,parents=True,exist_ok=True);(dest/'bin').mkdir(exist_ok=True)
pins=json.loads((root/'infra/terminal/pins.json').read_text())
for name in ('docker','rootless_extras','gvisor'):
    item=pins[name];archive=dest/(name+'.archive')
    if not archive.exists():urllib.request.urlretrieve(item['url'],archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=item['sha256']:raise SystemExit('Runtime artifact digest mismatch: '+name)
    unpack=dest/(name+'-unpacked')
    with tarfile.open(archive) as tar:tar.extractall(unpack,filter='data')
    if name=='gvisor':
        for leaf in ('runsc','containerd-shim-runsc-v1'):shutil.copy2(unpack/leaf,dest/'bin'/leaf)
        shutil.copytree(unpack/'gvisor-bin',dest/'bin/gvisor-bin',dirs_exist_ok=True)
    else:
        for source in unpack.rglob('*'):
            if source.is_file():shutil.copy2(source,dest/'bin'/source.name)
for name in ('terminald','terminal-keygen','terminal-diagnostic'):
    subprocess.run(['go','build','-trimpath','-ldflags=-s -w','-o',str(dest/'bin'/name),'./cmd/'+name],cwd=root/'services/go',env={**__import__('os').environ,'CGO_ENABLED':'0'},check=True)
manifest={str(p.relative_to(dest)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((dest/'bin').rglob('*')) if p.is_file()}
(dest/'artifact-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Verified pinned runtime tools and static helpers prepared privately. No engine or sandbox started.')
