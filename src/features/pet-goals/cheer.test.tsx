// @vitest-environment happy-dom
// The kit cannot attach cheers yet, so this drives the ribbon with a made-up CareResult.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CareEntry, CareItem, CareResult } from '@/kits/pet-cove-kit';

const partner = vi.hoisted(() => vi.fn((_: unknown) => Promise.resolve()));
vi.mock('@/core/services', async (load) => ({ ...(await load<object>()), notify: { partner } }));
vi.mock('@/kits/pet-otter-kit', () => ({
  OtterAvatar: ({ memberId }: { memberId: string }) => <i data-otter={memberId} />,
  OtterReaction: ({ memberId }: { memberId: string }) => <i data-otter={memberId} />,
  useMyOtter: () => ({ name: 'Bramble' }),
  usePartnerOtter: () => ({ name: 'Pip' }),
}));

import { FinishLineCheer, RibbonGlyph } from './components/FinishLineCheer';
import { clearRibbons, keepRibbon, ribbonFor, useRibbons } from './ribbons';

const item = { id: 'g1', title: 'Sketch' } as CareItem;
const entry = (share: CareEntry['share'], id = 'e1'): CareEntry => ({ id, refId: 'g1', by: 'me', share }) as CareEntry;
const result = (e: CareEntry, cheer = true): CareResult => ({ entry: e, ...(cheer && { cheer: { from: 'them', text: 'Look at you go.' } }) }) as CareResult;

function Row({ entries }: { entries: CareEntry[] }): ReactNode {
  const ribbon = ribbonFor(item, entries, useRibbons());
  if (!ribbon) return <p>plain row</p>;
  return ribbon.folded ? <RibbonGlyph entryId={ribbon.entryId} /> : <FinishLineCheer ribbon={ribbon} />;
}

let root: Root;
let host: HTMLElement;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true; // happy-dom rejects a cancelled animation, browsers do not mind
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  partner.mockClear();
  clearRibbons();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});
const render = (entries: CareEntry[]): Promise<void> => act(async () => root.render(<Row entries={entries} />));
const button = (text: string): HTMLButtonElement | undefined =>
  [...host.querySelectorAll('button')].find((b) => (b.textContent + (b.getAttribute('aria-label') ?? '')).includes(text));

describe('a cheer at the finish line', () => {
  it('is kept once per tick, and only when there is one', () => {
    expect(keepRibbon(result(entry('full'), false))).toBeNull();
    const first = keepRibbon(result(entry('full')));
    expect(keepRibbon(result(entry('full')))).toBe(first);
  });

  it("shows the words and the partner's otter, and sends one paw-wave at most", async () => {
    const e = entry('full');
    keepRibbon(result(e));
    await render([e]);
    expect(host.textContent).toContain('Look at you go.');
    expect(host.textContent).toContain('Pip left this at the finish line.');
    expect(host.querySelector('[data-otter="them"]')).not.toBeNull();
    const wave = button('Send a paw-wave');
    await act(async () => { wave?.click(); wave?.click(); });
    expect(partner).toHaveBeenCalledTimes(1);
    expect(partner.mock.calls[0][0]).toMatchObject({ feature: 'pet-goals', title: 'Bramble found your cheer at the finish line', key: 'pet-goals:wave:e1' });
    expect(button('Waved.')?.disabled).toBe(true);
    await act(async () => button('Waved.')?.click());
    expect(partner).toHaveBeenCalledTimes(1);
  });

  it('rolls up by itself, opens again, and leaves with the tick', async () => {
    const e = entry('full');
    keepRibbon(result(e));
    await render([e]);
    await act(async () => { vi.advanceTimersByTime(6100); });
    expect(host.textContent).not.toContain('Look at you go.');
    await act(async () => button('Open the cheer again')?.click());
    expect(host.textContent).toContain('Look at you go.');
    await render([]);
    expect(host.textContent).toBe('plain row');
  });

  it('offers no wave for a goal the partner cannot see', async () => {
    const e = entry('me');
    keepRibbon(result(e));
    await render([e]);
    expect(host.textContent).toContain('Look at you go.');
    expect(button('Send a paw-wave')).toBeUndefined();
  });
});
