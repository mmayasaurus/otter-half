// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StageBadge, TraitBars } from './badges';
import { FloatBackdrop } from './FloatBackdrop';
import { Otter } from './Otter';
import { alike, holdPlace, OtterPairView, slotCentre } from './OtterPair';
import { provisionalProfile } from './profile.logic';
import { CORE_POSES, POSE_IDS } from './rig/poses';
import { STAGES } from './stages';
import type { OtterLook, PairScene } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let mounted: { root: Root; host: HTMLElement }[] = [];
const unmountAll = (): void => {
  for (const { root, host } of mounted) { act(() => root.unmount()); host.remove(); }
  mounted = [];
};
afterEach(unmountAll);
function render(node: ReactNode): { container: HTMLElement; rerender: (n: ReactNode) => void; unmount: () => void } {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  mounted.push({ root, host: container });
  act(() => root.render(node));
  return { container, rerender: (n) => act(() => root.render(n)), unmount: unmountAll };
}
/** Elements with a role (explicit, or a button) and, when given, an exact accessible name. */
const byRole = (role: 'img' | 'button', name?: string): Element[] => [...document.body.querySelectorAll(role === 'button' ? 'button' : `[role="${role}"]`)]
  .filter((e) => name === undefined || e.getAttribute('aria-label') === name);
const tap = (el: Element | undefined): void => act(() => (el as HTMLElement).click());
const LOOK: OtterLook = { coat: 'ember', muzzle: 'cream', eyes: 'bright', whiskers: 'curly', cheeks: 'freckles', bibSeed: 'a', worn: { head: 'hat-limpet' } };
const who = (id: string, name: string) => ({ color: '#3E8E9A', profile: { ...provisionalProfile(id, 0), name, provisional: false } });

