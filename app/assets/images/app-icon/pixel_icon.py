# -*- coding: utf-8 -*-
"""앱 아이콘 — AI 감독관 해상도에 모든 것을 맞춘다.

감독관 도트맵(pixelMaps.ts 의 coach)은 10×10 이다.
그 도트 하나를 격자 한 칸으로 삼으면 아이콘 격자는 16×16 이 된다.
  · 1024 = 16 × 64 라 확대가 정확히 떨어진다
  · 감독관이 아이콘 폭의 62% 를 차지해 주인공이 된다
  · 체커 깃발도 같은 칸 크기로 다시 그린다 — 원본을 축소하면
    체크가 서로 떨어져 깃발이 무너진다

원본 벡터를 축소해 쓰지 않고, 이 해상도에 맞게 새로 그리는 이유다.
"""
import os
from PIL import Image

REPO = "/Users/youngseo/check_in_club/CheckInClub_Front_App"
OUT = os.path.join(REPO, "assets", "images", "app-icon")

G = 16
CREAM = (0xF4, 0xED, 0xDF)
BLOOM_WARM = (0xF9, 0xDF, 0xDB)
BLOOM_COOL = (0xE4, 0xEA, 0xF2)
RED = (0xFF, 0x30, 0x48)
FLAGLIGHT = (0xFB, 0xF6, 0xEA)
POLE = (0x3A, 0x34, 0x2D)
BG_COLORS = {CREAM, BLOOM_WARM, BLOOM_COOL}

# pixelMaps.ts 의 coach — 안테나 정렬을 고친 것. 이 도트가 기준 픽셀이다.
COACH = ['...kwkw...', '...wkwk...', '.########.', '#wwwwwwww#',
         '#wkkwwkkw#', '#wwwwwwww#', '#wBwqqwBw#', '#wwwwwwww#',
         '.########.', '..#....#..']
CPAL = {'#': (0x73, 0x6A, 0x5F), 'w': (0xFF, 0xFF, 0xFF),
        'k': (0x3A, 0x34, 0x2D), 'B': (0xFF, 0x9D, 0xBA),
        'q': (0x3D, 0x6F, 0xD1)}


def blank():
    g = [[CREAM] * G for _ in range(G)]
    # 모서리에 아주 옅은 블룸 — 원본 배경의 분위기만 남긴다
    for y in range(3):
        for x in range(3 - y):
            g[y][x] = BLOOM_WARM
    for y in range(G - 3, G):
        for x in range(G - 3 + (y - (G - 3)), G):
            g[y][x] = BLOOM_COOL
    return g


def put(g, x, y, c):
    if 0 <= x < G and 0 <= y < G:
        g[y][x] = c


def draw_flag(g, px, py, cols, rows):
    """체커 깃발 — 칸 하나가 체크 하나. 장대는 왼쪽."""
    for y in range(py, py + rows + 4):
        put(g, px, y, POLE)
    for cy in range(rows):
        for cx in range(cols):
            put(g, px + 1 + cx, py + cy,
                RED if (cx + cy) % 2 == 0 else FLAGLIGHT)


def draw_coach(g, ox, oy):
    for y, row in enumerate(COACH):
        for x, ch in enumerate(row):
            if ch in '. ':
                continue
            put(g, ox + x, oy + y, CPAL[ch])


def build():
    g = blank()
    draw_flag(g, px=1, py=1, cols=8, rows=3)
    draw_coach(g, ox=3, oy=6)
    return g


def to_image(g, size):
    im = Image.new("RGB", (G, G))
    p = im.load()
    for y in range(G):
        for x in range(G):
            p[x, y] = g[y][x]
    return im.resize((size, size), Image.NEAREST)


def foreground(g, size):
    im = Image.new("RGBA", (G, G), (0, 0, 0, 0))
    p = im.load()
    for y in range(G):
        for x in range(G):
            if g[y][x] not in BG_COLORS:
                p[x, y] = g[y][x] + (255,)
    im = im.resize((int(size * 0.66), int(size * 0.66)), Image.NEAREST)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    off = (size - im.width) // 2
    canvas.paste(im, (off, off), im)
    return canvas


def monochrome(fg):
    out = Image.new("RGBA", fg.size, (0, 0, 0, 0))
    sp, dp = fg.load(), out.load()
    for y in range(fg.height):
        for x in range(fg.width):
            if sp[x, y][3] > 0:
                dp[x, y] = (0x24, 0x21, 0x1C, 255)
    return out


def splash(size=512):
    """스플래시 — 감독관만, 배경 투명."""
    im = Image.new("RGBA", (10, 10), (0, 0, 0, 0))
    p = im.load()
    for y, row in enumerate(COACH):
        for x, ch in enumerate(row):
            if ch not in '. ':
                p[x, y] = CPAL[ch] + (255,)
    return im.resize((size, size), Image.NEAREST)


if __name__ == "__main__":
    g = build()
    to_image(g, 1024).save(f"{OUT}/ios/icon-1024.png")
    fg = foreground(g, 1024)
    fg.save(f"{OUT}/android/adaptive-foreground.png")
    Image.new("RGB", (1024, 1024), CREAM).save(
        f"{OUT}/android/adaptive-background.png")
    monochrome(fg).save(f"{OUT}/android/adaptive-monochrome.png")
    to_image(g, 512).save(f"{OUT}/android/playstore-512.png")
    for s in (16, 32, 48):
        to_image(g, s).save(f"{OUT}/web/favicon-{s}.png")
    to_image(g, 180).save(f"{OUT}/web/apple-touch-icon-180.png")
    to_image(g, 192).save(f"{OUT}/web/pwa-192.png")
    to_image(g, 512).save(f"{OUT}/web/pwa-512.png")
    splash(512).save(f"{OUT}/splash-mark.png")
    print(f"격자 {G}×{G} — 감독관 도트가 곧 아이콘 픽셀")
