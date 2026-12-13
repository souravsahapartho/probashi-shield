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
- **Scan offer:** paste an offer message and get the warning signs with a risk score (three prepared sample offers in this round).
- **Step tracker:** a checklist for every step from registration to departure, each with a red flag to watch for.
- **Receipt book:** record every payment (bKash, Nagad, Rocket, bank or cash) with a receipt photo, then export a PDF or share it.
- **Report a scam:** describe what happened and attach proof for the admin review queue.
- **Learn:** short guides, a glossary and FAQ, with Bangla voice listen buttons for people who find reading hard.
- **Admin panel (demo):** review reports and manage agent entries.

## How it makes money

Free for workers. Verified agencies pay a monthly listing fee (it never changes their ranking), banks and mobile banking pay a referral fee for safe remittance accounts, microfinance institutions pay per approved low-interest loan, and NGOs or training centres pay for anonymous scam-trend reports. An agent can never buy the verified badge.

## Status: build phase

The Round 1 static prototype is being turned into a working product during the build window. What runs on the backend so far:

- **Database:** Postgres. Tables for licensed agencies, import runs, reference costs and scam reports (`db/schema.sql`).
- **BMET agency list:** an importer for the licensed recruiting agency list on BMET's Overseas Employment Platform (`scripts/import-bmet.js`). Every Check Agent result shows the source and the import date.
- **API:** `GET /api/agencies?q=` (licence number in any common form, including Bangla digits, or part of a name), `GET /api/costs` and `GET /api/health`.
- **Check Agent** now reads from the API instead of the sample list.
- **FastAPI backend** in `backend/` (from 13 December): SQLAlchemy models, Alembic migrations, the same agency search, cost and health endpoints, a CSV importer that records the source, file and read time of every import, and pytest tests. It runs on any database set in `DATABASE_URL` (Postgres, TiDB or MySQL, or SQLite locally) and is set up for Render in `render.yaml`. The site moves its API calls to this backend once it is deployed.
- **CI:** GitHub Actions lints and tests both backends on every pull request, and runs the migrations, the import and the API against a real TiDB server.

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

The free Render plan sleeps after a quiet spell, so the first call after a pause can take up to a minute. Open the health URL a few minutes before a demo.

## Pages

| Page | Purpose |
|---|---|
| `/` | Landing page |
| `/check-agent` | Check an agent by licence number |
| `/cost-check` | Compare an asked amount with the reference cost, plus loan cost calculator |
| `/scan-offer` | Offer scan (sample results) |
| `/tracker` | Migration step tracker |
| `/vault` | Receipt book |
| `/report` | Report a scam |
| `/agents` | Verified agent directory |
| `/learn` | Tutorials, glossary, FAQ with listen buttons |
| `/about` | Problem, business model, roadmap and sources |
| `/admin` | Admin panel (demo sign-in shown on the page) |

## Design notes

Plain HTML, CSS and JavaScript. Bangla by default with an English switch, larger-text mode, keyboard focus styles, responsive layouts from phone to desktop. Fonts: Source Sans 3, Source Serif 4, Noto Sans Bengali and Noto Serif Bengali from Google Fonts.

## AI tools and third-party sources used

- Claude (Anthropic) was used to help write the HTML, CSS and JavaScript of the Round 1 prototype, the fictional sample data in `js/data.js`, the Bangla and English page text, and the SVG logo and app icons.
- Claude (Anthropic) is also used during the build phase to help write the backend, database schema, migrations, importer, API, CI workflow, design tokens and tests.
- ElevenLabs (text to speech, Bangla voice) generated the audio clips in `/audio`, which play on the Learn and Scan pages, and the narration of our pitch video. Those clips are AI-generated audio.
- The browser's built-in speech synthesis is the fallback when a clip cannot play. It is a standard Web API, not a model we ship.
- No AI model, outside API or OCR library runs in this site yet. The camera only captures a photo that stays in the user's own browser.
- Fonts: Google Fonts (Source and Noto families).
- Open-source packages: `pg` (Postgres client) and `@electric-sql/pglite` (in-process Postgres for local runs and tests). Python: FastAPI, Uvicorn, SQLAlchemy, Alembic, pydantic-settings, psycopg, PyMySQL, and for tests and lint pytest, HTTPX and Ruff.
- Data: licensed recruiting agency list from BMET's Overseas Employment Platform (oep.gov.bd), with the import date stored on every row.
- Reference figures come from public news reports and official bodies listed on the About page. Reference cost caps are dated and must be confirmed with BMET.

## Still to come in the build phase

Cost Check on the API with the SDG 10.7.1 months-of-salary figure, our own offer-scoring model plus rule engine for Offer Scan, reports with an admin review queue, receipts and tracker saved to an account, and sign-in with OTP.

## License

MIT. See `LICENSE`.
