# arcade-kit: let a game opt out of the link's solo runs

From: `arcade-splash-duels`. For: the owner of `arcade-kit` (`store/linkEngine.ts`, `VersusLinkOpts`).

**What happens.** When my partner vanishes after I have finished my board, `keepScore()` submits that board as a free
run of `variantId`. In Splash Duels a live round is one splash (0 to 1,000 points) while a `gauntlet3` run is three
splashes (0 to 3,000). One splash is then stored as a whole gauntlet: it shows in "Last dips" and can be a first best.

**What I would like.**

```ts
export interface VersusLinkOpts {
  // ...
  /** false: a round that floats free leaves no run behind. Default true. */
  soloRuns?: boolean;
}
```

With `soloRuns: false`, `submitFree` does nothing and "Count mine as a solo dip" is not offered.

**Until then.** Splash Duels leaves the link before it goes on alone (`onContinueSolo` opens the bot series), so only the
finished-then-partner-vanished case leaves such a run. No points, knots or documents of the module are affected.
