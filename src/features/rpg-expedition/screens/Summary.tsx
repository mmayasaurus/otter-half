// The trip as it will be told. Each of us opens it in our own time, and it still opens when the runs are long swept away.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { celebrate, sfx } from '@/core/fx';
import { go, link, useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { Button, Card, cx } from '@/core/ui';
import { HeroPortrait, ItemIcon, MaterialIcon } from '@/kits/rpg-art';
import { FrayMascot, RegionBackdrop } from '@/kits/rpg-art-world';
import { yarnLine } from '@/kits/rpg-engine';
import type { Id, ItemBaseDef, MemberId } from '@/kits/rpg-engine';
import { rpg, rpgLinks, useYarn } from '@/kits/rpg-save';
import { RARITY_LABEL, RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { leftoversOf, liveDigest, markRead, settleTrip } from '../data';
import { labelOf, materialOf, nameOfItem, nextLeg, snarlAt } from '../logic/adapt';
import { nodeOf } from '../logic/map';
import { andList, nameOf } from '../logic/names';
import { total } from '../logic/supplies';
import type { DigestStop, Highlight } from '../logic/types';
import { pickLine, useGearArt } from '../road';
import type { Road } from '../road';
import { KIND, SETS, say } from '../strings';
import type { Line } from '../strings';
import { FlagIcon, Glyph, Pair, tellError } from './bits';
import { MarkList } from './Waymarks';

const Part = ({ title, children }: { title: string; children: ReactNode }): JSX.Element => (
  <Card as="section" className="flex flex-col gap-3"><h2 className="font-display text-lg leading-tight font-semibold">{title}</h2>{children}</Card>
);

function Route({ road, route }: { road: Road; route: readonly DigestStop[] }): JSX.Element {
  const { exp, trip, runs, index, ch, me } = road;
  const yarn = useYarn({ limit: 400 });
  const [open, setOpen] = useState<string | null>(null);
  const lineOf = (s: DigestStop): string => {
    const own = runs.filter((r) => 'nodeId' in r.origin && r.origin.expeditionId === exp.id && r.origin.nodeId === s.nodeId && r.outcome?.result !== 'regroup').map((r) => r.id);
    const ids = new Set([...own, ...(trip.follow[s.nodeId] ? [trip.follow[s.nodeId]!] : [])]);
    const entry = yarn.find((y) => typeof y.data.runId === 'string' && ids.has(y.data.runId));
    const told = entry && yarnLine(entry, me, { names: Object.fromEntries([road.seats.a, road.seats.b].flatMap((m) => (m ? [[m, road.nameOf(m)]] : []))), label: (id) => labelOf(index, id) });
    return told || KIND[s.kind].line;
  };
  return (
    <ol className="flex flex-col" data-testid="route">
      {route.map((s, i) => {
        const node = nodeOf(exp.map, s.nodeId);
        const name = nameOf(index, ch, node ?? s);
        const tick = s.sync ? say('sum.sync') : s.split ? say('sum.split', { winner: road.nameOf(s.split) }) : null;
        const isOpen = open === s.nodeId;
        return (
          <li key={s.nodeId} className="relative" data-node={s.nodeId}>
            {i < route.length - 1 && <span aria-hidden="true" className={cx('absolute top-8 -bottom-5 left-[21px] w-1.5 rounded-pill', s.split || route[i + 1]?.split ? 'bg-adventure-soft' : 'bg-adventure')} />}
            <button type="button" aria-expanded={isOpen} onClick={() => { sfx.play('tap'); setOpen(isOpen ? null : s.nodeId); }} className="relative flex min-h-13 w-full items-center gap-3 py-1 text-left">
              <span className="grid size-12 flex-none place-items-center rounded-pill bg-surface"><Glyph node={node ?? s} state="done" size={42} /></span>
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-bold wrap-anywhere">{name}</span>
                {isOpen && <span className="exp-rise mt-0.5 block text-sm leading-snug text-ink-2">{lineOf(s)}</span>}
              </span>
              {tick && <span className={cx('flex-none rounded-pill px-2 py-0.5 text-xs font-bold', s.sync ? 'bg-together-soft text-together' : 'bg-surface-2 text-ink-2')}>{tick}</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Finds({ road, who, items, mats }: { road: Road; who: MemberId; items: readonly { baseId: Id; rarity: 0 | 1 | 2 | 3 }[]; mats: Record<Id, number> }): JSX.Element {
  const { index, me } = road;
  const look = road.lookOf(who);
  const rows = Object.entries(mats).filter(([, n]) => n > 0);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-control bg-surface-2 p-2.5" data-testid={who === me ? 'finds-mine' : 'finds-theirs'}>
      <div className="flex items-center gap-2">{look && <HeroPortrait look={look} size={36} />}<h3 className="min-w-0 leading-tight font-bold wrap-anywhere">{road.nameOf(who)}</h3></div>
      {items.length + rows.length === 0 && <p className="text-sm text-ink-2">{say('sum.finds.none')}</p>}
      <ul className="flex flex-col gap-1.5 text-sm leading-tight">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="flex-none"><ItemIcon baseId={index?.get<ItemBaseDef>('item', it.baseId)?.art ?? it.baseId} rarity={it.rarity} size={34} /></span>
            <span className="min-w-0"><span className="block font-bold wrap-anywhere">{nameOfItem(index, it.baseId) ?? it.baseId}</span><span className="block text-xs text-ink-2">{RARITY_LABEL[it.rarity]}</span></span>
          </li>
        ))}
        {rows.map(([id, n]) => (
          <li key={id} className="flex items-center gap-2"><span className="flex-none"><MaterialIcon id={id} size={26} /></span><span className="min-w-0 wrap-anywhere">{`${materialOf(index, id)?.name ?? id} ×${n}`}</span></li>
        ))}
      </ul>
    </div>
  );
}

const HI: Record<string, Line | undefined> = {
  splice: 'hi.splice', clean: 'hi.clean', insync: 'hi.insync', close: 'hi.close', setback: 'hi.setback', fray: 'hi.fray', waymark: 'hi.waymark',
};
const HighlightLine = ({ h, road }: { h: Highlight; road: Road }): JSX.Element | null => {
  const key = HI[h.id];
  const v = typeof h.v.splice === 'string' ? { ...h.v, splice: labelOf(road.index, h.v.splice) ?? h.v.splice } : h.v;
  return key ? <li className="flex gap-2 leading-snug"><span aria-hidden="true" className="text-accent">✦</span><span>{say(key, v, { maxLen: 60 })}</span></li> : null;
};

export default function Summary({ road }: { road: Road }): JSX.Element {
  const { exp, trip, deps, ready, ch, index, seats, online, campaign, me } = road;
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState(false);
  const gearA = useGearArt(seats.a, index);
  const gearB = useGearArt(seats.b, index);
  const yarn = useYarn({ limit: 400 });
  // `yarn`, `runs` and `trip` are what the live copy is made of: read again when they move
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const digest = useMemo(() => trip.digest ?? liveDigest(deps, exp, trip), [trip, deps, exp, road.runs, road.marks, yarn, ready]);

  const first = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready || exp.status !== 'done') return;
    first.current ??= !trip.read[me];
    if (first.current && !trip.read[me]) {
      celebrate('confetti');
      sfx.play('win');
      markRead(deps, exp.id).catch(tellError);
    }
  }, [ready, exp.status, exp.id, trip.read, me, deps]);
  const title = ch?.title;
  useEffect(() => {
    if (ready && online) settleTrip(deps, exp.id, { picks: { theirsByFray: false, bothLocked: false }, arriving: false, ...(title ? { chapterTitle: title } : {}) }).catch(tellError);
  }, [ready, online, deps, exp.id, title]);

  const finale = nodeOf(exp.map, exp.map.finale);
  const heading = exp.kind === 'far' ? say('sum.far') : finale?.kind === 'snarl'
    ? say('sum.snarl', { snarl: snarlAt(index, finale.defId)?.name ?? ch?.snarlName ?? KIND.snarl.name }, { maxLen: 60 }) : say('sum.leg', { n: exp.index + 1 });
  const leg = nextLeg(campaign, ch);
  const left = leftoversOf(deps, exp, trip);
  const leftLine = andList(Object.entries(left).map(([id, n]) => `${materialOf(index, id)?.name ?? id} ×${n}`));
  const setOut = (): void => {
    if (!leg) return;
    setBusy(true);
    rpg.startExpedition({ chapterId: leg.chapterId, index: leg.index, kind: leg.kind }).then((id) => nav.go(`/e/${id}`, { replace: true }), tellError).finally(() => setBusy(false));
  };
  const members = [me, ...(road.partner ? [road.partner] : [])];
  return (
    <RpgScreen
      title={heading} subtitle={road.subtitle} regionId={ch?.regionId ?? exp.chapterId} party={road.view} {...(road.names ? { names: road.names } : {})} back={rpgLinks.hub()} steps={road.steps} padded={false}
      footer={(
        <div className="flex flex-col gap-2">
          {leg
            ? <Button block size="lg" loading={busy} disabled={!online} onClick={setOut}>{online ? say('sum.next', { n: leg.index + 1, total: leg.total }) : say('offline.button')}</Button>
            : <Button block size="lg" onClick={() => go(rpgLinks.hub())}>{say('hub')}</Button>}
          {getFeature('rpg-chronicle') && <Button block variant="secondary" onClick={() => go(link('rpg-chronicle'))}>{say('sum.yarn')}</Button>}
        </div>
      )}
    >
      <div className="relative h-40 overflow-hidden" data-testid="summary">
        <div className="absolute inset-0" aria-hidden="true"><RegionBackdrop regionId={ch?.regionId ?? exp.chapterId} variant="camp" decorative still /></div>
        <div className="absolute inset-x-0 bottom-1 flex justify-center" aria-hidden="true"><Pair crew={road} gearA={gearA} gearB={gearB} scene="high-paw" size={124} /></div>
      </div>
      <div className="flex flex-col gap-4 p-4">
        {road.content === 'missing' && <RpgNotice kind="missing-chapter" compact onAction={() => go(rpgLinks.hub())} />}
        <div className="text-center">
          <p className="font-display text-lg leading-snug font-semibold">{pickLine(SETS.closer, exp.id)}</p>
          {digest.xp > 0 && <p className="nums mt-1 font-bold text-adventure" data-testid="xp">{say('sum.xp', { n: digest.xp })}</p>}
        </div>
        <Part title={say('sum.moments')}>
          {digest.highlights.length
            ? <ul className="flex flex-col gap-2">{digest.highlights.map((h) => <HighlightLine key={h.id} h={h} road={road} />)}</ul>
            : <p className="flex items-center gap-3"><FrayMascot mood="proud" size={44} decorative still />{say(digest.route.length >= 9 ? 'sum.quiet' : 'sum.quiet.short')}</p>}
        </Part>
        <Part title={say('sum.finds')}>
          <div className="flex items-stretch gap-2">{members.map((m) => <Finds key={m} road={road} who={m} items={digest.finds[m] ?? []} mats={digest.mats[m] ?? {}} />)}</div>
          {total(left) > 0 && <p className="text-sm leading-snug text-ink-2" data-testid="leftovers">{say('sum.left', { line: leftLine }, { maxLen: 90 })}</p>}
        </Part>
        <Part title={say('sum.route')}><Route road={road} route={digest.route} /></Part>
        {road.marks.length > 0 && <Button variant="secondary" block icon={<FlagIcon size={20} />} onClick={() => setNotes(true)}>{say('sum.marks')}</Button>}
      </div>
      <MarkList road={road} open={notes} onClose={() => setNotes(false)} />
    </RpgScreen>
  );
}
