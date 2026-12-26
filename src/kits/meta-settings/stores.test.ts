// The privacy and two-key stores against a small in-memory data layer.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const DAY = 86_400_000;

const fake = vi.hoisted(() => {
  const state = {
    docs: new Map<string, { data: Record<string, unknown>; rev: number; locked?: boolean }>(),
    loading: new Set<string>(),
    listeners: new Map<string, Set<() => void>>(),
    partner: { id: 'kit', name: 'Kit' } as { id: string; name: string } | null,
    now: 1_800_000_000_000,
    reachable: true,
    keys: { mine: false, theirs: false },
    sent: [] as Record<string, unknown>[],
    withdrawn: [] as string[],
    feed: [] as Record<string, unknown>[],
  };
  const patch = (into: Record<string, unknown>, from: Record<string, unknown>): Record<string, unknown> => {
    const out = { ...into };
    for (const [k, v] of Object.entries(from)) {
      const nested = typeof v === 'object' && v !== null && !Array.isArray(v);
      out[k] = nested ? patch((out[k] as Record<string, unknown>) ?? {}, v as Record<string, unknown>) : v;
    }
    return out;
  };
  const tell = (coll: string) => state.listeners.get(coll)?.forEach((fn) => fn());
  const write = (coll: string, id: string, data: Record<string, unknown>) => {
    const key = `${coll}/${id}`;
    state.docs.set(key, { data, rev: (state.docs.get(key)?.rev ?? 0) + (state.reachable ? 1 : 0) });
    tell(coll);
  };
  return { state, patch, write, tell };
});

vi.mock('@/core/sdk', () => {
  const { state, patch, write } = fake;
  return {
    now: () => state.now,
    session: {
      get: () => ({ status: 'ready', me: { id: 'sam', name: 'Sam' }, partner: state.partner }),
      subscribe: () => () => undefined,
    },
    db: {
      get: (coll: string, id: string) => state.docs.get(`${coll}/${id}`),
      isLoading: (coll: string) => state.loading.has(coll),
      load: async () => undefined,
      merge: async (coll: string, id: string, data: Record<string, unknown>) =>
        write(coll, id, patch(state.docs.get(`${coll}/${id}`)?.data ?? {}, data)),
      update: async (coll: string, id: string, fn: (cur?: Record<string, unknown>) => Record<string, unknown>) => {
        if (!state.reachable) throw new Error('offline');
        write(coll, id, fn(state.docs.get(`${coll}/${id}`)?.data));
      },
      subscribe: (coll: string, fn: () => void) => {
        const set = state.listeners.get(coll) ?? new Set();
        state.listeners.set(coll, set.add(fn));
        return () => set.delete(fn);
      },
    },
    useDoc: () => ({}), useSession: () => ({}),
  };
});
vi.mock('@/core/services', () => ({
  settings: {
    getOptIn: () => ({ ...fake.state.keys }),
    setOptIn: async (_id: string, on: boolean) => {
      fake.state.keys.mine = on;
    },
  },
  useMutualOptIn: () => ({}),
  notify: { clear: async (key: string, o: { who?: string } = {}) => void fake.state.withdrawn.push(`${key} from ${o.who ?? 'both'}`) },
}));
vi.mock('@/core/notify', () => ({
  notify: {
    send: async (n: Record<string, unknown>) => void fake.state.sent.push(n),
  },
}));
vi.mock('@/core/feed', () => ({ feed: { post: async (p: Record<string, unknown>) => void fake.state.feed.push(p) } }));

const privacy = await import('./privacy/store');
const consent = await import('./consent/store');
const { state } = fake;

beforeEach(() => {
  state.docs.clear();
  state.loading.clear();
  state.partner = { id: 'kit', name: 'Kit' };
  state.reachable = true;
  state.keys = { mine: false, theirs: false };
  state.sent.length = state.withdrawn.length = state.feed.length = 0;
});

const levels = (l: Record<string, string>, rev = 1) => state.docs.set('meta-settings.privacy/sam', { data: { v: 1, levels: l }, rev });

