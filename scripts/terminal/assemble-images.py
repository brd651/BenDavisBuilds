#!/usr/bin/env python3
"""Package pinned images without a daemon. Image contents are never executed."""
import argparse, hashlib, json, os, pathlib, py_compile, shutil, subprocess, sys, tarfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('destination', type=pathlib.Path)
parser.add_argument('context', type=pathlib.Path)
parser.add_argument('artifacts', type=pathlib.Path)
args = parser.parse_args()
# Refuse symlinked ancestors before resolve(), and keep every artifact outside Git.
def private_path(value):
    value = value.absolute()
    if any(p.is_symlink() for p in [value, *value.parents]):
        raise SystemExit('Private build paths cannot contain symlinks')
    value = value.resolve()
    if value == ROOT or ROOT in value.parents:
        raise SystemExit('Image artifacts must stay outside Git')
    return value
out, context, artifacts = map(private_path, (args.destination, args.context, args.artifacts))
if sys.version_info[:3] != (3, 14, 4) or os.uname().machine != 'x86_64':
    raise SystemExit('Packaging requires CPython 3.14.4 on Linux amd64, matching the pinned image')
os.umask(0o077)
out.mkdir(parents=True, exist_ok=True, mode=0o700)
helper = out/'terminal-images'
subprocess.run(['go', 'build', '-trimpath', '-o', str(helper), '.'], cwd=ROOT/'tools/terminal-images', check=True)
subprocess.run([str(helper), 'base', str(out)], check=True)
# Only explicitly selected prepared public source and offline hashlocked wheels.
staging = out/'payload'
if staging.exists():
    shutil.rmtree(staging)
app = staging/'app'
app.mkdir(parents=True)
shutil.copytree(context/'cowrie', app/'cowrie')
for name in ['portfolio.py', 'entrypoint.py', 'cowrie.cfg', 'public.json']:
    shutil.copyfile(context/name, app/name)
site = staging/'usr/local/lib/python3.14/site-packages'
site.mkdir(parents=True)
subprocess.run([sys.executable, '-m', 'pip', 'install', '--no-index', '--only-binary=:all:',
                '--no-deps', '--no-compile', '--require-hashes', '--find-links', str(context/'wheels'),
                '--target', str(site), '-r', str(context/'requirements.lock')], check=True)
shutil.copyfile(artifacts/'bin/terminal-diagnostic', staging/'diagnostic')
# Compile source as data; this does not import or run it. Bake destination paths.
for directory in [staging, out/'stdlib']:
    for source in sorted(directory.rglob('*.py')):
        relative = source.relative_to(directory)
        if relative.parts[:5] == ('usr', 'local', 'lib', 'python3.14', 'site-packages') and relative.parts[5].startswith('pip'):
            continue
        if directory.name == 'stdlib':
            compiled = staging/relative.parent/'__pycache__'/f'{source.stem}.cpython-314.pyc'
        else:
            compiled = source.parent/'__pycache__'/f'{source.stem}.cpython-314.pyc'
        compiled.parent.mkdir(parents=True, exist_ok=True)
        py_compile.compile(str(source), cfile=str(compiled), dfile='/'+relative.as_posix(),
                           doraise=True, invalidation_mode=py_compile.PycInvalidationMode.CHECKED_HASH)
# Remove only inherited pip/cache roots, using standard OCI whiteouts.
removals = json.loads((out/'base-removals.json').read_text())
roots = []
for name in sorted(set(removals), key=lambda s: (s.count('/'), s)):
    if any(name == parent or name.startswith(parent+'/') for parent in roots):
        continue
    roots.append(name)
for name in roots:
    parent, _, leaf = name.rpartition('/')
    target = staging/parent/('.wh.'+leaf)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.touch()
# No development tools, keys, host files, or docs enter the application payload.
def layer(directory, target):
    total = 0
    with tarfile.open(target, 'w', format=tarfile.PAX_FORMAT) as archive:
        entries = sorted(directory.rglob('*'))
        if len(entries) > 100000:
            raise SystemExit('Payload file count exceeds limit')
        for file in entries:
            if file.is_symlink() or not (file.is_file() or file.is_dir()):
                raise SystemExit('Payload must contain only regular files and directories')
            rel = file.relative_to(directory).as_posix()
            info = archive.gettarinfo(str(file), rel)
            info.uid = info.gid = 0
            info.uname = info.gname = ''
            info.mtime = 0
            info.mode = 0o755 if file.is_dir() or rel in ['diagnostic', 'terminald'] else 0o644
            total += info.size
            if total > 512*1024*1024:
                raise SystemExit('Payload exceeds size limit')
            if file.is_file():
                with file.open('rb') as stream:
                    archive.addfile(info, stream)
            else:
                archive.addfile(info)
layer(staging, out/'cowrie-layer.tar')
gateway = out/'gateway-payload'
if gateway.exists():
    shutil.rmtree(gateway)
(gateway/'public').mkdir(parents=True)
for name in ['terminald', 'terminal-diagnostic']:
    shutil.copyfile(artifacts/'bin'/name, gateway/('diagnostic' if name == 'terminal-diagnostic' else name))
shutil.copyfile(context/'documents.json', gateway/'public/documents.json')
layer(gateway, out/'gateway-layer.tar')
subprocess.run([str(helper), 'assemble', str(out)], check=True)
manifest = {}
for name in ['terminal-images.tar', 'images.json']:
    with (out/name).open('rb') as stream:
        manifest[name] = hashlib.file_digest(stream, 'sha256').hexdigest()
(out/'archive-checksums.json').write_text(json.dumps(manifest, indent=2)+'\n')
print('Private application images ready. No runtime, container, or public admission was started.')
