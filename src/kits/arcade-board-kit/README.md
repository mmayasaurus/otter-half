# arcade-board-kit — Board and Sea Art Kit

Shared grid rules, packed boards, driftwood shapes, sea-themed board art, the arcade otter and juice presets for
the arcade. The only public entry is `@/kits/arcade-board-kit`. It is safe to import in Node tests: nothing touches
the DOM or a canvas until you draw. The kit stores no documents and makes no requests.

See everything: `node scripts/shot.mjs "/src/kits/arcade-board-kit/dev/demo.html?theme=dark" --hd --h 1500`
(`&y=1200` scrolls, `&seed=reef` changes the probes).

## Conventions

- Grids are row-major: `index = row * cols + col`, row 0 at the **top**.
- Cells and tokens are drawn from their **top-left** corner; the otter from its **centre**. Units are the context's
  current units (CSS pixels on the platform `GameCanvas`).
- Functions never change their arguments. Library shapes and `neighborTable` results are frozen and memoised.

The examples below share these values:

```ts
const g = { cols: 8, rows: 14 };              // GridSize
const cells = new Array<number>(112).fill(0); // 0 = empty
const free = (i: number) => cells[i] === 0;
```

## Grid

| Export | Example |
|---|---|
| `cellIndex(g, col, row)` | `cellIndex(g, 2, 1) // 10; -1 outside` |
| `cellCoord(g, index)` | `cellCoord(g, 10) // { col: 2, row: 1 }` |
| `inBounds(g, col, row)` | `inBounds(g, 8, 0) // false` |
| `neighbors4(g, i)` — N E S W | `neighbors4({ cols: 3, rows: 3 }, 4) // [1, 5, 7, 3]` |
| `neighbors8(g, i)` — clockwise from N | `neighbors8({ cols: 3, rows: 3 }, 0) // [1, 4, 3]` |
| `hexNeighbors(g, i)` — odd rows shifted right | `hexNeighbors({ cols: 4, rows: 3 }, 5) // [6, 10, 9, 4, 1, 2]` |
| `neighborTable(g, 4 \| 8 \| 'hex')` | `neighborTable(g, 'hex')[i]` in hot loops |
| `floodFill(g, start, pass, neighbors?)` | `floodFill(g, hit, (i) => cells[i] === cells[hit], hexNeighbors)` |
| `fullRows(g, filled)` / `fullCols(g, filled)` | `fullRows(g, (i) => cells[i] !== 0) // [13]` |
| `rowCells(g, row)` / `colCells(g, col)` | `rowCells(g, 1) // [8, ..., 15]` |
| `compactDown(cells, g, isEmpty, { fixed? })` | `compactDown(cells, g, (c) => c === 0) // { cells, falls }` |
| `collapseRows(cells, g, rows, empty)` | `collapseRows(cells, g, [13], 0) // { cells, falls }` |

`falls` is `Array<{ from, to }>` of moved, non-empty cells: animate it, then adopt `cells`. The list order is a ready
stagger order. `compactDown` goes column by column, lowest cell first. `collapseRows` goes by descending `from`: row by
row from the bottom, each row right to left.

## Packed boards

Store a board as a short string, never as an array of objects.

```ts
packCells([9, 0, 15, 6, 1], 4);          // 'kPYQ' (BitsPerCell is 1..8)
unpackCells('kPYQ', 4, 5);               // Uint8Array [9, 0, 15, 6, 1]; throws PackError when damaged
tryUnpackCells(doc.data.cells, 4, 112);  // the same, or null: use this for anything read from a document
packedLength(112, 4);                    // 75 characters
PACK_FORMAT;                             // 1: the bit layout, frozen for good
```

A document shape that works: `{ v: 1, cells: packCells(cells, 4), drawn: bag.drawn, turn: memberId }`, in a
collection of **your** module, written with `{ ifRev }`.

## Shapes and fair bags

