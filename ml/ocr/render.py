import io
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

FONTS = {
    "ben": "/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf",
    "eng": "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
    "hin": "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf",
}


def page(text, lang, size=34):
    if lang != "eng" and not features.check("raqm"):
        raise RuntimeError("Pillow needs libraqm to draw Bangla and Hindi correctly")
    font = ImageFont.truetype(FONTS[lang], size, layout_engine=ImageFont.Layout.RAQM)
    lines = text.split("\n")
    pad, gap = 60, int(size * 0.9)
    widths = [font.getbbox(l)[2] for l in lines]
    w = max(widths) + pad * 2
    h = pad * 2 + len(lines) * (size + gap)
    im = Image.new("RGB", (w, h), (250, 248, 240))
    d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        d.text((pad, pad + i * (size + gap)), l, font=font, fill=(25, 25, 30))
    return im


def photo(im, seed, hard=False):
    rnd = random.Random(seed)
    tilt, blur, noise, scale, q = (5, 1.5, 22, 0.55, 35) if hard else (3, 1.1, 14, 0.7, 45)
    im = im.rotate(rnd.uniform(-tilt, tilt), expand=True, fillcolor=(205, 200, 190), resample=Image.BICUBIC)
    w, h = im.size
    a = np.asarray(im, dtype=np.float32)
    x = np.linspace(0, 1, w)[None, :, None]
    y = np.linspace(0, 1, h)[:, None, None]
    light = (0.45 if hard else 0.62) + (0.55 if hard else 0.38) * (x * rnd.uniform(0.3, 1) + y * rnd.uniform(0, 0.7)) / 1.7
    a = a * light + np.random.default_rng(seed).normal(0, noise, a.shape)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im = im.filter(ImageFilter.GaussianBlur(blur))
    im = im.resize((int(w * scale), int(h * scale)), Image.BILINEAR)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=q)
    return Image.open(io.BytesIO(buf.getvalue())).convert("RGB")
