# AI in Probashi Shield

This file explains every piece of AI in the product: what data it uses, how well it works, where it fails, and what happens to people's text and photos.

## 1. Reading an offer photo (OCR)

- **What:** Tesseract, through tesseract.js 7.0.0, reads the words in a photo of an offer letter or message. It reads Bangla, English and Hindi.
- **Where it runs:** in the browser, on the phone. The engine and language files are served from our own site and load only when someone taps "read the words". The photo is never uploaded for reading.
- **Our part:** a clean-up step before reading: grey scale, resize, even out the lighting, stretch the contrast, turn it black and white, and straighten a tilted page. The same steps exist in Python (`ml/ocr/preprocess.py`) and in the browser (`js/ocr.js`).
- **Measured:** 30 offer texts we wrote (10 per language), drawn as clean scans, phone photos and bad photos. Character error rate after the clean-up step:

| Language | Clean scan | Phone photo | Bad photo |
|---|---|---|---|
| Bangla | 3.5% | 0.8% | 5.7% |
| English | 0% | 0% | 0.8% |
| Hindi | 0.9% | 1.8% | 6.3% |

  Without the clean-up step, bad photos had 39% to 41% errors. Full method: `ml/ocr/README.md`.
- **Limits:** the test photos are drawn by our script, not taken with real phones. Handwriting and Arabic are not supported. The page always asks the user to check the text against the photo.

## 2. Scam-risk score

- **What:** a score from 0 to 100 for an offer's text, with the top reasons in plain Bangla.
- **How:** 24 hand-written rules (`data/risk-rules.json`) and a logistic regression text classifier we trained ourselves on character 2 to 4 grams plus the rule hits. Plain numpy, no outside model. The weights are in `data/risk-model.json`, and the browser (`js/risk.js`) and Python (`ml/risk/score.py`) give the same answers, which a test checks.
- **Data:** 240 short offers in Bangla and English, half scams and half fair, written by hand by Team Dhaal. All names, numbers and companies in them are made up. No real person's message is in the set, and no AI tool wrote it. Since 1 January 2027 it also learns, at one tenth the weight, from 523 real English and Bangla scam and normal messages in the open Financial scams detection dataset (Ahmed and Islam, Mendeley Data, 2025, CC BY 4.0), kept in `ml/risk/data/external/`.
- **Measured on 60 held-out texts (score 40 or more counts as flagged):**

| | Precision | Recall | F1 |
|---|---|---|---|
| Rules only | 0.95 | 0.63 | 0.76 |
| Classifier only | 0.73 | 0.90 | 0.81 |
| Rules and classifier | 0.80 | 0.93 | 0.86 |

  5-fold cross-validation over all 240 gives F1 0.83. On 130 outside messages it never trained on, F1 went from 0.60 to 0.83. Full results: `ml/risk/README.md` and `ml/risk/metrics.json`.
- **Limits:** the set is small, and the same people wrote the rules and the data, so real-world accuracy will likely be lower. Negations such as "never pay by bKash" can still fire a rule. Hindi text only gets the rules.
- **Fairness:** the score is about words in a text. It never names an agency as a fraud. Agency pages show only licence status and complaint counts from our own records.

## 3. The explanation

- Each result shows advice for its risk level and the reasons from the rules that fired, written by us in Bangla and English. When no rule fired but the score is medium or high, it says the wording looks like the scams in our set.
- On top of that, the server can ask Google's Gemini API (free tier, model set in `GEMINI_MODEL`, default `gemini-3.5-flash-lite`) to restate the result in two or three plain sentences. It is grounded: the model gets only our score, level, advice and the reason sentences we wrote, never the offer text, and it is told not to add facts, numbers, names or links or to call anyone a fraud.
- Every answer is checked before it is shown. It is thrown away if it is empty or too long, has a link, an email or any number other than the score, or (for Bangla) is not mostly in Bangla script. The page labels it "এআই দিয়ে লেখা সহজ ব্যাখ্যা" so nobody mistakes it for our own text.
- With no `GEMINI_API_KEY`, a slow or failed call, or more than 12 calls a minute (10 per person), the endpoint returns nothing and the page shows only the written template, which always stays on screen. Answers are cached by result, so the same result never calls the API twice.
- Limits: a model can still word things oddly even inside these checks, so the template advice stays visible above it, and the AI text never changes the score.

## 4. Feedback for retraining

- Under every result the user can say "looks like a scam", "looks safe" or "not sure".
- The answer, the text (cut to 2,000 characters), the score, the level and the model version are stored in `risk_feedback`, without any account or name. Without a connection the answer waits on the phone and is sent later.
- Admins can read the corrections and export them as CSV (`/api/admin/feedback.csv`) to review and add to the training set. Nothing is added to training without a person reading it first.

## 5. Privacy

- Photos are read on the phone and never uploaded for OCR.
- Offer text is scored on the phone. The AI explainer never sees it, only the score and our reason ids. The text leaves the phone only when a signed-in user's check is saved to their own history (first 300 characters), or when someone answers the feedback question.
- Report photos go to our server only when the user sends a report and ticks the consent box.

## 6. AI tools used to build it

- Claude (Anthropic) helped write the code, tests and documents.
- ElevenLabs made the Bangla audio clips in `/audio`. These are AI-generated audio and are labelled as such in the README.
