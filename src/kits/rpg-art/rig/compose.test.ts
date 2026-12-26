import { describe, expect, it } from 'vitest';
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { shapeBoxes, union } from '../dev/measure';
import type { Box } from '../dev/measure';
import { GEAR_SHAPES, gearIds, gearInfo } from '../gear-index';
import { MARKS } from '../ids';
import { autoTrimmed, KIN, normalizeLook, withKin, withPalette } from '../look';
import { GEAR_ART } from '../shapes/gear';
import { KIN_ART } from '../shapes/kin';
import { EXPRESSIONS, LAYER_ORDER, POSES } from '../types';
import type { AnchorName, SvgNode } from '../types';
import { composeHero, composePortrait } from './compose';
import type { ComposeInput } from './compose';
import { composePair, lineSag, PAIR_SCENES, PAIR_WIDTH, PAW_MEET } from './pair';
import type { PairInput } from './pair';
import { armPath, elbow, POSE_TABLE, poseAnchor } from './poses';
import { toSvgString } from './tree';

const kins = KIN.filter((k) => k.available);
const look = (kin: Id, more: Partial<HeroLook> = {}): HeroLook => ({ ...withKin(normalizeLook(null), kin as 'otter'), ...more });
const hero = (i: Partial<ComposeInput> = {}): SvgNode => composeHero({ look: look('otter'), uid: 'u', animate: false, ...i });
const walk = (node: SvgNode): SvgNode[] => [node, ...(node.children ?? []).flatMap(walk)];
const slotsOf = (root: SvgNode) => (root.children ?? []).filter((c) => c.attrs['data-slot'] !== undefined);
const slot = (root: SvgNode, name: string) => slotsOf(root).find((s) => s.attrs['data-slot'] === name);
const oneOf = (shape: Id): Id => gearIds().find((id) => gearInfo(id)!.shape === shape)!;
const shapesIn = (where: string): Id[] => Object.keys(GEAR_SHAPES).filter((s) => GEAR_SHAPES[s]![0] === where);
const TOOLS = shapesIn('tool');

/** ids are unique and every url(#x) points at one of them. */
function refsResolve(root: SvgNode): string[] {
  const all = walk(root);
  const ids = all.flatMap((q) => (q.attrs.id === undefined ? [] : [String(q.attrs.id)]));
  expect(new Set(ids).size).toBe(ids.length);
  for (const [, ref] of toSvgString(root).matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref);
  return ids;
}

describe('poses', () => {
  it('bends an arm like the spec says, with one decimal', () => {
    expect(armPath([0, 0], [10, 0], 3)).toBe('M0 0Q5 3 10 0');
    expect(elbow([0, 0], [0, 10], 3)).toEqual([-3, 5]);
    expect(armPath([1.23, 2.34], [9.87, 7.65], -3)).not.toMatch(/\.\d\d/);
  });
  it('keeps every anchor of every pose on the 64 box, and mirrors and scales them', () => {
    const names: AnchorName[] = ['hip', 'neck', 'chest', 'belt', 'back', 'crown', 'handF', 'handB', 'ground', 'headTop'];
    for (const pose of POSES) {
      for (const a of names) {
        const [x, y] = poseAnchor(pose, a);
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(Math.max(x, y)).toBeLessThanOrEqual(64);
        const [mx, my] = poseAnchor(pose, a, { facing: 'left', size: 128 });
        expect([mx, my]).toEqual([expect.closeTo((64 - x) * 2, 0), expect.closeTo(y * 2, 0)]);
      }
    }
    expect(poseAnchor('pull', 'handF')).toEqual([44, 38]);
    expect(poseAnchor('nope' as 'idle', 'hip')).toEqual(poseAnchor('idle', 'hip'));
  });
});

