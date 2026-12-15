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
  curl -fsS "$base/api/apps" | jq -e 'length == 3'
  curl -fsS "$base/api/groups" | jq -e 'map(select(.kind == "system")) | length == 1'
  if [[ $pass == upgrade ]]; then
    curl -fsS -b "$RUNNER_TEMP/cookies" -H 'Content-Type: application/json' \
      --data-binary @"$RUNNER_TEMP/old.json" "$base/api/import?mode=replace" | jq -e '.ok'
    docker rm -f "$name"
  fi
done
