# LiveLobby: let a game name its live mode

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

Nothing is worked around in the game: both words come from the kit.
