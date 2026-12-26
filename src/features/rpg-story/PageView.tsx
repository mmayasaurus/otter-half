// A scene that has been played, as one long page (spec 3.11). Nothing here can be changed, and nothing here makes a sound.
import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { go } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { Button, Sheet } from '@/core/ui';
import { rpgLinks, rpgMoments } from '@/kits/rpg-save';
import { RpgScreen, RpgUiProvider } from '@/kits/rpg-ui';
import { RolledDice } from './CheckPanel';
import { LineLit } from './LineLit';
import { DecisionCard, HeroFace, speakerOf, t } from './parts';
import { partyLink, useParty, useRewards } from './rewards';
import { openFor } from './rules/festival';
import { readable } from './rules/walk';
import type { Step, StepOf } from './rules/walk';
import { resolvePull } from './script';
import { STRINGS } from './strings';
import { LatePaw, latePaw } from './TieUp';
import { FRAY } from './types';
import type { FestivalDoc } from './types';
import { leaveTo } from './Waiting';
import { book } from './useScene';
import type { Scene } from './useScene';

function Row({ scene, step, before, f }: { scene: Scene; step: Step; before: Step | undefined; f: FestivalDoc | undefined }): JSX.Element | null {
  switch (step.k) {
    case 'line': {
      const who = speakerOf(scene, step.who);
      const same = before?.k === 'line' && before.who === step.who;
      if (!who) return <p className="px-1 leading-relaxed text-ink-2 italic wrap-anywhere">{step.text}</p>;
      return (
        <div className="flex gap-3">
          <span className="grid h-10 w-14 shrink-0 place-items-start justify-center overflow-visible">{!same && <span className="origin-top scale-[0.6]">{who.face}</span>}</span>
          <p className="min-w-0 flex-1 leading-relaxed wrap-anywhere">{!same && <span className="block text-sm font-bold text-ink-2">{who.name}</span>}{step.text}</p>
        </div>
      );
    }
    case 'choice':
    case 'cross': return <DecisionCard scene={scene} step={step} />;
    case 'check': return (
      <div className="flex flex-col gap-2 rounded-card bg-surface p-3 shadow-card" data-dice={step.mark.dice.join('')}>
        <p className="font-bold">{t(STRINGS.rolledBy, { hero: scene.nameOf(step.mark.hero) })}</p>
        <RolledDice scene={scene} step={step} instant />
      </div>
    );
    case 'parcel': return <p className="text-center text-sm font-semibold text-ink-2">{STRINGS.parcel}</p>;
    case 'pull': return <PullRow scene={scene} step={step} />;
    case 'toast': {
      if (!scene.cast.every((h) => h.id === FRAY || f?.toasts?.[h.id])) return null;
      return (
        <div className="flex flex-col gap-3 rounded-card bg-surface-2 p-4" data-testid="page-toasts">
          {scene.cast.filter((h) => h.id !== FRAY).map((h) => (
            <p key={h.id} className="leading-snug wrap-anywhere"><span className="flex items-center gap-2 text-sm font-bold text-ink-2"><HeroFace scene={scene} hero={h} size={24} />{t(STRINGS.toastFrom, { hero: h.name })}</span>
              <span dir="auto" className="font-display text-lg font-semibold">{f?.toasts?.[h.id]?.text || STRINGS.cupOnly}</span></p>
          ))}
        </div>
      );
    }
    case 'name': {
      const name = step.what === 'star' ? scene.star : book.nameIn(f, step.beat)?.settled?.name;
      return name ? <p dir="auto" className="rounded-card bg-shell-soft px-4 py-3 text-center font-display text-lg font-semibold wrap-anywhere">{step.what === 'star' ? t(STRINGS.starDone, { star: name }) : name}</p> : null;
    }
  }
}

