#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
app=${1:?application required}
op=${2:-publish}
[[ $app =~ ^[a-z][a-z0-9-]*$ && $app != assets ]]
: "${DEPLOY_KEY:?}" "${DEPLOY_KNOWN_HOSTS:?}" "${DEPLOY_USER:?}" "${DEPLOY_HOST:?}"
remote=(ssh -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$DEPLOY_KNOWN_HOSTS" -i "$DEPLOY_KEY" "$DEPLOY_USER@$DEPLOY_HOST")
root=/srv/bendavisbuilds/projects
link=$root/public/$app
path=/$app/
if [[ $app == directory ]]; then link=$root/directory; path=/; fi
version=${3:-$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD)}
[[ $version =~ ^[0-9]{8}T[0-9]{6}Z-[a-f0-9]+$ ]]
dest=$root/releases/$app/$version
case "$op" in
verify)
  dest=$("${remote[@]}" "readlink -f $link")
  [[ ${dest%/*} == "$root/releases/$app" && ${dest##*/} =~ ^[0-9]{8}T[0-9]{6}Z-[a-f0-9]+$ ]]
  "${remote[@]}" "test -f $dest.verified"
  ;;
publish)
  cd "dist/$app"
  test -s index.html && test -d assets && test ! -L assets || exit 1
  # Only static outputs, no links or hidden source files.
  if find . -mindepth 1 ! -path ./assets \( ! -type f -o ! -regex '\./\(index.html\|license.txt\|assets/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.\(css\|js\|svg\|webp\|glb\|ktx2\|ogg\|wasm\)\)' \) -print -quit | grep -q .; then exit 1; fi
  "${remote[@]}" "set -e; umask 022; mkdir -p $root/public $root/releases/$app; mkdir $dest"
  tar -cf - . | "${remote[@]}" "umask 022; tar --no-same-owner --no-same-permissions -xf - -C $dest"
  find . -type f -exec sha256sum {} + | "${remote[@]}" "cd $dest && sha256sum --check --quiet && touch $dest.verified"
  ;;
rollback)
  test -n "${3:-}"
  "${remote[@]}" "test -d $dest/assets && test -f $dest.verified"
  ;;
prune)
  test -n "${3:-}"
  "${remote[@]}" "set -e; exec 9>$root/$app.lock; flock 9; test -L $link; test \$(readlink -f $link) != $dest; test -f $dest/index.html; rm -r -- $dest $dest.verified"
  exit;;
*) exit 2;;
esac
if [[ $op != verify ]]; then
  "${remote[@]}" "set -e; exec 9>$root/$app.lock; flock 9; test -f $dest.verified; test -s $dest/index.html; ln -s $dest $link.next-$$; mv -Tf $link.next-$$ $link; readlink $link"
fi
if [[ ${STAGE_ONLY:-0} != 1 || $op == verify ]]; then
  # Compare exact origin bytes, then check the application markup through
  # the public edge, which can inject its own scripts before </body>.
  host=projects.bendavisbuilds.com
  expected=$("${remote[@]}" "cat $dest/index.html")
  origin=$("${remote[@]}" "curl -fsS --max-time 20 --resolve $host:443:127.0.0.1 https://$host$path")
  [[ -n $expected && $origin == "$expected" && $expected == *'</body>'* ]]
  public=$(curl -fsS --max-time 20 "https://$host$path")
  prefix=${expected%%</body>*}
  [[ -n $prefix && $public == "$prefix"* && $public == *'</body>'* ]]
  printf 'Verified %s%s\n' "$host" "$path"
fi
