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

Jira admins can open **Apps > Fleet Desk** to choose the rental connector (`Demo data` or `RentUrRide`, with `Demo data` as the default), enter the RentUrRide token, and set the Confluence policy page ID. The RentUrRide token is stored as a Forge secret (`kvs.setSecret`) and is never returned to the frontend. Saving a policy page ID verifies that the page exists in Confluence before storing settings in Forge app storage.

## RentUrRide connector

When configured with the `RentUrRide` connector and a valid token, Fleet Desk calls `GET https://renturride-backend.fly.dev/api/fleetdesk/bookings/{reference}` with the `X-FleetDesk-Token` header. It returns booking reference, status, vehicle details (plate, make, model, year), renter name, rental period, pickup location, amount, currency, payment status, and deposit held. Renter contact details (phone number, email, address) are never fetched.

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
