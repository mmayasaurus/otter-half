import { useRef, useState, type JSX } from 'react';
import { Lock, Minus, Plus, RotateCcw } from 'lucide-react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, confirmDialog, cx, IconButton, Section, toast } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { checkOdds, TRAITS, type Id, type TraitId } from '@/kits/rpg-engine';
import { rpg, rpgLinks, rpgMoments, useEquipped, useExpedition, useRun } from '@/kits/rpg-save';
import { OddsHint, SkillCard, STAT_LABEL, TRAIT_LABEL } from '@/kits/rpg-ui';
import { FEED, GROWTH, say, WIZARD } from '../../content/copy';
import { callingOf, skillsOf } from '../../core';
import { buildLocked, legalSpread, PATH_LEVEL, pointsLeft, repickPath, same, statRows, TRAIT_MAX, type Traits } from '../../growth';
import { TraitPips } from '../../parts/TraitPips';
import { attempt } from '../../saveReads';
import type { TabProps } from './types';

function useLocked(expeditionId: string | null | undefined): boolean {
  const run = useRun(useExpedition(expeditionId ?? 'none')?.openRunId ?? '');
  return buildLocked([run]);
}
const LockedLine = (): JSX.Element => (
  <p className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-sm font-bold"><Lock size={16} aria-hidden className="flex-none" />{say(GROWTH.locked)}</p>
);

function PathSection({ w, hero, mine, locked }: TabProps & { locked: boolean }): JSX.Element {
  const { c, party, me } = w;
  const nav = useNav();
  const [busy, setBusy] = useState<Id>();
  const calling = callingOf(c, hero.calling);
  const open = party.level >= PATH_LEVEL;
  const offered = mine && open ? skillsOf(c, hero.calling, hero.path ?? '-').find((s) => hero.knownSkillIds.includes(s.id) && !hero.skillIds.includes(s.id)) : undefined;

  const take = async (id: Id, name: string): Promise<void> => {
    if (!await confirmDialog({ title: say(GROWTH.confirm, { path: name }), body: say(GROWTH.confirmBody), confirmLabel: say(GROWTH.takeUp, { path: name }) })) return;
    const first = !hero.path;
    setBusy(id);
    const ok = await attempt(() => rpg.updateHero(repickPath(c, hero, party.level, id)));
    setBusy(undefined);
    if (!ok) return;
    if (first) celebrate('stars');
    sfx.play('success');
    haptics.medium();
    toast(say(GROWTH.taken, { path: name }), { key: 'rpg-hero', tone: 'good' });
    if (first) void rpgMoments.post('path', say(FEED.path, { hero: hero.name, path: name }), { weight: 1, dedupeKey: `rpg.path.${me.id}`, link: rpgLinks.hero(me.id, 'growth') }).catch(() => undefined);
  };

  return (
    <Section title="Path" description={open ? (hero.path ? undefined : say(GROWTH.pick)) : say(GROWTH.early)}>
      <ul className="flex flex-col gap-3">
        {(calling?.paths ?? []).map((p) => {
          const on = hero.path === p.id;
          return (
            <li key={p.id} data-path={p.id} className={cx('flex flex-col gap-2.5 rounded-card border-2 bg-surface p-3.5 shadow-card', on ? 'border-primary' : 'border-line')}>
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-lg leading-tight font-semibold">{p.name}</h3>{on && <Badge tone="primary">{say(GROWTH.chosen, { path: p.name })}</Badge>}</div>
              <p className="text-sm leading-snug">{p.blurb}</p>
              {skillsOf(c, hero.calling, p.id).map((s) => (
                <SkillCard key={s.id} skill={s} dense preview={s.desc} {...(party.level >= s.unlock ? {} : { locked: { level: s.unlock } })} />
              ))}
              {mine && open && !on && (
                <Button variant={hero.path ? 'secondary' : 'primary'} disabled={locked || busy !== undefined} loading={busy === p.id} onClick={() => void take(p.id, p.name)}>{say(GROWTH.takeUp, { path: p.name })}</Button>
              )}
            </li>
          );
        })}
      </ul>
      {offered && (
        <Card tone="shell" padded="sm" className="mt-3" onClick={() => nav.go(`/h/${encodeURIComponent(me.id)}/skills?skill=${encodeURIComponent(offered.id)}`, { replace: true })}>
          <span className="block text-left font-bold">{say(GROWTH.putIn, { skill: offered.name })}</span>
        </Card>
      )}
    </Section>
  );
}

