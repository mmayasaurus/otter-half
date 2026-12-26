# Deck Kit (`party-deck-kit`)

Everything a card game of the Sandbar needs behind its cards: packs, dealing without repeats, the comfort settings,
Tonight, hearts and "not for us", cards the two write for each other ("bottles"), and the end of a deck.

Import only from `@/kits/party-deck-kit`. Spec: `docs/specs/party/party-deck-kit.md`.
See it without signing in: `/src/kits/party-deck-kit/dev/demo.html` on the dev server
(`?only=comfort,packs`, `?theme=dark`, `?as=sage`, `?warm=1`; `?live=1` uses the signed-in Raft).

## Quick start

```tsx
// deck.ts
import { defineDeck, type Card, type CustomCard } from '@/kits/party-deck-kit';

export type Talk = { text: string };
export const talkDeck = defineDeck<Talk>({
  id: 'party-example.cards',            // '<module-id>.<deck>', never changes once shipped
  title: 'Example',
  packs: [{ id: 'core', title: 'The main deck', blurb: 'Cards at every depth.', kind: 'core', maxHeat: 1,
    count: 360, load: () => import('./content/core').then((m) => m.cards) }],
  custom: { fromCustom: (c: CustomCard): Card<Talk> => ({ id: c.id, depth: 2, heat: 0, text: c.text }) },
  spacing: { wildcardEvery: [6, 8] },
});

// Play.tsx: deal once, on the phone that starts the round, and store only the ids
const deck = useDeck(talkDeck);
const dealt = await deck.deal(5, { depth: [1, 3], minutesMax: 3 });
await db.add(ROUNDS, { ids: dealt.map((d) => d.id) });

// both phones turn ids back into cards, live
function Step({ id, next }: { id: string; next: () => void }) {
  const { status, cards } = useResolved(talkDeck, [id]);
  const d = cards[0];
  if (status !== 'ready' || !d) return <Skeleton variant="card" />;
  if (d.source === 'resting') return <SkipForBoth onDone={next} />;      // your own: a free skip, no reason given
  if (d.source === 'wildcard') return <p>{d.card.text}</p>;              // card: Card<Wildcard>, see `act`, `seconds`
  return <>{d.card.text}<CardMenu deck={talkDeck} cardId={d.id} authorId={d.authorId} onRetired={next} /></>;
}
```

`contract.test.tsx` compiles these calls and pins the list of exports.

## Hooks

```ts
useDeck<P>(deck: Deck<P>): DeckHandle<P>
useResolved<P>(deck: Deck<P>, ids: readonly string[]): { status: 'loading' | 'ready' | 'error'; cards: Dealt<P>[] }
useComfort(): Comfort                       // my fences, kinds, switches; heatCap. Nothing about the partner
useTonight(): { tonight; isSet; set(patch); clear() }   // lapses by itself after 8 hours
useRaftFacts(): { facts: { home; history }; set(patch) }
usePackToggles(deck): { on: ReadonlySet<string>; toggle(packId, on) }
useCustomCards(deckId): { mine; partnerWaiting: number; shared; add(text, opts?); update(id, text, extra?); remove(id) }
useDeckTotals(): { decksCompleted; ours; bottlesWritten; bottlesForMe }
useKnownDecks(): readonly Deck<unknown>[]   // every deck defined so far in this page session
```

`DeckHandle<P>`:

| Member | Meaning |
| --- | --- |
| `status`, `retry()` | `'loading' \| 'ready' \| 'error'`. `deal` waits for loading by itself and throws `DeckLoadError` when a pack cannot be fetched |
| `deal(n, filter?)` | The next 1 to 30 cards, recorded as seen. Can return fewer than `n`, never a duplicate or a resting card |
| `resolve(ids)` | The same length and order as `ids`; what may no longer be shown is `{ source: 'resting' }` |
| `remaining(filter?)`, `available(filter?)` | Fresh, and fresh plus repeatable. **Logic only: never show them**, a change would give a fence away |
| `skip(id)` | Neither engaged: it comes back once, after everything fresh |
| `heart(id, on)`, `saveForLater(id, on)`, `retire(id)`, `flag(id, why)` | What `CardMenu` calls |
| `hearts.mine`, `hearts.ours`, `saved` | Sets of card ids |
| `total`, `seen`, `progress`, `cycle` | Position in the tide. Approximate on purpose, and blind to fences |
| `justCompletedCycle` | True until this partner has closed the ceremony |

