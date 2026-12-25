// Where the app goes when it opens or returns (spec 4.7), and whether we are already there (4.5 rule 5). Pure.
import { NOTIFY_CONFIG } from '../config';
import type { Notice } from '../types';

const BASE = 'http://raft.local';

/** Same pathname, and every query pair of `link` present with the same value in `current`. */
export function samePlace(current: string, link: string): boolean {
  let here: URL;
  let there: URL;
  try {
    here = new URL(current, BASE);
    there = new URL(link, BASE);
  } catch {
    return false;
  }
  const trim = (p: string): string => p.replace(/\/+$/, '') || '/';
  if (trim(here.pathname) !== trim(there.pathname)) return false;
  for (const [name, value] of there.searchParams) {
    if (here.searchParams.get(name) !== value) return false;
  }
  return true;
}

/** Anything that is not inside a feature: home, the hubs, the inbox, settings. */
export function isShellPath(path: string): boolean {
  return !/^\/f(\/|$)/.test(path);
}

/** The `n` parameter of a launch path, and the path without it. Null when there is none. */
export function takeNoticeParam(path: string): { id: string; rest: string } | null {
  const url = new URL(path, BASE);
  const id = url.searchParams.get('n');
  if (!id) return null;
  url.searchParams.delete('n');
  return { id, rest: `${url.pathname}${url.search}${url.hash}` };
}

export interface LaunchContext {
  /** My notices that are unresolved, not read and not consumed. Age and class are checked here. */
  candidates: readonly Notice[];
  path: string;
  now: number;
  /** null on a cold start, else how long the app was hidden. */
  hiddenMs: number | null;
  quietTide: boolean;
  /** This device has a live push subscription. */
  pushActive: boolean;
}

export interface LaunchPlan {
  /** 'here': already on its screen. 'navigate' and 'toast' name the target. */
  action: 'none' | 'here' | 'navigate' | 'toast';
  target?: Notice;
  /** Everything this decision covers, so nothing routes twice. */
  consume: Notice[];
}

const NONE: LaunchPlan = { action: 'none', consume: [] };

export function pickLaunchTarget(ctx: LaunchContext): LaunchPlan {
  const { windowMs, minHiddenMs } = NOTIFY_CONFIG.launch;
  const candidates = ctx.candidates.filter((n) => n.cls !== 'app' && ctx.now - n.at <= windowMs);
  if (candidates.length === 0) return NONE;
  if (ctx.hiddenMs !== null && ctx.hiddenMs < minHiddenMs) return NONE;
  const target = [...candidates].sort((a, b) => b.at - a.at || Number(b.cls === 'partner') - Number(a.cls === 'partner'))[0]!;
  if (samePlace(ctx.path, target.link)) return { action: 'here', target, consume: [target] };
  if (ctx.quietTide) return NONE;
  const mayMove = ctx.pushActive && (ctx.hiddenMs === null || isShellPath(ctx.path));
  return { action: mayMove ? 'navigate' : 'toast', target, consume: candidates };
}
