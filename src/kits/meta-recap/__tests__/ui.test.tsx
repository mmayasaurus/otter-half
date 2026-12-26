// @vitest-environment happy-dom
// The screens on the fake Raft: what is on them, in which order, and what one press does.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EngineProvider, type Engine } from '../engine';
import { EMPTY_LIVE, type Live } from '../port';
import { createRecapStore } from '../store';
import { createFakeRaft, noon } from '../testing/fake';
import { AshoreCards } from '../ui/AshoreCards';
import { RaftDayTile, ReportTile } from '../ui/HomeTiles';
import { ReportDaySetting } from '../ui/ReportDaySetting';
import { TideReportScreen } from '../ui/TideReportScreen';
import { ANA, BO } from './fixtures';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
vi.setConfig({ testTimeout: 15_000 }); // whole screens, on a machine that may be busy; as in dev/demo.test.tsx
// reduced motion: happy-dom has no element.animate
vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: media.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
Element.prototype.animate ??= () => ({}) as Animation;

const LIVE: Live = { ...EMPTY_LIVE, ready: true, togetherDays: 7, bondLevel: 3 };
let root: Root | null = null;
let host: HTMLElement;
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host.remove();
});

async function setup(now = noon('2026-12-13')) {
  const raft = createFakeRaft({ createdAt: noon('2026-12-01'), now });
  const [a, b] = [ANA, BO].map((id) => {
    const phone = raft.phone(id);
    const store = createRecapStore(phone.platform, phone.services);
    store.setLive(LIVE);
    store.start();
    return { phone, store };
  });
  const engine: Engine = {
    store: a.store,
    parts: { RewardChips: ({ receipt }) => <i data-chip={receipt.shells + receipt.pearls} />, KeepsakeCardView: ({ card }) => <i>{card.title}</i> },
    useOtters: () => [ANA, BO].map((id) => ({ id, name: id, look: { fur: '#a9653a', belly: '#f7e0bb', eyes: 'round' } })),
    useAnswersOpen: () => false,
  };
  const show = async (ui: React.ReactNode) => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    await act(async () => root!.render(<EngineProvider engine={engine}>{ui}</EngineProvider>));
  };
  return { raft, a, b, show };
}
const button = (name: string): HTMLButtonElement => {
  const found = [...host.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent?.trim()) === name);
  if (!found) throw new Error(`no button "${name}" in: ${[...host.querySelectorAll('button')].map((x) => x.textContent).join(' | ')}`);
  return found;
};
const press = (name: string) => act(async () => button(name).click());
/** A card takes a moment to turn; until then another press is a bounce. */
const settle = () => new Promise((r) => setTimeout(r, 280));