`DealFilter`: `{ depth?: [min, max]; moods?; minutesMax?: 1 | 3 | 10; categories?; packs?; include?: { custom?, ours?, wildcards?,
saved? }; have?: Need[] }`. `include.ours` or `include.saved` deals from that pile alone. `have` says what the round can offer
(`'both-online'`, `'voice'`, `'drawing'`, `'camera'`); cards that need it are left out otherwise. Dive cards count towards no tide.

`add` and `update` reject with `RangeError('too-short' | 'too-long' | 'too-many')`.

## Components

```ts
CardMenu({ deck, cardId, authorId?, onRetired? })   // pass authorId for source 'custom'
ComfortPanel()                                      // never on a pass-the-phone screen
PackShelf({ deck })
DeckProgress({ deck, compact? })
BottleEditor({ slot, editId?, onSaved? })           // slot = bottleSlot(deckId)
DeckCompleteCeremony({ deck, onClose })             // render while deck.justCompletedCycle
```

`PackShelf` sends people to `/f/party-sandbar/comfort` for the Warm switch, so the Sandbar must keep that route.

## Content and pure logic

```ts
defineDeck<P>(def: DeckDef<P>): Deck<P>             // throws on a bad id, count, heat or spacing
lintDeck<P>(cards, opts?): LintIssue[]              // run it in a unit test for every content file
wildcardDeck, surfacingDeck                         // 120 prompts to break a round up, 60 lines to close an evening
BOTTLE_SLOTS, bottleSlot(deckId)                    // which decks take bottles, and what the form asks for
needsMet, packActive, eligible, orderForCycle, pickDeal, hash32     // what deal() is made of
DEPTH_NAMES, HEAT_NAMES, TOPIC_LABELS, MOOD_LABELS, tideName(cycle)
```

```ts
const errors = lintDeck(cards, { maxHeat: 1, categories: CATEGORIES, require: ['category', 'mood'] })
  .filter((i) => i.level === 'error');
expect(errors).toEqual([]);
```

## Do and don't

- Store ids, never card text, and call `deal` only when creating a round. A render, an effect that can run twice or the second
  phone must not deal.
- Treat `resting` as a skip for both. Never say why: it can be a fence, a switch, a retired card or an old app version.
- Never render `remaining()` or `available()`, and never write a sentence that hints at a partner's private choice.
- Show a bottle's author only after the round's reveal.
- A dealt bottle keeps only the payload of `fromCustom`: its depth, setting and topics come from the author's tags, and its category
  is always `'bottle'`. A game that groups cards its own way returns that under a payload name of its own.
- Do not pay or post a finished deck: the kit does both, once. A game only shows `DeckCompleteCeremony`.
- Never reuse a card id for a different card. Set `retired: true` to take one out of circulation. `wild-` and `btl_` are reserved.
- Put heat 2 cards in a `warm` pack of their own file: it is only fetched once both have chosen Warm.

## Data

All documents live in `party-deck-kit.*`; no feature should read them.

| Collection | Id | Holds |
| --- | --- | --- |
| `seen` | `<deck>.c<tide>.b<bucket>` | card id to deal counter and state |
| `cycles` | `<deck>` | deal counter, finished tides, recent trail, wildcard and bottle cadence, who saw which ceremony |
| `marks` | `<deck>.<card>` | hearts by member, saved, retired |
| `custom` | generated | bottles |
| `fences` | member id | **private** topics and kinds, every write with `{ private: true }` |
| `fenceUnion` | `u` | the same topics and kinds for both, under marks that carry no name |
| `raft` | `tonight`, `facts`, `packs.<deck>` | shared settings |

