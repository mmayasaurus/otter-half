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
import { OtterPairView } from './OtterPair';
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
  it('moves a breath through variables, without touching the drawing', () => {
    const { container, rerender } = render(<Otter look={LOOK} breath={0.2} previewLook={{ coat: 'kelp' }} />);
    const svg = container.querySelector('svg')!;
    const before = svg.innerHTML;
    const first = svg.firstElementChild;
    rerender(<Otter look={LOOK} breath={0.9} previewLook={{ coat: 'kelp' }} />);
    expect(svg.style.getPropertyValue('--ok-r')).toBe('0.900');
    expect(svg.innerHTML).toBe(before);
    expect(svg.firstElementChild).toBe(first);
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
