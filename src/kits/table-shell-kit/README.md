# Table Shell

Everything around the board, once, for every table game: the lobby, setting up a match, the play screen with its turn
bar, "show me what I missed", taking moves back, sending while offline, results, rules, Our Rules and comfort sheets, and
practice against the Tide. A game brings its rules, its content and a View; `TableGameScreen` does the rest.

- Import from `@/kits/table-shell-kit` only. Rules, sessions and hooks come from `@/kits/table-core-kit`.
- Spec: `docs/specs/table/table-shell-kit.md`. Requests to core: `docs/requests/table-shell-kit--core.md`.
- Bench: `/src/kits/table-shell-kit/dev/demo.html?game=pebbles|shells|duo` (signed in) or `?gallery=1` (every part, no match needed).
- Three complete small games to copy from: `bench/pebbles.tsx` (open, one tap), `bench/shells.tsx` (hidden hand, a move
  that reveals), `bench/duo.tsx` (both set up at once, multi-step turns).

## Quick start

```tsx
// src/features/<id>/App.tsx
import { TableGameScreen } from '@/kits/table-shell-kit';
import { def } from './def';
export default function App() {
  return <TableGameScreen def={def} />;
}
```

```tsx
// def.ts, shortened from bench/pebbles.tsx
export const def: TableGameDef<Pile, Take, Took, PileRules> = {
  game, ruleSpecs: SPECS, presets: PRESETS, rulesPages: PAGES, View,        // required
  headStarts: [{ id: 'smaller', label: 'a smaller pile', apply: (r) => ({ pile: Math.max(7, r.pile - 7) }) }],
  bot: { connect, levels: ['ripple', 'swell', 'surge'] },                   // leave out: no practice, no team games
  layout: { cellPx: 44 },
  scoreLines: (s) => [{ label: 'Pebbles taken', values: [s.taken[0], s.taken[1]] }],
  coach: (v) => (v.pile % (v.most + 1) === 0 ? 'Tricky pile. Take one and look innocent.' : null),
};
```

Title, icon, modes and "is this a hidden game" come from core's catalog by `game.id`. `title` is used only without an entry.

```tsx
// View.tsx
function View(p: ViewProps<Pile, Take, Took>) {
  usePlayEvents(p.playing, p.onPlayed, (events) => animate(events));       // a View that does not animate passes no third argument
  const marked = p.proposed?.take ?? p.ghost?.take ?? p.hint?.take ?? 0;
  return <Pebbles n={p.view.pile} lit={marked} onTake={(take) => p.propose({ take })} />;
}
```

## The View contract

1. Draw `view`. It is masked for `me`, always lies between two commits and is **not always the newest position**. Never
   read `session.view`.
2. `playing` is one commit to animate, starting from `view`. Call `onPlayed()` once when done and hold the last frame until
   `playing` changes; `usePlayEvents` does the calling, also when the animation throws or the View unmounts. A View that
   never answers is moved along after `1500 + 350 × events` ms (6 s at most).
3. `propose(m)` is the only way to make a move. The shell decides between playing at once and asking first, and shows
   Play, Undo and End turn. `{ direct: true }` is for a button whose label is the move (Roll, Draw, Pass). `policyFor(m)`
   tells what a plain tap would do.
4. Propose illegal attempts too: the shell shows `game.explainIllegal(...)`. `why(line)` says why not, `say(line)` is neutral.
5. Multi-step turns (`layout.multiStep`) keep their steps in the View and propose the whole turn on every change. When
   `proposed` goes from a move to `null`, clear them. With `multiStep` the shell does not check `legal` first.
   Proposing the same turn again only replaces the proposal. Where a second tap on the same thing means "yes", say so:
   `propose(m, { repeat: 'commit' })` plays it (not when the move reveals something or Comfort says "always ask").
