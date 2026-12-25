// An in-memory stand-in for the data layer, one shared "server" with two members, plus tiny DOM helpers. For tests that
// start with `// @vitest-environment happy-dom`. `actAs()` switches whose phone the module under test is running on.
import { act, useCallback, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import type { Doc, Member } from '@/core/sdk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const NOW = Date.UTC(2026, 11, 25, 12);
export const TODAY = '2026-12-25';
const old = Date.UTC(2025, 0, 1);
export const ANN: Member = { id: 'ann', name: 'Ann', color: '#1e9e94', otter: { fur: '#8a5a3c', belly: '#e8c9a0', eyes: 'round' }, joinedAt: old };
export const BEN: Member = { id: 'ben', name: 'Ben', color: '#e8674f', otter: { fur: '#5a4a3c', belly: '#d8c9a0', eyes: 'round' }, joinedAt: old + 1 };

type Any = Record<string, unknown>;
interface Session { status: 'ready' | 'signed-out'; space: { id: string; name: string; createdAt: number; members: Member[] } | null; me: Member | null; partner: Member | null }
let state: Session = { status: 'signed-out', space: null, me: null, partner: null };
let clock = NOW;
let ids = 0;
const docs = new Map<string, Map<string, Doc>>();
const lists = new Map<string, Doc[]>();
const subs = new Map<string, Set<() => void>>();
const sessionSubs = new Set<() => void>();
export const failures: { offlineLoads: boolean } = { offlineLoads: false };

const changed = (coll: string): void => {
  lists.delete(coll);
  subs.get(coll)?.forEach((fn) => fn());
};
const visible = (d: Doc): boolean => !d.private || d.createdBy === state.me?.id;
function patched(target: unknown, patch: unknown): unknown {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const out: Any = target && typeof target === 'object' && !Array.isArray(target) ? { ...(target as Any) } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else if (v !== undefined) out[k] = patched(out[k], v);
  }
  return out;
}
function put(coll: string, id: string, data: unknown, isPrivate?: boolean): Promise<void> {
  if (!state.me) return Promise.reject(new Error('signed out'));
  const all = docs.get(coll) ?? new Map<string, Doc>();
  docs.set(coll, all);
  const was = all.get(id);
  all.set(id, {
    id, coll, data: JSON.parse(JSON.stringify(data)), rev: (was?.rev ?? 0) + 1, createdAt: was?.createdAt ?? clock, createdBy: was?.createdBy ?? state.me.id,
    updatedAt: clock, updatedBy: state.me.id, private: was?.private ?? isPrivate ?? false, locked: false, pending: false,
  } as unknown as Doc);
  changed(coll);
  return Promise.resolve();
}
const read = (coll: string, id: string): Doc | undefined => {
  const d = docs.get(coll)?.get(id);
  return d && visible(d) ? d : undefined;
};

export const db = {
  get: read,
  list: (coll: string): Doc[] => {
    let l = lists.get(coll);
    if (!l) lists.set(coll, l = state.me ? [...(docs.get(coll)?.values() ?? [])].filter(visible) : []);
    return l;
  },
  isLoading: () => false,
  load: async (coll: string): Promise<Doc[]> => {
    if (!state.me) throw new Error('signed out');
    return db.list(coll);
  },
  set: (coll: string, id: string, data: unknown, o?: { private?: boolean }) => put(coll, id, data, o?.private),
  merge: (coll: string, id: string, patch: unknown, o?: { private?: boolean }) => put(coll, id, patched(read(coll, id)?.data, patch), o?.private),
  del: (coll: string, id: string): Promise<void> => {
    docs.get(coll)?.delete(id);
    changed(coll);
    return Promise.resolve();
  },
  subscribe: (coll: string, fn: () => void): (() => void) => {
    const set = subs.get(coll) ?? new Set();
    subs.set(coll, set.add(fn));
    return () => set.delete(fn);
  },
};
const session = {
  get: () => state,
  subscribe: (fn: () => void): (() => void) => {
    sessionSubs.add(fn);
    return () => sessionSubs.delete(fn);
  },
};
const ONLINE = { online: true, syncing: false, pendingWrites: 0 };

/** The replacement for '@/core/sdk'. */
export const sdk = {
  db, session, now: () => clock, newId: () => `id${String(ids += 1).padStart(4, '0')}`, useConnection: () => ONLINE,
  useSession: () => useSyncExternalStore(session.subscribe, session.get, session.get),
  usePartner: () => state.partner, usePresence: () => ({ online: false }),
  useDoc: (coll: string, id: string | null) => {
    const d = useSyncExternalStore(useCallback((fn: () => void) => db.subscribe(coll, fn), [coll]), () => (id ? read(coll, id) : undefined));
    return { doc: d, data: d?.data, loading: false };
  },
};
/** The replacement for '@/core/services'. */
export const sent: Any[] = [];
export const services = {
  day: { today: () => TODAY, key: (ts: number) => new Date(ts).toISOString().slice(0, 10) }, useToday: () => TODAY,
  useMySetting: (_key: string, fallback: unknown) => [fallback, async () => {}],
  notify: { partner: async (o: Any) => { sent.push(o); return 'n'; } },
};

export function actAs(who: Member | null, members: Member[] = [ANN, BEN]): void {
  state = who
    ? { status: 'ready', space: { id: 'raft', name: 'Raft', createdAt: old, members }, me: who, partner: members.find((m) => m.id !== who.id) ?? null }
    : { status: 'signed-out', space: null, me: null, partner: null };
  lists.clear();
  sessionSubs.forEach((fn) => fn());
  subs.forEach((set) => set.forEach((fn) => fn()));
}
export const tick = (ms = 1000): void => void (clock += ms);
export function reset(): void {
  docs.clear();
  lists.clear();
  sent.length = 0;
  clock = NOW;
}

// ── DOM ──────────────────────────────────────────────────────────────────────

let root: Root | null = null;
export async function mount(node: ReactNode): Promise<void> {
  await unmount();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(node));
}
export async function unmount(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
export async function hook<T>(use: () => T): Promise<{ readonly now: T }> {
  const seen = { now: undefined as T };
  function Probe(): null {
    seen.now = use();
    return null;
  }
  await mount(<Probe />);
  return seen;
}
export async function until(ok: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if (ok()) return;
    await act(async () => new Promise((r) => setTimeout(r, 10)));
  }
  throw new Error(`waited in vain for ${what}`);
}
export const text = (): string => document.body.textContent ?? '';
export const all = <E extends Element = HTMLElement>(css: string): E[] => [...document.querySelectorAll<E>(css)];
export function named(name: string): HTMLElement {
  const hit = all('button, [role="switch"], input, textarea').find((el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim() === name || (el as HTMLInputElement).labels?.[0]?.textContent?.trim() === name);
  if (!hit) throw new Error(`nothing named "${name}"`);
  return hit;
}
export const click = (el: Element): Promise<void> => act(async () => (el as HTMLElement).click());
export function type(el: Element, value: string): Promise<void> {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  return act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
