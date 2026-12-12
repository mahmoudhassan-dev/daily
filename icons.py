from PIL import Image, ImageDraw

INK = (77, 53, 51, 255)
TEAL = (115, 168, 154, 255)
CREAM = (253, 252, 251, 255)
SS = 4  # supersample

CHECK = [(150, 236), (226, 314), (372, 152)]
DOTS = [(196, 388), (256, 388), (316, 388)]

def render(size, maskable=False):
    S = size * SS
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle([0, 0, S, S], fill=INK)
        scale = 0.60
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=INK)
        scale = 0.90
    k = S / 512.0 * scale
    ox = (S - 512 * k) / 2.0
    oy = (S - 512 * k) / 2.0
    P = lambda p: (ox + p[0] * k, oy + p[1] * k)
    w = int(46 * k)
    d.line([P(p) for p in CHECK], fill=TEAL, width=w, joint='curve')
    for p in CHECK:
        x, y = P(p)
        r = w / 2.0
        d.ellipse([x - r, y - r, x + r, y + r], fill=TEAL)
    r = 12 * k
    for p in DOTS:
        x, y = P(p)
        d.ellipse([x - r, y - r, x + r, y + r], fill=CREAM)
    return img.resize((size, size), Image.LANCZOS)

for size, name, maskable in [
    (192, 'icons/icon-192.png', False),
    (512, 'icons/icon-512.png', False),
    (512, 'icons/icon-maskable-512.png', True),
    (180, 'icons/apple-touch-icon-180.png', False),
]:
    render(size, maskable).save('/tmp/yawmi/' + name)
    print('wrote', name)
