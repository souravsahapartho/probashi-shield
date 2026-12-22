<p align="center"><img src="logo.svg" width="96" alt="Probashi Shield logo"></p>

# Probashi Shield (প্রবাসী শিল্ড)

**Check the agent, the price and the job offer before you pay.** A free, Bangla-first web tool for aspiring migrant workers and their families, built by **Team Dhaal** for the **Aethermind 2026** National Innovation Challenge.

[Live prototype](https://probashi-shield-bd.vercel.app) · [Pitch video](https://youtu.be/VZ6ihBY2RNY) · [Pitch deck (PDF)](https://drive.google.com/file/d/1eg6NlrZyj8Bl8WZITvWKDtXvee4biLdd/view?usp=drivesdk)

| | |
|---|---|
| Team | Team Dhaal |
| Track | Microfinance and Financial Inclusion |
| UN SDG | Target 10.7, safe, orderly and regular migration |
| Round | Build phase, 11 to 20 December 2026 |
| Languages | Bangla (default) and English |

## The problem

Migrant workers in Bangladesh often borrow or sell land to pay recruiting agents, and lose that money to fake agents, inflated fees and jobs that do not exist. Bangladesh licensed a record 2,646 recruiting agencies, and BMET received 2,213 complaints in 2024. Workers can end up paying several times the fixed cost, mostly with loans at high interest. Our About page lists the sources.

## What it does

- **Check agent:** look up a recruiting agency by licence number or name and see its status, district, complaints and worker rating.
- **Cost check:** compare the amount an agent asks with the reference cost for the destination country, and see what a loan really costs.
- **Scan offer:** take or pick a photo of an offer and the words are read on the phone (Bangla, English or Hindi), or paste the message, then get a risk score from our own model with the warning signs in plain Bangla, and say whether the result looks right.
- **Step tracker:** a checklist for every step from registration to departure, each with a red flag to watch for.
- **Receipt book:** record every payment (bKash, Nagad, Rocket, bank or cash) with a receipt photo, then export a PDF or share it.
- **Report a scam:** describe what happened and attach proof for the admin review queue.
- **Learn:** short guides, a glossary and FAQ, with Bangla voice listen buttons for people who find reading hard.
- **Helper chat:** ask in Bangla, English or Bangla written in English letters and get a short, simple answer drawn from this site's pages, our data and official sources, with the sources listed. It has voice typing and a listen button.
- **Account and your data:** log in or sign up from the header, the phone menu or the profile, and log out from any page. For safety a login lasts one hour, on the server and in the browser, and the site says why when it logs you out. Receipts, steps, offer checks and chat stay on the phone whether you log in or not, and the profile can download a backup file and restore it later (it only adds what is missing).
- **Admin panel:** review reports and manage agent entries. It is not linked from the public pages; `/admin` asks for an admin login first.

## How it makes money

Free for workers. Agencies can pay ৳১,৫০০ a month for Profile Plus (office hours and services on their profile, plus a monthly report sheet), which never changes their ranking. NGOs and partners get a totals dashboard and an API by agreement. Bank, mobile banking and microfinance referrals are later ideas. An agency can never buy the "papers checked" mark. Details: [docs/business.md](docs/business.md).

## Status: build phase

The Round 1 static prototype is being turned into a working product during the build window. What runs on the backend so far:

- **Database:** Postgres. Tables for licensed agencies, import runs, reference costs and scam reports (`db/schema.sql`).
- **BMET agency list:** an importer for the licensed recruiting agency list on BMET's Overseas Employment Platform (`scripts/import-bmet.js`). Every Check Agent result shows the source and the import date.
- **API:** `GET /api/agencies?q=` (licence number in any common form, including Bangla digits, or part of a name), `GET /api/costs` and `GET /api/health`.
- **Check Agent** now reads from the API instead of the sample list.
- **FastAPI backend** in `backend/` (from 13 December): SQLAlchemy models, Alembic migrations, the same agency search, cost and health endpoints, a CSV importer that records the source, file and read time of every import, and pytest tests. It runs on any database set in `DATABASE_URL` (Postgres, TiDB or MySQL, or SQLite locally) and is set up for Render in `render.yaml`. The site moves its API calls to this backend once it is deployed.
- **CI:** GitHub Actions lints and tests both backends on every pull request, runs the migrations, the import and the API against a real TiDB server, runs Playwright tests at phone, tablet, laptop and desktop sizes, and measures OCR with Tesseract.
- **Accounts and data (14 December):** sign-up and login for workers and agencies, reports with proof photos, receipts, the step tracker and scan history are saved to the account; the admin review queue works on real reports. Without a connection the tools fall back to a labelled demo mode that keeps data on the phone.
- **Offer photo OCR (15 December):** see `ml/ocr/README.md`. On rendered phone-style photos the clean-up step brings the character error rate to 0.8% for Bangla, 0% for English and 1.8% for Hindi (from 11.5%, 5.0% and 8.4% without it).
- **Scam-risk model (16 and 17 December):** rules plus our own trained classifier, F1 0.87 on held-out texts. It runs on the phone with an animated risk meter, and a feedback button stores corrections for retraining. Details in `AI.md` and `ml/risk/README.md`.

- **Agency portal and pricing (18 December):** agencies upload their licence and office papers, an admin checks them, and only then does the "papers checked" mark appear. The Profile Plus subscription runs in sandbox mode with no real payment, and paying never changes the mark or the ranking. Plans are on `/pricing`.
- **NGO dashboard and partner API (19 December):** `/ngo` shows totals by month with any group under 5 people hidden, a CSV download and partner key management. The partner API (`/partner/v1`, guide in `docs/partner-api.md`) checks an `X-API-Key` and limits each key per minute and per day.
- **Offline and speed (19 December):** a service worker keeps the guides, tracker, cost check and the scan model on the phone after the first visit. Fonts are served from our own site, and repeated failed logins and very large uploads are slowed down or refused.
- **Impact page, docs and dark mode (20 December):** `/impact` shows live totals with small numbers hidden. `docs/architecture.md`, `docs/business.md` and `docs/demo-script.md` cover the system, the money model and the live demo. The site follows the phone's dark mode, with a switch in the header.

The other tools still use the sample data in `js/data.js` until their build days come. The repository holds 40 real rows from the official list, copied on 11 December 2026, so the app works before the full import is run.

## Run locally

Needs Node 20 or later.

```
npm install
npm run dev
```

Open http://localhost:3000. Without a `DATABASE_URL`, the app starts an in-memory Postgres (PGlite) loaded with the 40 sample rows, so nothing else needs installing.

To use a real Postgres database, set `DATABASE_URL`, then:

```
npm run db:setup
npm run import:bmet
```

`import:bmet` reads https://www.oep.gov.bd/agencies. If that page builds its table in the browser, open it, wait for all rows, save it with Ctrl+S as a complete web page and run `npm run import:bmet -- --file path/to/agencies.html`. A CSV with the same columns also works. Re-running an import updates agencies in place.

Tests: `npm test`.

### FastAPI backend

Needs Python 3.12 or later.

```
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
alembic upgrade head
python -m app.cli seed-sample
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000/api/health, with interactive docs at http://localhost:8000/docs. `seed-sample` loads the 40 labelled sample rows into an empty database. For the full list, export it to CSV and run `python -m app.cli import-agencies path/to/agencies.csv --expect 2800`.

Tests and lint: `pytest` and `ruff check .`

### Deploy the backend (Render and TiDB Cloud)

1. In TiDB Cloud, create a free Starter cluster in Singapore (`ap-southeast-1`). Open **Connect**, pick a database name such as `probashi`, create a password and copy the connection details.
2. Build the URL as `mysql://USER:PASSWORD@HOST:4000/probashi`. The backend turns on TLS and utf8mb4 by itself for a TiDB Cloud host, so no certificate file is needed. Keep this URL out of git.
3. In Render, choose **New > Blueprint**, pick this repository and let it read `render.yaml`. When it asks for `DATABASE_URL`, paste the URL from step 2.
4. On the first deploy Render runs the migrations and loads the 40 sample rows. Check `https://<your-service>.onrender.com/api/health`.
5. To get the first admin login, add `ADMIN_EMAIL` and `ADMIN_PASSWORD` (8 or more characters) under the service's **Environment** and save. The next start creates that admin once; later starts leave it alone, so you can remove the password from Render afterwards.

The free Render plan sleeps after a quiet spell, so the first call after a pause can take up to a minute. A free UptimeRobot check on the health URL every 5 minutes keeps it awake and emails us if it goes down.

## Measured speed

Load test of the FastAPI backend, run with `python scripts/loadtest.py -n 500 -c 20` on Dec 13, 2026. One uvicorn process with SQLite and the 40-agency sample list, on a 4-core 2.1 GHz Xeon cloud machine, client on the same machine. These numbers are for our test box, not for Render or TiDB, which we will measure once the backend is live there.

| Endpoint | Requests | Concurrency | OK | Req/s | p50 ms | p95 ms |
| --- | --- | --- | --- | --- | --- | --- |
| `/api/health` | 500 | 20 | 500 | 329.2 | 60.9 | 76.1 |
| `/api/costs` | 500 | 20 | 500 | 372.6 | 52.7 | 70.5 |
| `/api/agencies?q=RL1857` | 500 | 20 | 500 | 251.2 | 79.8 | 104.5 |
| `/api/agencies?q=overseas` | 500 | 20 | 500 | 145.8 | 136.3 | 169.7 |

The p50 and p95 times include waiting in the queue behind 19 other requests. Lighthouse scores are not listed yet because we have not measured them; they will be added after a real run.

## Pages

| Page | Purpose |
|---|---|
| `/` | Landing page |
| `/check-agent` | Check an agent by licence number |
| `/cost-check` | Compare an asked amount with the reference cost, plus loan cost calculator |
| `/scan-offer` | Offer scan |
| `/tracker` | Migration step tracker |
| `/vault` | Receipt book |
| `/report` | Report a scam |
| `/agents` | Verified agent directory |
| `/embassies` | Bangladesh embassies and missions abroad, searchable by country or city |
| `/learn` | Tutorials, glossary, FAQ with listen buttons |
| `/about` | Problem, business model, roadmap and sources |
| `/login` | Sign up and log in (worker, agency, admin, NGO viewer) |
| `/agency` | Agency portal: papers, profile and sandbox subscription |
| `/pricing` | Plans for agencies and partners |
| `/ngo` | NGO dashboard with CSV download and partner keys |
| `/impact` | Live totals, small numbers hidden |
| `/admin` | Admin panel, opens the login page first when no admin is logged in |

## Design notes

Plain HTML, CSS and JavaScript. Bangla by default with an English switch, larger-text mode, light and dark mode, keyboard focus styles, a service worker for offline use, responsive layouts from phone to desktop. Fonts: Source Sans 3 for English and Hind Siliguri for Bangla (both SIL Open Font License), served from our own /fonts folder as the Bengali and Latin subsets that Google Fonts publishes.

## AI tools and third-party sources used

- Claude (Anthropic) was used to help write the HTML, CSS and JavaScript of the Round 1 prototype, the fictional sample data in `js/data.js`, the Bangla and English page text, and the SVG logo and app icons.
- Claude (Anthropic) is also used during the build phase to help write the backend, database schema, migrations, importer, API, CI workflow, design tokens and tests.
- ElevenLabs (text to speech, Bangla voice) generated the audio clips in `/audio`, which play on the Learn and Scan pages, and the narration of our pitch video. Those clips are AI-generated audio.
- The browser's built-in speech synthesis is the fallback when a clip cannot play. It is a standard Web API, not a model we ship.
- QR codes: qrcode-generator 2.0.4 by Kazuhiko Arase (MIT, 57 KB, from npm), served from `/vendor` and loaded only when someone opens a licence's QR card on the agent check page. The card links back to `/check-agent?q=<licence>`, so a printed QR always shows the licence status of the day, not a copy.
- OCR: tesseract.js 7.0.0 and tesseract.js-core (Apache-2.0) run Tesseract in the browser, with the `tessdata_fast` Bangla, English and Hindi models (Apache-2.0, from the tesseract-ocr project, as packaged by Ubuntu). They are served from `/vendor` and load only when someone taps "read the words" on the Scan page, so the photo never leaves the phone. Download size the first time: the engine is about 2.9 MB, and the models are 0.55 MB (Bangla), 1.98 MB (English) and 0.92 MB (Hindi). Accuracy and method are in `ml/ocr/README.md`.
- Explainer: Google Gemini API (free tier, `gemini-3.5-flash-lite` by default), called from our server with only the score and our own reason sentences, never the offer text. Its answers are labelled as AI-written on the page, checked before showing, and replaced by our written template if the key is missing or the call fails. See `AI.md`.
- Helper chat: Google Gemini API (free tier, same model as the explainer) with Google Search grounding, called from our server (`backend/app/chatbot.py`). Before each call our server picks matching passages from our own pages and data files and a short list of official sites (`data/official-sources.json`), removes phone, passport and long account numbers from the question, and keeps only links to our site, the sources it used, or government sites. Answers are AI-written. Without a key, or when the limit is reached, it shows the matching passages instead. Questions in Banglish (Bangla in English letters) are matched with a small word list in `chatbot.py` and answered in Bangla script. Passages are ranked with BM25, and each common question and glossary entry is its own passage. The ranking settings in `data/chat-tuning.json` were picked by `ml/chat/tune.py` on 55 of the 83 labelled questions in `ml/chat/questions.tsv` (Bangla, Banglish and English, written by our team with Claude's help) and checked on the other 28; the right passage comes first for 89% of those held-out questions and in the top three for 96% (`ml/chat/metrics.json`). With the old word-match ranking the same 83 questions gave 72% first and 89% in the top three. Voice typing uses the browser's built-in speech recognition. The listen button on an answer reads it aloud with the Google Gemini text-to-speech API (free tier, `gemini-3.8-flash-lite-tts` by default, called from our server in `backend/app/speech.py`), so that audio is AI-generated; if that fails it uses the browser's own voice when the phone has one.
- Scam-risk model: our own rules and logistic regression classifier (`ml/risk`, `data/risk-model.json`), trained on 240 offers Team Dhaal wrote by hand. No outside model or API. See `AI.md`.
- The OCR test images in `ml/ocr` and `e2e/fixtures` are drawn by our own script from short offer texts we wrote. They are not real offers and not AI-generated.
- Fonts: Source Sans 3 (Adobe) and Hind Siliguri (Indian Type Foundry), both under the SIL Open Font License, self-hosted woff2 files taken from Google Fonts and the Fontsource npm package.
- Open-source packages: `pg` (Postgres client) and `@electric-sql/pglite` (in-process Postgres for local runs and tests). Python: FastAPI, Uvicorn, SQLAlchemy, Alembic, pydantic-settings, psycopg, PyMySQL, and for tests and lint pytest, HTTPX and Ruff. OCR test: NumPy and Pillow. Browser tests: Playwright (a dev dependency of about 14 MB, not shipped to users).
- Data: licensed recruiting agency list from BMET's Overseas Employment Platform (oep.gov.bd), with the import date stored on every row.
- Embassy directory (`data/embassies.json`): the list of 80 Bangladesh missions is from the Ministry of Foreign Affairs (mofa.portal.gov.bd). Contacts come from each mission's page there, each mission's own website on the ministry portal (address, phone, emergency number, email and office hours, read on 15 December 2026, with the page's own last-updated date shown on each card), the Wage Earners' Welfare Board labour wing list (October 2025) and an older public list from about 2018, which the page marks so people call first. Each entry records its source and the file records the date it was checked. After changing the file, run `node scripts/prerender-embassies.js` so the page's plain HTML list matches it. Claude helped gather and type it up. The same file lists each country's own embassy, high commission, consulate or visa centre in Bangladesh (`inbd`, 52 offices): contacts come from each office's own website (read 15 December 2026) and the Economic Relations Division's list of heads of mission in Dhaka (erd.portal.gov.bd, April 2025), which the page marks so people call first; the Indian visa centres come from ivacbd.com. Countries with no embassy in Bangladesh show the covering embassy from Wikipedia's list of diplomatic missions in Bangladesh, marked as not confirmed. Country names in Bangla come from the browser's built-in `Intl.DisplayNames`. The helper chat reads country names from `data/countries.json`, made once with Node's `Intl.DisplayNames` (Unicode CLDR) with a few Bangla spellings adjusted and a hand-written list of common spellings people type, such as "india" or "dubai". The Probashi Bondhu call centre numbers are from a Daily Star report (September 2022).
- One-minute check (`/safe-check`, `js/p/safe-check.js`): looks up the licence through our API, compares the amount with `PS_COSTS`, scores the pasted offer with our own scam model in the browser and adds simple rules for how money is paid, a held passport, a missing receipt and visit visas. It gives one of four answers and never calls an agency a fraud. No outside model or API.
- Sharing into the app: `manifest.webmanifest` has a share target, so on Android a message shared to the installed app opens `/scan-offer` and is checked at once. `/check-agent?q=` and `/safe-check?rl=` open with the licence filled in.
- Country pages (`/embassy/<country>`): made by `scripts/country-pages.js` from `data/embassies.json`, `data/countries.json` and `data/cost-references.json`, with no new data. Their questions and answers are built from the same files.
- Common questions (`data/faq.json`): written by our team with Claude's help from the site's own guides and the official sources above, shown on each tool page and added as FAQ structured data by `scripts/seo.js`, which also writes the Learn page's guides into its plain HTML and rebuilds `sitemap.xml`. Run `npm run seo` after changing any of these files.
- Reference figures come from public news reports and official bodies listed on the About page. Reference cost caps are dated and must be confirmed with BMET.

## Still to come in the build phase

Cost Check on the API with the SDG 10.7.1 months-of-salary figure, measured Lighthouse numbers, and the final bug bash on a real phone.

## License

MIT. See `LICENSE`.
