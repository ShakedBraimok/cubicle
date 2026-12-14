#!/usr/bin/env bash
# Copies release files to fixed names, so releases/latest/download/<name> links never change.
#   scripts/fixed-names.sh <folder with the release files> <output folder>
# Fails if an expected file is missing.
set -euo pipefail
src=$1; out=$2; mkdir -p "$out"; missing=0
copy() {
  local f; f=$(find "$src" -maxdepth 1 -name "$1" | head -1)
  if [[ -n "$f" ]]; then cp "$f" "$out/$2"; echo "$(basename "$f") -> $2"; else echo "Missing: $1"; missing=1; fi
}
copy '*_aarch64.dmg'      Cubicle-mac-arm64.dmg
copy '*_x64.dmg'          Cubicle-mac-intel.dmg
copy '*_amd64.AppImage'   Cubicle-linux-x86_64.AppImage
copy '*_amd64.deb'        Cubicle-linux-amd64.deb
copy '*.x86_64.rpm'       Cubicle-linux-x86_64.rpm
copy '*_aarch64.AppImage' Cubicle-linux-arm64.AppImage
copy '*_arm64.deb'        Cubicle-linux-arm64.deb
copy '*.aarch64.rpm'      Cubicle-linux-arm64.rpm
copy '*_x64-setup.exe'    Cubicle-windows-x64-setup.exe
copy '*_x64_en-US.msi'    Cubicle-windows-x64.msi
exit $missing
