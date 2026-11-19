# FPV Workbench — Betaflight Config Vault module

The React app now implements a local personal inventory, Config Vault and channel allocator. This document describes the planned D1/API backend; OAuth and Worker handlers remain unimplemented. See README for the shipped browser-local behavior.

## Data model

`users → drones → snapshots`. Drone metadata is mutable. The local cabinet includes inventory/serial numbers, lifecycle status, eight component fields and append-only note history; migration `0002_inventory.sql` adds the matching planned D1 columns. Firmware version belongs to each snapshot; show the latest snapshot's version on the drone card rather than storing a second potentially stale version on the drone.

Snapshot CLI bytes, firmware metadata, creation date and notes are immutable. Only its display name may change. Deletion is explicit and permanent; ask for confirmation in the UI, including the snapshot count when deleting a drone. D1 trigger enforces immutability even outside the API.

Store uploaded bytes directly in `cli_content` (BLOB). Accept UTF-8 text only; reject invalid UTF-8 rather than silently replacing characters. Decode a separate copy for parsing. Export the stored bytes without line-ending conversion, trimming or normalization. Pasted text is stored exactly as submitted by the browser. Client/parser maximum: 512 KiB; enforce the same limit in the Worker before reading the entire body. A snapshot is not a flight-ready restore script for another firmware version.

## API contract — to implement with Hono

All `/api` endpoints except OAuth entry/callback require a session. Never accept `user_id` from request data. Resolve the user from the session, and constrain every drone/snapshot query to that owner. Return 404 for missing and other users' records alike. Use prepared statements.

| Method | Route | Behavior |
|---|---|---|
| GET | `/auth/github` | Generate one-use state, start GitHub OAuth |
| GET | `/auth/github/callback` | Validate state, exchange code on server, fetch GitHub numeric ID, create session |
| POST | `/auth/logout` | Invalidate session |
| GET | `/api/drones` | List owned models; cursor pagination |
| POST | `/api/drones` | Create `{name, frame, flight_controller, notes}`; 201 |
| PATCH | `/api/drones/:id` | Update allowed metadata only |
| DELETE | `/api/drones/:id` | Delete model and its snapshots; 204 |
| GET | `/api/drones/:id/snapshots` | Metadata only, newest first, cursor pagination |
| POST | `/api/drones/:id/snapshots` | Multipart `{name, notes, file}`; validate and parse file on server; 201 |
| GET | `/api/drones/:id/snapshots/:sid` | Snapshot metadata and decoded text for comparison |
| PATCH | `/api/drones/:id/snapshots/:sid` | Accept `{name}` only; reject other fields |
| DELETE | `/api/drones/:id/snapshots/:sid` | Delete snapshot; 204 |
| GET | `/api/drones/:id/snapshots/:sid/export` | Original bytes, attachment, `text/plain; charset=utf-8` |

Compare locally after fetching the two snapshots. No comparison write endpoint is necessary. Reject mismatched drone/snapshot IDs. Return a consistent `{error:{code,message}}` format: 400 invalid input, 401 no session, 404 inaccessible resource, 413 oversized input, 429 quota/rate limit. Names: 1–120 characters after trimming; notes: at most 8,000 characters. List page size at most 100, cursor is `(created_at,id)`.

OAuth secrets stay in Worker secrets. Use an opaque server session backed by D1 (add a `sessions` migration when implementing auth), with a hashed token, expiry and revocation; cookie `Secure`, `HttpOnly`, `SameSite=Lax`, path `/`. Validate Origin and a CSRF token on mutations. OAuth state must be random, expiring and single use. No GitHub access token is needed after identity lookup. Escape uploaded text in UI; never execute CLI commands.

History is subject to configurable per-user byte quotas and current Cloudflare plan limits, not literally unlimited. Enforce quotas atomically when inserting snapshots. No R2, KV or background jobs are needed initially.

## Comparison semantics

`src/cli.ts` compares explicit `set` assignments scoped by `master`, `profile N`, and `rateprofile N`, resources, feature toggles and indexed serial/aux/adjrange/rxfail/servo/vtx commands. Last assignment in a scope wins. `defaults` clears the preceding parsed state. Reordering independent settings does not create a change.

Unknown commands are preserved and listed with line numbers. This is a partial semantic parser, not a firmware emulator. It does not infer defaults, expand `feature -ALL`, interpret mixer scripts or migrate renamed parameters. For those commands show the raw Monaco side-by-side view and an explicit partial-analysis banner. A production parser should version its supported grammar and be tested against real exports for each supported firmware family.

Added/removed means present/absent in the exported text. In `diff all`, an absent parameter may mean its default is in use. Even on matching versions, board/build options may change defaults. Different or unknown versions and missing/different targets produce warnings. Raw comparison remains available, but do not label it an effective configuration or safe migration.

## UI implementation plan

React + TypeScript + Tailwind: model sidebar; model metadata header; snapshot history; two snapshot selectors; parameter search; change counts; semantic table and Monaco raw diff tabs. Upload and paste share the same creation flow. No demo data is saved into real accounts. Disable save on invalid input; show upload errors without discarding pasted text. Monaco stays read-only. Rename changes labels only; editing configuration creates a new snapshot.

Cloudflare Worker + Hono serves API and static assets. D1 migrations use `migrations/0001.sql`. Configure GitHub callback URLs separately for local and production deployments. Add Wrangler and GitHub Actions after choosing the Cloudflare account, domain and GitHub repository; use secrets, not committed credentials.

## Verification

Run parser tests with Node 22.18+ (native TypeScript stripping):

```sh
node --test tests/cli.test.ts
```

Schema can be applied with SQLite for local validation; deployment and D1 integration still require verification in Cloudflare. Official CLI and profile references:

- https://betaflight.com/docs/wiki/guides/current/Cli
- https://betaflight.com/docs/wiki/guides/current/Profiles

Local drone notes now use `noteCommits` (title, body, author, nullable imported date). Metadata updates preserve current history. See migration `0003_note_history.sql` for the planned backend table; the app still stores these records only in the browser.

Local flight tracking uses a per-drone `flights` array (id, calendar date, durationSeconds, notes, createdAt). Totals are computed from records. Backup validation and metadata updates preserve the journal. See `0004_drone_flights.sql` for the planned D1 representation.
