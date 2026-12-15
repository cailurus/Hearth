#!/usr/bin/env bash
set -euo pipefail

volume=$(docker volume create)
name="hearth-smoke-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; docker volume rm "$volume"' EXIT
base=http://127.0.0.1:18787
start() {
  docker run -d --name "$name" -v "$volume:/data" -p 127.0.0.1:18787:8787 \
    -e HEARTH_INITIAL_PASSWORD=smoke-only "$1"
  curl --retry 15 --retry-all-errors --retry-delay 1 --max-time 3 -fsS "$base/api/health" | jq -e '.ok and .database'
  curl -fsS -c "$RUNNER_TEMP/cookies" -H 'Content-Type: application/json' \
    -d '{"username":"admin","password":"smoke-only"}' "$base/api/auth/login" >/dev/null
}

start cailurus/hearth:0.8.1
curl -fsS -b "$RUNNER_TEMP/cookies" -H 'Content-Type: application/json' \
  -d '{"title":"migration","content":"synthetic"}' "$base/api/notes" >/dev/null
curl -fsS -b "$RUNNER_TEMP/cookies" "$base/api/export" > "$RUNNER_TEMP/old.json"
docker rm -f "$name"
for pass in upgrade restart; do
  start hearth:pr
  curl -fsS "$base/" | grep -q '<div id="root"'
  curl -fsS -b "$RUNNER_TEMP/cookies" "$base/api/notes" | jq -e 'length == 1 and .[0].content == "synthetic"'
  curl -fsS "$base/api/apps" | jq -e 'length == 3 and any(.[]; .url == "widget:weather" and (.description | fromjson | .followDefault)) and any(.[]; .url == "widget:metrics" and (.description | fromjson | .refreshSec == 5))'
  curl -fsS "$base/api/icons/lucide/search?q=server&limit=1" | jq -e 'length == 1 and .[0].name == "server"'
  curl -fsS "$base/api/groups" | jq -e 'map(select(.kind == "system")) | length == 1'
  if [[ $pass == upgrade ]]; then
    # Pad a real v0.8.1 export with JSON whitespace to exercise the exact HTTP limit.
    padded="$RUNNER_TEMP/boundary.json"
    cp "$RUNNER_TEMP/old.json" "$padded"
    head -c "$((64 * 1024 * 1024 - $(wc -c < "$padded")))" /dev/zero | tr '\0' ' ' >> "$padded"
    preview() {
      curl -sS -o "$RUNNER_TEMP/preview.json" -w '%{http_code}' -b "$RUNNER_TEMP/cookies" \
        -H 'Content-Type: application/json' --data-binary @"$padded" "$base/api/import?mode=replace&preview=1"
    }
    [[ $(preview) == 200 ]]
    jq -e '.result == {groups:1,apps:3,notes:1}' "$RUNNER_TEMP/preview.json"
    printf ' ' >> "$padded"
    [[ $(preview) == 413 ]]
    curl -fsS -b "$RUNNER_TEMP/cookies" -H 'Content-Type: application/json' \
      --data-binary @"$RUNNER_TEMP/old.json" "$base/api/import?mode=replace" | jq -e '.ok'
    curl -fsS "$base/api/settings" | jq '.background.blur = 0 | .time.showSolarTerm = false' > "$RUNNER_TEMP/settings.json"
    curl -fsS -b "$RUNNER_TEMP/cookies" -X PUT -H 'Content-Type: application/json' \
      --data-binary @"$RUNNER_TEMP/settings.json" "$base/api/settings" | jq -e '.ok'
    docker rm -f "$name"
  else
    curl -fsS "$base/api/settings" | jq -e '.background.blur == 0 and .time.showSolarTerm == false'
  fi
done
