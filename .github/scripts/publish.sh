#!/usr/bin/env bash
# Publish only a new tag, and only after GitHub confirms every byte of the draft.
set -euo pipefail
tag=$1
folder=$2
notes=$3
: "${GITHUB_REPOSITORY:?}" "${GITHUB_SHA:?}"
test -s "$notes"
test -s "$folder/SHA256SUMS"
(cd "$folder" && sha256sum -c SHA256SUMS)
export GH_REPO="$GITHUB_REPOSITORY"
refs=$(gh api "repos/$GH_REPO/git/matching-refs/tags/$tag" --jq '.[].ref')
if grep -Fxq "refs/tags/$tag" <<< "$refs"; then
  echo "Tag $tag already exists" >&2
  exit 1
fi
gh release create "$tag" --draft --target "$GITHUB_SHA" --title "$tag" --notes-file "$notes" "${@:4}"
id=$(gh release view "$tag" --json databaseId --jq .databaseId)
gh release upload "$tag" "$folder"/*
gh api "repos/$GH_REPO/releases/$id" | python3 -c '
import hashlib, json, os, pathlib, sys
release = json.load(sys.stdin)
if not release["draft"] or release["target_commitish"] != os.environ["GITHUB_SHA"]:
    sys.exit("Draft does not match the requested revision")
files = {}
for path in pathlib.Path(sys.argv[1]).iterdir():
    with path.open("rb") as stream:
        files[path.name] = (path.stat().st_size, "sha256:" + hashlib.file_digest(stream, "sha256").hexdigest())
remote = {a["name"]: (a["size"], a["digest"]) for a in release["assets"] if a["state"] == "uploaded"}
if files != remote or len(files) != len(release["assets"]):
    sys.exit("Asset mismatch. Release kept as a draft")
print(f"Verified {len(files)} GitHub assets")
' "$folder"
gh release edit "$tag" --draft=false
