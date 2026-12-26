import { describe, expect, it } from 'vitest';
import { REGION_LABELS } from '@/kits/rpg-art-world';
import { lintTemplate } from '@/kits/rpg-ui';
import { DOODLES } from './doodles';
import * as X from './lines';
import { T, say, sayText } from './strings';

const plain = [...X.DAY_LINES, ...X.FLAG_DAY_LINES, ...X.EVENING_LINES, ...X.STAMP_LINES, ...X.CLOSINGS, ...X.FLAG_LINES, ...Object.values(X.REGION_FLAG_LINES)];
const keyed: [string, string[]][] = [
  ...plain.map((t): [string, string[]] => [t, []]), ...X.PAIR_LINES.map((t): [string, string[]] => [t, ['a', 'b']]),
  ...X.FEED_BOTH.map((t): [string, string[]] => [t, ['a', 'b', 'title', 'region']]), ...X.FEED_ONE.map((t): [string, string[]] => [t, ['title', 'region']]),
  [X.DIGEST_LINE, ['region']],
];

describe('the Slate\'s voice', () => {
  it('has every set at its full size, without repeats', () => {
    expect([X.DAY_LINES, X.FLAG_DAY_LINES, X.EVENING_LINES, X.STAMP_LINES, X.PAIR_LINES, X.CLOSINGS, X.FLAG_LINES].map((s) => s.length)).toEqual([40, 12, 10, 20, 12, 10, 12]);
    expect(X.FEED_BOTH.length + X.FEED_ONE.length).toBe(8);
    expect(DOODLES).toHaveLength(16);
    const all = keyed.map(([t]) => t);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(DOODLES.map((d) => d.id)).size).toBe(16);
  });
  it('has a line for every region there is', () => {
    expect(Object.keys(X.REGION_FLAG_LINES).toSorted()).toEqual(Object.keys(REGION_LABELS).filter((id) => X.REGION_FLAG_LINES[id]).toSorted());
    expect(Object.keys(X.REGION_FLAG_LINES)).toHaveLength(10);
  });
  it('passes the house lint, every template with only its own keys', () => {
    expect(keyed.flatMap(([t, keys]) => lintTemplate(t, keys))).toEqual([]);
    expect(Object.values(T).flatMap((l) => lintTemplate(l.t, l.keys))).toEqual([]);
    for (let n = 50; n <= 700; n += 50) expect(lintTemplate(X.drawerLine(n)!, [])).toEqual([]);
  });
  it('stays short enough for a phone', () => {
    for (const [t] of keyed) expect(t.length, t).toBeLessThanOrEqual(90);
    for (const t of [...X.DAY_LINES, ...X.FLAG_DAY_LINES, ...X.EVENING_LINES, ...X.STAMP_LINES, ...X.PAIR_LINES]) expect(t.length, t).toBeLessThanOrEqual(60);
    const buttons = [T.toMap, T.toSlate, T.visit, T.goBackIn, T.fileIt, T.stampAll, T.sayYes, T.go, T.goLooking, T.yourHalf, T.pairStamp, T.withFray, T.handIn, T.wipe, T.lovely];
    for (const l of buttons) expect(l.t.length, l.t).toBeLessThanOrEqual(18);
  });
  it('fills in names, also difficult ones', () => {
    expect(say(T.partnerSide, { partner: 'Birch' })).toBe("On Birch's side");
    expect(say(T.pairTheirs, { partner: '' })).toContain('partner');
    expect(sayText(X.PAIR_LINES[3]!, { a: 'Alder', b: '{b}' })).toContain('Alder and {b}');
    expect(say(T.folderTotal, { n: 1 })).toBe('One form filed between the two of you.');
    expect(X.drawerLine(50)).toBe('That is fifty. I have opened a second drawer.');
    expect(X.drawerLine(51)).toBeNull();
    expect(X.drawerLine(0)).toBeNull();
  });
});