describe('share levels', () => {
  const post = { kind: 'k', moduleId: 'pet-checkin', line: 'full', actors: ['sam'] };

  it('keeps every topic private until the server version of my document is here', () => {
    for (const topic of ['mood', 'goals', 'journal', 'play', 'presence', 'purchases'] as const) {
      expect(privacy.partnerMaySee(topic, 'sam')).toBe('private');
      expect(privacy.isSilent(topic)).toBe(true);
    }
    levels({ mood: 'full' }, 0); // only written on this phone so far
    expect(privacy.effectiveShare('mood')).toBe('private');
    expect(privacy.presenceDetail()).toBe('napping');
    levels({ mood: 'full' });
    expect(privacy.effectiveShare('mood')).toBe('full');
    expect(privacy.effectiveShare('mood', 'private')).toBe('private');
    expect(privacy.partnerMaySee('mood', 'kit')).toBe('full');
    expect(privacy.partnerMaySee('mood', 'stranger')).toBe('private');
  });

  it('posts the variant the level allows, and nothing when private', async () => {
    const both = { full: post, summary: { ...post, line: 'summary' } };
    levels({ mood: 'private' });
    expect(await privacy.postIfShared('mood', both)).toBe('kept-private');
    levels({ mood: 'summary' });
    expect(await privacy.postIfShared('mood', both)).toBe('posted-summary');
    expect(await privacy.postIfShared('mood', { full: post })).toBe('kept-private');
    levels({ mood: 'full' });
    expect(await privacy.postIfShared('mood', both, 'private')).toBe('kept-private');
    expect(await privacy.postIfShared('mood', both)).toBe('posted-full');
    expect(state.feed.map((p) => p.line)).toEqual(['summary', 'full']);
  });

  it('gives up and stays quiet when the levels never arrive', async () => {
    vi.useFakeTimers();
    state.reachable = false;
    const result = privacy.postIfShared('mood', { full: post });
    await vi.advanceTimersByTimeAsync(privacy.POST_WAIT_MS + 10);
    expect(await result).toBe('kept-private');
    expect(state.feed).toEqual([]);
    state.reachable = true;
    await vi.advanceTimersByTimeAsync(61_000); // the retry loop finds the server and ends
    vi.useRealTimers();
    expect(privacy.effectiveShare('mood')).toBe('summary');
  });

  it('changes one level without touching the others, and explains lowering once', async () => {
    levels({ mood: 'full', goals: 'full' });
    expect(await privacy.setMyLevel('mood', 'summary')).toBe(true);
    expect(await privacy.setMyLevel('goals', 'private')).toBe(false);
    expect([privacy.effectiveShare('mood'), privacy.effectiveShare('goals')]).toEqual(['summary', 'private']);
  });
});

describe('two-key switches', () => {
  const id = 'tier.spicy' as const;
  // setMine is reached the way a screen reaches it, minus React.
  const turn = (on: boolean, o?: { letThemKnow?: boolean }) => consent.setMine(id, on, o);

  it('says nothing to the partner when only my key turns', async () => {
    await turn(true);
    expect(consent.isSwitchActive(id)).toBe(false);
    expect(state.sent).toEqual([]);
  });

  it('opens with both keys and sends exactly one sealed notice', async () => {
    state.keys.theirs = true;
    await turn(true);
    expect(consent.isSwitchActive(id)).toBe(true);
    expect(state.sent).toHaveLength(1);
    expect(state.sent[0]).toMatchObject({ kind: 'consent.open', sealed: true, title: 'Spicier cards is open for you both' });
    expect(state.withdrawn).toEqual(['consent:tier.spicy from me']); // the invitation I took up
  });

  it('closes at once and in silence, withdrawing an invitation', async () => {
    state.keys = { mine: true, theirs: true };
    await turn(false);
    expect(consent.isSwitchActive(id)).toBe(false);
    expect(state.sent).toEqual([]);
    expect(state.withdrawn).toEqual(['consent:tier.spicy from partner']);
  });

  it('lets them know once per on-period and at most every 30 days', async () => {
    await turn(true, { letThemKnow: true });
    expect(state.sent.map((n) => n.kind)).toEqual(['consent.invite']);
    expect(state.sent[0]).toMatchObject({ sealed: true, actionable: false, tag: 'consent:tier.spicy' });
    expect(await consent.letThemKnow(id)).toBe('already-sent');
    await turn(false);
    state.now += DAY;
    await turn(true);
    expect(await consent.letThemKnow(id)).toBe('already-sent');
    state.now += 30 * DAY;
    expect(await consent.letThemKnow(id)).toBe('sent');
    expect(state.sent).toHaveLength(2);
  });

  it('stays closed while loading, alone, or once somebody has stepped off', () => {
    state.keys = { mine: true, theirs: true };
    expect(consent.isSwitchActive(id)).toBe(true);
    state.loading.add('core.optins');
    expect(consent.isSwitchActive(id)).toBe(false);
    state.loading.clear();
    state.partner = null;
    expect(consent.isSwitchActive(id)).toBe(false);
    state.partner = { id: 'kit', name: 'Kit' };
    state.docs.set('meta-settings.life/raft', { rev: 1, data: { state: 'winding-down', leftBy: 'kit', leftAt: 1, purgeAt: 2 } });
    expect(consent.isSwitchActive(id)).toBe(false);
  });

  it('checks a definition and lists them in order', () => {
    const def = { id: 'custom.demo' as const, moduleId: 'x', title: 'Demo', blurb: 'b', icon: '🎈', sealed: false, order: 15 };
    expect(() => consent.defineMutualSwitch({ ...def, id: 'custom.a/b' })).toThrow();
    expect(() => consent.defineMutualSwitch({ ...def, title: 'x'.repeat(29) })).toThrow();
    consent.defineMutualSwitch(def);
    expect(consent.listMutualSwitches().map((d) => d.id)).toEqual(['tier.spicy', 'custom.demo', 'packs.holidays']);
  });
});