describe('composeHero', () => {
  it('draws only ordered slot groups, inside the bounds, for every Kin, pose and tool', () => {
    for (const kin of kins) {
      for (const [v, ears] of kin.ears.entries()) {
        for (const pose of POSES) {
          for (const shape of [undefined, ...TOOLS, ...(v ? [] : [...shapesIn('garb'), ...shapesIn('charm')])]) {
            const root = hero({ look: look(kin.id, { ears, tail: kin.tails[v % 2]!, markings: kin.markings[v + 1]! }), pose, gearArt: shape ? [oneOf(shape)] : [] });
            const names = slotsOf(root).map((s) => String(s.attrs['data-slot']));
            expect(names).toEqual(LAYER_ORDER.filter((s) => names.includes(s)));
            const loose = root.children!.filter((c) => c.attrs['data-slot'] === undefined);
            expect(loose.every((c) => c.tag === 'defs' || c.attrs.cy === 58.5)).toBe(true);
            for (const { slot: at, box, node } of shapeBoxes(root)) {
              if (String(node.attrs.fill).startsWith('url(')) continue;     // a glow is light, not a shape
              const top = at === 'ears' ? -3 : -2;
              if (box.x0 < -2 || box.y0 < top || box.x1 > 66 || box.y1 > 66) throw new Error(`${kin.id} ${pose} ${shape} leaves the box in ${at}: ${JSON.stringify(box)}`);
            }
          }
        }
      }
    }
  }, 60_000);
  it('gives every slot of a fully dressed hero its place', () => {
    const dressed = hero({ gearArt: ['gear-oar-plain', 'gear-slicker-ink', 'gear-pendant-brass'], aura: 'lit' });
    expect(slotsOf(dressed).map((s) => s.attrs['data-slot'])).toEqual(
      ['cape-back', 'tail', 'body', 'garb', 'arm-back', 'head', 'face', 'ears', 'arm-front', 'tool-front', 'fx']);
    expect(slotsOf(hero({ gearArt: ['gear-brim-hat-oat'] })).map((s) => s.attrs['data-slot'])).toEqual(expect.arrayContaining(['hat-back', 'hat-front']));
  });
  it('holds, stows or sets down the tool by pose, with a paw closed over the shaft', () => {
    for (const shape of TOOLS) {
      for (const pose of POSES) {
        const root = hero({ gearArt: [oneOf(shape)], pose });
        const { toolAt, handF } = POSE_TABLE[pose];
        expect(Boolean(slot(root, 'tool-back')), `${shape} ${pose}`).toBe(toolAt === 'back');
        if (toolAt === 'hand') {
          const held = slot(root, 'tool-front')!.children![0]!;
          expect(String(held.attrs.transform)).toContain(`translate(${handF[0]} ${handF[1]})`);
          expect(held.children!.at(-1)).toMatchObject({ tag: 'ellipse', attrs: { rx: 1.9, ry: 1.4 } });
        }
        if (toolAt === 'ground') {
          const tool = shapeBoxes({ ...root, children: [slot(root, 'tool-front')!] }).slice(0, GEAR_ART[shape]!.parts.length).map((b) => b.box);
          expect(union(tool).y1).toBeGreaterThan(56);
        }
      }
    }
  });
  it('puts gloves on paws and boots on feet, and closes the wool, not the fur, over a handle', () => {
    const worn = (name: string, id: Id, pose: ComposeInput['pose'] = 'ready', kin = 'otter') => walk(slot(hero({ look: look(kin), pose: pose!, gearArt: [id, 'gear-oar-plain'] }), name)!)
      .filter((q) => String(q.attrs.style ?? '').includes('--g1:#D8674F')).length;
    for (const kin of ['otter', 'hare', 'heron']) {
      expect([worn('arm-front', 'gear-glove-coral', 'ready', kin), worn('arm-back', 'gear-glove-coral', 'ready', kin)], kin).toEqual([1, 0]);
      expect([worn('arm-front', 'gear-mittens-coral', 'ready', kin), worn('arm-back', 'gear-mittens-coral', 'ready', kin)], kin).toEqual([1, 1]);
      for (const id of ['gear-boots-coral', 'gear-slipper-coral']) expect(worn('body', id, 'ready', kin), `${kin} ${id}`).toBe(2);
    }
    expect(slot(hero({ gearArt: ['gear-boots-ink'] }), 'garb')).toBeUndefined();
    const grip = (gearArt: Id[]) => walk(slot(hero({ pose: 'ready', gearArt: ['gear-oar-plain', ...gearArt] }), 'tool-front')!).find((q) => q.tag === 'ellipse')!.attrs.fill;
    expect([grip(['gear-mittens-coral']), grip([])]).toEqual(['#D8674F', 'var(--rpg-main)']);
  });
  it('never lets gear cover the eyes', () => {
    const eye = (kin: Id, pose: ComposeInput['pose']): Box => union(shapeBoxes({ ...hero(), children: [slot(hero({ look: look(kin), pose: pose!, expression: 'calm' }), 'face')!] })
      .filter((b) => b.node.tag === 'circle').map((b) => b.box));
    const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    for (const kin of kins) {
      for (const id of [...shapesIn('garb'), ...shapesIn('charm')].map(oneOf)) {
        // A hat turns with the head, so one pose settles it; a coat does not.
        for (const pose of GEAR_ART[gearInfo(id)!.shape]!.hat ? ['idle' as const] : POSES) {
          const root = hero({ look: look(kin.id), pose, gearArt: [id] });
          for (const at of ['garb', 'hat-front']) {
            const group = slot(root, at);
            if (!group) continue;
            for (const b of shapeBoxes({ ...root, children: [group] })) expect(hits(b.box, eye(kin.id, pose)), `${kin.id} ${pose} ${id}`).toBe(false);
          }
        }
      }
    }
  }, 60_000);
  it('lets tall ears show above the hat', () => {
    const root = hero({ look: look('hare'), gearArt: ['gear-brim-hat-kelp'] });
    const top = (name: string) => union(shapeBoxes({ ...root, children: [slot(root, name)!] }).map((b) => b.box)).y0;
    expect(top('ears')).toBeLessThan(top('hat-front'));
  });
  it('gives two figures separate ids that resolve inside their own figure', () => {
    const dress = { gearArt: ['gear-lantern-pole-brass'], aura: 'soaked' as const };
    const [a, b] = [refsResolve(hero({ ...dress, uid: 'one' })), refsResolve(hero({ ...dress, uid: 'two' }))];
    expect(a).toHaveLength(2);
    expect(a.filter((id) => b.includes(id))).toEqual([]);
    refsResolve(composePortrait({ look: look('hare'), uid: 'p', disc: '#FFF' }));
  });
  it('moves only when asked to', () => {
    for (const pose of POSES) {
      for (const aura of [...MARKS, 'tether'] as const) {
        expect(toSvgString(hero({ pose, aura, gearArt: ['gear-bell-brass'] }))).not.toContain('rpga-anim');
      }
      expect(toSvgString(hero({ pose, animate: true, aura: 'dizzy' }))).toContain('rpga-anim');
    }
  });
  it('blinks two heroes out of step', () => {
    const delay = (l: HeroLook) => /animation-delay:-?(\d+)ms/.exec(toSvgString(hero({ look: l, animate: true })))?.[1];
    expect(delay(look('otter'))).toBeDefined();
    expect(delay(look('otter'))).not.toBe(delay(look('hare')));
  });
  it('draws every part, marking, face and expression differently', () => {
    for (const kin of kins) {
      const sheet = (list: Partial<HeroLook>[]) => new Set(list.map((m) => toSvgString(hero({ look: look(kin.id, m) })))).size;
      expect(sheet(kin.ears.map((ears) => ({ ears })))).toBe(3);
      expect(sheet(kin.tails.map((tail) => ({ tail })))).toBe(2);
      expect(sheet(kin.markings.map((markings) => ({ markings })))).toBe(4);
      for (const expression of EXPRESSIONS) {
        expect(new Set(kin.faces.map((face) => toSvgString(hero({ look: look(kin.id, { face }), expression })))).size, `${kin.id} ${expression}`).toBeGreaterThanOrEqual(expression === 'grin' ? 2 : 3);
      }
      expect(new Set(EXPRESSIONS.map((expression) => toSvgString(hero({ look: look(kin.id), expression })))).size).toBe(6);
      expect(KIN_ART[kin.id]).toBeDefined();
    }
  });
  it('rings the eyes of dark fur and marks the figure for the Night Cove rim', () => {
    const dark = hero({ look: withPalette(look('otter'), 'tar-black') });
    expect(dark.attrs.class).toBe('rpga-rim');
    expect(hero().attrs.class).toBeUndefined();
    expect(toSvgString(slot(dark, 'face')!)).toContain('var(--rpg-accent)');
  });
  it('falls back instead of throwing', () => {
    const odd = { look: { kin: 'walrus' } as unknown as HeroLook, pose: 'fly' as 'idle', expression: 'smug' as 'calm', gearArt: ['gear-jetpack-plain'] };
    expect(toSvgString(hero(odd))).toBe(toSvgString(hero()));
    const ready = (expression: string) => toSvgString(hero({ pose: 'ready', expression: expression as 'calm' }));
    expect(ready('smug')).toBe(ready('calm'));
    expect(ready('calm')).not.toBe(toSvgString(hero({ pose: 'ready' })));
    for (const aura of ['frosted', 'toString', '']) {
      for (const animate of [true, false]) expect(toSvgString(hero({ aura: aura as 'lit', animate }))).toBe(toSvgString(hero({ animate })));
    }
  });
  it('gives a dark tool its own rim, unless the whole figure has one', () => {
    const rims = (palette: Id, tool: Id) => walk(hero({ look: withPalette(look('otter'), palette), gearArt: [tool] })).filter((q) => q.attrs.class === 'rpga-rim').length;
    expect([rims('sandbar', 'gear-oar-tarred'), rims('sandbar', 'gear-oar-plain'), rims('tar-black', 'gear-oar-tarred')]).toEqual([1, 0, 1]);
  });
  it('mirrors a left-facing hero as a whole', () => {
    const left = hero({ facing: 'left' });
    expect(left.children).toHaveLength(1);
    expect(left.children![0]!.attrs.transform).toBe('translate(64 0) scale(-1 1)');
    expect(left.children![0]!.children).toEqual(hero().children);
  });
  it('writes no letters, no scripts, and coordinates of one decimal', () => {
    for (const kin of kins) {
      const root = hero({ look: look(kin.id), pose: 'frazzled', aura: 'tether', gearArt: ['gear-compass-brass', 'gear-cloak-trim'] });
      expect(walk(root).some((q) => q.tag === 'text' || q.tag === 'image' || q.text !== undefined)).toBe(false);
      for (const q of walk(root)) if (q.tag === 'path') expect(String(q.attrs.d)).not.toMatch(/\.\d\d/);
    }
  });
  it('keeps the plain otter exactly as it was approved', () => {
    expect(toSvgString(hero())).toMatchSnapshot();
  });
});

