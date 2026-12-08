# Fleet Desk

License: MIT (see [LICENSE](LICENSE)). Built for Atlassian Codegeist 2026.

Fleet Desk is a Rovo agent and Forge app for car rental companies that handle damage claims and charge disputes in Jira Service Management (JSM). It pulls the booking from the rental system, finds earlier claims on the same car, reads the company's own policy from Confluence, and saves a claim file as an internal note with a draft reply. Staff make every decision.

## The problem

When a renter disputes a charge ("that scratch was already there"), an agent has to open the booking system, search old tickets for the same car, find the right paragraph in the policy, and then write a careful reply. Each claim means four tools and a lot of copying, and evidence that was never recorded is easy to miss.

Fleet Desk does the gathering in one step and writes it where staff already work: on the JSM request.

## Who it is for

Operations and support staff at car rental companies, from a small fleet in Accra to a multi-branch operator, who run customer claims through Jira Service Management.

## What it does

On a JSM request that mentions a booking reference (for example `BK-FF21`):

1. **Issue panel:** shows the booking at a glance: car, plate, renter, rental period, amount and payment status, deposit. Every fact is tagged with its source.
2. **Ask Fleet Desk:** opens the Fleet Desk Rovo agent, which runs four actions:

| Action | Verb | What it does |
| --- | --- | --- |
| `get-claim-context` | GET | Reads the request, finds the `BK-XXXX` reference, fetches the booking from the connector |
| `get-car-history` | GET | Searches up to 10 earlier requests that mention the same plate |
| `get-policy` | GET | Reads the policy page and returns the clauses for the claim type (damage, late-return, fuel, cleaning, charge-dispute, other) |
| `save-claim-file` | CREATE | Re-fetches everything, builds the claim file and posts it as an internal note, after the user confirms in Rovo |

The claim file lists booking facts, past claims on the car, the matching policy clauses, a **Missing items** list (for example "No deposit is recorded for booking BK-79B1") and a polite draft reply marked for staff to edit.

What it never does: approve, refuse, refund or charge. It never states a fact that did not come from an action, and it never posts anything public.

