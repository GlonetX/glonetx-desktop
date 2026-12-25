#!/usr/bin/env bash
# Publish a new rolling version only after its files can be verified. Keep all
# older downloads addressable while clients switch to the new manifest.
set -euo pipefail
[[ "$TAG" == rolling && "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+-rolling-[a-f0-9]+$ ]]
release=$(gh api "repos/$GITHUB_REPOSITORY/releases/tags/rolling")
id=$(jq -er 'select(.prerelease and (.draft | not) and (.immutable | not)) | .id' <<< "$release")
gh release upload rolling bin/sparkle-*
gh api --paginate "repos/$GITHUB_REPOSITORY/releases/$id/assets?per_page=100" \
  --jq '.[] | select(.state=="uploaded") | [.name, .digest] | @tsv' > "$RUNNER_TEMP/published.tsv"
for file in bin/sparkle-*; do
  digest=$(sha256sum "$file" | cut -d ' ' -f 1)
  grep -Fxq "$(printf '%s\tsha256:%s' "$(basename "$file")" "$digest")" "$RUNNER_TEMP/published.tsv"
done
gh api -X PATCH "repos/$GITHUB_REPOSITORY/git/refs/tags/rolling" -f sha="$GITHUB_SHA" -F force=false > /dev/null
gh release edit rolling --notes-file notes.md --prerelease
gh release upload rolling bin/SHA256SUMS --clobber
gh release upload rolling bin/latest.yml --clobber
