#!/usr/bin/env bash
# Make 48 px WebP copies of the raster tool icons the CV toolbox shows at about 18 px.
# Writes public/assets/images/icons/small/<name>.webp for every .jpg/.png icon.
# SVG icons are already small and are used as they are; originals are kept.
# Run after adding or replacing a raster icon; existing copies are kept.
set -euo pipefail

# Repository paths
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
icons="${repo_root}/public/assets/images/icons"
mkdir -p "${icons}/small"

# Tools: sips scales, cwebp encodes
command -v cwebp >/dev/null || { echo "make_icon_thumbs: cwebp is required (brew install webp)" >&2; exit 1; }

# Scratch folder for scaled PNGs, removed on exit
tmp_dir="$(mktemp -d)"
trap 'rm -rf "${tmp_dir}"' EXIT

for src in "${icons}"/*.jpg "${icons}"/*.png; do
  # Icon name without its extension
  name="$(basename "${src}")"; name="${name%.*}"
  dst="${icons}/small/${name}.webp"
  [ -f "${dst}" ] && continue
  # Longest side 48 px (2.6x the displayed size), then WebP
  sips -Z 48 -s format png "${src}" --out "${tmp_dir}/${name}.png" >/dev/null
  cwebp -quiet -q 90 "${tmp_dir}/${name}.png" -o "${dst}"
done
echo "icons in ${icons#"${repo_root}"/}/small"