```ts
const tee = shapeAt('tee', 1);                          // library shape after one clockwise quarter turn
rotateShape(tee, -1) === DRIFTWOOD_SHAPES.tee;          // true (memoised)
shapeSize(tee);                                         // { w: 2, h: 3 }
shapeKey(DRIFTWOOD_SHAPES.stub);                        // '0,0;1,0'
distinctRotations(DRIFTWOOD_SHAPES.zig).length;         // 2
rotationShift(shapeAt('plank'), shapeAt('plank', 1));   // { dc: 1, dr: -2 }: add to the anchor when turning
findLibraryShape([[7, 3], [8, 3]]);                     // { id: 'stub', turns: 0 }; null when unknown
makeShape('boat', 'Boat', [[0, 0], [0, 1], [1, 1]]);    // custom, 1 to 9 cells; RangeError when invalid

fitsAt(g, tee, 3, 0, free);                             // the legality gate
shapeCellsAt(g, tee, 3, 0);                             // covered indices; off-board cells are left out
anyPlacement(g, tee, free, true);                       // false means "no move left"
findPlacements(g, tee, free, true, 20);                 // [{ col, row, turns }], for hints and bots
SHAPE_SETS.stacker;                                     // also upToFour, fives, all
SHAPE_TONE.tee;                                         // 'drift', the default plank tone

const bag = makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces'));
bag.next(); bag.peek(3); bag.remaining(); bag.drawn; bag.cycleSize;
makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces'), { skip: bag.drawn }); // resume from a stored count
```

`remaining()` lists what is left in the original item order, so a visible pile reveals contents, not order. Any
object with `next(): number` in [0, 1) works as the random source (`RngLike`).

## Layout and touch

```ts
const layout = fitBoard(g, { w: 390, h: 600 }, { align: 'bottom' }); // maxCell 56, minCell 12, pad 8, hex false
cellRect(layout, col, row);                 // { x, y, w, h }
cellCenter(layout, col, row);               // honours the hex shift
cellAtPoint(layout, px, py);                // square boards; null outside
hexCellAtPoint(hexLayout, px, py);          // hex boards (fitBoard(..., { hex: true }))
liftedAnchor(layout, tee, px, py, event.pointerType); // where a dragged piece would land; gate with fitsAt
dragLift('mouse');                          // 0; DRAG_LIFT_PX (48) for touch and pen
if (layout.cell < MIN_TOUCH_CELL) { /* below 32: offer zoom, a magnifier or a cursor mode */ }
```

## Drawing

```ts
drawBoardFrame(ctx, layout, { well: 'water' });          // 'sand' (default) | 'water' | 'deck'; reaches 10 px outside
drawToken(ctx, tokenSet(5)[value], x, y, size, { style: 'glass' }); // 'glass' | 'bubble' | 'flat'; alpha, glyph
ctx.drawImage(tokenSprite('teal', 40), x, y, 40, 40);    // the cached sprite itself; fetch it every frame
prewarmTokens(tokenSet(5), layout.cell);                 // avoid a first-frame hitch
drawPlankCell(ctx, x, y, size, 'honey', { ghost: true }); // seven tones; ghost, wet, alpha
drawSandCell(ctx, x, y, size, 'marked', { mark: 'flag', variant: 2 }); // covered | open | marked; flag | cross | dot
drawWater(ctx, { x: 0, y: 500, w: 390, h: 90 }, timeMs); // stands still under calm effects
drawArcadeOtter(ctx, x, y, 72, 'swim', otterColors(me), { frame: otterFrame(timeMs), flip, rotation, breath });
drawArcadeOtter(ctx, x, y, 48, 'cheer', BOT_OTTER_COLORS);
boardTheme();                                            // 'day' | 'night'
clearSpriteCache();                                      // tests only
```

Poses: `float swim dive leap aim bat cheer ouch sleep`. `SEA_TOKENS[id]` has `name fill shade ink glyph glyphPath`;
`SEA_TOKEN_ORDER` is the order `tokenSet(n)` takes from; `tokenLabel('teal')` is `'Teal wave'`.

Sprites are cached (at most 200), so call the draw functions every frame. The board frame is by far the largest
sprite: draw it once while the game loads, not first in the middle of an animation. For other colours
on a canvas, read the theme with `themeColors` / `useThemeColors` from `@/core/gamekit`.

## Juice

```ts
playChainPop(step);                       // rising pentatonic pop and a haptic; at most one per 60 ms
chainSemitone(5); chainFrequency(5);      // 12 and 1046.5, to pitch your own sounds
const spec = shakeSpec('medium');         // { ms: 200, px: 6 }, or null when calm
if (spec) shakeOffset(spec, elapsedMs);   // { dx, dy }: translate the playfield only
particleBudget(9);                        // 9, or 5 when calm
isCalmEffects(); useCalmEffects();        // this phone's switch OR reduced motion
setCalmEffects(true);                     // stored on this phone under CALM_PREF_KEY, never synced
```

