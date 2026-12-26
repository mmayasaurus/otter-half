// While you were ashore (spec 4.7): three cards for the member who is back, private to them. Never how long it was,
// never how much happened, never a list of what the partner did.
import type { AshoreInput, RecapFeedItem, RecapLinks, ReportCard } from '../types';
import { DEFAULT_LINKS, RECAP_CONFIG } from '../config';
import { S, fillVars, text, type StringKey } from '../strings';
import { LINE_MAX, clipText } from './cards';
import { evergreens, reactionCount, suggestionLine } from './compose';
import { bestBy } from './hash';
import { isReportable } from './privacy';

const TOGETHER_BONUS = 50;

function momentCard(input: AshoreInput, seed: string, links: RecapLinks): ReportCard {
  const mineAlone = (item: RecapFeedItem): boolean =>
    !item.raft && item.actorIds.length === 1 && item.actorIds[0] === input.memberId;
  const candidates = input.feed.filter(
    (item) => !item.gated && !mineAlone(item) && isReportable(item, input.hiddenModules),
  );
  const { weight, reaction } = RECAP_CONFIG.moment;
  const best = bestBy(
    candidates,
    (i) => i.weight * weight + reactionCount(i) * reaction + (i.raft || i.actorIds.length > 1 ? TOGETHER_BONUS : 0),
    (i) => i.id,
    seed,
  );
  const title = text('ashore.title.moment');
  if (!best) return { slot: 'moment', scene: 'calm', key: 'ashore.spot', title, line: text('ashore.spot'), art: '🦦', link: links.home };
  return {
    slot: 'moment',
    scene: 'ripple',
    key: 'ashore.moment',
    title,
    // The single-round wording on purpose: a merged item's count would be a tally of the days away.
    line: clipText(best.line, LINE_MAX),
    art: best.icon ?? '🌊',
    link: `${links.wake}?at=${encodeURIComponent(best.id)}`,
    ref: best.id,
    actorIds: best.raft ? [] : [...best.actorIds],
  };
}

function waitingCard(input: AshoreInput, links: RecapLinks): ReportCard {
  const base = { slot: 'waiting', title: text('ashore.title.waiting') } as const;
  if (input.waiting) {
    return { ...base, scene: 'bottle', key: 'ashore.waiting', line: clipText(input.waiting.title, LINE_MAX), art: '💌', link: input.waiting.link };
  }
  if (input.unopenedReport) {
    return { ...base, scene: 'bottle', key: 'ashore.report', line: text('ashore.report'), art: '🍾', link: `/report/${input.unopenedReport.week}` };
  }
  const key = input.solo ? 'ashore.solo' : 'ashore.pawhold';
  return { ...base, scene: 'calm', key, line: text(key), art: '🐾', link: links.home };
}

function newCard(input: AshoreInput, seed: string, links: RecapLinks): ReportCard {
  const base = { slot: 'new', title: text('ashore.title.new') } as const;
  const first = input.fresh.find((f) => Object.prototype.hasOwnProperty.call(S, f.key));
  if (first) {
    const line = clipText(fillVars(S[first.key as StringKey], first.vars), LINE_MAX);
    const scene = first.key === 'ashore.new.bond' ? 'tally' : first.key === 'ashore.new.feature' ? 'compass' : 'lantern';
    const art = scene === 'tally' ? '🪢' : scene === 'compass' ? '🧭' : '🏮';
    return { ...base, scene, key: first.key, line, art, link: first.link, ref: first.ref };
  }
  const pick = input.suggestion ?? evergreens(links)[0];
  // An idea is not news: it gets its own title.
  return { ...base, title: text('ashore.title.idea'), scene: 'compass', ...suggestionLine(pick, seed, input.solo), art: pick.art ?? '🧭', link: pick.link, ref: pick.ref };
}

export function composeAshore(input: AshoreInput): [ReportCard, ReportCard, ReportCard] {
  const seed = `${input.memberId}|${input.today}`;
  const links: RecapLinks = { ...DEFAULT_LINKS, ...input.links };
  return [momentCard(input, seed, links), waitingCard(input, links), newCard(input, seed, links)];
}
