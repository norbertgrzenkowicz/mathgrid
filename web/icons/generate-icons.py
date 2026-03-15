#!/usr/bin/env python3
"""
Generate minimal PNG icons for the MathGrid PWA manifest.
Uses only Python standard library — no dependencies required.
Creates solid-colored PNG files as placeholders.
Replace with proper icons rendered from icon.svg if you have rsvg-convert or inkscape.
"""

import struct
import zlib
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def create_png(width: int, height: int, rgb: tuple, out_path: str) -> None:
    """Create a minimal solid-color PNG using pure Python stdlib."""
    r, g, b = rgb

    # Build raw image data: each row is a filter byte (0) + RGB pixels
    row = bytes([0]) + bytes([r, g, b] * width)
    raw = row * height

    # Compress with zlib
    compressed = zlib.compress(raw, 9)

    def chunk(name: bytes, data: bytes) -> bytes:
        c = name + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xFFFFFFFF)

    png = (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))
        + chunk(b'IDAT', compressed)
        + chunk(b'IEND', b'')
    )

    with open(out_path, 'wb') as f:
        f.write(png)
    print(f'Generated {out_path}')


def create_gradient_png(size: int, out_path: str) -> None:
    """Create a simple icon: dark purple background with lighter center."""
    rows = []
    for y in range(size):
        row = [0]  # filter byte
        for x in range(size):
            # Distance from center (0-1)
            cx = (x - size / 2) / (size / 2)
            cy = (y - size / 2) / (size / 2)
            dist = min(1.0, (cx * cx + cy * cy) ** 0.5)

            # Gradient from indigo center to deep purple edge
            r = int(67 + (30 - 67) * dist)
            g = int(56 + (27 - 56) * dist)
            b = int(202 + (75 - 202) * dist)
            row += [max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b))]
        rows.append(bytes(row))

    raw = b''.join(rows)
    compressed = zlib.compress(raw, 9)

    def chunk(name: bytes, data: bytes) -> bytes:
        c = name + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xFFFFFFFF)

    png = (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
        + chunk(b'IDAT', compressed)
        + chunk(b'IEND', b'')
    )

    with open(out_path, 'wb') as f:
        f.write(png)
    print(f'Generated {out_path}')


if __name__ == '__main__':
    sizes = [16, 32, 48, 72, 96, 128, 144, 152, 180, 192, 384, 512]
    for size in sizes:
        out = os.path.join(SCRIPT_DIR, f'icon-{size}x{size}.png')
        create_gradient_png(size, out)

    # Copy 180 as apple-touch-icon
    import shutil
    apple = os.path.join(SCRIPT_DIR, 'apple-touch-icon.png')
    shutil.copy(os.path.join(SCRIPT_DIR, 'icon-180x180.png'), apple)
    print(f'Copied apple-touch-icon.png')

    # Copy 32 as favicon
    favicon = os.path.join(SCRIPT_DIR, '..', 'favicon.png')
    shutil.copy(os.path.join(SCRIPT_DIR, 'icon-32x32.png'), favicon)
    print(f'Copied favicon.png to web/')

    print('\nDone! Replace these placeholder PNGs with properly rendered icons')
    print('from icon.svg using: brew install librsvg && bash generate-icons.sh')