describe('gear drawings', () => {
  const boxOf = (shape: Id): Box => union(shapeBoxes({ tag: 'g', attrs: {}, children: GEAR_ART[shape]!.parts.map((p) => ({ tag: 'path', attrs: { d: p.d } })) }).map((b) => b.box));
  it('keeps tools inside the tool space and charms inside theirs', () => {
    for (const shape of TOOLS) {
      const b = boxOf(shape);
      expect(b.x0 >= -7 && b.x1 <= 7 && b.y0 >= -20 && b.y1 <= 6, `${shape} ${JSON.stringify(b)}`).toBe(true);
    }
    for (const shape of shapesIn('charm')) {
      const b = boxOf(shape);
      expect(GEAR_ART[shape]!.charmAt).toBeDefined();
      if (shape !== 'pendant') expect(Math.max(b.x1 - b.x0, b.y1 - b.y0)).toBeLessThanOrEqual(8.2);
    }
  });
  it('fits every drawing into the item frame', () => {
    for (const shape of Object.keys(GEAR_ART)) {
      const { icon: [scale, turn, dx, dy], parts } = GEAR_ART[shape]!;
      const b = union(shapeBoxes({ tag: 'g', attrs: { transform: `translate(16 16) rotate(${turn}) scale(${scale}) translate(${dx} ${dy})` }, children: parts.map((p) => ({ tag: 'path', attrs: { d: p.d } })) }).map((x) => x.box));
      expect(Math.min(b.x0, b.y0), `${shape} ${JSON.stringify(b)}`).toBeGreaterThan(1.5);
      expect(Math.max(b.x1, b.y1), `${shape} ${JSON.stringify(b)}`).toBeLessThan(30.5);
    }
  });
});

