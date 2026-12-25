#!/usr/bin/env bash
# Trust only an unexpired six-target set from the Android main branch's Core tools.
set -euo pipefail
repo=repos/GlonetX/glonetx-android
id=$1
if [[ -z "$id" ]]; then
  id=$(gh api "$repo/actions/artifacts?name=glonetx-core-ubuntu-latest-x64&per_page=30" \
    --jq '[.artifacts[] | select(.workflow_run.head_branch=="main" and .expired==false)][0].workflow_run.id')
fi
if ! [[ "$id" =~ ^[0-9]+$ ]]; then
  echo 'Run Core tools / desktop-cores on glonetx-android main first' >&2
  exit 1
fi
run=$(gh api "$repo/actions/runs/$id")
commit=$(jq -er 'select(.event=="workflow_dispatch" and .head_branch=="main" and .conclusion=="success" and
  .path==".github/workflows/update-dependencies.yaml" and .head_repository.full_name=="GlonetX/glonetx-android") | .head_sha' <<< "$run")
sha=$(gh api "$repo/contents/core/src/foss/golang/clash?ref=$commit" --jq .sha)
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
assets=$(gh api "$repo/actions/runs/$id/artifacts" --jq '.artifacts[] | select(.expired==false) | .name')
for target in windows-latest-{x64,arm64} ubuntu-latest-{x64,arm64,loong64} macos-latest-arm64; do
  grep -Fxq "glonetx-core-$target" <<< "$assets" || { echo "Missing core for $target" >&2; exit 1; }
done
echo "core_run=$id"
echo "revision=$sha"
