import { useEffect, useRef, useState, type JSX } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Badge, Card, cx, ListRow, Section, Sheet, toast } from '@/core/ui';
import { explainSkill } from '@/kits/rpg-content';
import type { Id, MarkId, SkillDef } from '@/kits/rpg-engine';
import { rpg, useExpedition, useOrders, useRun } from '@/kits/rpg-save';
import { SkillCard, skillMarks } from '@/kits/rpg-ui';
import { ORDERS, say, SHEET } from '../../content/copy';
import { defsOf, markWords, skillOf, skillsOf } from '../../core';
import { same, swapSkill } from '../../growth';
import { rulesUsing } from '../../orders';
import { useIndex, attempt } from '../../saveReads';
import type { TabProps } from './types';

function marksOf(skills: SkillDef[]): { sets: MarkId[]; cashes: MarkId[] } {
  const all = skills.map(skillMarks);
  return { sets: [...new Set(all.flatMap((m) => m.applies))], cashes: [...new Set(all.flatMap((m) => m.cashes))] };
}

function SkillSheet({ skill, known, onClose }: { skill: SkillDef | undefined; known: boolean; onClose(): void }): JSX.Element {
  const c = useIndex();
  return (
    <Sheet open={skill !== undefined} onClose={onClose} label={skill?.name ?? 'Skill'} tone="adventure">
      {skill && (
        <div className="flex flex-col gap-3 pb-3">
          <SkillCard skill={skill} {...(known ? {} : { locked: { level: skill.unlock } })} />
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[0.9375rem] leading-snug">{explainSkill(c, skill.id).map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      )}
    </Sheet>
  );
}

export function SkillsTab({ w, hero, mine, seen, markSeen, goTab }: TabProps): JSX.Element {
  const { c, party, partnerName, me, theirHero, myHero } = w;
  const nav = useNav();
  const reduced = useReducedMotion();
  const orders = useOrders(hero.memberId);
  const runOpen = useRun(useExpedition()?.openRunId ?? '')?.status === 'open';
  const [held, setHeld] = useState<Id | undefined>(() => (mine ? nav.query.get('skill') ?? undefined : undefined));
  const [details, setDetails] = useState<Id>();
  const [hoped, setHoped] = useState<Id[]>();
  const [said, setSaid] = useState('');

  // the tag stays up for this visit; the next one starts without it
  const before = useRef(seen.skills);
  const unseen = mine && hero.knownSkillIds.some((id) => !seen.skills.includes(id));
  useEffect(() => { if (unseen) markSeen({ skills: hero.knownSkillIds }); }, [hero.knownSkillIds, markSeen, unseen]);

  const loadout = hoped ?? hero.skillIds;
  const equipped = defsOf(c, loadout);
  const marks = marksOf(equipped);
  const other = mine ? theirHero : myHero;
  const theirs = other ? marksOf(defsOf(c, other.skillIds)) : undefined;
  const otherName = mine ? partnerName : me.name;
  const base = skillsOf(c, hero.calling);
  const path = hero.path ? skillsOf(c, hero.calling, hero.path) : [];

  const trade = async (a: Id, b: Id): Promise<void> => {
    const next = swapSkill(loadout, a, b);
    setHeld(undefined);
    if (same(next, loadout)) return;
    setHoped(next);
    sfx.play('place');
    const [inn, out] = loadout.includes(a) ? [b, a] : [a, b];
    const names = { a: skillOf(c, inn)?.name ?? inn, b: skillOf(c, out)?.name ?? out };
    setSaid(say(loadout.includes(inn) ? SHEET.moved : SHEET.swapped, names));
    const ok = await attempt(() => rpg.updateHero({ skillIds: next }));
    setHoped(undefined);
    const n = next.includes(out) ? undefined : rulesUsing(orders, out)[0];
    if (ok && n !== undefined) {
      toast(say(ORDERS.uses, { n, skill: names.b }), { key: 'rpg-hero', action: { label: say(SHEET.look), onClick: () => goTab('orders') } });
    }
  };
  const tap = (id: Id): void => {
    if (!mine || !hero.knownSkillIds.includes(id)) { setDetails(id); return; }
    if (held === undefined) { setHeld(id); setSaid(say(SHEET.pickSwap)); sfx.play('tap'); return; }
    if (held === id) { setHeld(undefined); setDetails(id); return; }
    // two skills that both stay outside have nothing to trade: the second tap becomes the choice
    if (!loadout.includes(held) && !loadout.includes(id)) { setHeld(id); sfx.play('tap'); return; }
    void trade(held, id);
  };
  const row = (s: SkillDef): JSX.Element => {
    const known = hero.knownSkillIds.includes(s.id);
    const inIt = loadout.includes(s.id);
    return (
      <li key={s.id} className="flex flex-col gap-1">
        <SkillCard skill={s} dense preview={s.desc} selected={held === s.id} onPress={() => tap(s.id)} {...(known ? {} : { locked: { level: s.unlock } })} />
        {(inIt || (known && mine && !before.current.includes(s.id))) && (
          <span className="flex gap-1.5 pl-1">{inIt && <Badge tone="primary">in the loadout</Badge>}{known && mine && !before.current.includes(s.id) && <Badge tone="accent">new</Badge>}</span>
        )}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6 *:mt-0">
      <Section title="Loadout" description={mine ? say(held ? SHEET.pickSwap : SHEET.swapHelp) : undefined}>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2.5" data-testid="loadout">
          {equipped.map((s) => (
            <motion.li key={s.id} layout={!reduced} layoutId={reduced ? undefined : `skill-${s.id}`} transition={{ type: 'spring', stiffness: 380, damping: 32 }} className={cx('*:h-full', held && held !== s.id && 'rounded-card outline-2 outline-offset-2 outline-dashed outline-line-strong')} data-skill={s.id}>
              <SkillCard skill={s} dense selected={held === s.id} onPress={() => tap(s.id)} />
            </motion.li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-0.5 text-sm text-ink-2" data-testid="coverage">
          <p>{[marks.sets.length ? say(SHEET.sets, { marks: markWords(marks.sets) }) : say(SHEET.noMark), marks.cashes.length ? say(SHEET.cashes, { marks: markWords(marks.cashes) }) : ''].join(' ').trim()}</p>
          {theirs && mine && marks.sets.some((m) => theirs.cashes.includes(m)) && <p>{say(SHEET.theyCash, { partner: otherName, marks: markWords(marks.sets.filter((m) => theirs.cashes.includes(m))) })}</p>}
          {theirs && mine && theirs.sets.some((m) => marks.cashes.includes(m)) && <p>{say(SHEET.youCash, { partner: otherName, marks: markWords(theirs.sets.filter((m) => marks.cashes.includes(m))) })}</p>}
          {mine && runOpen && <p className="font-bold">{say(SHEET.nextOne)}</p>}
        </div>
      </Section>
      <Section title="All skills">
        <ul className="flex flex-col gap-2.5">
          {base.map(row)}
          {path.map(row)}
          {!hero.path && (
            <li>
              <Card variant="outline" padded={false}><ListRow title={say(SHEET.twoPaths)} clamp={false} {...(mine && party.level >= 10 ? { subtitle: say(SHEET.pathWaits) } : {})} onClick={() => goTab('growth')} /></Card>
            </li>
          )}
        </ul>
      </Section>
      <p aria-live="polite" className="sr-only">{said}</p>
      <SkillSheet skill={skillOf(c, details)} known={hero.knownSkillIds.includes(details ?? '')} onClose={() => setDetails(undefined)} />
    </div>
  );
}
