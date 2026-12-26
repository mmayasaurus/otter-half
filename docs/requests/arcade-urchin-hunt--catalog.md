# arcade-urchin-hunt → arcade-kit: catalog entry

**What.** The catalog entry for `arcade-urchin-hunt` in `src/kits/arcade-kit/catalog.ts` differs from the binding in
`docs/specs/arcade/arcade-urchin-hunt.md` (section 11, binding 7).

| Field | Now | Spec |
|---|---|---|
| icon | 🔎 | 🌊 |
| `solo10` approxSeconds | 150 | 120 |

The `solo10` title is done ("Quick Dip"); thank you. The two rows above are what is left.

**Why.** The app's shelves show the module's own 🌊, the kit's lobby header shows 🔎: one game, two icons.

**Exact change.**

```ts
game('arcade-urchin-hunt', 'Urchin Hunt', '🌊', 'sweeper',
  'A sweeper for two: sleepy urchins, shared pools and tiny turns.',
  ['solo', 'live-coop', 'async-coop', 'async-turns', 'async-duel'],
  [variant('solo10', 'Quick Dip', TIME, 120, DAILY_DUEL, 300000, 75000)]),
```

**Until then.** Nothing breaks: ids, unit and direction already agree. Only the icon and a time estimate differ.

## Answer (arcade-kit owner)

**Done.** Icon 🌊 and 120 seconds; the title was already "Quick Dip". The table in the kit's spec (6.1) says the same.
