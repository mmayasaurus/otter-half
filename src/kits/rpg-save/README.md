# rpg-save: Campaign Save

The Adventure's shared documents and every rule about writing them: one campaign for two people, Tenders, items, Steps,
expeditions, runs, sealed answers, the battle driver, two-key crafts, timers, the Lodge, the Yarn and the once-only ledger.
Spec: `docs/specs/rpg/rpg-save.md`. Demo of the gate: `/src/kits/rpg-save/dev/demo.html?state=ready|none|loading|update`.
Two-phone bench: `/src/kits/rpg-save/dev/live.html`.

Import only from `@/kits/rpg-save`, and in tests from `@/kits/rpg-save/testing`.

## Rules for feature authors

- **Do** wrap your whole app in `RpgGate`. It sets presence, runs the background sync and shows the update screen.
- **Do** change shared state only through `rpg.*`. Every call resolves, or rejects with an `RpgError` whose `reason` is stable;
  `rpgErrorLine(reason)` is ready to show. "Not now" (`blocked`, `false`, `null`, `'short'`) is a value, not an error.
- **Do** give keyed calls (`grant`, `exchange`, `buy`, `pledge`, `contribute`, `spendMaterials`) a key that names the cause, such
  as `cache.{runId}`. Asking again with the same key changes nothing and returns the first answer. Keys: letters, digits,
  `.`, `_`, `-`; short enough that key plus this kit's prefix stays within 64 characters.
- **Do** call `ackPlayed` only after the playback ended.
- **Do not** write to `rpg-save.*` collections, or read `rpg-save.seals`: a courtesy seal is honored by this kit, the data is
  in the cache.
- **Do not** store run or node state of your own. Scene progress goes through `patchRun`.
- **Do not** say how long somebody has been away. No hook tells you.
- **Do not** use this kit's hooks outside `RpgGate`.
- **Do** expect a fork to open by itself: when both partners tap at once, the gate opens the way as soon as both picks are in.

## Examples

These are the functions of `dev/examples.tsx`; a test keeps the two identical and runs them.

```tsx
export function App({ children }: { children: ReactNode }): ReactNode {
  return <RpgGate whenNone={<Button onClick={() => go(rpgLinks.hub())}>To the harbor</Button>}>{children}</RpgGate>;
}
```

```tsx
export async function openWay(expeditionId: string, nodeId: string): Promise<string> {
  const r = await rpg.openNode(expeditionId, nodeId);
  if (!('blocked' in r)) return r.runId; // r.nodeId may differ from the tapped one: the fork went the other way
  if (r.blocked === 'waiting') return r.runId; // a Together moment: it may be entered, not started
  return r.blocked; // 'steps' or 'vote': say so, nothing is wrong
}
```

```tsx
export async function finishScene(runId: string, bundle: Bundle, took: MemberId[]): Promise<string> {
  try {
    const receipt = await rpg.finishRun(runId, { result: 'cleared', bundle, took });
    await rpgMoments.nodeDone(runId, 'rpg-story');
    if (receipt.joint) await rpgMoments.jointAct(`run.${runId}`, 'rpg-story');
    return `${receipt.xp} XP`;
  } catch (err) {
    if (err instanceof RpgError) return rpgErrorLine(err.reason);
    throw err;
  }
}
```

```tsx
export function Vote({ runId, beat, options }: { runId: string; beat: Id; options: Id[] }): ReactNode {
  const vote = useSealedPair<{ option: Id }>(sealCtx('vote', runId, beat), { runId });
  if (vote.bothLocked) return <p>{`${vote.mine?.payload.option} and ${vote.theirs?.option}`}</p>;
  return options.map((option) => (
    <Button key={option} disabled={vote.mine?.locked} onClick={() => void vote.lock({ option })}>{option}</Button>
  ));
}
```

