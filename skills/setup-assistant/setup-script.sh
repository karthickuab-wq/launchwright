#!/bin/bash
# Launchwright: installs the packages of each app when a fresh session is set up, so later sessions start faster.
# It starts in the folder that holds the repositories of the session, and looks in each one and in its app folder.
# It installs only what the package files of the app list, with no global installs, keys or secrets.
# A folder that is not there is skipped. Each install is stopped after 4 minutes and the whole run after
# about 4 and a half, so the session always starts, and the script always ends with success.

unset CDPATH
command -v npm >/dev/null 2>&1 || exit 0
NPM_CAP="${LW_NPM_CAP:-240}"
RUN_CAP="${LW_RUN_CAP:-270}"
set -m

# Each npm runs in a process group of its own (job control on here), with a watchdog that kills the
# whole group after the npm cap. The trap kills it too when the whole-run cap stops this install.
# Nothing here depends on how a timeout command handles process groups.
capped() {
  set -m
  "$@" < /dev/null &
  npid=$!
  ( sleep "$NPM_CAP"; kill -KILL -- "-$npid" 2>/dev/null ) &
  wpid=$!
  trap 'kill -KILL -- "-$npid" "-$wpid" 2>/dev/null; exit 0' TERM
  wait "$npid"
  kill -KILL -- "-$wpid" 2>/dev/null
  return 0
}

install_app() {
  cd "$1" || return 0
  if [ -f package-lock.json ]; then
    capped npm ci --no-audit --no-fund
  else
    capped npm install --no-package-lock --no-audit --no-fund
  fi
}

pids=()
queued=()
# Queues one folder: only once however its path is spelled, and only inside its repository. A folder
# with no lockfile of its own is left out when the top of its repository has npm workspaces, because
# the top install covers it.
queue() {
  local dir="$1" real root seen
  [ -f "$dir/package.json" ] || return 0
  real="$(cd "$dir" && pwd -P)" || return 0
  root="$(cd "$repo" && pwd -P)" || return 0
  case "$real/" in "$root/"*) ;; *) return 0 ;; esac
  if [ "$real" != "$root" ] && [ ! -f "$real/package-lock.json" ] && [ -f "$root/package.json" ]; then
    case "$(<"$root/package.json")" in *'"workspaces"'*) return 0 ;; esac
  fi
  for seen in "${queued[@]}"; do [ "$seen" = "$real" ] && return 0; done
  queued+=("$real")
  todo+=("$real")
  echo "Launchwright: installing packages in $dir"
}

# The folders of one repository install one after another; different repositories run side by side.
install_repo() {
  local dir
  for dir in "$@"; do
    ( install_app "$dir" ) || true
  done
}

for repo in */; do
  repo="${repo%/}"
  [ -d "$repo" ] || continue
  todo=()
  queue "$repo"
  queue "$repo/app"
  kit="$repo/launchwright/kit.json"
  path=""
  [ -f "$kit" ] && path="$(sed -n 's/^ *"appPath": *"\([^"]*\)".*/\1/p' "$kit" | head -n 1)"
  case "$path" in /*|*..*) path="" ;; esac
  while [ "${path#./}" != "$path" ]; do path="${path#./}"; done
  while [ "${path%/}" != "$path" ]; do path="${path%/}"; done
  case "$path" in ""|.) ;; *) queue "$repo/$path" ;; esac
  [ "${#todo[@]}" -gt 0 ] || continue
  install_repo "${todo[@]}" &
  pids+=("$!")
done

# Waits for the installs, but never past the whole-run cap: anything still running then is stopped.
end=$((SECONDS + RUN_CAP))
while [ "$SECONDS" -lt "$end" ] && [ -n "$(jobs -rp)" ]; do sleep 1; done
if [ -n "$(jobs -rp)" ]; then
  echo "Launchwright: stopping installs still running after $RUN_CAP seconds"
  for pid in "${pids[@]}"; do kill -TERM -- "-$pid" 2>/dev/null || true; done
  sleep 2
  for pid in "${pids[@]}"; do kill -KILL -- "-$pid" 2>/dev/null || true; done
fi
wait 2>/dev/null || true
exit 0