describe('composePair', () => {
  const pair = (i: Partial<PairInput> = {}): SvgNode => composePair({ a: look('otter'), b: look('hare'), scene: 'pulling', gearA: [], gearB: [], tension: 60, lit: false, animate: false, uid: 'u', ...i });
  const side = (root: SvgNode, who: 'a' | 'b') => root.children!.filter((c) => c.attrs['data-hero'] === who);
  it('renders every scene with every two Kin, a on the left and b mirrored on the right', () => {
    for (const scene of Object.keys(PAIR_WIDTH) as (keyof typeof PAIR_WIDTH)[]) {
      for (const p of kins) for (const q of kins) {
        const root = pair({ a: look(p.id), b: look(q.id), scene, gearA: ['gear-lantern-pole-brass'], gearB: ['gear-lantern-pole-copper'], lit: true });
        refsResolve(root);
        expect(root.attrs.viewBox).toBe(`0 0 ${PAIR_WIDTH[scene]} 64`);
        expect(String(side(root, 'a')[0]!.attrs.transform)).toBe(`translate(${PAIR_SCENES[scene][0].x} 0)`);
        expect(String(side(root, 'b')[0]!.attrs.transform)).toContain('scale(-1 1)');
      }
    }
  });
  it('meets paw to paw in the high-paw, and ties the line to both front paws', () => {
    const [a, b] = PAIR_SCENES['high-paw'];
    const [left, right] = [a.x + a.handF![0], b.x + 64 - b.handF![0]];
    expect([(left + right) / 2, a.handF![1], b.handF![1]]).toEqual([PAW_MEET[0], PAW_MEET[1], PAW_MEET[1]]);
    // Two paws of radius 3: they touch, and neither covers the other.
    expect(right - left).toBeGreaterThan(4.5);
    expect(right - left).toBeLessThanOrEqual(6);
    const root = pair({ scene: 'high-paw', b: look('heron') });
    for (const who of ['a', 'b'] as const) expect(side(root, who)).toHaveLength(2);
    expect(toSvgString(pair({ tension: NaN }))).toBe(toSvgString(pair({ tension: 60 })));
    expect(toSvgString(pair({ tension: 100 }))).toContain('M44 38Q64 38 84 38');
    expect(toSvgString(pair({ tension: 0 }))).toContain('M44 38Q64 44 84 38');
    expect([-20, 0, 50, 60, 100, 300, NaN, Infinity].map(lineSag)).toEqual([6, 6, 3, 2, 0, 0, 2, 0]);
  });
  it('lights the line only when asked', () => {
    expect(toSvgString(pair({ lit: true }))).toContain('#F2B84B');
    expect(toSvgString(pair())).not.toContain('#F2B84B');
  });
  it('stows tools except when standing side by side', () => {
    const gearA = ['gear-oar-plain'];
    for (const scene of ['high-paw', 'pulling', 'one-holds'] as const) expect(toSvgString(pair({ scene, gearA }))).toContain('data-slot="tool-back"');
    expect(toSvgString(pair({ scene: 'side-by-side', gearA }))).not.toContain('data-slot="tool-back"');
  });
  it('tugs half a beat apart, and stands still on request', () => {
    expect(String(side(pair({ animate: true }), 'b')[0]!.attrs.style)).toContain('--rpga-delay:-450ms');
    expect(String(side(pair({ animate: true }), 'a')[0]!.attrs.style)).not.toContain('--rpga-delay');
    expect(toSvgString(pair())).not.toContain('rpga-anim');
  });
  it('draws the same swapped hero for two look-alikes whichever way round they come', () => {
    const l = look('hare');
    const trims = (x: [HeroLook, HeroLook]) => x.map((q) => q.palette.trim);
    expect(trims(autoTrimmed(l, l, ['m1', 'm2']))).toEqual(trims(autoTrimmed(l, l, ['m2', 'm1'])).reverse());
  });
});
