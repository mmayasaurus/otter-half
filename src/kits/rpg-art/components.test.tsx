// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Rarity } from '@/kits/rpg-engine';
import { FX_MS } from './Fx';
import { CALLINGS, FX_KINDS, GLYPHS, MARKS, NODE_KINDS } from './ids';
import {
  ART_INDEX, CallingCrest, Fx, HeroFigure, HeroPair, HeroPortrait, HeroSilhouette, HeroThumb, ItemIcon, MarkIcon, MaterialIcon, NodeGlyph,
  normalizeLook, RpgArtGallery, SkillIcon, SlotGlyph,
} from './index';
import type { NodeState } from './index';
import { composeHero } from './rig/compose';
import { toSvgString } from './rig/tree';
import { SKILL_GLYPHS } from './shapes/glyphs';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/core/fx', () => ({ useReducedMotion: () => motion.reduced }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const look = normalizeLook(null);
let host: HTMLDivElement;
let root: Root;
const show = (ui: ReactElement): HTMLDivElement => { act(() => root.render(ui)); return host; };
const errors = vi.spyOn(console, 'error');
const warnings = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

beforeEach(() => {
  motion.reduced = false;
  errors.mockClear();
  warnings.mockClear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  expect(errors).not.toHaveBeenCalled();
});

const ALL: [string, (title?: string) => ReactElement][] = [
  ['HeroFigure', (title) => <HeroFigure look={look} {...(title ? { title } : {})} />],
  ['HeroPortrait', (title) => <HeroPortrait look={look} {...(title ? { title } : {})} />],
  ['HeroPair', (title) => <HeroPair a={look} b={look} scene="pulling" {...(title ? { title } : {})} />],
  ['HeroSilhouette', (title) => <HeroSilhouette {...(title ? { title } : {})} />],
  ['ItemIcon', (title) => <ItemIcon baseId="gear-oar-plain" {...(title ? { title } : {})} />],
  ['SlotGlyph', (title) => <SlotGlyph slot="tool" {...(title ? { title } : {})} />],
  ['SkillIcon', (title) => <SkillIcon id="sk-loop-whipcord" {...(title ? { title } : {})} />],
  ['MarkIcon', (title) => <MarkIcon mark="lit" {...(title ? { title } : {})} />],
  ['CallingCrest', (title) => <CallingCrest calling="rigger" {...(title ? { title } : {})} />],
  ['MaterialIcon', (title) => <MaterialIcon id="mat-spare-line" {...(title ? { title } : {})} />],
  ['NodeGlyph', (title) => <NodeGlyph kind="camp" state="next" {...(title ? { title } : {})} />],
];

describe('every picture', () => {
  it.each(ALL)('%s is an image with a name, or hidden', (_, make) => {
    let svg = show(make('A name')).querySelector('svg')!;
    expect([svg.getAttribute('role'), svg.getAttribute('aria-label'), svg.querySelector('title')?.textContent]).toEqual(['img', 'A name', 'A name']);
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
    svg = show(make()).querySelector('svg')!;
    expect([svg.getAttribute('aria-hidden'), svg.getAttribute('role'), svg.getAttribute('focusable')]).toEqual(['true', null, 'false']);
    for (const k of ['width', 'height', 'viewBox']) expect(svg.getAttribute(k)).toBeTruthy();
  });
});

