// One island of the chart: its banner, the route through its twelve levels, and their nodes. Islands overlap where the
// route joins them, so the layers are numbered across all of them: routes, then banners, then nodes, then boats.
import { memo, useMemo } from 'react';
import type { Member } from '@/core/sdk';
import { bandOf, campaignLen, chapterOf, firstLevelOf, isOpenSea, lastLevelOf, leagueOf } from '../../logic/levels';
import { NODE_ROW, SEG_BANNER, nodeXY, nodeYUp, type Chart } from '../../logic/chart';
import { FOG_AHEAD } from '../../logic/constants';
import { OPEN_SEA_INFO, chapterInfo } from '../../content/chapters';
import { Landmark } from './Landmarks';
import { LevelNode } from './LevelNode';

/** Open Sea levels beyond the frontier are not drawn just to look at them: only bundled ones know their water. */
function isChoppy(n: number, unlocked: number): boolean {
  if (isOpenSea(n) && n > unlocked) return false;
  try { return bandOf(n) === 'choppy'; } catch { return false; }
}

function route(from: number, to: number, base: number, height: number, width: number): string {
  let d = '';
  for (let n = from; n <= to; n++) {
    const { x } = nodeXY(n, width);
    const y = height - (nodeYUp(n) - base);
    if (n === from) { d = `M${x} ${y}`; continue; }
    const prev = nodeXY(n - 1, width).x;
    const py = height - (nodeYUp(n - 1) - base);
    d += `Q${prev} ${(py + y) / 2} ${(prev + x) / 2} ${(py + y) / 2}T${x} ${y}`;
  }
  return d;
}

export const Segment = memo(function Segment({ chapter, width, height, top, chart, me, partner, stamps, onPick }: {
  chapter: number; width: number; height: number;
  /** Last level drawn on the whole chart. */
  top: number;
  chart: Chart; me: Member; partner: Member | null; stamps: ReadonlyMap<number, number>; onPick(n: number): void;
}) {
  const first = firstLevelOf(chapter);
  const len = campaignLen();
  const last = Math.min(top, lastLevelOf(chapter, len));
  const open = isOpenSea(first, len);
  const info = open ? OPEN_SEA_INFO : chapterInfo(chapter);
  const base = nodeYUp(first) - NODE_ROW / 2;
  const nodes = useMemo(() => Array.from({ length: last - first + 1 }, (_, i) => first + i), [first, last]);
  const showBanner = last === lastLevelOf(chapter, len);
  const { unlocked } = chart;
  // The route starts at the island below, so consecutive islands join up.
  const start = first > 1 ? first - 1 : first;

  return (
    <section aria-label={open ? `Open Sea, League ${leagueOf(first, len)}` : info.name} className="absolute inset-x-0" style={{ bottom: base, height }}>
      {showBanner && (
        <div className="absolute inset-x-3 top-2 z-[1] flex items-center gap-3 rounded-card border-2 border-surface px-3 shadow-card" style={{ height: SEG_BANNER - 28, background: `var(--oh-${info.tint})` }}>
          <Landmark id={info.landmark} size={84} flag={!open && unlocked > last} />
          <div className="min-w-0">
            <h2 className="font-display text-lg leading-tight">{open ? `Open Sea · League ${leagueOf(first, len)}` : info.name}</h2>
            <p className="text-[0.8125rem] leading-snug text-ink-2">{info.blurb}</p>
          </div>
        </div>
      )}
      <svg width={width} height={height} className="pointer-events-none absolute inset-0 z-0 overflow-visible" aria-hidden="true">
        <path d={route(Math.max(start, Math.min(unlocked, last)), last, base, height, width)} fill="none" className="stroke-line-strong opacity-60" strokeWidth={4} strokeDasharray="3 11" strokeLinecap="round" />
        {unlocked > start && <path d={route(start, Math.min(unlocked, last), base, height, width)} fill="none" className="stroke-primary" strokeWidth={5} strokeLinecap="round" />}
      </svg>
      {nodes.map((n) => {
        const beyond = n - unlocked;
        return (
          <LevelNode
            key={n} n={n} x={nodeXY(n, width).x} bottom={nodeYUp(n) - base} open={n <= unlocked} frontier={n === chart.frontier}
            choppy={isChoppy(n, unlocked)} marks={chart.marks.get(n)} me={me} partner={partner} passed={chart.passedToMe.has(n)}
            fog={isOpenSea(n, len) && n > top - FOG_AHEAD ? Math.min(1, Math.max(0, beyond) / FOG_AHEAD) : 0} stamp={stamps.get(n) ?? null} onPick={onPick}
          />
        );
      })}
    </section>
  );
});

/** Which island a height on the chart belongs to. */
export const chapterAt = (yUp: number, segHeight: number): number => Math.max(0, chapterOf(1) + Math.floor(yUp / segHeight));