6. A move for which `game.reveals` is true is not shown until the server has it: `view` stands still and `playing` is null
   while `session.busy`. Draw the wait as a wait, never as a value.
   A forced move the table played for me comes right after my partner's move, as a commit of its own in `playing`, and the
   shell says "Only one move there, so the table played it for you."
7. Do not draw names, scores, whose go it is, or Play/Undo buttons. Do not assume `me` is seat 0.
8. Fit the box: size boards with `min(100%, var(--table-view-h))`. At 360 × 640 with chips and buttons the box is 436 px high.

`hint` is the Tide's suggestion in practice; draw it as a mark. `lastEvents` are the events of the last commit shown.

## Components

Sheets take `open` and `onClose`; without `open` they render their content in place.

```ts
TableGameScreen({ def })
TableLobby({ def, onOpenMatch?(matchId), onNew?(), tideOut?, rulesOpen? })           // matchId 'practice' is the practice game
NewMatchSheet({ def, onCreate(options), open?, onClose?, initial?: Partial<TableLink>, busy?, error?, tideOut? })
TableShell({ session, title, chips?, menu?, footer?, children, banner?, caption?, onBack?,
             extraChips?, minViewPx?, log?, floating?, hideCaption?, onViewTap?, viewBusy? })
TurnBar({ session, scores?, primary?, secondary?, status?, undoChip?, primaryLoading?, primaryNote?, onReplay?, leftHanded?,
          toMove?, steady?, intro? })
CatchUp({ events, lines, note?, speed, onDone, children(playing, onPlayed), steps?, onStep?, by?, earlier? })
MoveLog({ session, describe, open?, onClose? })
RulesSheet({ pages, honourLine?, tideLine?, open?, onClose?, title?, onOurRules? })
OurRulesSheet({ specs, presets, value, onChange(rules, name?), open?, onClose?, name?, mode?: 'save' | 'pick' | 'view', partnerName?,
                savedLine?, children? /* view mode: what else was agreed */ })
ComfortSheet({ open?, onClose?, looks?, cards?, extra? })
ResultCard({ session, lines?, luck?, feats?, onRematch?(matchId), onLobby?, children?, record?, celebrate?, onDismiss?,
             onNew?, hideWhoStarts?, gameTitle? })
FairShakeCard({ fair, children? })
Curtain({ toName, onReady, look? })
ScoreSheet({ columns, rows, totals?, onPick?(rowIndex), pickColumn?, picked? })
RaceTrack({ target, scores, marks?, names?, previous? })
SeriesChip({ seriesId? })   StakeChip({ text? })   TideMark({ size?, thinking?, level? })
HeadStartOffer({ def, onAccept(headStart), value?, onClear? })
TableShellGallery                                                                   // lazy; the kit's own bench page
```

`ResultCard` rises over the board inside a `TableShell` and is drawn in place anywhere else. Its buttons stay put while the
rest scrolls, so Rematch is on screen on the smallest phone. I am always on the left: faces, score sheet and luck report.

The `chips` of a `TableShell` are plain labels in a row of 24 px, too low to be tapped: two of them, then "+3". The whole
list, the stake and the Head Start are under **Rules and stake** in the game menu. `StakeChip` is a real 44 px button for
use anywhere else.

## Hooks and helpers

```ts
useTablePlay(def, session, { bot? }): TablePlay     // viewProps, phase, status, primary, secondary, undoChip, catchUp, caption, askHint,
                                                    // hold, logLines + postcard, putAwayPostcard, draftNote, scores, fades, sawFinal, settled
usePlayEvents(playing, onPlayed, run?)
useTableRoute(): { link, go(next, { replace? }?), back() }

parseTableRoute(path, search): TableLink            buildTableLink(link): string     // '/?m=abc', '/?new=1&mode=team&preset=quick'
offeredModes(coreModes, hasBot, paired)             moveKey(game, move)              sanitizeStake(raw)
dwellMs(totalSteps, speed, reducedMotion)           planCatchUp(turns)               unseenRecords(all, me, run)
resultHeadline(input): { headline, sub, short, tone }   nextStarter(record)          recordLine(headToHead, namesById)
rulesBlocks(body)                                   trackLayout(target, scores, marks, widthPx)          SHELL_MODES
```

