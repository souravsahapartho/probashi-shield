<p align="center"><img src="logo.svg" width="96" alt="Probashi Shield logo"></p>

# Probashi Shield (প্রবাসী শিল্ড)

**Check the agent, the price and the job offer before you pay.** A free, Bangla-first web tool for aspiring migrant workers and their families, built by **Team Dhaal** for the **Aethermind 2026** National Innovation Challenge.

[Live prototype](https://probashi-shield-bd.vercel.app) · [Pitch video](https://youtu.be/VZ6ihBY2RNY) · [Pitch deck (PDF)](https://drive.google.com/file/d/1eg6NlrZyj8Bl8WZITvWKDtXvee4biLdd/view?usp=drivesdk)

| | |
|---|---|
| Team | Team Dhaal |
| Track | Microfinance and Financial Inclusion |
| UN SDG | Target 10.7, safe, orderly and regular migration |
| Round | Round 1 (static frontend prototype) |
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

## Status: Round 1 static prototype

This repository currently holds only a static frontend mockup and documentation, as the Aethermind 2026 rulebook requires before 11 December 2026, 12:00 PM.

- No backend, no database, no API and no AI/ML code.
- All agents, users, reports and scores are fictional sample data in `js/data.js`.
- The scam scan page only shows three prepared sample analyses. Live scoring is a build-phase task.
- Entries you make (receipts, tracker, admin actions) are kept in your own browser through `localStorage` so the demo can be clicked through. This is not a database and is removed in the build phase.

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

## Run locally

No build step. Open `/`, or serve the folder:

```
python3 -m http.server 8000
```

## Design notes

Plain HTML, CSS and JavaScript. Bangla by default with an English switch, larger-text mode, keyboard focus styles, responsive layouts from phone to desktop. Fonts: Source Sans 3, Source Serif 4, Noto Sans Bengali and Noto Serif Bengali from Google Fonts.

## AI tools and third-party sources used

- Claude (Anthropic) was used to help write the HTML, CSS and JavaScript of this prototype, the fictional sample data in `js/data.js`, the Bangla and English page text, and the SVG logo and app icons.
- ElevenLabs (text to speech, Bangla voice) generated the audio clips in `/audio`, which play on the Learn and Scan pages, and the narration of our pitch video. Those clips are AI-generated audio.
- The browser's built-in speech synthesis is the fallback when a clip cannot play. It is a standard Web API, not a model we ship.
- No AI model, outside API or OCR library runs in this site. The camera only captures a photo that stays in the user's own browser.
- Fonts: Google Fonts (Source and Noto families).
- Reference figures come from public news reports and official bodies listed on the About page. Reference cost caps are dated and must be confirmed with BMET.

## Planned for the build phase (11-20 December 2026)

Backend and database, our own offer-scoring model plus rule engine, official licence data import, real sign-in with OTP.

## License

MIT. See `LICENSE`.
