import numpy as np
from PIL import Image


def to_gray(img):
    a = np.asarray(img.convert("RGB"), dtype=np.float32)
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def rescale(g):
    h, w = g.shape
    target = 1600 if w < 1200 else (2000 if w > 2400 else w)
    if target == w:
        return g
    im = Image.fromarray(g.astype(np.uint8)).resize((target, round(h * target / w)), Image.BICUBIC)
    return np.asarray(im, dtype=np.float32)


def box_blur(g, r):
    p = np.pad(g, r + 1, mode="edge")
    s = p.cumsum(0).cumsum(1)
    n = 2 * r + 1
    out = s[n:, n:] - s[:-n, n:] - s[n:, :-n] + s[:-n, :-n]
    return out[: g.shape[0], : g.shape[1]] / (n * n)


def flatten(g):
    r = max(8, g.shape[1] // 30)
    bg = box_blur(g, r)
    return np.clip(g / np.maximum(bg, 1) * 235, 0, 255)


def stretch(g):
    lo, hi = np.percentile(g, 1), np.percentile(g, 99)
    if hi - lo < 1:
        return g
    return np.clip((g - lo) * 255 / (hi - lo), 0, 255)


def otsu(g):
    hist = np.bincount(g.astype(np.uint8).ravel(), minlength=256).astype(np.float64)
    total = hist.sum()
    w0 = np.cumsum(hist)
    m = np.cumsum(hist * np.arange(256))
    w1 = total - w0
    with np.errstate(divide="ignore", invalid="ignore"):
        between = (m[-1] * w0 / total - m) ** 2 / (w0 * w1 / total)
    t = int(np.nanargmax(between))
    return np.where(g > t, 255, 0).astype(np.uint8)


def skew_angle(b):
    small = Image.fromarray(b)
    small = small.resize((600, max(1, round(b.shape[0] * 600 / b.shape[1]))))
    best, best_score = 0.0, -1
    for a in np.arange(-6, 6.01, 0.5):
        r = np.asarray(small.rotate(a, fillcolor=255, resample=Image.BILINEAR)) < 128
        score = np.var(r.sum(1))
        if score > best_score:
            best, best_score = float(a), score
    return best


def clean(img):
    g = stretch(flatten(rescale(to_gray(img))))
    b = otsu(g)
    a = skew_angle(b)
    if a:
        b = np.asarray(Image.fromarray(b).rotate(a, fillcolor=255, resample=Image.BICUBIC, expand=True))
        b = np.where(b > 127, 255, 0).astype(np.uint8)
    return Image.fromarray(b), a