```tsx
export function Fight({ runId, actions }: { runId: string; actions: Action[] }): ReactNode {
  const d = useBattleDriver(runId);
  const { partnerHere } = useParty();
  const over = d.run?.battle?.state.outcome;
  // animate d.eventsToPlay here; once the playback has ENDED: d.ackPlayed(d.run.battle.round)
  if (over) return <Button onClick={() => void rpg.finishRun(runId, { result: over, bundle: {} })}>Coil the line</Button>;
  return (
    <>
      <Button disabled={d.plan.mine?.locked} onClick={() => void d.plan.lock({ actions: actions.slice(0, d.maxActions) })}>Seal</Button>
      {!partnerHere && d.canFray && <Button onClick={() => void d.continueWithFray()}>Fray holds the other end</Button>}
    </>
  );
}
```

## API

Exact types: `types.ts`. "me" is the signed-in member.

### Gate and hooks (live, from the local cache, empty until the campaign is ready)

| Export | Returns |
| --- | --- |
| `RpgGate { children, whenNone? }` | loading, update, `whenNone` (no campaign yet) or `children` |
| `useCampaign()` | `{ campaign, status: 'loading' \| 'none' \| 'ready' \| 'needs-update' }` |
| `useRpgSettings()` | pace, tuning, open table and don't-wait, as they are really in effect (consent included) |
| `useParty()` | `{ level, xp, seat, me?, partner?, fray, stats(id), snapshot(expeditionId?), partnerHere, partnerAshore, waitsForPartner }` |
| `useItems({ ownerId?, slot? }?)` · `useEquipped(id)` · `useMaterials(id?)` · `useOrders(id?)` | items newest first; what is worn; counts, never negative; Standing Orders |
| `useSteps()` | `{ banked, cap, freeNow, nextDay, offPathToday }` |
| `useExpedition(id?)` · `useReachable(id?)` | the active map; `{ nodes, myVote?, partnerVoted, resolvesAt?, openRunId }` |
| `useRun(id)` · `useOpenRuns()` · `useTogetherGate(id)` · `useReceipt(key)` · `useReceipts({ kinds, since?, by? })` | run; every open run, newest first; `open`, `ready`, `waiting`, `released`; ledger (a `break` row has its `item`) |
| `useWaitingOnMe()` | `{ runId, ctx }[]`: open runs where my partner's own half is locked and mine is missing, for the current round of a fight |
| `useStations()` · `usePlaques(id?)` · `useTimers(kind?)` · `useFlags(chapterId)` · `useQuest(id)` · `useQuests()` | the Lodge, timers, story state |
| `useYarn({ chapterId?, limit?, since? }?)` · `useCodex(kind)` · `useCounters()` · `useAssists(id?)` | newest first (50); first finds; shared counts; Banked Assists |
| `useSealedPair<T>(ctx, { open?, strict?, epoch?, runId? }?)` | `{ status, mine?, theirs?, theirsLocked, theirsByFray, bothLocked, canUnlock, draft, lock, unlock }` |
| `useBattleDriver(runId)` | `status: 'failed'` means the fight cannot go on in this build: offer the way back. `{ run, status, tempo, maxActions, plan, canFray, continueWithFray, frayMode, setFrayMode, bankAssist, unbankAssist, partnerAssists, eventsToPlay, playingFrom, missedExchanges, ackPlayed, waitingOffline }` |

`strict` seals are enforced by the server; the others are a courtesy between two people who trust each other.

### `rpg` (transactions)

| Group | Calls |
| --- | --- |
| Campaign | `createCampaign()` `createHero(build)` `updateHero(patch)` `setOrders(o)` `setSettings(p)` `pickKnack(level, id, { swayTo? }?)` `passSway(to)` `tieLine(chapterId)` `nameStar(chapterId, name)` |
| Expeditions | `startExpedition({ chapterId, index, kind }): id` `voteRoute(id, fromNodeId, nodeId)` `openNode(id, nodeId)` `patchExpedition(id, fn)` `pack(id, counts): boolean` `leaveExpedition(id)` (Far Lines only) |
| Runs | `openRun({ kind, defId, origin, returnTo, together?, key? }): runId` `patchRun(id, fn)` `finishRun(id, { result, bundle, took?, yarn?, expedition? }): GrantReceipt` |
| Grants | `grant(bundle, key, { to?, yarn? }?)` `spendMaterials(cost, key): boolean` `exchange({ key, cost, bundle, to? }): GrantReceipt \| null` `buy({ key, shells, bundle, moduleId, itemRef }): GrantReceipt \| 'short' \| 'offline'` |
| Gear | `equip(slot, uid \| null)` `gift(uid, note?)` `breakDown(uid): Bundle` `upgrade(uid): boolean` (to +3) `pledge(…): id` `addHalf(id): GrantReceipt \| null` `cancelPledge(id)` |
| Time and place | `startTimer(t): id` `sendOff(id)` `claimTimer(id): Bundle \| null` `contribute(stationId, { shells?, mats? }, key): { leveledTo? }` |
| Story | `setFlag(chapterId, flag, n?)` `bumpFlag(chapterId, flag, by?)` `questStep(questId, stepId, { by?, done? }?)` `say(entry)` `discover(kind, id, by?): { first }` |