describe('HeroFigure', () => {
  it('draws the composed tree attribute for attribute', () => {
    const el = show(<HeroFigure look={look} gearArt={['gear-lantern-pole-brass']} pose="guard" animate={false} />).querySelector('svg')!;
    const uid = /rpga-(.+)-glow/.exec(el.querySelector('radialGradient')!.id)![1]!;
    const tree = composeHero({ look, gearArt: ['gear-lantern-pole-brass'], pose: 'guard', uid, animate: false });
    const paths = [...toSvgString(tree).matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
    expect([...el.querySelectorAll('path')].map((q) => q.getAttribute('d'))).toEqual(paths);
    expect(el.style.getPropertyValue('--rpg-ink')).toBe('#412F2A');
  });
  it('gives two figures on one page separate ids', () => {
    const el = show(<><HeroFigure look={look} aura="lit" /><HeroFigure look={look} aura="lit" /></>);
    const ids = [...el.querySelectorAll('[id]')].map((q) => q.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids.every((id) => /^[\w-]+$/.test(id))).toBe(true);
  });
  it('stands still when small, when asked, and with reduced motion', () => {
    const moves = (ui: ReactElement) => show(ui).innerHTML.includes('rpga-anim');
    expect(moves(<HeroFigure look={look} />)).toBe(true);
    expect(moves(<HeroFigure look={look} size={39} />)).toBe(false);
    expect(moves(<HeroFigure look={look} animate={false} />)).toBe(false);
    motion.reduced = true;
    expect(moves(<HeroFigure look={look} aura="dizzy" pose="cheer" key="r" />)).toBe(false);
    expect(moves(<HeroPair a={look} b={look} scene="high-paw" key="p" />)).toBe(false);
    expect(moves(<NodeGlyph kind="camp" state="next" key="n" />)).toBe(false);
    expect(moves(<ItemIcon baseId="gear-oar-plain" rarity={3} key="i" />)).toBe(false);
  });
  it('draws the figure when ids and lists make no sense', () => {
    const plain = show(<HeroFigure look={look} animate={false} />).innerHTML;
    expect(show(<HeroFigure look={look} animate={false} aura={'frosted' as 'lit'} gearArt={null as unknown as string[]} />).innerHTML).toBe(plain);
  });
  it('uses its default size when the size makes no sense', () => {
    for (const size of [0, -4, NaN, Infinity]) expect(show(<HeroFigure look={look} size={size} />).querySelector('svg')!.getAttribute('width')).toBe('96');
  });
  it('shows hats, collars and neck charms on a portrait, never tools or tails', () => {
    const el = show(<HeroPortrait look={look} gearArt={['gear-oar-plain', 'gear-brim-hat-kelp', 'gear-pendant-brass']} />);
    const names = [...el.querySelectorAll('[data-slot]')].map((q) => q.getAttribute('data-slot'));
    expect(names).toEqual(['body', 'garb', 'head', 'face', 'hat-back', 'ears', 'hat-front']);
  });
});

describe('HeroPair', () => {
  const trims = (el: HTMLElement) => [...el.querySelectorAll<SVGGElement>('[data-hero]')].map((q) => q.style.getPropertyValue('--rpg-trim'));
  it('swaps the trim of one look-alike, the same hero in either order', () => {
    const one = trims(show(<HeroPair a={look} b={look} scene="side-by-side" ids={['m1', 'm2']} />));
    const two = trims(show(<HeroPair a={look} b={look} scene="side-by-side" ids={['m2', 'm1']} />));
    expect(one[0]).toBe(look.palette.trim);
    expect(one[1]).not.toBe(look.palette.trim);
    expect(two).toEqual([one[1], one[0]]);
    expect(trims(show(<HeroPair a={look} b={look} scene="side-by-side" autoTrim={false} />))).toEqual([look.palette.trim, look.palette.trim]);
  });
  it('is as wide as its scene', () => {
    const svg = show(<HeroPair a={look} b={look} scene="pulling" size={64} />).querySelector('svg')!;
    expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual(['128', '64']);
  });
});

describe('HeroThumb', () => {
  it('is an image with alternative text when it has a title', () => {
    const img = show(<HeroThumb look={look} title="Mo" />).querySelector('img')!;
    expect([img.alt, img.getAttribute('width')]).toEqual(['Mo', '32']);
    expect(img.src.startsWith('data:image/svg+xml')).toBe(true);
    expect(show(<HeroThumb look={look} />).querySelector('img')!.alt).toBe('');
  });
});

describe('icons', () => {
  it('draws all 98 gear ids, and a parcel for anything else with one warning', () => {
    for (const id of ART_INDEX.gear) expect(show(<ItemIcon baseId="x" art={id} />).querySelector('svg')!.dataset.art).toBe(id);
    expect(warnings).not.toHaveBeenCalled();
    for (let i = 0; i < 3; i++) expect(show(<ItemIcon baseId="comet" key={i} />).querySelector('svg')!.dataset.art).toBe('parcel');
    expect(warnings).toHaveBeenCalledTimes(1);
  });
  it('marks tarred and ink things for a pale rim in Night Cove', () => {
    const rimmed = ART_INDEX.gear.filter((id) => show(<ItemIcon baseId={id} />).querySelector('.rpga-rim-item'));
    expect([...new Set(rimmed.map((id) => id.slice(id.lastIndexOf('-') + 1)))].sort()).toEqual(['dyed', 'ink', 'tarred']);
  });
  it('has four different frames, and pips that turn to diamonds at 4', () => {
    const frame = (rarity: Rarity) => show(<ItemIcon baseId="gear-oar-plain" rarity={rarity} />).querySelector('svg')!.innerHTML;
    expect(new Set(([0, 1, 2, 3] as Rarity[]).map(frame)).size).toBe(4);
    const pips = (plus: number) => [...show(<ItemIcon baseId="gear-oar-plain" plus={plus} />).querySelectorAll('[data-pip]')].map((q) => q.getAttribute('data-pip')![1]).join('');
    expect([-1, 0, 1, 3, 4, 5, 9, NaN].map(pips)).toEqual(['', '', 'i', 'iii', 'iiii', 'iiiii', 'iiiii', '']);
    expect(show(<ItemIcon baseId="gear-oar-plain" plus={5} />).querySelectorAll('[data-pip=diamond]')).toHaveLength(2);
    expect(host.querySelector('[data-twin]')).toBeNull();
    expect(show(<ItemIcon baseId="gear-oar-plain" twin />).querySelector('[data-twin]')).not.toBeNull();
  });
  it('draws the first 20 skill glyphs and the open paw for the rest, in the right roundel', () => {
    expect(Object.keys(SKILL_GLYPHS)).toEqual(GLYPHS.slice(0, 20));
    const glyph = (id: string) => show(<SkillIcon id={id} />).querySelector('svg')!.dataset.glyph;
    expect(['sk-step-in', 'sk-step-in-rigger', 'sk-whip', 'sk-whip-whipcord', 'sk-basic-breakwater', 'rubbish', 'sk-rigger'].map(glyph))
      .toEqual(['step-in', 'step-in', 'basic', 'basic', 'basic', 'basic', 'basic']);
    const edge = (id: string) => show(<SkillIcon id={id} />).querySelector('path')!.getAttribute('d');
    expect(new Set(CALLINGS.map((c) => edge(`sk-loop-${c}`))).size).toBe(6);
    expect(edge('sk-from-the-future-rigger')).toBe(edge('sk-loop-rigger'));
  });
  it('tells marks, crests and map states apart by shape', () => {
    const d = (ui: ReactElement) => show(ui).querySelector('path')!.getAttribute('d');
    expect(new Set(MARKS.map((m) => show(<MarkIcon mark={m} />).querySelector('svg')!.dataset.shape)).size).toBe(6);
    expect(new Set(CALLINGS.map((c) => d(<CallingCrest calling={c} />))).size).toBe(6);
    const bare = (kind: (typeof NODE_KINDS)[number], state: NodeState) => show(<NodeGlyph kind={kind} state={state} />).innerHTML.replace(/var\([^)]*\)|opacity="[^"]*"/g, '');
    for (const kind of NODE_KINDS) expect(new Set((['ahead', 'next', 'here', 'done'] as const).map((s) => bare(kind, s))).size).toBe(4);
    expect(new Set(NODE_KINDS.map((k) => bare(k, 'here'))).size).toBe(8);
  });
  it('draws materials with or without the prefix, and quietly ties a sack for the rest', () => {
    const art = (id: string) => show(<MaterialIcon id={id} />).querySelector('svg')!;
    expect(art('ember-salt').innerHTML).toBe(art('mat-ember-salt').innerHTML);
    expect(art('sun-plum').dataset.art).toBe('sack');
    const looks = new Set(Array.from({ length: 200 }, (_, i) => art(`food-${i}`).innerHTML));
    expect(looks.size).toBe(25);
    expect(warnings).not.toHaveBeenCalled();
  });
});

