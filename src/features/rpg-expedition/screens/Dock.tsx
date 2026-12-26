// One card at the foot of the chart with the one thing to do now. logic/flow.ts decides which.
import { useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import type { MapNode } from '@/kits/rpg-engine';
import { rpgLinks } from '@/kits/rpg-save';
import { TogetherCard } from '@/kits/rpg-ui';
import { dockState } from '../logic/flow';
import type { ButtonKey, CaptionKey, DockKind } from '../logic/flow';
import { markerNode, nodeOf } from '../logic/map';
import { nameOf } from '../logic/names';
import { pickLine } from '../road';
import type { Road } from '../road';
import { SETS, say, softTime } from '../strings';
import type { Opening } from '../useOpening';
import { Glyph } from './bits';
import { ForkReveal } from './ForkReveal';
import { Meanwhile, doorsFor } from './Meanwhile';
import { stopView } from './MapNode';

export function dockOf(road: Road): DockKind {
  const { reach, ways, steps, run, exp } = road;
  const only = ways.length === 1 ? ways[0] : undefined;
  const cheapest = ways.length ? Math.min(...ways.map((w) => road.costAt(w))) as 0 | 1 : 0;
  return dockState({
    reveal: road.revealing, ...(run ? { run: { together: run.together, gate: road.gate.state } } : {}), followUp: road.next !== null, status: exp.status,
    regrouped: road.regrouped !== undefined, sealed: ways.length > 1 && reach.myVote !== undefined && (reach.resolvesAt !== undefined || cheapest > steps.banked),
    ways: ways.length, cost: only ? road.costAt(only) : 0, banked: steps.banked,
  });
}

export function captionText(road: Road, key: CaptionKey | null): string {
  const { steps, theirName, reach, exp, index, ch } = road;
  if (key === null) return '';
  const open = nodeOf(exp.map, exp.openNodeId);
  return say(key, {
    n: steps.banked, partner: theirName, time: softTime((reach.resolvesAt ?? now()) - now()), title: open ? nameOf(index, ch, open) : '',
  }, { maxLen: 60 });
}
export const buttonText = (road: Road, key: ButtonKey): string => say(key, { partner: road.theirName });

const Head = ({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }): JSX.Element => (
  <div className="flex items-center gap-3">
    {icon}
    <div className="min-w-0 flex-1">
      <h2 className="font-display text-lg leading-tight font-semibold wrap-anywhere">{title}</h2>
      {children && <div className="text-sm leading-snug text-ink-2">{children}</div>}
    </div>
  </div>
);

function Ways({ road, onOpen }: { road: Road; onOpen(id: string): void }): JSX.Element {
  return (
    <div className="flex gap-2">
      {[...road.ways].sort((a, b) => a.lane - b.lane).map((n) => {
        const v = stopView(road, n);
        return (
          <button
            key={n.id} type="button" onClick={() => onOpen(n.id)} aria-label={v.label} data-way={n.id}
            className={`flex min-h-11 min-w-0 flex-1 flex-col items-center gap-1 rounded-control border-2 bg-surface px-1.5 py-2 text-center transition-transform active:scale-95 ${v.mine ? 'border-shell' : 'border-line'}`}
          >
            <Glyph node={n} state="ahead" size={34} />
            <span className="line-clamp-2 text-xs leading-tight font-bold wrap-anywhere">{v.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface DockProps { road: Road; opening: Opening; onNode(id: string): void; onWaymark(): void; onOnward(): void; announce(line: string): void }
export function Dock({ road, opening, onNode, onWaymark, onOnward, announce }: DockProps): JSX.Element {
  const nav = useNav();
  const [change, setChange] = useState(false);
  const { exp, index, ch, online, run, ways, theirName, partner, party } = road;
  const kind = dockOf(road);
  const title = (n: MapNode | undefined): string => (n ? nameOf(index, ch, n) : '');
  const openNode = nodeOf(exp.map, exp.openNodeId);
  const off = !online;
  const why = off ? <p className="text-center text-sm text-ink-2">{say('offline.button')}</p> : null;

  const body = ((): ReactNode => {
    switch (kind) {
      case 'reveal': return <ForkReveal key={exp.openRunId} road={road} announce={announce} />;
      case 'together': {
        const released = road.gate.state === 'released';
        return (
          <>
            <TogetherCard
              what={title(openNode)} {...(released || run?.waitUntil === undefined ? {} : { waitUntil: run.waitUntil })} nowMs={now()} partnerName={theirName} invited={!released}
              onContinueWithFray={opening.enter} onElsewhere={() => go(rpgLinks.hub())} meanwhile={doorsFor(onWaymark)} mascot={<FrayMascot mood={released ? 'proud' : 'holding'} size={56} decorative />}
            />
            {!released && <div className="sticky bottom-0 bg-bg pt-2"><Button block onClick={opening.enter}>{say('dock.half')}</Button></div>}
          </>
        );
      }
      case 'resume': {
        const both = run?.together && road.gate.state === 'ready' && party.partnerHere;
        const join = run && partner && run.openedBy === partner && party.partnerHere;
        return (
          <>
            <Head icon={openNode && <Glyph node={openNode} state="here" />} title={say('dock.open', { title: title(openNode) }, { maxLen: 60 })}>
              {road.outcomeLine && <span data-testid="fork-line">{road.outcomeLine}</span>}
            </Head>
            <Button block size="lg" variant={both ? 'accent' : 'primary'} loading={opening.entering} onClick={opening.enter}>
              {both ? say('dock.together') : join ? say('join', { partner: theirName }) : say('back-in')}
            </Button>
          </>
        );
      }
      case 'follow-up': {
        const { next } = road;
        if (!next) return null;
        const name = nameOf(index, ch, next);
        return (
          <>
            <Head icon={<Glyph node={next} state="next" />} title={next.kind === 'tieup' ? name : say('dock.first', { title: name }, { maxLen: 60 })}>
              {say(next.kind === 'tieup' ? 'dock.tieup.why' : 'dock.first.why')}
            </Head>
            <Button block size="lg" disabled={off} loading={opening.busy === 'next'} onClick={opening.followUp}>{say(next.openRunId ? 'back-in' : 'go')}</Button>
            {why}
          </>
        );
      }
      case 'finished': return (
        <>
          <Head icon={nodeOf(exp.map, exp.map.finale) && <Glyph node={nodeOf(exp.map, exp.map.finale)!} state="done" />} title={say('dock.done')}>{say('dock.done.why')}</Head>
          <Button block size="lg" onClick={() => nav.go(`/e/${exp.id}/summary`)}>{say('dock.done.go')}</Button>
        </>
      );
      case 'regrouped': {
        const atCamp = markerNode(exp, true) !== null;
        const id = road.regrouped?.id ?? '';
        const set = atCamp ? ch?.regroupLines.length ? ch.regroupLines : SETS.regroup : SETS.trailhead;
        return (
          <>
            <Head icon={<FrayMascot mood="tangled" size={52} decorative />} title={pickLine(set, id)}>
              {road.trip.claims[`tide.${id}`] ? `${say('dock.tide')} ` : ''}{say('dock.regroup.way')}
            </Head>
            <Button block size="lg" onClick={onOnward}>{say('dock.onward')}</Button>
          </>
        );
      }
      case 'sealed': return (
        <>
          <Head icon={<Glyph node={nodeOf(exp.map, road.reach.myVote) ?? ways[0]!} state="next" />} title={say('dock.sealed')}>
            {captionText(road, road.reach.resolvesAt === undefined ? 'vote-counts' : 'waits')}
          </Head>
          {change ? <Ways road={road} onOpen={onNode} /> : <Button block variant="secondary" onClick={() => setChange(true)}>{say('dock.sealed.change')}</Button>}
          <Meanwhile onWaymark={onWaymark} />
        </>
      );
      case 'resting': return (
        <>
          <Head icon={<FrayMascot mood="asleep" size={52} decorative />} title={pickLine(SETS.resting, `${exp.id}.${exp.path.length}`)}>
            {ways[0] && say('dock.next', { title: title(ways[0]) }, { maxLen: 60 })}
          </Head>
          <Meanwhile onWaymark={onWaymark} />
        </>
      );
      case 'go': {
        const node = ways[0]!;
        const b = road.buttonAt(node.id);
        return (
          <>
            <button type="button" className="text-left" onClick={() => onNode(node.id)}>
              <Head icon={<Glyph node={node} state="next" />} title={say('dock.next', { title: title(node) }, { maxLen: 60 })}>{off ? say('offline.button') : captionText(road, b?.caption ?? null)}</Head>
            </button>
            {b?.button && <Button block size="lg" disabled={off} loading={opening.busy === node.id || opening.entering} onClick={() => opening.open(node.id)}>{buttonText(road, b.button)}</Button>}
          </>
        );
      }
      case 'fork': return (
        <>
          <h2 className="font-display text-lg leading-tight font-semibold">{say('dock.fork')}</h2>
          {road.reach.partnerVoted && <p className="-mt-1 text-sm text-ink-2">{captionText(road, 'theirs-in')}</p>}
          <Ways road={road} onOpen={onNode} />
        </>
      );
    }
  })();
  return <section aria-label={say('title.map')} data-testid="dock" data-dock={kind} className="exp-rise flex max-h-[58dvh] flex-col gap-3 overflow-y-auto overscroll-contain" key={kind}>{body}</section>;
}