function TraitSection({ w, hero, mine, locked }: TabProps & { locked: boolean }): JSX.Element {
  const { c, party, partner, me, camp } = w;
  /** What is being placed; undefined shows what is saved. */
  const [plan, setPlan] = useState<Traits>();
  const [rethinking, setRethinking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<TraitId>();
  const face = useRef(0);
  const gear = Object.values(useEquipped(hero.memberId));
  const theirs = Object.values(useEquipped((mine ? partner?.id : me.id) ?? 'nobody'));
  const now = plan ?? hero.traits;
  const floor: Traits = rethinking ? { brawn: 0, finesse: 0, wits: 0, heart: 0 } : hero.traits;
  const left = pointsLeft(now, party.level);
  const changed = plan !== undefined && !same(plan, hero.traits);
  const legal = legalSpread(now, party.level);
  const calling = callingOf(c, hero.calling);
  const stats = (traits: Traits): Record<'poise' | 'power' | 'ward', number> =>
    statRows(c, { ...hero, traits }, party.level, camp?.knacks ?? [], gear, theirs).reduce((n, r) => ({ poise: n.poise + r.poise, power: n.power + r.power, ward: n.ward + r.ward }), { poise: 0, power: 0, ward: 0 });
  const [was, will] = [stats(hero.traits), stats(now)];
  const next = [5, 10, 15, 20, 25, 30].find((n) => n > party.level);

  const step = (t: TraitId, by: 1 | -1): void => {
    face.current += 1;
    setPlan({ ...now, [t]: now[t] + by });
    setLast(t);
    haptics.light();
    sfx.play('pop', { volume: 0.5, pitch: by > 0 ? now[t] * 2 : -3 });
  };
  const drop = (): void => { setPlan(undefined); setRethinking(false); setLast(undefined); };
  const save = async (): Promise<void> => {
    setBusy(true);
    if (await attempt(() => rpg.updateHero({ traits: now }))) {
      sfx.play('success');
      toast(say(GROWTH.saved), { key: 'rpg-hero', tone: 'good' });
      drop();
    }
    setBusy(false);
  };

  return (
    <Section
      title="Traits" description={!mine ? undefined : left > 0 ? say(GROWTH.toPlace, { n: left }) : say(GROWTH.allPlaced)}
      action={mine && !rethinking ? <Button size="sm" variant="ghost" icon={RotateCcw} disabled={locked} onClick={() => { setRethinking(true); setPlan({ brawn: 0, finesse: 0, wits: 0, heart: 0 }); sfx.play('whoosh', { volume: 0.5 }); }}>{say(GROWTH.rethink)}</Button> : undefined}
    >
      {rethinking && <p className="mb-2 text-sm text-ink-2">{say(GROWTH.rethinkHint)}</p>}
      <Card padded="sm">
        <ul className="flex flex-col divide-y divide-line">
          {TRAITS.map((t) => (
            <li key={t} className="flex items-center gap-2 py-1.5" data-trait={t} data-value={now[t]}>
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-bold">{TRAIT_LABEL[t]}<span className="sr-only">, {now[t]} of 4</span></span>
                {(calling?.keyTrait === t || calling?.secondTrait === t) && <span className="text-xs text-ink-2">{say(calling.keyTrait === t ? WIZARD.keyBonus : WIZARD.secondBonus)}</span>}
              </span>
              {mine && now[t] > floor[t] && <IconButton label={`${TRAIT_LABEL[t]}, one less`} icon={Minus} variant="soft" disabled={locked} onClick={() => step(t, -1)} />}
              <TraitPips value={now[t]} was={rethinking ? undefined : hero.traits[t]} />
              {mine && <IconButton label={`${TRAIT_LABEL[t]}, one more`} icon={Plus} variant="tone" className={cx(left === 0 && (plan ? 'invisible' : 'hidden'))} disabled={locked || left === 0 || now[t] >= TRAIT_MAX} onClick={() => step(t, 1)} />}
            </li>
          ))}
        </ul>
        {mine && changed && (
          <div className="mt-2 flex flex-col gap-2 rounded-control bg-surface-2 p-3" aria-live="polite">
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {(['poise', 'power', 'ward'] as const).map((k) => (
                <span key={k} className="nums">{STAT_LABEL[k]} {was[k] === will[k] ? was[k] : <>{was[k]} <span aria-hidden>→</span><span className="sr-only"> to </span> <strong>{will[k]}</strong></>}</span>
              ))}
            </p>
            {last && (
              <div className="flex items-center gap-3">
                <HeroPortrait key={face.current} look={hero.look} size={40} expression="grin" />
                <div className="min-w-0 flex-1 text-xs text-ink-2"><span className="font-bold">{TRAIT_LABEL[last]}, {say(WIZARD.onOrdinary)}</span><OddsHint compact odds={checkOdds(now[last] - 1, false)} /></div>
              </div>
            )}
          </div>
        )}
      </Card>
      {mine && (changed || rethinking) && (
        <div className="mt-3 flex flex-col gap-2">
          {!legal && <p className="text-sm font-bold">{say(GROWTH.shape)}</p>}
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="ghost" onClick={() => { drop(); sfx.play('tap'); }}>{say(GROWTH.keepOld)}</Button>
            <Button disabled={!legal || !changed || locked} loading={busy} onClick={() => void save()}>{say(GROWTH.save)}</Button>
          </div>
        </div>
      )}
      {mine && !changed && !rethinking && <p className="mt-2 text-sm text-ink-2">{next ? say(GROWTH.next, { n: next }) : say(GROWTH.noMore)}</p>}
    </Section>
  );
}

export function GrowthTab(p: TabProps): JSX.Element {
  const story = useLocked(p.w.camp?.expeditionId);
  const far = useLocked(p.w.camp?.farExpeditionId);
  const locked = p.mine && (story || far);
  return (
    <div className="flex flex-col gap-6 *:mt-0">
      {locked && <LockedLine />}
      {p.mine && p.pending.some((x) => x.kind === 'trait')
        ? <><TraitSection {...p} locked={locked} /><PathSection {...p} locked={locked} /></>
        : <><PathSection {...p} locked={locked} /><TraitSection {...p} locked={locked} /></>}
    </div>
  );
}