describe('Otter', () => {
  it('draws every pose at every stage without a broken number', { timeout: 30_000 }, () => {
    for (const s of STAGES) for (const pose of s.id === 'fluff' ? POSE_IDS : CORE_POSES) {
      const html = renderToStaticMarkup(<Otter look={LOOK} stage={s.id} pose={pose} />);
      expect(/NaN|undefined|Infinity/.test(html), `${pose} at ${s.id}`).toBe(false);
    }
    expect(CORE_POSES).toHaveLength(12);
  });
  it('is one named picture, and a real button when it can be tapped', () => {
    const onTap = vi.fn();
    const { rerender } = render(<Otter look={LOOK} label="Kombu" />);
    expect(byRole('img', 'Kombu')).toHaveLength(1);
    rerender(<Otter look={LOOK} label="Kombu" onTap={onTap} size={30} />);
    tap(byRole('button', 'Kombu')[0]);
    expect(onTap).toHaveBeenCalledOnce();
  });
  it('moves a breath without touching the drawing, and lets go of it after', () => {
    const drawn = (): string => container.innerHTML.replace(/ ?transform: [^;"]*;/g, '').replace(/ style=""/g, '');
    const { container, rerender } = render(<Otter look={LOOK} breath={0.2} previewLook={{ coat: 'kelp' }} />);
    const before = drawn();
    const belly = container.querySelector<SVGElement>('.ok-belly')!;
    rerender(<Otter look={LOOK} breath={1} previewLook={{ coat: 'kelp' }} />);
    expect(belly.style.transform).toBe('scale(1.0300, 1.0600)');
    expect(container.querySelector('.ok-belly')).toBe(belly);
    expect(drawn()).toBe(before);
    rerender(<Otter look={LOOK} breath={1} pose="hug" previewLook={{ coat: 'kelp' }} />);
    for (const el of container.querySelectorAll<SVGElement>('.ok-belly, .ok-rise, .ok-headrise, .ok-ripple')) expect(el.style.transform).not.toBe('');
    rerender(<Otter look={LOOK} previewLook={{ coat: 'kelp' }} />);
    expect([...container.querySelectorAll<SVGElement>('g')].filter((g) => g.style.transform !== '')).toEqual([]);
  });
  it('stands still when asked', () => {
    const { container } = render(<Otter look={LOOK} pose="cheer" animate={false} />);
    const moving = [...container.querySelectorAll('.ok-a')].map((e) => e.getAttribute('class'));
    expect(moving.every((c) => c!.includes('ok-a-blink-soft'))).toBe(true);
  });
  it('previews an item, and an empty slot', () => {
    const plain = render(<Otter look={LOOK} />).container.innerHTML;
    const bare = render(<Otter look={LOOK} preview={{ head: null }} />).container.innerHTML;
    const other = render(<Otter look={LOOK} preview={{ head: 'crown-seagrass' }} />).container.innerHTML;
    expect(new Set([plain, bare, other]).size).toBe(3);
  });
});

describe('OtterPair', () => {
  const [a, b] = [who('a', 'Miso'), who('b', 'Nori')];
  it('names every scene, with and without someone away', { timeout: 30_000 }, () => {
    for (const scene of ['float', 'raft-up', 'kelp-solo', 'side-by-side', 'cheer', 'hug', 'loom'] as PairScene[]) for (const away of [[], ['a'], ['b'], ['a', 'b']]) {
      const html = renderToStaticMarkup(<OtterPairView scene={scene} left={a} right={b} away={away} />);
      const named = html.match(/<[^>]*role="img"[^>]*>/)?.[0] ?? '';
      expect(/aria-label="[^"]*(Miso|Nori)/.test(named), `${scene}: ${named}`).toBe(true);
      expect(/NaN|undefined/.test(html)).toBe(false);
    }
    render(<OtterPairView scene="float" left={a} />);
    expect(byRole('img')[0]!.getAttribute('aria-label')).toContain('ready for your partner');
  });
  it('breathes as a raft, and redraws only for new data', () => {
    const { container, rerender } = render(<OtterPairView scene="raft-up" left={a} right={b} faces={['calm', 'calm']} breath={0} />);
    rerender(<OtterPairView scene="raft-up" left={{ ...a }} right={{ ...b }} faces={['calm', 'calm']} breath={1} />);
    expect(container.querySelector<SVGElement>('.ok-raft-live')!.style.transform).toBe('rotate(1.20deg)');
    expect(alike({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    for (const other of [{ a: [1, { b: 3 }] }, { a: [1] }, { c: 1 }, { a: { 0: 1, 1: { b: 2 } } }, null]) expect(alike({ a: [1, { b: 2 }] }, other)).toBe(false);
  });
  it('fades a new coat and drops in a new scarf, but only for the otter that changed', () => {
    const [dressed, coated] = [structuredClone(a), structuredClone(a)];
    dressed.profile.look.worn = { neck: 'scarf-kelp-frond' };
    coated.profile.look = { ...dressed.profile.look, coat: a.profile.look.coat === 'ember' ? 'storm' : 'ember' };
    for (const scene of ['float', 'hug'] as const) {
      const { container, rerender } = render(<OtterPairView scene={scene} left={a} right={b} />);
      const count = (c: string): number => container.querySelectorAll(c).length;
      rerender(<OtterPairView scene={scene} left={dressed} right={b} />);
      expect([count('.ok-equip'), count('.ok-fade-out')]).toEqual([1, 0]);
      rerender(<OtterPairView scene={scene} left={coated} right={b} />);
      expect(count('.ok-fade-out')).toBe(scene === 'hug' ? 2 : 1); // a hugging otter is drawn in two layers
      rerender(<OtterPairView scene={scene} left={b} right={a} />);
      expect(count('.ok-fade-out')).toBe(0);
      unmountAll();
    }
    const guess = { ...a, loading: true };
    const { container, rerender } = render(<OtterPairView scene="float" left={guess} right={b} />);
    rerender(<OtterPairView scene="float" left={coated} right={b} />);
    expect(container.querySelector('.ok-fade-out, .ok-equip')).toBeNull();
    rerender(<OtterPairView scene="float" animate={false} left={a} right={b} />);
    expect(container.querySelector('.ok-fade-out, .ok-equip')).toBeNull();
  });
  it('gives a scene of its own the same places for two holding otters', () => {
    const grown = holdPlace('left', 'raftmate');
    expect(holdPlace('right', 'raftmate').x).toBeCloseTo(-grown.x, 6);
    expect(grown.x * 150 + 200).toBeCloseTo(slotCentre('raft-up', 0, 'raftmate')[0], 6);
    for (const { id } of STAGES) {
      // a smaller otter has a shorter arm: nearer and higher by the same share, so its paw is where a grown one's is
      const k = (holdPlace('left', id).x - 0.02) / (grown.x - 0.02);
      expect(holdPlace('left', id).y / grown.y, id).toBeCloseTo(k, 6);
    }
    expect(holdPlace('left', 'fluff').y / grown.y).toBeCloseTo(0.72, 6);
  });
  it('tells which otter was tapped', () => {
    const onTap = vi.fn();
    render(<OtterPairView scene="raft-up" left={a} right={b} onTap={onTap} />);
    tap(byRole('button', 'Nori')[0]);
    expect(onTap).toHaveBeenCalledWith('b');
  });
});

describe('the rest', () => {
  it('draws every sky and weather', { timeout: 30_000 }, () => {
    for (const timeOfDay of ['dawn', 'day', 'dusk', 'night'] as const) for (const weather of ['clear', 'mist', 'drizzle', 'snow', 'glimmer'] as const) for (const kelp of [0, 0.5, 1]) {
      expect(renderToStaticMarkup(<FloatBackdrop timeOfDay={timeOfDay} weather={weather} kelp={kelp} tide="low"><i>x</i></FloatBackdrop>)).not.toMatch(/NaN|undefined/);
    }
  });
  it('uses words, not numbers, for traits', () => {
    const { container } = render(<><TraitBars traits={{ pluck: 84, wonder: 63, tenderness: 48, mischief: 12, stillness: 55 }} /><StageBadge stage="keystone" /></>);
    expect(container.textContent).toContain('Brimming with pluck');
    expect(container.textContent).toContain('A hint of mischief');
    expect(container.textContent).not.toMatch(/\d/);
    expect(byRole('img', 'Keystone')).toHaveLength(1);
  });
});
