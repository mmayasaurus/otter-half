// Who tries, who leans in, and the dice (spec 3.7, 4.7).
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, Switch } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { DiceTray, OddsHint, TRAIT_LABEL } from '@/kits/rpg-ui';
import { HeroFace, LineFrame, Note, pickLine, settleHonk, t } from './parts';
import type { LineLike } from './parts';
import { useSeen } from './local';
import { mayLend, mayRoll, mayTry, modifierParts, oddsFor, trueWordFor } from './rules/check';
import type { Gate, StepOf } from './rules/walk';
import type { SBeatOf } from './script';
import { PAW_GRIT, STRINGS } from './strings';
import { FRAY, seatIn, seatIndex } from './types';
import type { CastHero, HeroId } from './types';
import { book, useAct } from './useScene';
import type { Scene } from './useScene';

export function RolledDice({ scene, step, instant, onSettled }: { scene: Scene; step: StepOf<'check'>; instant: boolean; onSettled?(): void }): JSX.Element {
  const { mark } = step;
  const p = modifierParts(mark);
  const parts = [
    { label: TRAIT_LABEL[step.trait], value: p.trait }, { label: STRINGS.difficulty[mark.difficulty] ?? STRINGS.difficulty[0], value: p.difficulty },
    { label: STRINGS.grit, value: p.grit }, { label: STRINGS.gear, value: p.bonus + p.rest },
  ].filter((x, i) => i === 0 || x.value !== 0);
  return (
    <DiceTray
      dice={mark.dice} kept={mark.kept} band={mark.band} modifier={p.modifier} modifierParts={parts} instant={instant} rollKey={`${scene.runId}/${step.key}`} quiet={instant}
      {...(onSettled ? { onSettled } : {})} {...(mark.paw ? { note: t(pickLine(PAW_GRIT.lent, step.key), { lender: scene.nameOf(mark.paw) }) } : {})}
    />
  );
}

