# Fleet Desk privacy

Fleet Desk is an Atlassian Forge app for car rental staff using Jira Service Management. It runs on Atlassian infrastructure. Contact: cnbseinty@gmail.com.

## What it reads

- The current Jira Service Management request (summary, description, and related fields needed to find a booking reference).
- Up to 10 earlier JSM requests that mention the same vehicle plate.
- Booking details from the configured connector: either built-in demo data, or RentUrRide (`GET …/api/fleetdesk/bookings/{reference}`). That response can include renter name, vehicle, dates, location, amount, and payment/deposit status. Phone, email, and address are not requested.
- The operator’s chosen Confluence policy page (title and body), used only to match claim-related clauses.

The Fleet Desk agent runs in Rovo (Atlassian’s AI). When staff ask it to build a claim file, Rovo reads the request and the action results above so it can draft the claim file and reply.

## What it writes

- An internal (non-public) comment on the JSM request: a structured claim file and a draft reply for staff to edit. Staff decide every outcome; the app does not approve, refuse, refund, or charge.

## What it stores

- Admin settings in Forge app storage (connector choice, Confluence page ID).
- The RentUrRide API token as a Forge secret (`kvs.setSecret`). It is never returned to the frontend.

## What it does not do

- It does not send Jira, Confluence, or booking data to any other third-party service.
- It does not sell or share personal data.
- Booking and claim text stay in your Atlassian site (and, when the RentUrRide connector is on, in that connector’s own backend under your control).

## Personal data

When the RentUrRide connector is used, renter name and related booking fields may appear in the issue panel and in the internal claim comment. Demo data uses fictional bookings only.

## Removing your data

Uninstalling Fleet Desk deletes its Forge app settings and the stored RentUrRide token. Claim notes already posted as internal Jira comments stay on the request until staff delete them.
