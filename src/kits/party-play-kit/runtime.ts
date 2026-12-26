// Who am I, who is my partner, are we online: the module-level reference that PartyProviders keeps current, so the
// kit's plain functions work outside React (spec 3.1).
import { ConflictError, OfflineError } from './ports';
import type { Ports, Whereabouts } from './ports';
import { PartyError } from './types';
import type { MemberId, ModuleId, PartyErrorCode } from './types';

export interface Runtime {
  readonly ports: Ports;
  readonly moduleId: ModuleId;
  readonly me: MemberId;
  readonly partner: MemberId | null;
  online(): boolean;
  /** The partner's whereabouts. */
  whereabouts(): Whereabouts;
}

const mounted: Runtime[] = [];

export function mountRuntime(rt: Runtime): () => void {
  mounted.push(rt);
  return () => {
    const i = mounted.indexOf(rt);
    if (i >= 0) mounted.splice(i, 1);
  };
}

/** The innermost mounted provider. Throws PartyError('no-provider') outside one. */
export function runtime(): Runtime {
  const rt = mounted[mounted.length - 1];
  if (!rt) throw new PartyError('no-provider');
  return rt;
}

export function runtimeOrNull(): Runtime | null {
  return mounted[mounted.length - 1] ?? null;
}

export function membersOf(rt: Runtime): MemberId[] {
  return rt.partner ? [rt.me, rt.partner] : [rt.me];
}

/** Longest an action waits for the server before carrying on with what this phone has cached. */
const LOAD_LIMIT_MS = 3000;

/** Bring collections up to date; offline or on a stalled network carry on with the cache. */
export async function ensureLoaded(rt: Runtime, ...colls: string[]): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => { timer = setTimeout(resolve, LOAD_LIMIT_MS); });
  try {
    await Promise.race([Promise.allSettled(colls.map((c) => rt.ports.docs.load(c))), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/** How long a cold start, or a phone that has just woken up, gets to open its connection. */
const LINE_LIMIT_MS = 2500;
const LINE_LOOK_MS = 100;

/** Is there a line to the server, now or within a moment? False at once when the device knows it has no network. */
export async function lineUp(rt: Runtime): Promise<boolean> {
  for (let waited = 0; !rt.online(); waited += LINE_LOOK_MS) {
    if (waited >= LINE_LIMIT_MS || (typeof navigator !== 'undefined' && navigator.onLine === false)) return false;
    await new Promise((resolve) => { setTimeout(resolve, LINE_LOOK_MS); });
  }
  return true;
}

/** Translate a refused compare-and-set into the kit's own error. Anything else is passed on untouched. */
export function asPartyError(err: unknown, onConflict: PartyErrorCode = 'too-late'): unknown {
  if (err instanceof ConflictError) return new PartyError(onConflict);
  if (err instanceof OfflineError) return new PartyError('offline');
  return err;
}

// Work that must not hold up the tap that caused it (notices, clearing, tidying). Failures are reported, not thrown.
const running = new Set<Promise<void>>();

export function background(what: string, work: Promise<unknown>): void {
  const p: Promise<void> = work.then(() => undefined, (err: unknown) => {
    console.warn(`[party-play-kit] ${what} did not go through`, err);
  }).finally(() => running.delete(p));
  running.add(p);
}

/** Tests: resolves when no background work is left. */
export async function idle(): Promise<void> {
  while (running.size) await Promise.all([...running]);
}
