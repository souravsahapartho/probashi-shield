# Partner API

NGOs, helplines and other partners can read the same public facts that workers see in Probashi Shield. The API never returns personal data, report text, photos or agency phone numbers.

## Getting a key

1. Sign in with an NGO account and open `/ngo`.
2. Under "সহযোগী API কী" give the key a name and press "নতুন কী বানান".
3. Copy the key straight away. It is shown once and we only keep a hash of it.

You can hold up to 5 live keys. Revoking a key stops it at once.

## Calling the API

Send the key in the `X-API-Key` header. The base path is `/api/partner/v1` on the backend.

```bash
curl -H "X-API-Key: ps_xxxxxxxx_..." "https://<backend>/api/partner/v1/agencies?q=RL1857"
```

| Endpoint | What you get |
| --- | --- |
| `GET /agencies?q=` | Up to 10 agencies by RL number or name: `rlNo`, `name`, `licenceStatus`, `validUntil`, `validityLapsed`, `canUse`, `confirmedReports`, `documentsVerified`, `source` |
| `GET /costs` | Reference migration costs per country in BDT, with source and year |
| `GET /stats?months=1..24` | The same totals as the NGO dashboard. Any count from 1 to 4 comes back as `null` |

`q` must be 2 to 120 characters.

## Limits

Each key allows 60 calls a minute and 1,000 calls a day (Asia/Dhaka calendar day).

Every answer carries `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-Daily-Remaining`. Going over either limit returns `429` with a `Retry-After` header in seconds.

## Errors

| Status | `detail.code` | Meaning |
| --- | --- | --- |
| 401 | `key_required` | No `X-API-Key` header |
| 401 | `bad_key` | Unknown or revoked key |
| 422 | | A query value is missing or out of range |
| 429 | `rate_limited` | Minute or daily limit used up |

## What we promise

- Licence status and complaint counts come from the public BMET list and our own reviewed reports. We never label a named agency as a fraud.
- `documentsVerified` means our team checked the agency's papers. It can't be bought with a plan.
- The per-minute counter lives in each server process, so with several processes the real limit is a little looser. The daily counter is kept in the database.