describe('Fx', () => {
  it.each(FX_KINDS)('%s calls back exactly once, just after it ends', (kind) => {
    vi.useFakeTimers();
    const done = vi.fn();
    show(<StrictMode><Fx kind={kind} onDone={done} /></StrictMode>);
    expect(host.innerHTML).toContain('rpga-anim-fx');
    act(() => { vi.advanceTimersByTime(FX_MS[kind] + 29); });
    expect(done).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    show(<StrictMode><Fx kind={kind} onDone={done} size={50} /></StrictMode>);
    act(() => { vi.advanceTimersByTime(9000); });
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('never calls back after it is gone, and always calls the newest callback', () => {
    vi.useFakeTimers();
    const [early, late] = [vi.fn(), vi.fn()];
    show(<Fx kind="spark" onDone={early} />);
    show(<Fx kind="spark" onDone={late} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect([early.mock.calls.length, late.mock.calls.length]).toEqual([0, 1]);
    show(<Fx kind="glow" onDone={early} />);
    show(<p />);
    act(() => { vi.advanceTimersByTime(9000); });
    expect(early).not.toHaveBeenCalled();
  });
  it('fades the still frame itself, because the platform cuts CSS animations short', () => {
    motion.reduced = true;
    const animate = vi.fn((..._: unknown[]) => undefined);
    const proto = SVGElement.prototype as unknown as { animate?: unknown };
    const before = proto.animate;
    proto.animate = animate;
    try {
      show(<Fx kind="splash" />);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.calls[0]![1]).toMatchObject({ duration: 240 });
    } finally { proto.animate = before; }
  });
  it('shows one still frame with reduced motion and is done by 260 ms', () => {
    motion.reduced = true;
    vi.useFakeTimers();
    for (const kind of FX_KINDS) {
      const done = vi.fn();
      show(<Fx key={kind} kind={kind} at={[20, 80]} onDone={done} />);
      expect(host.innerHTML).not.toContain('rpga-anim');
      const svg = host.querySelector('svg')!;
      expect([svg.style.left, svg.style.top, svg.getAttribute('aria-hidden')]).toEqual(['20%', '80%', 'true']);
      act(() => { vi.advanceTimersByTime(260); });
      expect(done).toHaveBeenCalledTimes(1);
    }
  });
});

describe('gallery', () => {
  it('renders every section with unique ids', async () => {
    // The bitmap check waits for a picture to decode; here it never can, and the test says when.
    const refuse: (() => void)[] = [];
    vi.stubGlobal('Image', class { src = ''; decode = () => new Promise<void>((_, no) => { refuse.push(() => no(new Error('no pictures here'))); }); });
    await act(async () => { root.render(<RpgArtGallery />); });
    await act(async () => { for (const f of refuse) f(); });
    vi.unstubAllGlobals();
    expect(host.querySelector('[data-bitmap]')!.getAttribute('data-bitmap')).toBe('unavailable');
    const el = host;
    expect(el.querySelectorAll('section')).toHaveLength(13);
    const ids = [...el.querySelectorAll('svg [id]')].map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(el.querySelectorAll('[data-art-hash]')).toHaveLength(3);
  }, 60_000);
});
