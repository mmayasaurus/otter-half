# Fluff-Up (`pet-checkin`)

A 20-second private check-in: drag a float to where your water is (sparkling, still, choppy, foggy), add a word, tags
or a line if you like, and decide who sees it: just me, a small sky over my otter, or the whole note with a wish that
shapes what my partner can send back. Spec: `docs/specs/pet/pet-checkin.md`.

## What is built

All of v1 (spec 11.5) and all of stage 2: Insights, the weekly card on Home, the couple card on `/shared`, and the
"One thing for today?" intentions.

| Where | What |
|---|---|
| `pad.ts` `sky.ts` `share.ts` `tray.ts` `calendar.ts` `insights.ts` `couple.ts` `days.ts` `parseFrom.ts` `replies.ts` `seen.ts` `goals.ts` | Pure logic, unit-tested. Every partner-visible write is planned in `share.ts`; `buildShared` is a whitelist. |
| `store.ts` | Hooks over the SDK and the executor of the plans: save, share, withdraw, reactions, care retry, open-time jobs, delete-all. |
| `bridge.ts` | Seams with the Cove kit (care log, gentle day, sky) and the goods kit (rainy-day parcels, loaded on demand). |
| `draft.ts` | The unfinished check-in, on this device, for two hours. |
| `useLaunch.ts` | `?from=` and `?item=`, carried through the flow, and where "Done" goes: one step back when the flow was opened from a screen, so Back never has to be pressed twice. |
| `content/` | States, 60 words, 24 tags, 12 intentions, wishes, reactions, saved lines, insight copy. |
| `ui/` `screens/` `Widget.tsx` | Pad, cards, tray, screens, the Home card. |

Data: `pet-checkin.entries.<YYYY-MM>` (private), `pet-checkin.shared`, `pet-checkin.sky`, `pet-checkin.reactions`.
Other modules may read `pet-checkin.sky` only, and only while `now() < until`.

## Privacy, in one place

- An entry is a private document. A partner sees something only through `shared`, `sky` and `reactions`.
- The care log entry is always written at `me`, so a check-in never reaches the activity feed. The kit gives an entry
  the level of the goal it ticks, whatever the caller asks for, so a goal's id is passed on only for goals of mode
  `mine` (`goals.ts`). Request to the kit: `docs/requests/pet-checkin--care-share-wins.md`.
- A newer private entry leaves an older sky alone: a sky that vanished would tell on it.
- Open-time jobs only ever remove visibility, and only after `db.refresh` confirmed that this phone is current. A
  document that has not arrived yet is never mistaken for one that is gone.

## Deviations from the spec

- **Rough water has no `CareToast`.** The kit's toast plays a cheerful sound and may celebrate, which 4.8 rules out for
  choppy and foggy entries. The same numbers appear as one quiet line.
- **The dial's steps use the kit's names** ("Just me", "Sky", "Shown"), also in Settings, where the spec writes "Sky
  only" and "Full": the words match the dial people actually turn.
- **Home folds a sky and its shared entry together**: the partner's otter wears the sky, and the "that's all they've
  shared" sheet opens only when no shared entry stands behind it.
- **"Delete all" needs a connection**, so that nothing stays behind on the server.
- **An old entry opened from a bare link** (older than three months, no `?m=`) shows the neutral state while earlier
  months are searched.
- **An intention can be set only while saving**: the edit sheet shows it on the shared preview but does not change it.
- **Editing does not move an entry in time**, and the pad in the edit sheet is only there for the first ten minutes.

- **A goal my partner can see is not ticked by a check-in.** The check-in counts on its own and the screen says why the
  goal was left alone. Ticking it would show the partner the time and the Warmth of a private note.
- **Rough water has questions of its own** (`PROMPTS_ROUGH`). With "Cheer me on", the spec's general questions ask for
  the best part of a good day; choppy and foggy entries get none of those, and no tag question of that kind either.
- **A reply remembers what it answered** (`reply.to`, `reply.toAt`). When the question or offer has been replaced since,
  both phones show the reply next to the words it was meant for, never under the new ones.
- **Large text turns the pad into the list** as soon as the corner names no longer fit side by side.
- **While the server is slow, the line says the Warmth "is on its way"**; "when you're back online" is kept for being
  offline.
- **Home always links to Shared** when there is a partner, so what I share can be taken back from there at any time.

## Known gaps

- The Float in the Cove shows the kit's sky, which ends at local midnight; the 12-hour sky here can outlast it.
- The "three share notes a day" counter is a synced setting: two devices of one person sharing in the same second
  could send a fourth.

## Later

Spec 11.5, "Later": the day recap card, a matching-intention moment, notes for past days, custom tags, search, the
opt-in "rougher water" view, a year view, a photo on an entry, export.
