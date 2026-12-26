#!/usr/bin/env python3
"""Turns the logo PNG into what the game ships: a WebP written as base64 text.

    python3 tools/build-logo.py fare-frenzy-logo-source.png     # needs numpy and Pillow

Why text: repo snapshots are pushed as text only, so an image file never reaches the public site.
The source was cut out of a white page: its navy rim has hard, white-tinged edge pixels and the empty part a faint haze.
Both show on a dark panel, so the rim gets a soft navy edge here and the haze goes. The size stays as it is, about twice what the title shows.
"""
import base64, io, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent / 'assets/images/logo.webp.b64.txt'
HAZE, REACH = 24, 9   # alpha below this is empty; how many pixels in from the edge white may have bled


def clean(im):
    a = np.array(im.convert('RGBA')); red, alpha = a[..., 0].astype(int), a[..., 3].copy()
    alpha[alpha < HAZE] = 0
    # Walk in from the outside through anything lighter than the navy (red is near 0 there, 255 on the page). The navy stops it before the letters.
    outside = a[..., 3] < 224; edge = outside.copy()
    for _ in range(REACH):
        grown = np.array(Image.fromarray(edge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))) > 0
        edge |= grown & (red > 14)
    edge &= ~outside
    solid = ~outside & ~edge
    navy = np.median(a[solid & (red < 14)][:, :3], axis=0)
    a[edge, :3] = navy; alpha[edge] = 255 - red[edge]          # how much of the pixel was rim rather than page
    a[..., 3] = alpha; a[alpha == 0] = 0
    out = Image.fromarray(a); return out.crop(out.getchannel('A').getbbox())


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    logo, buf = clean(Image.open(sys.argv[1])), io.BytesIO()
    logo.save(buf, 'WEBP', quality=92, alpha_quality=100, method=6)
    OUT.parent.mkdir(parents=True, exist_ok=True); OUT.write_text(base64.b64encode(buf.getvalue()).decode())
    print(f'{OUT.name}: {logo.width} x {logo.height}, {len(buf.getvalue()) / 1024:.0f} KB')
