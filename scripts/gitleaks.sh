#!/usr/bin/env bash
# Runs a pinned, checksum-verified copy of Gitleaks kept in .tools/ (nothing is installed globally).
#   scripts/gitleaks.sh staged   -> scan only what is about to be committed
#   scripts/gitleaks.sh history  -> scan every commit
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=8.30.1
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) PLATFORM=linux_x64 ;;
  Linux-aarch64) PLATFORM=linux_arm64 ;;
  *) echo "Unsupported platform: install gitleaks manually" >&2; exit 1 ;;
esac

BIN=".tools/gitleaks-$VERSION"
if [ ! -x "$BIN" ]; then
  FILE="gitleaks_${VERSION}_${PLATFORM}.tar.gz"
  BASE="https://github.com/gitleaks/gitleaks/releases/download/v$VERSION"
  mkdir -p .tools
  TMP="$(mktemp -d .tools/download.XXXXXX)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL --max-time 120 -o "$TMP/$FILE" "$BASE/$FILE"
  curl -fsSL --max-time 30 -o "$TMP/checksums.txt" "$BASE/gitleaks_${VERSION}_checksums.txt"
  (cd "$TMP" && grep " $FILE\$" checksums.txt | sha256sum --check --quiet -)
  tar -xzf "$TMP/$FILE" -C "$TMP" gitleaks
  mv "$TMP/gitleaks" "$BIN"
  chmod +x "$BIN"
fi

case "${1:-staged}" in
  staged) "$BIN" git --staged --redact --no-banner . ;;
  history) "$BIN" git --redact --no-banner . ;;
  *) echo "Usage: scripts/gitleaks.sh [staged|history]" >&2; exit 2 ;;
esac
