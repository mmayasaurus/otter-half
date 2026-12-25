# Otter Half

A cozy, private phone web app for two. Sea otters hold hands while they sleep so they don't drift apart —
this is a little world built on that idea.

- **The Cove** — a self-care companion world: each partner has an otter, and they share a home.
- **Together** — messages, shared lists, calendar and countdowns, daily questions, notes, memories.
- **Play** — a big arcade of original games for two: word, puzzle, arcade, tabletop and party games.
- **Adventure** — one long-running co-op role-playing campaign.

Installable PWA, built for two people who are sometimes side by side and often asynchronous. No ads, no
accounts, no email: a couple pairs their phones with an invite code and the space is theirs alone.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4, hosted on Netlify. One generic Cloudflare Worker (Hono) with D1
and a Durable Object per couple for realtime sync — features are pure client modules on a small synced-document
SDK, so there is no per-feature backend code.

## Repository map

| Path | What |
| --- | --- |
| `docs/BRIEF.md` | Product brief and design laws |
| `docs/PLATFORM.md` | Engineering contract: architecture, module contract, core APIs |
| `docs/api/` | Reference for each core area |
| `docs/specs/` | Build-ready specs for every module |
| `src/core/` | Platform: SDK, design system, game kit, services, match and live kits, app shell |
| `src/kits/` | Shared domain kits |
| `src/features/` | One folder per feature, auto-discovered and lazy-loaded at `/f/<id>` |
| `worker/` | Cloudflare Worker and Durable Object |

## Develop

```bash
npm install && (cd worker && npm install)
bash scripts/dev-up.sh          # Vite on :5173, local Worker on :8787
node scripts/check.mjs <module> # scoped type-check and unit tests
node scripts/play.mjs <module>  # two-phone browser scenario
```
