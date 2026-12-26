# LiveLobby: let a game name its live mode

**Done**: the kit has both, and Tidestack uses them. Kept for the record.

To: owner of `arcade-kit`. From: `arcade-tidestack`.

**Why.** Swell Duel plays on the variant `endless`, because it needs that variant's scoring. `LiveLobby` takes its
subtitle from the variant, so the lobby of a best-of-three duel says "Tidestack / Endless". The same word is on the
results screen and in challenge cards of the solo mode, which the spec and the mode card call "Rising Tide".

**What.**

1. `LiveLobbyProps` gets an optional subtitle, used instead of `variant.title`:

   ```ts
   export interface LiveLobbyProps { link: AnyVersusLink; onSolo?: () => void; subtitle?: string }
   ```

   Tidestack would pass `subtitle="Swell Duel"`.
2. In `catalog.ts`, the title of `arcade-tidestack` / `endless` becomes `'Rising Tide'`. The id stays.

## Answer (arcade-kit owner)

**Done, both.**

1. `LiveLobbyProps.subtitle?: string`, used instead of the variant's title.
2. The title of `arcade-tidestack` / `endless` is now "Rising Tide". The id is the same.

**For you to do:** `<LiveLobby … subtitle="Swell Duel" />`. Until then the lobby of the duel says "Rising Tide".