3. **MCP tools:** the same four actions are exposed through a `rovo:mcp` module, so Rovo agents and outside MCP clients can use them. See [Use Fleet Desk from an MCP client](#use-fleet-desk-from-an-mcp-client).

## Requirements

- Jira Service Management on Atlassian Cloud, with Confluence for the policy page.
- **Rovo agents must be available on the site.** The issue panel works without Rovo, but Ask Fleet Desk needs it. If the site has no **Ask Rovo** button in the top bar, Rovo agents are not available there yet. We saw this on a brand new trial site. A Forge developer site comes with Jira, Confluence, JSM and Rovo: `forge site provision`.

## Try it (judges)

1. **Install** Fleet Desk with the install link in the Devpost submission. Install it on Jira and Confluence.
2. **Settings:** go to Jira settings > Apps > Fleet Desk. Keep **Demo data** selected and click **Save**. No token is needed for demo data.
3. **Policy page (optional, recommended):** create a Confluence page from [docs/sample-policy.md](docs/sample-policy.md), copy the number from its URL into **Confluence policy page ID**, and save. Without it, the claim file lists the policy as missing.
4. **Create a request** in a JSM service space, for example:
   - Summary: `Bumper scratch after return BK-FF21`
   - Description: `Renter returned GR 4821-24 with a bumper scratch. Booking BK-FF21. Photos taken at return.`
5. **Open the request.** The Fleet Desk panel shows the BK-FF21 booking, tagged `demo data`.
6. **Click Ask Fleet Desk.** Rovo opens with "Build a claim file for this request". Approve **Save claim file** when Rovo asks.
7. **Check the Activity tab:** a new internal note from Fleet Desk with the claim file and draft reply.

For past claims to show, create a second request about the same plate (`GR 4821-24`) with booking `BK-A3C9` first.

Demo bookings:

| Reference | Plate | Renter |
| --- | --- | --- |
| BK-FF21 | GR 4821-24 | Kwame Mensah |
| BK-A3C9 | GR 4821-24 | Ama Boateng |
| BK-7D40 | GT 9104-23 | Kofi Asante |
| BK-B18E | GT 9104-23 | Efua Osei |
| BK-5E02 | GW 3318-24 | Yaw Owusu |
| BK-9C6A | GE 7742-22 | Abena Adjei |

## Use Fleet Desk from an MCP client

Tested with Claude Code on 2026-12-08.

1. **Turn on tools (site admin):** admin.atlassian.com > Apps > Sites > your site > Connected apps > Fleet Desk > View app details > Tools > **Enable tools**. Fleet Desk is installed once for Jira and once for Confluence; turn it on for both.
2. **Add the server** to your MCP client. For Claude Code:

   ```bash
   claude mcp add --transport http fleet-desk https://mcp.atlassian.com/forge/2b3236ad-e073-442f-bb2f-2b6be5a4a4f6
   ```

3. **Sign in:** run `/mcp` in Claude Code, pick `fleet-desk`, and approve access for your site with your Atlassian account.
4. **Ask:** `Use fleet-desk to get the claim context for CLM-1` (any request that mentions a demo booking). The client calls `get-claim-context` and gets back the request and the booking.

Tools run with the signed-in user's own Jira permissions.

Known limit: MCP calls currently read bookings with the **Demo data** connector, even when the Jira settings use RentUrRide. Use a request with a demo booking reference when trying it.

## Live connector: RentUrRide

Demo data is the default. Fleet Desk can also read real bookings from RentUrRide, a car rental platform in Ghana built by the same author. With the **RentUrRide** connector and a token, Fleet Desk calls:

```
GET https://renturride-backend.fly.dev/api/fleetdesk/bookings/{reference}
X-FleetDesk-Token: <token>
```

The endpoint only returns bookings for one configured rental company and never returns renter phone, email or address. The token is stored as a Forge secret and never sent back to the browser. Fields the rental system does not record (pickup location, deposit) show as "not recorded" instead of being guessed.

## Architecture

```
JSM request
  |
  +-- Issue panel (UI Kit) --> panel resolver --> connector --> booking
  |       |
  |       +-- Ask Fleet Desk --> Rovo chat
  |
Rovo agent "Fleet Desk"  (also exposed as MCP tools)
  |
  +-- get-claim-context --> Jira API + connector (demo data | RentUrRide API)
  +-- get-car-history   --> Jira search (plate phrase, up to 10)
  +-- get-policy        --> Confluence page --> clauses by heading
  +-- save-claim-file   --> internal JSM comment (wiki markup)
```

- `src/actions`: the four Rovo actions. Each validates its input and returns a specific error.
- `src/domain`: pure logic with no Forge calls: reference parsing, JQL, policy clause matching, claim file formatting, dates.
- `src/connector`: `demo` and `rentUrRide` connectors behind one interface.
- `src/platform.ts`: thin ports around Forge APIs (Jira, Confluence, storage, fetch), so the logic is tested without Forge.
- `src/frontend`: the issue panel and the admin settings page (UI Kit).

Forge permissions: `read:jira-work`, `read:servicedesk-request`, `write:servicedesk-request`, `read:page:confluence`, `storage:app`, and outbound fetch to `renturride-backend.fly.dev` only.

Because of that one outbound call, Fleet Desk is not eligible for the Runs on Atlassian program. With demo data selected, no data leaves Atlassian.

## Privacy

See [PRIVACY.md](PRIVACY.md).

## Development

Node 24 and the Forge CLI.

```bash
npm install
npm test
npm run typecheck
forge lint
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
```

Tests cover every action's success path and each error branch, the connectors, the claim file format and the settings page. Run `npm test` to see the current count.

Conventions: TypeScript strict, Conventional Commits (`type(scope): summary`), domain logic kept pure and tested.

## License

MIT
