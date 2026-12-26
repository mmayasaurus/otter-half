// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { Doc } from '@/core/sdk';
import { firstDoc, passDoc, readWell, type WellDoc } from './coop';
import { turnDriver } from './coopDriver';
import { IN } from './rules';
import { useReplay, wasSeen, type Replay } from './useReplay';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const well = (): Doc<WellDoc> => {
  const first = firstDoc(31, 'me');
  const d = turnDriver({ start: readWell(first)!, mine: '', theirs: '' });
  for (let i = 0; i < 3; i++) {
    d.tick([IN.DROP]);
    for (let s = 0; s < 60; s++) d.tick([]);
  }
  return { id: 'voyage-3', rev: 2, data: passDoc(first, d.actions, 'me', 'you').next } as unknown as Doc<WellDoc>;
};

let root: Root;
let now: Replay;
function Probe({ doc, auto, onEnd }: { doc: Doc<WellDoc>; auto: boolean; onEnd?: () => void }): null {
  now = useReplay(doc, auto);
  if (onEnd) now.onEnd(onEnd);
  return null;
}
const mount = async (doc: Doc<WellDoc>, auto: boolean, onEnd?: () => void): Promise<void> => {
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe doc={doc} auto={auto} onEnd={onEnd} />));
};
const play = (steps: number): Promise<void> => act(async () => {
  for (let i = 0; i < steps; i++) now.driver?.tick([]);
});

describe('watching the last turn', () => {
  afterEach(() => act(async () => root.unmount()));

  it('starts by itself, takes the strip along and ends once', async () => {
    const doc = well();
    let ends = 0;
    expect(wasSeen(doc)).toBe(false);
    await mount(doc, true, () => (ends += 1));
    expect(now.driver).not.toBeNull();
    expect(now.state?.placed).toBe(0);
    await play(60);
    expect(now.state?.placed).toBe(1);
    await play(300);
    expect(now.driver).toBeNull();
    expect(now.state).toBeNull();
    expect(ends).toBe(1);
    expect(wasSeen(doc)).toBe(true);
  });

  it('starts from the beginning when asked again, and can be skipped', async () => {
    await mount(well(), false);
    expect(now.driver).toBeNull();
    await act(async () => now.watch());
    await play(120);
    expect(now.state!.placed).toBeGreaterThan(0);
    await act(async () => now.watch());
    expect(now.state?.placed).toBe(0);
    await act(async () => now.stop());
    expect(now.driver).toBeNull();
  });

  it('has nothing to show before the first pass', async () => {
    await mount({ id: 'voyage-1', rev: 1, data: firstDoc(1, 'me') } as unknown as Doc<WellDoc>, true);
    expect(now.driver).toBeNull();
    expect(now.state).toBeNull();
  });
});