"Something's off" notes stay in this phone's IndexedDB under `party-deck-kit.flags`. The Warm switch is the platform's mutual
opt-in. A finished tide of 40 or more cards grants 10 XP and posts one feed line; nothing else is rewarded, posted or notified.

Privacy is a promise of the interface: `privacy.test.ts` keeps the union and the opt-in in one file each. The bottle text and
the union are ordinary shared documents, so someone who inspects the database can read them.

## Differences from the spec

- **`useKnownDecks`** is an extra export, asked for by the Sandbar (`docs/requests/party-sandbar--deck-registry.md`). It lists the
  shared decks and those of every game whose code has loaded; a game nobody has opened since the page loaded is not in it.
- **Cycle documents** have two more fields: `tail` (what the last dealt slot held, so that a wildcard and a bottle never sit side
  by side across two deals) and `quiet` (this deck finishes without a ceremony, so `decksCompleted` leaves it out).
- **The reshuffle guard** is read from the seen entries of the finished tide, not from `last`: `last` moves with every deal, and
  the order of a tide must not.
- **Small pools.** When a filter leaves 20 cards or fewer, all of them can be among the last 20 dealt. Then a card may come back
  after half of the pool has had another turn, so that a round still gets the number of cards it asked for.
- **Before the partner joins** a bottle waits: `deal` never washes one up for its own author while the Raft has one member.
- **The ceremony's sentence** names the tide ("The second tide is in", "Tide 4 is in") and mentions bottles only when the deck
  takes them and has some. The spec has one fixed sentence that promises bottles to every deck.
- **Closing the ceremony** first lets the water run out (0.8 seconds, less with reduced motion). Only then does
  `justCompletedCycle` turn false and `onClose` run. If its screen is left in between, it counts as seen.
- **Bottle text** loses characters nobody can see (zero-width spaces and the like). A text of nothing else is too short.
- **Loading.** `useResolved().cards` is empty until its status is `ready`. A deck is `loading` until this phone knows its Warm
  switch. The very first deal waits up to 1.2 seconds for the server's documents, so that a new phone does not repeat cards.
- **Resting** also covers cards about a shared home or a long history once those facts are switched off, and every card of a warm
  or hot pack that is not in play, mild ones included, so that both phones agree whether or not they have loaded its file.
- **Resolving** needs only the packs its ids are in: a pack that cannot be fetched does not blank a round of other cards.
- **Wildcards** keep their marks in the wildcard deck. `CardMenu` handles this; code calling `heart` or `retire` on a `wild-`
  card can use either deck. If the wildcard pack fails to load, decks deal without wildcards.
- **Undo** of "Not for us" exists only in `CardMenu`; `DeckHandle.retire` is one-way, as specified.
- **`PackShelf`** lays its rows out itself instead of using `ListRow`, so that a switch keeps its whole row as the target and the
  other states can wrap under the title.
- **The bottle slot of Know Your Otter** keeps the id `party-know-you.questions` with four 40-character options. The kit's spec
  renamed it to `.me` with other fields, while the game and its newer spec use the first form. A bottle under an id that no
  deck has would never be dealt. The two specs need to agree: `docs/requests/party-deck-kit--know-you-bottle-id.md`.
- **Very large text** (about 140% and up): the ceremony drops its otters so that the words fit, and the tag rows of `BottleEditor`
  become chips that wrap.
- **`BottleEditor`** also refuses a 301st bottle in one deck, with its own message.

## Tests

`node scripts/check.mjs party-deck-kit` runs the type check and the unit and component tests (an in-memory Raft with offline
phones in `testing/`). `node scripts/play.mjs party-deck-kit` plays acceptance item 20 on two phones with the real Worker, then
the Warm switch, retire and undo, and a tide both phones finish while one is offline: 10 XP and one feed line in all, one
ceremony each. A small phone runs in the light and a large one in the dark.