function PullRow({ scene, step }: { scene: Scene; step: StepOf<'pull'> }): JSX.Element {
  const [watch, setWatch] = useState(false);
  const model = useMemo(() => resolvePull(scene.index, step.pullId), [scene.index, step.pullId]);
  const named = (i: number): string => model.ends[i as 0 | 1].label.replace(/^(The|A|An) /, (w) => w.toLowerCase()); // in the middle of a sentence
  return (
    <div className="flex flex-col gap-3 rounded-card bg-primary-soft p-4" data-testid="page-pull">
      <p className="font-display text-lg leading-snug font-semibold">{t(STRINGS.lit, { region: scene.regionName })}</p>
      {step.pull.ends.map((e, i) => (
        <p key={i} className="text-sm leading-snug">
          {e.late && e.late.step >= model.steps.length ? t(STRINGS.endOf, { name: scene.nameOf(e.late.by), end: named(i) })
            : e.by === FRAY || e.helped === 'fray' ? t(STRINGS.heldByFray, { end: named(i) })
              : t(STRINGS.endOf, { name: scene.nameOf(e.by ?? ''), end: named(i) })}
        </p>
      ))}
      <Button variant="secondary" onClick={() => setWatch(true)}>{STRINGS.watchAgain}</Button>
      <Sheet open={watch} onClose={() => setWatch(false)} label={STRINGS.watchAgain} tone="adventure" size="full">
        {watch && <LineLit scene={scene} step={step} fresh={false} replay saving={null} nextLabel={STRINGS.again} onSeen={() => undefined} onNext={() => setWatch(false)} />}
      </Sheet>
    </div>
  );
}

export function PageView({ scene }: { scene: Scene }): JSX.Element {
  const { walk, page, index, cast, me } = scene;
  const steps = useMemo(() => readable(walk.steps), [walk.steps]);
  const knot = walk.steps.find((s): s is StepOf<'pull'> => s.k === 'pull');
  useRewards(scene);
  const f = useParty(scene, knot !== undefined);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const model = useMemo(() => (knot ? resolvePull(index, knot.pullId) : null), [index, knot]);
  const free = knot && model ? latePaw(scene, page.pull, model) : null;
  const yarn = getFeature(rpgLinks.parse(rpgLinks.yarn())?.moduleId ?? '');
  const stillOpen = knot !== undefined && scene.seat !== null && openFor(f, cast, me, scene.star);
  return (
    <RpgScreen title={page.title} subtitle={scene.regionName} regionId={page.regionId} party={scene.party} onBack={() => leaveTo(scene)}>
      <RpgUiProvider party={scene.party} quiet>
        <div className="flex flex-col gap-4 pb-8" data-testid="page">
          <p className="text-center text-sm font-semibold text-ink-2">{STRINGS.watchPage}</p>
          {steps.map((s, i) => <Row key={s.key} scene={scene} step={s} before={steps[i - 1]} f={f} />)}
          <hr className="border-line" />
          {knot && model && free !== null && (
            <section className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="late">
              <h2 className="font-display text-lg font-semibold">{STRINGS.latePaw}</h2>
              <p className="leading-snug text-ink-2">{STRINGS.latePawText}</p>
              {adding ? <LatePaw scene={scene} model={model} pull={page.pull!} end={free} onDone={() => {
                setAdded(true);
                void rpgMoments.jointAct(`run.${scene.runId}`, 'rpg-story').catch(() => undefined);
              }} /> : <Button block onClick={() => setAdding(true)}>{STRINGS.latePaw}</Button>}
            </section>
          )}
          {added && <p role="status" className="text-center font-semibold">{STRINGS.lateDone}</p>}
          {stillOpen && <p className="text-center text-sm font-semibold text-ink-2">{STRINGS.stillOpen}</p>}
          {knot && <Button block variant={stillOpen ? 'primary' : 'secondary'} onClick={() => go(partyLink(scene.runId))}>{STRINGS.festival}</Button>}
          {yarn && <Button block variant="ghost" onClick={() => go(rpgLinks.yarn())}>{STRINGS.inYarn}</Button>}
          <Button block variant="ghost" onClick={() => leaveTo(scene)}>{STRINGS.toMap}</Button>
        </div>
      </RpgUiProvider>
    </RpgScreen>
  );
}