export function CheckPanel({ scene, line, gate, step, onNext }: {
  scene: Scene; line: LineLike | null; gate?: Gate; step?: StepOf<'check'>; onNext(): void;
}): JSX.Element {
  const act = useAct();
  const { key } = (step ?? gate)!;
  const [seenIt, markSeen] = useSeen(scene.runId, `d.${key}`);
  const [fresh] = useState(!seenIt);
  const [settled, setSettled] = useState(!fresh);
  const honked = useRef(false);
  const band = step?.mark.band;
  useEffect(() => {
    if (!settled || !fresh || band !== 'setback' || honked.current) return;
    honked.current = true;
    settleHonk();
  }, [settled, fresh, band]);

  if (step) {
    const hero = scene.cast.find((h) => h.id === step.mark.hero) ?? scene.cast[0];
    return (
      <LineFrame scene={scene} line={line} {...(settled ? { onNext } : {})}>
        <div className="flex flex-col gap-3" data-testid="rolled" data-dice={step.mark.dice.join('')}>
          <div className="flex items-center gap-3">
            <HeroFace scene={scene} hero={hero} size={44} />
            <p className="font-display text-lg leading-tight font-semibold">{t(STRINGS.rolledBy, { hero: hero.name })}</p>
            {hero.id !== FRAY && scene.cast.some((h) => h.id === FRAY) && <span className="ml-auto"><FrayMascot mood="tangled" size={48} title={STRINGS.frayEyes} /></span>}
          </div>
          <RolledDice scene={scene} step={step} instant={!fresh} onSettled={() => { setSettled(true); markSeen(); }} />
          {settled && step.mark.band === 'setback' && scene.pips && (
            <p className="story-slip rounded-pill bg-pearl-soft px-4 py-1.5 text-center text-sm font-bold">{pickLine(PAW_GRIT.grit, step.key)}</p>
          )}
        </div>
      </LineFrame>
    );
  }

  const beat = gate!.beat as SBeatOf<'check'>;
  const { visit } = gate!;
  const { page, me, inRun, cast, partnerName } = scene;
  const draft = page.draft && page.draft.beat === beat.id && page.draft.visit === visit ? page.draft : null;
  const pips = scene.pips ?? { paws: 0, grit: 0, tether: 0 };
  const trueWord = trueWordFor(page, scene.buffs);
  const tryable = mayTry(cast, me, inRun);
  const oddsOf = (hero: CastHero, paw: boolean, grit: 0 | 1) => oddsFor(cast, seatIn(cast, hero.id) ?? 'a', beat, { paw, grit, trueWord }).odds;
  /** Somebody could still lean in for this hero. */
  const pawFor = (id: HeroId): boolean => pips.paws >= 1 && inRun.some((m) => m !== id);
  const badge = (
    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-2">
      <span className="rounded-pill bg-surface-2 px-3 py-1">{`${TRAIT_LABEL[beat.trait]} · ${STRINGS.difficulty[beat.difficulty]}`}</span>
      {beat.sealed && <span className="rounded-pill bg-shell-soft px-3 py-1 text-ink">{STRINGS.oneGo}</span>}
    </p>
  );

  if (!draft) {
    return (
      <LineFrame scene={scene} line={line}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl font-semibold">{STRINGS.tryTitle}</h2>{badge}</div>
          {cast.map((hero) => {
            const may = tryable.includes(hero.id);
            return (
              <div key={hero.id} className="flex flex-col gap-2.5 rounded-card bg-surface p-3 shadow-card" data-testid={`try-${hero.id === me ? 'me' : 'other'}`}>
                <div className="flex items-center gap-3">
                  <HeroFace scene={scene} hero={hero} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg leading-tight font-semibold wrap-anywhere">{hero.name}</p>
                    <p className="text-sm font-semibold text-ink-2">{`${TRAIT_LABEL[beat.trait]} ${hero.traits[beat.trait]}`}</p>
                  </div>
                </div>
                <OddsHint odds={oddsOf(hero, false, 0)} {...(pawFor(hero.id) ? { withPaw: oddsOf(hero, true, 0) } : {})} compact />
                {may && (
                  <Button block variant={hero.id === me ? 'primary' : 'secondary'} loading={act.busy === hero.id} disabled={act.busy !== null}
                    onClick={() => act.go(hero.id, () => book.volunteer(scene.ref, { beat: beat.id, visit, hero: hero.id, by: me }))}
                  >{hero.id === me ? STRINGS.iTry : t(STRINGS.letTry, { hero: hero.name })}</Button>
                )}
              </div>
            );
          })}
          <Note text={act.note} />
        </div>
      </LineFrame>
    );
  }

  const hero = cast[seatIndex(seatIn(cast, draft.hero) ?? 'a')];
  const holdsDice = mayRoll(draft, me, inRun);
  const lent = draft.paw !== null;
  const canLend = scene.pips !== null && (draft.paw === me || (!lent && mayLend(draft, me, inRun, pips.paws)));
  const change = (busy: string, fn: Parameters<typeof book.editDraft>[3]): void => act.go(busy, () => book.editDraft(scene.ref, beat.id, visit, fn));
  const lend = (): void => {
    haptics.light();
    if (!lent) sfx.play('pop');
    change('paw', (d) => (d.paw === me ? { ...d, paw: null } : d.paw === null ? { ...d, paw: me } : undefined));
  };
  return (
    <LineFrame scene={scene} line={line}>
      <div className="flex flex-col gap-3" data-testid="draft">
        <div className="flex items-center gap-3">
          <HeroFace scene={scene} hero={hero} size={56} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-tight font-semibold wrap-anywhere">{t(STRINGS.tryingNow, { hero: hero.name })}</p>
            {!holdsDice && <p className="text-sm font-semibold text-ink-2">{t(STRINGS.partnerRolls, { partner: partnerName })}</p>}
          </div>
        </div>
        {badge}
        <OddsHint odds={oddsOf(hero, lent, draft.grit)} {...(!lent && pawFor(draft.hero) ? { withPaw: oddsOf(hero, true, draft.grit) } : {})} />
        {lent && <p className="story-rise rounded-card bg-primary-soft px-3 py-2 text-sm font-semibold" data-testid="paw">{STRINGS.withPaw}</p>}
        {canLend && (
          <div className="flex flex-col gap-1">
            <Button block variant={holdsDice || lent ? 'secondary' : 'primary'} loading={act.busy === 'paw'} disabled={act.busy !== null} onClick={lend}>{lent ? STRINGS.takeBack : STRINGS.lend}</Button>
            {!lent && <p className="text-center text-sm text-ink-2">{STRINGS.lendSub}</p>}
          </div>
        )}
        {holdsDice && (
          <>
            {pips.grit >= 1 && (
              <Switch label={STRINGS.spendGrit} value={draft.grit === 1} disabled={act.busy !== null} onChange={(on) => change('grit', (d) => ({ ...d, grit: on ? 1 : 0 }))} />
            )}
            <Button block size="lg" loading={act.busy === 'roll'} disabled={act.busy !== null}
              onClick={() => act.go('roll', () => book.roll(scene.ref, { beat, visit, pips: scene.pipsAt }))}>{STRINGS.roll}</Button>
            <Button block variant="ghost" disabled={act.busy !== null} onClick={() => change('clear', () => null)}>{STRINGS.neverMind}</Button>
          </>
        )}
        <Note text={act.note} />
      </div>
    </LineFrame>
  );
}
