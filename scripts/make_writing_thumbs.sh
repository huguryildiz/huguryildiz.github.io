#!/usr/bin/env bash
# Make the small static WebP covers the Writing index shows in its post cards.
# For every post's front-matter `image`, writes two widths into
# public/assets/images/writing/thumbs/<name>-264.webp and <name>-720.webp.
# The full-size image stays as it is: posts and social cards still use it.
# Run after adding a post or changing its cover; existing thumbnails are kept.
set -euo pipefail

# Repository paths
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
out_dir="${repo_root}/public/assets/images/writing/thumbs"
mkdir -p "${out_dir}"

# Tools: cwebp encodes, sips takes the first frame of a GIF
command -v cwebp >/dev/null || { echo "make_writing_thumbs: cwebp is required (brew install webp)" >&2; exit 1; }

# Scratch folder for GIF frames, removed on exit
tmp_dir="$(mktemp -d)"
trap 'rm -rf "${tmp_dir}"' EXIT

# Every cover path named in post front matter
grep -h '^image:' "${repo_root}"/src/content/writing/*.md | sed 's/^image:[[:space:]]*//' | sort -u |
while read -r url; do
  src="${repo_root}/public${url}"
  # Thumbnail name: the cover's file name without its extension
  name="$(basename "${url}")"; name="${name%.*}"
  [ -f "${src}" ] || { echo "missing cover: ${url}" >&2; continue; }
  # cwebp cannot read GIF: convert its first frame to PNG first
  if [[ "${src}" == *.gif ]]; then
    sips -s format png "${src}" --out "${tmp_dir}/${name}.png" >/dev/null
    src="${tmp_dir}/${name}.png"
  # Nor animated WebP: take its first frame with webpmux
  elif [[ "${src}" == *.webp ]] && webpmux -info "${src}" | grep -q animation; then
    webpmux -get frame 1 "${src}" -o "${tmp_dir}/${name}.webp" >/dev/null
    src="${tmp_dir}/${name}.webp"
  fi
  # The card shows the cover at 1200:630 with a centred object-fit crop.
  # A taller source is cut to that centre band, so no hidden pixels ship.
  read -r sw sh < <(sips -g pixelWidth -g pixelHeight "${src}" | awk '/pixelWidth/{w=$2} /pixelHeight/{h=$2} END{print w, h}')
  crop=()
  ch=$(( sw * 630 / 1200 ))
  if [ "${sh}" -gt "$(( ch + 2 ))" ]; then
    crop=(-crop 0 "$(( (sh - ch) / 2 ))" "${sw}" "${ch}")
  fi
  # Card width on desktop (132 px at 2x) and full-width card on phones
  for w in 264 720; do
    dst="${out_dir}/${name}-${w}.webp"
    [ -f "${dst}" ] && continue
    cwebp -quiet -q 80 ${crop[@]+"${crop[@]}"} -resize "${w}" 0 "${src}" -o "${dst}"
  done
done
echo "thumbnails in ${out_dir#"${repo_root}"/}"
