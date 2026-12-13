import json
import shutil
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ocr"))
from bench import LANGS, cer, ocr, wer
from preprocess import clean, otsu, skew_angle
from render import page, photo

TEXTS = json.loads((Path(__file__).resolve().parents[1] / "ocr" / "texts.json").read_text())


def test_error_rates():
    assert cer("abc", "abc") == 0
    assert cer("abcd", "abxd") == 0.25
    assert cer("ক খ", "ক  খ\n") == 0
    assert wer("one two three", "one too three") == pytest.approx(1 / 3)
    assert cer("", "") == 0


def test_otsu_splits_dark_and_light():
    g = np.array([[20, 30, 220, 230]] * 4, dtype=np.float32)
    assert otsu(g).tolist()[0] == [0, 0, 255, 255]


def test_skew_is_found():
    base = np.asarray(page(TEXTS["eng"][0], "eng").convert("L"))
    b = otsu(base.astype(np.float32))
    tilted = np.asarray(Image.fromarray(b).rotate(-3, expand=True, fillcolor=255))
    assert abs(skew_angle(tilted) - 3) <= 0.5


def test_clean_gives_a_black_and_white_page():
    out, _ = clean(photo(page(TEXTS["ben"][0], "ben"), 1))
    vals = set(np.unique(np.asarray(out)).tolist())
    assert vals <= {0, 255}
    assert out.width >= 1200


@pytest.mark.skipif(not shutil.which("tesseract"), reason="tesseract is not installed")
@pytest.mark.parametrize("lang", ["ben", "eng", "hin"])
def test_photo_is_read_well_after_cleaning(lang):
    img = Image.open(Path(__file__).resolve().parent / "fixtures" / f"offer-{lang}.jpg")
    assert cer(TEXTS[lang][1], ocr(clean(img)[0], LANGS[lang])) < 0.15
