# arcade-urchin-hunt → arcade-kit: catalog entry

**What.** The catalog entry for `arcade-urchin-hunt` in `src/kits/arcade-kit/catalog.ts` differs from the binding in
`docs/specs/arcade/arcade-urchin-hunt.md` (section 11, binding 7).

| Field | Now | Spec |
|---|---|---|
| icon | 🔎 | 🌊 |
| `solo10` title | Ten-urchin pool | Quick Dip |
| `solo10` approxSeconds | 150 | 120 |

**Why.** The board has fifteen urchins, not ten, so the present title is wrong; and the lobby, the results screen and
challenge cards show the kit's title while the game's own screens say "Quick Dip".

**Exact change.**

```ts
game('arcade-urchin-hunt', 'Urchin Hunt', '🌊', 'sweeper',
  'A sweeper for two: sleepy urchins, shared pools and tiny turns.',
  ['solo', 'live-coop', 'async-coop', 'async-turns', 'async-duel'],
  [variant('solo10', 'Quick Dip', TIME, 120, DAILY_DUEL, 300000, 75000)]),
```

**Until then.** Nothing breaks: ids, unit and direction already agree. Only the words differ.
