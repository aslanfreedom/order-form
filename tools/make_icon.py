# python3 tools/make_icon.py  -> icons/*.png  (a declaration sheet on customs green)
from PIL import Image, ImageDraw, ImageFont
import os

S = 1024
GREEN, DARK, LINE = (31, 107, 53), (20, 74, 36), (196, 210, 199)
img = Image.new('RGB', (S, S), GREEN)
d = ImageDraw.Draw(img)

# subtle lighter band at the top
for y in range(S):
    t = y / S
    c = tuple(int(GREEN[i] + (DARK[i] - GREEN[i]) * t) for i in range(3))
    d.line([(0, y), (S, y)], fill=c)

# paper sheet with folded corner
x0, y0, x1, y1, fold = 232, 150, 792, 890, 120
d.rounded_rectangle([x0 + 14, y0 + 18, x1 + 14, y1 + 18], 28, fill=(14, 52, 26))  # shadow
d.polygon([(x0, y0), (x1 - fold, y0), (x1, y0 + fold), (x1, y1), (x0, y1)], fill='white')
d.polygon([(x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], fill=(214, 226, 217))

# form header + table grid, like กศก.99/1
d.rectangle([x0 + 50, y0 + 60, x0 + 300, y0 + 92], fill=GREEN)
d.rectangle([x0 + 50, y0 + 130, x1 - 50, y0 + 400], outline=LINE, width=10)
for yy in (y0 + 220, y0 + 310):
    d.line([(x0 + 50, yy), (x1 - 50, yy)], fill=LINE, width=8)
d.line([(x0 + 280, y0 + 130), (x0 + 280, y0 + 400)], fill=LINE, width=8)
for i, w in enumerate((150, 170, 110)):
    yy = y0 + 172 + i * 90
    d.line([(x0 + 310, yy), (x0 + 310 + w, yy)], fill=(120, 140, 125), width=14)

# label
font = ImageFont.truetype('/usr/share/fonts/opentype/tlwg/Loma-Bold.otf', 210)
txt = 'ใบขน'
bb = d.textbbox((0, 0), txt, font=font)
tx = (x0 + x1) / 2 - (bb[2] + bb[0]) / 2
d.text((tx, y0 + 450), txt, font=font, fill=GREEN)

os.makedirs('icons', exist_ok=True)
for n in (180, 192, 512):
    img.resize((n, n), Image.LANCZOS).save(f'icons/icon-{n}.png', optimize=True)
img.resize((64, 64), Image.LANCZOS).save('icons/favicon.png', optimize=True)
print('ok')
