# Fleet Desk

Fleet Desk is an Atlassian Forge app with a Rovo agent for car rental operators using Jira Service Management (JSM).

## What it does

When a damage claim or charge dispute arrives as a JSM request, Fleet Desk gathers:
- Booking details from the configured rental connector (currently a Ghana demo connector with 6 bookings across 4 vehicles).
- Past JSM requests mentioning the same vehicle plate.
- Matching policy clauses from the operator's Confluence policy page.

It then saves a structured claim file as an internal (non-public) JSM comment, including a plain-English draft reply marked for staff to edit before sending. Staff make every decision; the agent never approves, refuses, refunds, or charges anything.

## Who it is for

Car rental operations staff who handle customer claims, damage reports, and billing disputes in Jira Service Management.

## Actions

| Action key | Verb | Purpose |
| --- | --- | --- |
| `get-claim-context` | `GET` | Reads the current JSM request, resolves the `BK-XXXX` booking reference, and fetches the booking from the connector. |
| `get-car-history` | `GET` | Looks up the booking plate and searches up to 10 other JSM requests mentioning that plate (excluding the current request). |
| `get-policy` | `GET` | Reads the configured Confluence policy page and returns up to 5 sections matching the `claimType`. |
| `save-claim-file` | `CREATE` | Re-fetches booking facts, car history, and policy clauses directly from the ports, formats the claim file, and posts it as an internal JSM comment. |

## Settings

Jira admins can open **Apps > Fleet Desk** to choose the rental connector (`Demo data` or `RentUrRide (not set up yet)`) and set the Confluence policy page ID. Saving verifies that the page exists in Confluence before storing it in Forge app storage.

## Issue panel

Every JSM request shows a **Fleet Desk** panel with the booking reference, vehicle, renter, rental period, amount, payment status, and deposit (tagged `demo data` when using the demo connector), plus an **Ask Fleet Desk** button that opens the Rovo agent with a prompt to build a claim file.

## How to run tests

```bash
npm install
npm test
npm run typecheck
```

## How to deploy

Claude or Cherish run `forge deploy` and `forge install` from this repo (Cursor does not run `forge` commands).

## License

MIT
