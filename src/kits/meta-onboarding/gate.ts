// The gate: one pure function that decides, for every navigation, whether a path may show or where to send
// the person instead (spec 4.2). No React, no DOM.
import { isTideCode, normalizeTideCode } from './tideCode';
import type { GateCtx, GateDecision } from './types';

const ALLOW: GateDecision = { kind: 'allow' };
const redirect = (to: string): GateDecision => ({ kind: 'redirect', to });

/** Welcome screens that only make sense aboard a Raft. */
const NEEDS_RAFT = new Set(['invite', 'basket', 'confirm', 'aboard', 'crates', 'raft-key', 'first-question']);
/** Welcome screens that make no sense once aboard (unless the solo-to-join switch is running). */
const SETUP_ONLY = new Set(['/welcome', '/welcome/you', '/welcome/otter', '/welcome/raft']);

function cleanPath(path: string): string {
  const p = (path || '/').split(/[?#]/)[0].replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

/** The `c` query parameter as a valid tide code, or undefined. */
export function codeFromSearch(search: string): string | undefined {
  const m = /(?:^|[?&])c=([^&#]*)/.exec(search || '');
  if (!m) return undefined;
  let raw = m[1];
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep the raw text */
  }
  const code = normalizeTideCode(raw);
  return isTideCode(code) ? code : undefined;
}

export function resolveGate(ctx: GateCtx): GateDecision {
  const path = cleanPath(ctx.path);
  const code = codeFromSearch(ctx.search);
  const underInstall = path === '/install' || path.startsWith('/install/');
  const underWelcome = path === '/welcome' || path.startsWith('/welcome/');

  // 1. Removed members land on the calm "back ashore" screen.
  if (ctx.removed) return path === '/welcome/adrift' ? ALLOW : redirect('/welcome/adrift');

  // 2. The install coach is for browser tabs only.
  if (underInstall) return ctx.standalone ? redirect('/') : ALLOW;

  // 3. No session.
  if (!ctx.hasSession) {
    if (!ctx.standalone && !ctx.installSkipped) return redirect(code ? `/install?c=${code}` : '/install');
    if (path === '/join') return ALLOW;
    if (underWelcome) {
      const step = path.split('/')[2] ?? '';
      return NEEDS_RAFT.has(step) ? redirect('/welcome') : ALLOW;
    }
    const pending = ctx.pendingCode ? normalizeTideCode(ctx.pendingCode) : '';
    if (isTideCode(pending)) return redirect(`/join?c=${pending}`);
    return redirect('/welcome');
  }

  // 4. Has a session.
  if (SETUP_ONLY.has(path) && !ctx.joining) return redirect('/');
  return ALLOW;
}
