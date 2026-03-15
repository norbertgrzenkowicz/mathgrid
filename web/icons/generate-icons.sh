#!/bin/bash
# Generate PNG icons from SVG using Inkscape or rsvg-convert
# Run this script once to generate the PNG files for the PWA manifest
#
# Requirements: inkscape or librsvg (rsvg-convert)
#   macOS: brew install librsvg
#   Ubuntu: apt-get install librsvg2-bin

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SVG="$SCRIPT_DIR/icon.svg"

generate() {
  local size=$1
  local out="$SCRIPT_DIR/icon-${size}x${size}.png"
  if command -v rsvg-convert &>/dev/null; then
    rsvg-convert -w "$size" -h "$size" "$SVG" -o "$out"
  elif command -v inkscape &>/dev/null; then
    inkscape --export-width="$size" --export-height="$size" --export-filename="$out" "$SVG"
  else
    echo "ERROR: install librsvg (rsvg-convert) or inkscape to generate icons"
    exit 1
  fi
  echo "Generated $out"
}

generate 192
generate 512
generate 180  # apple-touch-icon
generate 32   # favicon

# Copy 32px as favicon.ico placeholder (browsers accept PNG too)
cp "$SCRIPT_DIR/icon-32x32.png" "$SCRIPT_DIR/../favicon.png"
echo "Done. Copy favicon.png to web/ root if needed."