## Components

```tsx
<SeaTokenIcon id="teal" size={28} style="glass" />         {/* label defaults to 'Teal wave'; label="" is decorative */}
<ShapeIcon shape={shapeAt('tee')} cell={10} dim={used} />
<PackedBoardPreview packed={doc.cells} bits={3} size={{ cols: 7, rows: 9 }}
  palette={[null, { plank: 'honey' }, { token: 'teal' }, '#888']} label="Shared deck, 23 planks placed" />
<CalmEffectsRow />                                          {/* for a game's settings slot */}

const { pop, layer } = useScorePops();                      // render {layer} inside a position: relative wrapper
pop(x, y, 300, 3);                                          // "+300" with a chain count of 3
<ScorePop x={120} y={240} value="Lash!" tone="good" onDone={done} />  {/* one pop you manage yourself */}

<BoardKitGallery seed="reef" members={members} />           {/* the developer art sheet, not for players */}
```

## Types

`GridSize`, `BoardLayout`, `BitsPerCell`, `Shape`, `ShapeId`, `Turns` (0 to 3), `RngLike`, `FairBag<T>`, `SeaToken`,
`SeaTokenId`, `SeaGlyph`, `TokenStyle`, `PlankTone`, `SandState`, `BoardTheme`, `OtterPose`, `OtterColors`
(`{ body, accent, belly? }`), `ShakeSize`, `PreviewSwatch` (`null | string | { token } | { plank }`) and the props
types `SeaTokenIconProps`, `ShapeIconProps`, `ScorePopProps`, `PackedBoardPreviewProps`, `BoardKitGalleryProps`.

```ts
import { type OtterPose, type SeaTokenId, tokenSet } from '@/kits/arcade-board-kit';
const palette: SeaTokenId[] = tokenSet(4);
const pose: OtterPose = won ? 'cheer' : 'ouch';
```

## Do and don't

- Do use `tokenSet(n)` whenever a game needs "n colours"; never tell pieces apart by colour alone.
- Do keep calm effects, shakes and frames out of game rules: they differ between the two phones.
- Do keep the seed and `bag.drawn` in your document, not the bag.
- Don't hold on to a `tokenSprite` result: a sprite is cleared when the cache evicts it.
- Don't use packed strings with a different `bits` or `count` than they were written with.
- Don't import files inside the kit; only the names in `index.tsx` are supported.

## Deviations from the spec

- A ghost plank keeps the specified 22% fill, but its outline is solid and has its own colour per tone and theme
  (`GHOST_EDGES` in `palette.ts`): dark by day, light by night. The specified edge (the tone's `dark` at 70%) nearly
  vanished for pearl and pale planks on the sand, deck and water wells. A test holds every outline to 3:1 on every well.
  A wet ghost tints only its fill.
- Pale and pearl planks by day, tar and russet planks by night, get a thin rim (`PLANK_RIMS` in `palette.ts`), because their
  faces match the board there. A test holds each to 3:1 on sand, deck and cards. Do not stroke a second one in your game.
- Very dark otter fur gets a light rim and paler eye patches, or the face disappears.
- Otter proportions were adjusted by eye (flat wide head, small low ears, whiskers); `bat` is a stretched float with
  both arms past the head. The `breath` value is rounded to six steps so it cannot flood the sprite cache.
- `bubble` tokens have a tinted underlay so glyphs keep their contrast on dark boards. The wave, branch, leaf, sun
  and fish glyphs were made bolder than the first sketch.
- `PackedBoardPreview` paints pearl planks in their lilac by day and tar planks lighter at night: as flat squares in
  their base colour they matched the empty board.
- `ShapeIcon` outlines are pulled toward the text colour, so pearl shows on a light card and tar on a dark one.
- `ShapeIcon` without `tone` uses the shape's own `SHAPE_TONE`, and `honey` for custom shapes.
- There is no `gallery-mount.tsx`: the scenario starts on `dev/demo.html`, as `docs/api/tooling.md` asks of kits, so a
  problem on the Home screen cannot fail this kit's run.
- `CalmEffectsRow` and `BoardKitGallery` load lazily so the entry stays importable in Node; they render a moment later.

## Checks

`node scripts/check.mjs arcade-board-kit` runs the types and unit tests. `node scripts/play.mjs arcade-board-kit`
opens the demo page on two phones: signed in, it draws the couple's own otters. The pinned vectors in the tests are
a wire format: never change one to make a test pass.