A run with `result: 'regroup'` or `'withdrew'` does not move the party on, and a node that was paid for stays paid. For a fight
the stored outcome counts, not the `result` you pass.

**What finishing a stop settles.** In the same batch, a run of an expedition that advanced uses up the buffs it leaned on: those with
`charges: 1` and scope `untangling` after a fight, or `check` after a scene or tie-up whose `yarn` carries a `band`. Do not take them off again.
The line of a regroup keeps `rounds` and `closest` only. A trader or cache leaves `run.trader` / `run.cache` (`YARN_COUNTED`): they are there to
be counted, a book may leave them out, and they are swept after 30 days.

**Packing.** `pack(expeditionId, counts)` moves my materials into the supplies in one write, once per member and expedition (receipt
`pack.{expeditionId}.{member}`): a repeat is `true` and moves nothing, `false` means I cannot afford it. Empty counts write nothing. A trip that is
over is `stale`; more than the supplies hold (12 kinds) is `invalid`. How many of a kind may come along is your rule.

**The second half of a stop.** `openRun({ …, origin: { expeditionId, nodeId, then: true } })` opens a follow-up at a stop they have passed. It pays
full XP, is no side run, costs no Step and never moves the party. Asked again while it is open, it returns the same run. A fight in it starts with
the expedition's Tether and buffs, and `finishRun` brings Tether, supplies and buffs back while they still stand at that stop with nothing else open.

**Forks.** `openNode` leaves my pick there (`'vote'` and `'steps'` included) and may be tapped again with another way until the fork
opens; `voteRoute` leaves a pick without asking to set off, for this fork or one further on. While a gate is mounted, a pick that was
*tapped* goes on by itself once the partner's is in; two picks that were only left there wait for a tap. After a regroup the picks of
that fork are gone, and tapping the stop you tried opens it again: no vote, no Step, `decidedBy: 'solo'`, whose turn it is unchanged.

**Fray.** Where Fray holds the other end (nobody there yet, or `setFrayMode(true)`), a sealed plan is played without another call. Offline,
`plan.lock` resolves, `waitingOffline` turns true, and the round is played when the signal is back.

### The rest

- `rpgMoments`: `nodeDone`, `dayDone`, `jointAct`, `firstTry`, `milestone`, `waiting`, `resolved`, `tell`, `post`, `bump`, `spendShells`.
- `rpgLinks`: `hub hero expedition run gear lodge slate yarn fishing galley`, and `parse(path)`. Every link is a full app path: `go(link)` from
  `@/core/nav` opens it.
- `rpgMoments.resolved(tag)` takes the notice away on **both** phones. Runs, forks, crafts and played rounds do it themselves; an
  invitation to a Together moment also goes when the partner enters it. `spendShells` rejects with `needs-update` like every write.
- `onRpgMoment(cb)`: `level-up`, `drops`, `line-tied`, `partner-arrived`, `round-resolved`. The first three come once per phone: on the
  one that finished the run, and on the partner's if that run is on their screen or they asked to finish it within a minute.
- `sealCtx(kind, ...parts)`, `isTogether(node)`, `togetherGate(run, facts)`, `migrate(collection, doc)`, `YARN_KINDS`, `YARN_COUNTED`, `DEFAULT_ORDERS`,
  the constants of `constants.ts`, and all document types.

### `@/kits/rpg-save/testing`

