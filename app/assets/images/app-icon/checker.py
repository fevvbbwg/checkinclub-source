#!/usr/bin/env python3
"""CheckInClub app icon — zoomed, tilted checkered flag.

Only the checker is left: large, centred, rotated ~14 degrees and scaled past
the tile edges so it reads as a close crop of a waving flag rather than a
pattern swatch. Rotation means giving up the crisp pixel grid, so edges are
anti-aliased on purpose — at 200px squares that reads clean, not blurry.

Colours and the background mesh come from docs/design/design_newver.md.
"""
import os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

RED   = "#FF3048"
CREAM = "#F4EDDF"
ANGLE = -14
CELL  = 205

MESH = """
  <rect width="1024" height="1024" fill="{cream}"/>
  <defs>
    <radialGradient id="red" cx="0" cy="-0.08" r="1.22">
      <stop offset="0" stop-color="#FF3048" stop-opacity="0.72"/>
      <stop offset="0.58" stop-color="#FF3048" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="blue" cx="0" cy="1.02" r="1.32">
      <stop offset="0" stop-color="#5B90D8" stop-opacity="0.82"/>
      <stop offset="0.64" stop-color="#5B90D8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ivory" cx="0.86" cy="0.06" r="0.92">
      <stop offset="0" stop-color="#FBF6EA" stop-opacity="0.82"/>
      <stop offset="0.62" stop-color="#FBF6EA" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sand" cx="0.78" cy="1.10" r="0.90">
      <stop offset="0" stop-color="#E8D6BC" stop-opacity="0.7"/>
      <stop offset="0.56" stop-color="#E8D6BC" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="tile"><rect width="1024" height="1024"/></clipPath>
  </defs>
  <rect width="1024" height="1024" fill="url(#sand)"/>
  <rect width="1024" height="1024" fill="url(#ivory)"/>
  <rect width="1024" height="1024" fill="url(#blue)"/>
  <rect width="1024" height="1024" fill="url(#red)"/>""".format(cream=CREAM)


IVORY = "#FBF6EA"
INK   = "#241E19"
INK_D = "#15100E"
GLASS = "#BCD3EE"


def car():
    """Front-view car, drawn AFTER the flag so it sits in front of it.

    Not rotated — the flag is tilted, the car comes straight at you, and the
    difference between the two planes is what sells the depth.
    Two masses (narrow cabin on a wide body) so it reads as a car.
    """
    p = []
    a = p.append
    a('<rect x="468" y="656" width="260" height="128" rx="14" fill="%s"/>' % INK)      # cabin
    a('<rect x="502" y="686" width="192" height="74" rx="10" fill="%s"/>' % GLASS)     # windshield
    a('<rect x="330" y="778" width="536" height="136" rx="20" fill="%s"/>' % INK)      # body
    a('<rect x="366" y="812" width="92" height="52" rx="10" fill="%s"/>' % IVORY)      # lights
    a('<rect x="738" y="812" width="92" height="52" rx="10" fill="%s"/>' % IVORY)
    a('<rect x="534" y="846" width="128" height="46" rx="8" fill="%s"/>' % INK_D)      # grille
    a('<rect x="368" y="892" width="112" height="92" rx="16" fill="%s"/>' % INK_D)     # wheels
    a('<rect x="716" y="892" width="112" height="92" rx="16" fill="%s"/>' % INK_D)
    # scaled up and lifted so the roof crosses the flag panel — the overlap is
    # what puts the car in front instead of merely below it
    return ('<g transform="translate(598,790) scale(1.26) translate(-598,-820)">'
            '%s</g>' % "".join(p))

