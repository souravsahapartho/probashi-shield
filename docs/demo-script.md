# Demo Day script

Team Dhaal, Aethermind 2026, Microfinance and Financial Inclusion track. Live demo 8 minutes, pitch 5 minutes.

## Before we go on stage

- [ ] Open the live site on the demo phone and on the laptop. Visit `/learn`, `/tracker`, `/cost-check` and `/scan-offer` once so the service worker caches them.
- [ ] Sign in on the laptop as the demo admin, and in a second browser as a demo agency account.
- [ ] Scan one photo on the demo phone so the OCR engine is cached.
- [ ] Have two offer photos ready on the phone: one fair, one with scam signs (from `ml/ocr` test images, both marked sample).
- [ ] Check `/impact` shows live numbers. If it shows "—", the backend is down: switch to the fallback below.
- [ ] Phone brightness up, notifications off, screen recording of the full demo saved on the laptop as a last resort.

## Live demo (8 minutes)

| Time | Screen | What we say and do |
| --- | --- | --- |
| 0:00 | Home | "Rahim was asked 5 lakh taka by an agent in Cumilla. Let's check this the way he would." |
| 0:30 | Agent check | Type the RL number. Show licence status, valid-until date, the "papers checked" mark and the confirmed report count. Say: we never call anyone a fraud, we show the record. |
| 1:30 | Cost check | Pick Saudi Arabia, enter ৫ লাখ. Show the gap against the reference cost and the plain-Bangla advice. |
| 2:30 | Offer scan | Take a photo of the scam offer. Show the words being read on the phone, then the animated risk meter and the top three reasons in Bangla. Tap "this is wrong" to show feedback. |
| 4:00 | Tracker and receipts | Tick steps, show the celebration and "৫টির মধ্যে ৩টি ধাপ শেষ". Add a receipt with a photo. |
| 5:00 | Report | Send a short report with a proof photo. Switch to the admin screen and confirm it. Back on agent check, the count goes up. |
| 6:00 | Agency portal | Agency uploads its licence; admin verifies; the mark appears for workers. Show that buying Profile Plus does not give the mark. |
| 7:00 | NGO dashboard | Totals with small groups hidden, CSV download, a partner key. |
| 7:30 | Offline | Turn on airplane mode. Open guides, tracker and cost check: they still work. |

## Pitch (5 minutes)

1. **Problem (1 min):** workers pay far above the reference cost, and fake agents take everything. Information exists but is scattered and in hard language.
2. **What we built (1.5 min):** one free Bangla-first tool for every step before paying. Our own OCR clean-up, our own risk model (F1 0.87 on held-out data), real licence list import.
3. **Why it is safe (1 min):** no accusations, totals hide small groups, photos for OCR never leave the phone, verification can't be bought.
4. **Business (1 min):** free for workers; agencies pay for Profile Plus; NGOs and partners by agreement; later bank and microfinance referrals. See `docs/business.md`.
5. **Ask (0.5 min):** pilots with one NGO and one training centre, and access to a fresher official licence feed.

## If the internet fails

1. Stay on the phone with airplane mode on. Guides, tracker, cost check and the offer scan's risk check on typed text work from the cache. Reading a photo offline works only if the OCR engine was used once on this phone, so do one photo scan before going on stage.
2. Agent check needs the network. Offline it says the list can't be reached and points to BMET's site. Show that message, say why, and move on to the cost check.
3. If the laptop has no network, play the saved screen recording for the admin, agency and NGO parts.
4. Never claim a live number we can't show. Say "these are sample records" whenever the sample banner is up.