describe('one report', () => {
  it('reveals three cards, one at a time, and opens only at the end', async () => {
    const { raft, a, b, show } = await setup();
    raft.wake({ id: 'w', at: noon('2026-12-09'), actorIds: [ANA, BO] });
    await a.store.ensureCurrent();
    await show(<TideReportScreen params={{ '*': '2026-W50' }} />);
    const slot = () => [...host.querySelectorAll('[data-slot]')].map((x) => x.getAttribute('data-slot'));
    expect(slot()).toEqual(['moment']);
    expect(host.textContent).toContain('Ana and Bo finished a round');
    const spoken = () => host.querySelector('[aria-live]')!.textContent;
    expect(spoken()).toBe('');
    await press('Next');
    expect(slot()).toEqual(['number']);
    expect(spoken()).toContain(host.querySelector('[data-slot] p')!.textContent);
    await settle();
    await press('Back one card');
    expect(slot()).toEqual(['moment']);
    for (const name of ['number', 'suggestion']) {
      await settle();
      await press('Next');
      expect(slot()).toEqual([name]);
    }
    expect(a.store.homeReport()).not.toBeNull();
    await settle();
    await press('Next');
    expect(slot()).toEqual([]);
    expect(a.store.homeReport()).toBeNull();
    expect(b.store.homeReport()).not.toBeNull();
    await press('Keep in the Logbook');
    expect(raft.cards.size).toBe(1);
    expect(host.textContent).not.toContain('Keep in the Logbook');
  });
  it('takes a bouncing thumb for one tap, and has nothing to close where Next was', async () => {
    const { raft, a, show } = await setup();
    raft.wake({ id: 'w', at: noon('2026-12-09') });
    await a.store.ensureCurrent();
    await show(<TideReportScreen params={{ '*': '2026-W50' }} />);
    await press('Next');
    await press('Next');
    expect(host.querySelector('[data-slot]')?.getAttribute('data-slot')).toBe('number');
    await settle();
    await press('Next');
    await settle();
    await press('Next');
    expect([...host.querySelectorAll('footer button')].map((x) => x.getAttribute('aria-label') ?? x.textContent)).toEqual(['Back one card']);
    expect(button('Done').closest('main')).not.toBeNull();
  });
  it('keeps heading and link apart on a card', async () => {
    const { raft, a, show } = await setup();
    raft.wake({ id: 'w', at: noon('2026-12-09') });
    await a.store.ensureCurrent();
    await a.store.markOpened('report:2026-W50');
    await show(<TideReportScreen params={{ '*': '2026-W50' }} />);
    for (const card of host.querySelectorAll('[data-slot]')) {
      expect(card.querySelectorAll('h2')).toHaveLength(1);
      expect(card.querySelector('button h2')).toBeNull();
      expect(card.querySelector('button')?.textContent).toMatch(/^(See|Take|Open|Float) /);
    }
  });
  it('leads from "In the Logbook" to the page itself', async () => {
    const { raft, a, show } = await setup();
    raft.wake({ id: 'w', at: noon('2026-12-09') });
    await a.store.ensureCurrent();
    await a.store.markOpened('report:2026-W50');
    await a.store.keep('2026-W50');
    await show(<TideReportScreen params={{ '*': '2026-W50' }} />);
    await act(async () => [...host.querySelectorAll('button')].find((x) => x.textContent?.includes('In the Logbook'))!.click());
    expect(window.location.pathname).toBe('/logbook/cards/recap.week.2026-W50');
  });
  it('stacks all three on a later visit', async () => {
    const { raft, a, show } = await setup();
    raft.wake({ id: 'w', at: noon('2026-12-09') });
    await a.store.ensureCurrent();
    await a.store.markOpened('report:2026-W50');
    await show(<TideReportScreen params={{ '*': '2026-W50' }} />);
    expect(host.querySelectorAll('[data-slot]')).toHaveLength(3);
  });
  it('has a calm page for a week without a report, and for a shelf without one', async () => {
    const { show } = await setup();
    await show(<TideReportScreen params={{ '*': '2020-W01' }} />);
    expect(host.querySelectorAll('h2').length).toBeGreaterThan(0);
    await act(async () => root!.unmount());
    host.remove();
    await show(<TideReportScreen params={{ '*': '' }} />);
    expect(host.textContent).toContain('Tide Report');
  });
});

describe('a Raft Day', () => {
  it('shows the question, leads to the Almanac for the answers, and pays nothing itself', async () => {
    const { raft, a, show } = await setup(noon('2027-01-01'));
    a.store.setLive({ ...LIVE, pairedDay: '2026-12-01', raftDay: { n: 1, date: '2027-01-01', question: { id: 'q', text: 'What did the tide bring us?' } } });
    await a.store.ensureCurrent();
    await show(<TideReportScreen params={{ '*': 'raft-day/2027-01' }} />);
    expect(host.textContent).toContain('What did the tide bring us?');
    expect(host.querySelector('[data-chip]')).toBeNull();
    expect(a.store.homeRaftDay()).toBeNull();
    expect(raft.grants.size).toBe(0);
    await press('Answer together');
    expect(window.location.pathname).toBe('/almanac/raft-days/1');
  });
});

describe('home', () => {
  it('shows a tile until it is tucked away', async () => {
    const { raft, a, show } = await setup();
    raft.wake({ id: 'w', at: noon('2026-12-09') });
    await a.store.ensureCurrent();
    await show(<><ReportTile /><RaftDayTile /></>);
    expect(host.querySelectorAll('button')).toHaveLength(2);
    await press('Tuck away');
    expect(host.textContent).toBe('');
  });
  it('welcomes back with three cards and pays the gift once', async () => {
    const { raft, a, show } = await setup(noon('2026-12-02'));
    await a.store.ensureCurrent();
    raft.advanceDays(5);
    await a.store.ensureCurrent();
    await show(<AshoreCards />);
    expect(host.querySelectorAll('.snap-start')).toHaveLength(3);
    await press('Open');
    expect(host.querySelector('[data-chip="15"]')).not.toBeNull();
    await press('Got it');
    expect(host.querySelectorAll('.snap-start')).toHaveLength(0);
    expect([...raft.grants.keys()].filter((k) => k.startsWith('milestone.welcome-back'))).toHaveLength(1);
  });
});

describe('settings', () => {
  it('changes the weekday for both phones and hides it when reports are off', async () => {
    const { a, b, show } = await setup();
    await show(<ReportDaySetting />);
    await press('Wed');
    expect(b.store.settings()).toEqual({ dow: 3, weekly: true });
    await act(async () => host.querySelector<HTMLButtonElement>('[role="switch"]')!.click());
    expect(a.store.settings().weekly).toBe(false);
    expect(host.textContent).not.toContain('Wed');
  });
});
