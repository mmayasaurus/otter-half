// What a push says (spec 4.12). Pure; every line comes from ../pushStrings or from the bottle itself.
import { PUSH_STRINGS, pushLine } from '../pushStrings';
import { toB64u, utf8 } from './b64';
import { PUSH_CONFIG } from './config';
import type { PushItem, PushNotice, PushPayload, Urgency } from './types';

export interface BuildContext {
  /** The app's origin, without a trailing slash. */
  origin: string;
  badge: number;
  discreet: boolean;
  partnerName: string;
  sealedLine(noticeId: string): string;
}

export interface BuiltPush {
  payload: PushPayload;
  ttl: number;
  /** Collapses at the push service; hashed per member by topicFor. */
  tag: string;
  urgency: Urgency;
}

/** Kinds whose own title becomes the daily bottle's headline. */
const HEADLINE_KINDS: readonly string[] = ['report.ready', 'recap.raft-day', 'recap.first-season'];

/** One name on a lock screen, never a paragraph. */
const shortName = (name: string): string => {
  const first = Array.from(name.trim().split(/\s+/)[0] ?? '');
  return first.length > 12 ? `${first.slice(0, 11).join('')}\u2026` : first.join('');
};

function bundleBody(notices: readonly PushNotice[], c: BuildContext): string | undefined {
  if (c.discreet || notices.some((n) => n.sealed)) return undefined;
  const partner = shortName(c.partnerName);
  const theirs = notices.filter((n) => n.cls === 'partner').length;
  const turns = notices.filter((n) => n.cls === 'turn').length;
  if (theirs > 0 && !partner) return undefined;
  if (theirs > 0 && turns > 0) return pushLine('push.morning.body.both', { n: theirs, partner, count: turns });
  if (theirs > 0) return pushLine('push.morning.body.partner', { partner });
  return turns > 0 ? pushLine('push.morning.body.turn') : undefined;
}

export function buildPush(item: PushItem, c: BuildContext): BuiltPush {
  const built = (tag: string, path: string, ttl: number, urgency: Urgency, title: string, body?: string): BuiltPush => ({
    payload: {
      web_push: 8030,
      notification: { title, ...(body ? { body } : {}), navigate: c.origin + path, tag, lang: 'en' },
      app_badge: Math.min(Math.max(0, Math.floor(c.badge)), PUSH_CONFIG.badgeMax),
    },
    ttl, tag, urgency,
  });
  const { ttl } = PUSH_CONFIG;

  switch (item.type) {
    case 'notice': {
      const n = item.notice;
      const sealed = n.sealed || c.discreet;
      const urgency: Urgency = n.cls === 'partner' && !n.kind.startsWith('touch.') ? 'high' : 'normal';
      return built(
        n.id, `/?n=${encodeURIComponent(n.id)}`, n.cls === 'turn' ? ttl.turn : ttl.partner, urgency,
        sealed ? c.sealedLine(n.id) : n.displayTitle, sealed ? undefined : n.body,
      );
    }
    case 'bundle': {
      const n = item.notices.length;
      if (item.why === 'turn') {
        return built('oh.turns', '/inbox', ttl.bundle, 'normal', pushLine('push.bundle.turn.title', { n }), pushLine('push.bundle.turn.body'));
      }
      const morning = item.why === 'morning';
      return built(
        morning ? 'oh.morning' : 'oh.quiet', '/inbox', ttl.bundle, 'normal',
        pushLine(morning ? 'push.morning.title' : 'push.quiet.title', { n }), bundleBody(item.notices, c),
      );
    }
    case 'digest': {
      const n = item.bottle.length;
      // A sealed line never names what is inside, and a discreet member's lock screen names nothing at all.
      const open = c.discreet ? [] : item.bottle.filter((x) => !x.sealed);
      const headline = open.find((x) => HEADLINE_KINDS.includes(x.kind));
      let title = pushLine('push.digest.title');
      let body: string | undefined;
      if (headline && n > 1) {
        title = headline.displayTitle;
        body = n === 2 ? pushLine('push.digest.body.report.one') : pushLine('push.digest.body.report', { n: n - 1 });
      } else if (n > 1) body = c.discreet ? undefined : pushLine('push.digest.body.many', { n });
      else body = open[0]?.displayTitle;
      return built('oh.bottle', '/inbox', ttl.digest, 'low', title, body);
    }
    case 'farewell':
      return built('oh.cove', '/', ttl.farewell, 'low', pushLine('push.farewell.title'));
  }
}

const clipTo = (text: string, max: number): string => {
  const points = Array.from(text);
  return points.length > max ? `${points.slice(0, max).join('')}\u2026` : text;
};

export type TrimStep = 0 | 1 | 2 | 3 | 4;

/** Make a payload smaller. Each step includes the ones before it; step 0 changes nothing. */
export function fitPayload(p: PushPayload, step: TrimStep): PushPayload {
  if (step === 0) return p;
  const { body, ...rest } = p.notification;
  const notification: PushPayload['notification'] = { ...rest };
  if (step === 1 && body !== undefined) notification.body = clipTo(body, PUSH_CONFIG.payload.bodyCut);
  if (step >= 3) notification.title = clipTo(notification.title, PUSH_CONFIG.payload.titleCut);
  if (step === 4) {
    notification.title = PUSH_STRINGS['push.fallback.title'];
    notification.navigate = `${new URL(p.notification.navigate).origin}/inbox`;
  }
  return { ...p, notification };
}

export const payloadBytes = (p: PushPayload): number => utf8(JSON.stringify(p)).length;

/** The smallest trim that brings a payload under the soft limit. */
export function firstFit(p: PushPayload): TrimStep {
  for (const step of [0, 1, 2, 3] as const) if (payloadBytes(fitPayload(p, step)) <= PUSH_CONFIG.payload.softMaxBytes) return step;
  return 4;
}

/** After a 413: drop the body, then cut the title, then say only that a bottle washed up. Null when nothing is left to cut. */
export function nextTrim(p: PushPayload, step: TrimStep): TrimStep | null {
  const size = payloadBytes(fitPayload(p, step));
  for (const next of [2, 3, 4] as const) if (next > step && payloadBytes(fitPayload(p, next)) < size) return next;
  return null;
}

/** The Topic header: an undelivered older push with the same tag is replaced. 32 URL-safe characters. */
export async function topicFor(memberId: string, tag: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', utf8(`${memberId}|${tag}`));
  return toB64u(new Uint8Array(digest)).slice(0, 32);
}
