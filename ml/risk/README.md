# Scam-risk model

Scores the text of a job offer from 0 to 100 and gives the top reasons in plain Bangla.

## Data

`data/` holds 240 short offer texts that Team Dhaal wrote by hand: 60 scam and 60 fair offers in Bangla, and the same in English. Every number, company and person in them is made up. No real offer, message or person is in the set, and no AI tool wrote any of it.

The scam lines follow warning signs from public migration guidance: money asked before a job is confirmed, mobile money or personal accounts, a held passport, visit or tourist visas for work, hidden contracts, irregular routes and pressure to decide fast. About half of them avoid the obvious words on purpose. The fair lines include traps the other way, such as "never pay by bKash" or "we take no advance".

Since 1 January 2027 the model also learns from the 523 English and Bangla messages in the open **Financial scams detection dataset** (Ahmed and Islam, Mendeley Data, 2025, CC BY 4.0), in `data/external/` with its source note. Those messages are real ones sent to people in Bangladesh, mostly fake bKash, Nagad, OTP and bank messages, with a few job scams. Each of them counts one tenth as much as one of our offer texts, so the model picks up how real scam messages are worded without forgetting what a fair job offer looks like. The weight of 0.1 gave the best 5-fold score on our own texts among 0, 0.1, 0.15, 0.25, 0.5 and 1.

## Method

1. **Rules** (`data/risk-rules.json`): 24 hand-written patterns, each with a Bangla and English reason. 20 are warning signs and 4 are good signs such as payment through a bank.
2. **Text classifier** (`model.py`): logistic regression on hashed character 2 to 4 grams (16,384 buckets, FNV-1a hash), plus one feature per rule. Pure numpy, no other library. The trained weights are in `data/risk-model.json` (about 80 KB), next to the rules, so the site and the API load the same file.
3. **Score** (`score.py`): the classifier's probability times 100. 0 to 39 is low, 40 to 69 is medium and 70 and up is high. The reasons shown are the warning rules found in the text, most serious first. When the score is medium or high and no rule fired, the reason says the wording looks like the scams in our set.

The cut-off of 40 was picked by 5-fold cross-validation on the training part only. It favours catching scams over avoiding false alarms, because a missed scam costs a worker far more.

## Results

The set is split 75/25 by a fixed seed, separately for each file, so the held-out part has 30 scam and 30 fair texts. A text counts as flagged when its score is 40 or more.

| Held-out (60 texts) | Precision | Recall | F1 |
|---|---|---|---|
| Rules only (any warning sign) | 0.95 | 0.63 | 0.76 |
| Text classifier only | 0.75 | 0.90 | 0.82 |
| Rules and classifier together | 0.84 | 0.90 | 0.87 |
| Together, Bangla only | 0.82 | 0.93 | 0.88 |
| Together, English only | 0.87 | 0.87 | 0.87 |

5-fold cross-validation over all 240 texts gives precision 0.77, recall 0.88 and F1 0.82. The full numbers and the held-out mistakes are in `metrics.json`.

### With the outside dataset (1 January 2027)

The outside set is split 75/25 with the same seed, so 130 of its messages are never trained on.

| | Our held-out (60) F1 | Outside held-out (130) F1 | 5-fold on our 240 |
|---|---|---|---|
| Our texts only | 0.87 | 0.60 | 0.83 |
| Our texts plus the outside set | 0.86 | 0.83 | 0.83 |

On our own offers the score stays within one mistake of before (it now catches one more scam and raises two more false alarms). On real messages it has never seen, it goes from missing a third of the scams to catching almost all of them (75 of 77). It still raises false alarms on ordinary bank messages, because many of them talk about accounts and OTPs too.

## Limits

- Our own 240 texts are still few. One more or one fewer mistake on the held-out part moves F1 by about 0.03.
- The same people wrote the rules and the data, so these numbers are likely better than what real offers would give. We need real, consented samples to measure that.
- Negations fool it. "Do not pay by bKash" still fires the mobile money rule, and the classifier has to learn to outweigh it.
- Only Bangla and English. Hindi text gets no text features, only the rules.
- It judges words, not people. A high score means the offer shows warning signs. It never says an agency is a fraud.

## Run it

```
pip install -r ml/requirements.txt
python ml/risk/train.py
pytest ml
```
