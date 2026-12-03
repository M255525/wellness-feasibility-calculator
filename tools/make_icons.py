# 產生 PWA 圖示：程式自繪「圓角館內平面圖＋三張按摩床（綠色＝已預約）＋一片葉子」，沒有外部素材。
import os
from PIL import Image, ImageDraw

BG, MAIN, MAIN2, SAND, COPPER = '#2F5048', '#47705F', '#8FB3A0', '#F3EDE4', '#B8693F'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(out, exist_ok=True)


def draw(size, pad):
    s = 4 * size
    im = Image.new('RGB', (s, s), BG)
    d = ImageDraw.Draw(im)
    x0, x1 = pad * s, (1 - pad) * s
    w = x1 - x0
    # 平面圖外框
    d.rounded_rectangle([x0 + w * .1, x0 + w * .14, x1 - w * .1, x1 - w * .14], radius=w * .07, fill=SAND)
    # 櫃檯區（斜線）
    fx0, fx1 = x0 + w * .14, x0 + w * .3
    d.rounded_rectangle([fx0, x0 + w * .2, fx1, x1 - w * .2], radius=w * .03, fill='#E7DCCB')
    # 三張床（上兩張綠＝已預約、下一張空）
    for i, (bx, by, booked) in enumerate([(.36, .22, True), (.62, .22, True), (.36, .53, False)]):
        bx0, by0 = x0 + w * bx, x0 + w * by
        bx1, by1 = bx0 + w * .2, by0 + w * .25
        d.rounded_rectangle([bx0, by0, bx1, by1], radius=w * .03, fill=MAIN2 if booked else '#FFFFFF', outline=MAIN, width=int(w * .018))
        d.rounded_rectangle([bx0 + w * .06, by0 + w * .03, bx1 - w * .06, by0 + w * .07], radius=w * .02, fill='#FFFFFF')
    # 葉子（右下，兩端尖的葉形＋葉脈）
    import math
    lx, ly, L = x0 + w * .72, x0 + w * .655, w * .13
    pts = []
    for k in range(41):
        t = k / 40 * math.pi
        pts.append((math.cos(t) * L, math.sin(t) ** 1.4 * L * .55))
    pts += [(x, -y) for x, y in reversed(pts)]
    a = -0.6
    d.polygon([(lx + x * math.cos(a) - y * math.sin(a), ly + x * math.sin(a) + y * math.cos(a)) for x, y in pts], fill=COPPER)
    d.line([(lx - L * .85 * math.cos(a), ly - L * .85 * math.sin(a)), (lx + L * .85 * math.cos(a), ly + L * .85 * math.sin(a))], fill=SAND, width=int(w * .014))
    return im.resize((size, size), Image.LANCZOS)


draw(192, .02).save(os.path.join(out, 'icon-192.png'))
draw(512, .02).save(os.path.join(out, 'icon-512.png'))
draw(512, .12).save(os.path.join(out, 'icon-maskable-512.png'))
print('ok')
