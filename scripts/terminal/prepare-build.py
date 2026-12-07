#!/usr/bin/env python3
"""Assemble a private offline build context; never writes an image into Git."""
import hashlib,json,pathlib,shutil,subprocess,sys,tarfile,urllib.request
root=pathlib.Path(__file__).resolve().parents[2]
destination=pathlib.Path(sys.argv[1]).resolve()
git_root=pathlib.Path(subprocess.check_output(['git','rev-parse','--show-toplevel'],cwd=root,text=True).strip()).resolve()
if destination==git_root or git_root in destination.parents or destination.is_symlink():raise SystemExit('Use a real private build-context directory outside Git')
destination.mkdir(parents=True,exist_ok=True,mode=0o700)
pins=json.loads((root/'infra/terminal/pins.json').read_text())
source=destination/'cowrie-source.tar.gz'
if not source.exists():urllib.request.urlretrieve(pins['cowrie']['url'],source)
if hashlib.sha256(source.read_bytes()).hexdigest()!=pins['cowrie']['sha256']:raise SystemExit('Cowrie source digest mismatch')
with tarfile.open(source) as archive:archive.extractall(destination/'source',filter='data')
cowrie_source=next((destination/'source').glob('cowrie-*'))/'src/cowrie'
shutil.copytree(cowrie_source,destination/'cowrie',dirs_exist_ok=True)
# Source snapshots need a deterministic version module (upstream uses setuptools-scm).
(destination/'cowrie/_version.py').write_text("__version__ = version = '3.1.11'\n__version_tuple__ = version_tuple = (3,1,11)\n")
for name in ['portfolio.py','entrypoint.py','cowrie.cfg','requirements.lock','Dockerfile']:shutil.copyfile(root/'services/cowrie'/name,destination/name)
subprocess.run(['node','scripts/terminal/package-public.mjs',str(destination)],cwd=root,check=True)
# Fetch precisely hash-pinned wheels using trusted build tooling, never runtime egress.
subprocess.run([sys.executable,'-m','pip','download','--only-binary=:all:','--require-hashes','-r',str(destination/'requirements.lock'),'-d',str(destination/'wheels')],check=True)
print('Private offline context prepared; build with network=none using a trusted local build engine.')