def flag(colour=RED, field=IVORY):
    """Checkered flag: pole plus a checkered panel.

    The panel needs a solid field behind the checks — with transparent gaps the
    flag has no outline and stops reading as a flag at small sizes.
    """
    PX, PY, PW = 156, 96, 66          # pole
    FX, FY, C, COLS, ROWS = 222, 150, 113, 6, 4
    fw, fh = C * COLS, C * ROWS
    out = ['<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>'
           % (PX, PY, PW, 1120 - PY, colour)]                    # pole runs off
    out.append('<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>'
               % (FX, FY, fw, fh, field))                        # panel field
    for i in range(COLS):
        for j in range(ROWS):
            if (i + j) % 2 == 0:
                out.append('<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>'
                           % (FX + i * C, FY + j * C, C, C, colour))
    return "".join(out)


def tilted(inner, scale):
    return ('<g transform="translate(512,512) rotate(%s) scale(%s) '
            'translate(-512,-512)">%s</g>' % (ANGLE, scale, inner))


def svg(body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" '
            'width="1024" height="1024">%s</svg>' % body)


def master(path, colour=RED):
    open(path, "w", encoding="utf-8").write(
        svg(MESH + '<g clip-path="url(#tile)">%s%s</g>'
            % (tilted(flag(colour), 1.18), car())))
    return path


def adaptive_fg(path, colour=RED, field=IVORY, mono=False):
    """Flag plus car, shrunk so the rotated box fits the 66dp safe circle."""
    inner = tilted(flag(colour, field), 0.52)
    c = car()
    if mono:
        for src in (GLASS, IVORY, INK_D):
            c = c.replace(src, "#000000")
    inner += ('<g transform="translate(512,512) scale(0.52) translate(-512,-512)">%s</g>'
              % c)
    open(path, "w", encoding="utf-8").write(svg(inner))
    return path


def render(src, dst, size):
    html = os.path.join(HERE, "_r.html")
    open(html, "w", encoding="utf-8").write(
        '<!doctype html><meta charset="utf-8">'
        '<style>html,body{margin:0;padding:0;background:transparent}'
        'img{display:block;width:%dpx;height:%dpx}</style><img src="%s">'
        % (size, size, os.path.basename(src)))
    subprocess.run([CHROME, "--headless=new", "--screenshot=" + dst,
                    "--window-size=%d,%d" % (size, size), "--force-device-scale-factor=1",
                    "--hide-scrollbars", "--default-background-color=00000000",
                    "--virtual-time-budget=1500", "--allow-file-access-from-files", html],
                   capture_output=True, cwd=HERE)


def export(out_root):
    m  = master(os.path.join(HERE, "_m.svg"))
    fg = adaptive_fg(os.path.join(HERE, "_fg.svg"))
    mono = adaptive_fg(os.path.join(HERE, "_mono.svg"), colour="#000000",
                       field="#000000", mono=True)
    open(os.path.join(HERE, "_bg.svg"), "w", encoding="utf-8").write(svg(MESH))

    jobs = [(m, "ios/icon-1024.png", 1024), (m, "android/playstore-512.png", 512),
            ("_bg.svg", "android/adaptive-background.png", 432),
            (fg, "android/adaptive-foreground.png", 432),
            (mono, "android/adaptive-monochrome.png", 432),
            (m, "web/apple-touch-icon-180.png", 180), (m, "web/pwa-512.png", 512),
            (m, "web/pwa-192.png", 192), (m, "web/favicon-48.png", 48),
            (m, "web/favicon-32.png", 32), (m, "web/favicon-16.png", 16)]
    for src, rel, size in jobs:
        dst = os.path.join(out_root, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        render(os.path.join(HERE, os.path.basename(src)), dst, size)
        print("%-38s %dx%d" % (rel, size, size))

    import shutil
    shutil.copy(m, os.path.join(out_root, "icon-master.svg"))
    for f in os.listdir(HERE):
        p = os.path.join(HERE, f)
        if f.startswith("_") and os.path.isfile(p):
            os.remove(p)


if __name__ == "__main__":
    master(os.path.join(HERE, "checker.svg"))
    print("built checker.svg")
