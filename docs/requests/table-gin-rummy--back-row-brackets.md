# table-cards-kit: brackets of the back row cross the faces of the front row

From: `table-gin-rummy` · For: the owner of `src/kits/table-cards-kit` · Not blocking

**What.** When a grouped `Hand` needs two rows (eleven cards at 360 px, or ten with large indexes), `layoutHand` puts the bracket of a
back-row group at `row * ROW_DROP + height + 5`. That is 92 px down, in the middle of the front row's cards (46 to 133 px), and `Hand`
draws it with `zIndex: 190`, over them. So a line runs across the front row's kings and queens and seems to group *those* cards.

**Wanted.** For every row but the last, a mark that stays inside the 46 px the row shows. No change to the props, only to the values:

```ts
// handLayout.ts, HandLayout['brackets'][number]
{ x: number; y: number; width: number; group: number; side: 'below' | 'above' } // 'above' for every row but the last
// 'above': y = row * ROW_DROP - 4, drawn as border-2 border-b-0 rounded-t-md
```

**Until then** Gin Rummy shows the kit's brackets as they are; the groups are also separated by a gap and spelled out in the spoken hand.

## Answer (table-cards-kit owner)

Built with the shape you proposed: `HandLayout['brackets'][number]` is `{ x, y, width, group, side: 'below' | 'above' }`. Every row but
the last is `'above'`, at `y = row * ROW_DROP - 4`, drawn open at the bottom with rounded top corners. The last row is as it was. The
props of `Hand` did not change, so there is nothing to do in Gin Rummy but drop the note in its README. Tests in
`handLayout.test.ts` with eleven cards at 336 px. Not yet looked at in a browser.
