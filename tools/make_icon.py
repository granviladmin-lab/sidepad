#!/usr/bin/env python3
"""Draws web/icon.png (180x180 home-screen icon): a 3x3 key grid, one key lit."""
import os, struct, zlib

S = 180
BG, KEY, LIT = (13, 15, 20), (38, 43, 56), (110, 231, 183)


def inside_round(x, y, x0, y0, w, h, r):
    cx = min(max(x, x0 + r), x0 + w - r)
    cy = min(max(y, y0 + r), y0 + h - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def pixel(x, y):
    m, gap, k = 30, 10, 33  # margin, gap, key size: 3*33 + 2*10 + ... fits 180 with margin
    k = (S - 2 * m - 2 * gap) // 3
    for i in range(3):
        for j in range(3):
            x0, y0 = m + j * (k + gap), m + i * (k + gap)
            if inside_round(x + .5, y + .5, x0, y0, k, k, 9):
                return LIT if (i, j) == (0, 2) else KEY
    return BG


rows = b"".join(b"\x00" + bytes(c for x in range(S) for c in pixel(x, y)) for y in range(S))


def chunk(t, d):
    return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)


png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", S, S, 8, 2, 0, 0, 0)) \
    + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "icon.png")
open(out, "wb").write(png)
print("wrote", os.path.normpath(out))