`createFakeServer()` (revisions, conflicts, all-or-nothing batches, an outbox, a clock), `seedCampaign(server, { level?, heroes?,
expedition?, content? })` for two phones `{ a, b }`, `makeKit(client)`, `fakePort`, `testContent()`, `itemSeed(baseId)`,
`heroBuild(name, calling)`, `settle()`, and `swapKit(kit)`, which runs the hooks and `RpgGate` on a test kit and returns the way back. A kit's `port.of('notice')` lists what the platform was asked for.

## Data

Eighteen collections `rpg-save.<name>`; every document has `v`. Shapes in `types.ts`, checks in `guards.ts`, caps in `DOC_CAP`.

| Collection | Id | Holds |
| --- | --- | --- |
| `campaign` | `main` | seats, chapter, party XP, Knacks, Sway, settings, tied lines, stars |
| `heroes` `orders` `assists` `steps` | member | one each per partner |
| `items` · `mats` | uid · `{member}.{material}` | gear · counters |
| `expeditions` · `runs` | id | map, position, supplies · one stop, with its battle or scene |
| `seals` | `{ctx}.{member}` | one answer, swept with its run |
| `flags` `quests` `stations` `plaques` `timers` | own id | story and Lodge state |
| `yarn` · `codex` | id · `{kind}.{id}` | what happened · first finds and counters (`stat.*`) |
| `receipts` | key | the ledger that makes everything happen once |

Changing a shape: an optional field needs nothing. A changed meaning needs a hop in `migrations.ts`, a bump in `DOC_V`, a new
`fixtures/v{n}` folder and, if older builds would misread it, a higher `minClientV`. Never edit `fixtures/v1`.

## Differences from the spec

1. **Expedition cap is 3 KB, not 2.** A real story map alone takes up to 2,045 bytes.
2. **The sweep also deletes** receipts of broken-down items, and of joint acts both partners have claimed, after 30 days. Without
   it a simulated year took about 1 MB. Nothing can be paid twice: the item is gone, and the economy keeps its own record of each
   pair. The cost: a trader who sells broken-down items back from `break.{uid}` finds only those of the last 30 days. All
   grant-like receipts are compacted, not only `run` and `grant`.
3. The campaign, party XP included, is written as one guarded document instead of with `inc`, so a level is reached exactly once.
   A level also writes its own `level.up` line to the Yarn.
4. A sealed draft replaces the stored one instead of merging into it.
5. Refusals the spec leaves open: locking a different answer after both are sealed, a different Knack at a level already used, and
   tying a chapter that is not the current one are `stale`; `openRun` with an expedition as origin is `invalid` without `then: true`, and so is
   breaking down an item that yields nothing (Storied, `keep`, Twin halves).
6. A pledge can raise an item: `payload: { what: 'upgrade', uid, toPlus }`. The spec keeps this for later.
7. "Refresh" (`refresh.ts`) fetches the new version, lets it take over and reloads, after 4 seconds at the latest, because the shell
   exports no call for it.
8. `items` may hold 1 KB, not 300 bytes: a gift note of 140 characters did not fit. A longest note is in the size test.
9. The port also has `partnerAshore()`, `mutual(id)` and `useToday()`; `recordPlay` takes a `key`.
10. Tests sit beside the code, and `fixtures/v1` was written by the real transactions and then completed by hand. In
    `yearOfPlay` one fight in eight is played out; the others are settled with the last one's state, written straight to the fake server.
11. With no Step left at a fork the pick is still written (4.6 rule 1, and what `rpg-expedition` 4.5 expects); 4.5 and checklist item 11 say
    "nothing is written". No Step, run or expedition is. A route seal's payload is `{ nodeId, go? }`; `go` marks a tapped one.
12. Notices are resolved for both partners, not with `for: 'me'` as in 4.14: the one who ends something is rarely the one who was asked.
13. A campaign in `tending` moves on to the next chapter when a build brings it. The spec has no way out of `tending`.
14. The driver has the extra status `failed`, after three errors in a row that are neither a conflict nor the connection.
15. A half-made answer is also kept in this phone's own storage (`rpg-save.drafts`) while the page is hidden or going, because the data
    layer stores its queue too late for that. The next start takes it out again.

Presence: `partnerHere` is what the rules run on, so it stays true for a partner whose presence level is private while they are inside
the Adventure; without it they could never play a Together moment side by side.
