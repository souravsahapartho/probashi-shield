# Probashi Shield (প্রবাসী শিল্ড)

A free, Bangla-first tool that helps aspiring migrant workers check a recruiting agent, the price and a job offer before paying, keeps a receipt book, and lets workers report scams.

Aethermind 2026 · Category: Fintech and Financial Inclusion · SDG Target 10.7 (safe, orderly and regular migration)

## Status: Round 1 static prototype

This repository currently holds only a static frontend mockup and documentation, as the Aethermind 2026 rulebook requires before 11 December 2026, 12:00 PM.

- No backend, no database, no API and no AI/ML code.
- All agents, users, reports and scores are fictional sample data in `js/data.js`.
- The scam scan page only shows three prepared sample analyses. Live scoring is a build-phase task.
- Entries you make (receipts, tracker, admin actions) are kept in your own browser through `localStorage` so the demo can be clicked through. This is not a database and is removed in the build phase.

## Pages

| Page | Purpose |
|---|---|
| `index.html` | Landing page |
| `check-agent.html` | Check an agent by licence number |
| `cost-check.html` | Compare an asked amount with the reference cost, plus loan cost calculator |
| `scan-offer.html` | Offer scan (sample results) |
| `tracker.html` | Migration step tracker |
| `vault.html` | Receipt book |
| `report.html` | Report a scam |
| `agents.html` | Verified agent directory |
| `learn.html` | Tutorials, glossary, FAQ with listen buttons |
| `about.html` | Problem, business model, roadmap and sources |
| `admin/index.html` | Admin panel (demo sign-in shown on the page) |

## Run locally

No build step. Open `index.html`, or serve the folder:

```
python3 -m http.server 8000
```

## Design notes

Plain HTML, CSS and JavaScript. Bangla by default with an English switch, larger-text mode, keyboard focus styles, responsive layouts from phone to desktop. Fonts: Noto Sans, Noto Serif and their Bengali versions from Google Fonts.

## AI tools and third-party sources used

- Claude (Anthropic) was used to help write the HTML, CSS and JavaScript of this prototype.
- Fonts: Google Fonts (Noto family).
- Reference figures come from public news reports and official bodies listed on the About page. Reference cost caps are dated and must be confirmed with BMET.

## Planned for the build phase (11-20 December 2026)

Backend and database, our own offer-scoring model plus rule engine, official licence data import, real sign-in with OTP.

## License

MIT. See `LICENSE`.