A layout of its own (the same parts, different order):

```tsx
const session = useTableSession(def.game, matchId, options);                 // options memoized, and always with def.feats
const play = useTablePlay(def, session);
return (
  <TableShell session={session} title="Pebbles" caption={play.caption?.text} log={play.logLines}
    footer={<TurnBar session={session} status={play.status} scores={play.scores} steady primary={play.primary ?? undefined}
      primaryNote={play.primary?.note} secondary={play.secondary ?? undefined} undoChip={play.undoChip} />}>
    <def.View {...play.viewProps} />
    {play.settled && <ResultCard session={session} celebrate={play.sawFinal} />}
  </TableShell>
);
```

## Links

`/f/<id>` plus `?m=<matchId>` (or `practice`), `?new=1` with `mode`, `preset` (an id or `ours`), `stake`, `series` and up to
four `tag=key:value`, and `?rules=1`. Unknown values are ignored. Build them with `buildTableLink`.
A `?new=1` link opens the sheet over the lobby and then leaves the address, so Back from the new match leads to the lobby and
never to the sheet again.

`useTableRoute` notes on the history entry itself (`history.state.tableUnder`) which of the kit's screens lies below it.
Back, "Back to the games" and the Back Shelf step down to that lobby; a match that anything else opened (inbox, toast, hub,
a cold link) has no such note and is replaced by the lobby instead.

## Data

One private setting, `useMySetting('table-shell-kit.last')`: `{ [gameId]: { mode?, level? } }`, the last choice per game.
Matches, results, Our Rules and comfort belong to core; the shell writes no documents, sends no notifications and pays nothing.

## Do and don't

- Do keep `def` a module constant. New `game`, `bot` or `feats` objects on every render re-open the session each time.
- Do write `rulesPages` as 3 to 6 short pages: title up to 32 characters, body up to 320; `**bold**`, `• ` bullets, blank lines.
- Do set `layout.cellPx` to the smallest tap target; below core's limit a live tap is previewed instead of played.
- Don't put a hidden value into an event outside `secret`, or into `describe`: both phones show and announce those lines.
- Don't play landing sounds on top of the shell's; set `layout.ownSounds` if the View has its own.

## Differences from the spec

- The turn bar keeps the height of its button row during a match even when the row is empty (`steady`), so the board never
  moves when a button appears. `TurnBar` on its own collapses, as specified.
- Extra optional props and fields, all listed above; `MenuItem.hint` and `ResultCopyInput.botLevel`.
- Lobby rows have no "new" mark and the reward line has no amounts: core has said no to both (`docs/requests/table-core-kit--answers.md`).
- The stake in the chip row is a label, not a button (4.5): 44 px do not fit into a row of 24. It opens from the menu.
- "Back to the games" and "Look at the board" on the result card are quiet buttons under Rematch, and "Change level" stands
  beside "Play again", so that all of them fit without scrolling.
- When the history takes too long, the postcard still comes and Replay appears as soon as the moves are there.
- The bot's worker starts with practice, and otherwise with the first question for the Tide: a match between two people
  never starts one.
- The partner who says "Sure" to a take-back reads "Robin has that one back."; the spec has words for the asker only.
- The crash notice says "Nothing's gone." because the copy rules ban the other word.
- One-phone play has its route and curtain, and stays closed until core's `TABLE_CAPS.tabletop` and `SHELL_MODES` both allow it.
- Later items of the spec (11.6) are not built: reactions during Catch-up, the illustrated Fair Shake, the series picker, the
  Head Start as a request, stationery, the replay of finished matches.

## Tests

`node scripts/check.mjs table-shell-kit` (rules, queue, copy, and the whole screen against a fake session) and
`node scripts/play.mjs table-shell-kit` (two phones, `e2e.play.mjs`).
