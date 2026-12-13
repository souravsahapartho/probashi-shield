# Offer photo OCR

Probashi Shield reads the text in a photo of a job offer so the worker does not have to type it. The reading happens in the browser with Tesseract, so the photo never leaves the phone. This folder holds the image clean-up steps and the test that measures how well it works.

## What the clean-up does

The same steps run in `preprocess.py` (for the test) and in `js/ocr.js` (in the app):

1. Turn the photo grey.
2. Resize it so the page is 1,200 to 2,400 pixels wide.
3. Even out the light by dividing by a blurred copy of the page, which removes shadows and dark corners.
4. Stretch the contrast between the 1st and 99th percentile.
5. Turn it black and white with Otsu's threshold.
6. Find the tilt between -6° and 6° (in half-degree steps) from the row profile and straighten the page.

## How it was measured

- `texts.json` holds 30 short offer texts that we wrote ourselves: 10 in Bangla, 10 in English and 10 in Hindi. Every name and number in them is made up.
- `render.py` draws each text with the Noto Sans fonts and makes three versions: a clean scan, a normal phone photo (up to 3° tilt, uneven light, noise, blur, JPEG quality 45) and a bad photo (up to 5° tilt, darker corners, more noise and blur, smaller, JPEG quality 35).
- `bench.py` reads each image with and without the clean-up and compares the result with the original text.
- CER is the character error rate and WER is the word error rate, after joining all white space. Lower is better.
- Languages: `ben+eng` for Bangla, `eng` for English and `hin+eng` for Hindi, page mode 6, with the `tessdata_fast` models that the app also uses.

## Results

tesseract 5.3.4, 10 images per row, measured on 13 December 2026.

| Language | Image | CER before | CER after clean-up | WER before | WER after clean-up |
|---|---|---|---|---|---|
| Bangla | Clean scan | 3.2% | 3.5% | 5.3% | 5.6% |
| Bangla | Phone photo | 11.5% | 0.8% | 21.7% | 2.1% |
| Bangla | Bad photo | 39.4% | 5.7% | 57.2% | 14.7% |
| English | Clean scan | 0.0% | 0.0% | 0.0% | 0.0% |
| English | Phone photo | 5.0% | 0.0% | 12.2% | 0.0% |
| English | Bad photo | 32.9% | 0.8% | 68.9% | 3.2% |
| Hindi | Clean scan | 1.4% | 0.9% | 4.1% | 3.6% |
| Hindi | Phone photo | 8.4% | 1.8% | 19.3% | 5.7% |
| Hindi | Bad photo | 40.7% | 6.3% | 57.8% | 12.9% |

The clean-up matters most on real-looking photos. On a bad photo it brings the character error rate from about 33 to 41% down to 1 to 6%. On a clean scan it changes little, and for Bangla it is a little worse (3.5% against 3.2%).

## Limits

- These are rendered images, not photos of real paper offers. Real photos will have folds, stamps, handwriting, two columns and mixed scripts, so expect higher error rates. We will add real photos (with consent, names removed) when we have them.
- Handwriting is not supported.
- Desktop Tesseract 5.5.0 dropped two of three lines on one Bangla test photo that 5.3.4 and the site's tesseract.js 7 read in full, so the CI check runs on Ubuntu 24.04 with 5.3.4, the version these numbers come from.
- Use the models from `vendor/` as shown below. Some newer Linux packages ship different Bangla models, and with them whole lines can go missing.
- Mixed Bangla and Arabic text, which is common on Gulf visas, is not handled. Arabic is not one of the loaded languages.
- The browser build of Tesseract (tesseract.js) uses the same engine and models, but its numbers can differ slightly from the desktop build measured here.

## Run it

```
sudo apt-get install tesseract-ocr fonts-noto-core libraqm0
mkdir -p /tmp/tessdata
for f in vendor/tessdata-fast-4.1.0/*.gz; do gunzip -c "$f" > /tmp/tessdata/$(basename "$f" .gz); done
export TESSDATA_PREFIX=/tmp/tessdata
pip install -r ml/requirements.txt
python ml/ocr/bench.py
pytest ml
```
