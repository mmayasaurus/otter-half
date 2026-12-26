import { useEffect, useRef, useState, type JSX } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db } from '@/core/sdk';
import { Button, confirmDialog, cx, Menu, Skeleton } from '@/core/ui';
import type { Expression, Pose } from '@/kits/rpg-art';
import { knownSkillsAt } from '@/kits/rpg-content';
import { rpg, rpgMoments, useCampaign } from '@/kits/rpg-save';
import { cleanName, RpgScreen } from '@/kits/rpg-ui';
import { say, STEP_TITLE, WIZARD, type Line } from '../content/copy';
import { NAME_MAX } from '../core';
import { DRAFTS, firstIncomplete, isComplete, STEPS, type HeroDraft, type Step } from '../draft';
import { Stage } from '../parts/Stage';
import { usePeek } from '../peek';
import { allowedStep, paths } from '../routes';
import { attempt, hubPath, markSeen, useWorld } from '../saveReads';
import { swearIn } from '../swearIn';
import { useDraft } from '../useDraft';
import { CallingStep } from './steps/CallingStep';
import { LookStep } from './steps/LookStep';
import { NameField } from './steps/NameStep';
import { OriginStep } from './steps/OriginStep';
import { SignStep, type Signing } from './steps/SignStep';
import { TemperamentsStep } from './steps/TemperamentsStep';
import { TraitsStep } from './steps/TraitsStep';
import type { StepProps } from './steps/types';

const wait = (ms: number): Promise<void> => new Promise((done) => { setTimeout(done, ms); });

const POSE: Partial<Record<Step, Pose>> = { look: 'wave', name: 'wave', sign: 'cheer' };
function poseFor(step: Step, d: HeroDraft): Pose {
  if (step !== 'calling' && step !== 'traits') return POSE[step] ?? 'idle';
  return d.calling === 'breakwater' ? 'guard' : d.calling === 'whipcord' ? 'act' : d.calling === 'lightkeeper' ? 'cheer' : 'ready';
}

/** Why Next is not available yet, or null. */
function needs(step: Step, d: HeroDraft): Line | null {
  if (isComplete(step, d) || step === 'sign') return null;
  if (step === 'name') return WIZARD.needName;
  if (step === 'origin') return WIZARD.needOrigin;
  if (step === 'temperaments') return d.temperaments.length === 1 ? WIZARD.needOneMore : WIZARD.needTemperaments;
  return WIZARD.needCalling;
}

function Dots({ step, d, onGo }: { step: Step; d: HeroDraft; onGo(s: Step): void }): JSX.Element {
  const at = STEPS.indexOf(step);
  const open = STEPS.indexOf(firstIncomplete(d));
  return (
    <ol className="flex justify-center bg-cove-soft" aria-label="Steps">
      {STEPS.slice(0, 6).map((s, i) => {
        const done = i < open && i !== at;
        const dot = <span className={cx('block h-2 rounded-full transition-[width,background-color] duration-300', i === at ? 'w-7 bg-primary' : done ? 'w-2 bg-primary' : 'w-2 bg-line-strong/50')} />;
        const name = say(STEP_TITLE[s]);
        return (
          <li key={s} aria-current={i === at ? 'step' : undefined}>
            {done
              ? <button type="button" aria-label={`${name}, finished`} onClick={() => onGo(s)} className="grid h-11 min-w-11 place-items-center">{dot}</button>
              : <span role="img" aria-label={i === at ? `${name}, this step` : name} className="grid h-11 min-w-11 place-items-center">{dot}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function Wizard({ asked, onSigning }: { asked: string | undefined; onSigning(on: boolean): void }): JSX.Element {
  const nav = useNav();
  const w = useWorld();
  const { c, me, partner, theirHero } = w;
  const { draft, change, flush, startOver } = useDraft(me, c);
  const { status } = useCampaign();
  const reduced = useReducedMotion();
  const [face, setFace] = useState<Expression>();
  const [hop, setHop] = useState(0);
  const [signing, setSigning] = useState<Signing>('no');
  const faceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const seedNow = useRef(w.camp?.seed);
  const { theirs: peek, done } = usePeek(draft, c, partner !== null && theirHero === undefined);
  const top = useRef<HTMLDivElement>(null);
  /** Steps this visit moved forward, so that Back retraces them instead of piling up history. */
  const forward = useRef(0);

  const step = draft ? allowedStep(asked, draft) : undefined;
  useEffect(() => { seedNow.current = w.camp?.seed; }, [w.camp?.seed]);
  useEffect(() => {
    if (!step || !draft) return;
    if (asked !== step) nav.go(paths.step(step), { replace: true });
    if (draft.step !== step) change({ step });
  }, [asked, change, draft, nav, step]);
  useEffect(() => { top.current?.scrollIntoView({ block: 'end' }); }, [step]);
  useEffect(() => () => clearTimeout(faceTimer.current), []);

  if (!draft || !step) {
    return (
      <RpgScreen title={say(WIZARD.title)} back={hubPath()} onBack={hubPath() ? undefined : nav.home}>
        <div role="status" aria-label="Loading"><Skeleton height={168} /></div>
      </RpgScreen>
    );
  }

  const react = (next: Expression, jump?: boolean): void => {
    setFace(next);
    if (jump) setHop((n) => n + 1);
    clearTimeout(faceTimer.current);
    faceTimer.current = setTimeout(() => setFace(undefined), 1100);
  };
  const at = STEPS.indexOf(step);
  const goTo = (s: Step): void => { forward.current = 0; nav.go(paths.step(s), { replace: true }); };
  const next = (): void => {
    if (needs(step, draft)) return;
    flush();
    forward.current += 1;
    nav.go(paths.step(STEPS[at + 1]!));
  };
  const prev = (): void => {
    if (forward.current > 0) {
      forward.current -= 1;
      nav.back();
    } else goTo(STEPS[at - 1]!);
  };
  const restart = async (): Promise<void> => {
    if (!await confirmDialog({ title: say(WIZARD.startOverAsk), confirmLabel: say(WIZARD.startOver) })) return;
    startOver();
    goTo('look');
  };
  const sign = async (): Promise<void> => {
    if (signing !== 'no') return;
    setSigning('pen');
    onSigning(true);
    flush();
    const written = wait(reduced ? 150 : 800);
    const ok = await attempt(() => swearIn({ rpg, moments: rpgMoments, index: c, me: me.id, level: w.party.level, seed: () => seedNow.current }, draft));
    if (!ok) {
      setSigning('no');
      onSigning(false);
      return;
    }
    // the starting skills were on every card so far: they are no news on the sheet
    if (draft.calling) markSeen({ skills: knownSkillsAt(c, draft.calling, 1) });
    await written;
    setSigning('done');
    sfx.play('place');
    haptics.medium();
    celebrate('stars');
    done();
    await wait(reduced ? 500 : 1150);
    nav.go(paths.welcome, { replace: true });
    onSigning(false);
    void db.del(DRAFTS, me.id).catch(() => undefined);
  };

  const missing = needs(step, draft);
  const props: StepProps = { draft, change, partnerName: partner?.name ?? null, theirs: theirHero, peek, react };
  return (
    <RpgScreen
      title={say(WIZARD.title)} subtitle={step === 'sign' ? say(WIZARD.signing) : say(WIZARD.progress, { n: at + 1, step: say(STEP_TITLE[step]) })}
      back={hubPath()} onBack={hubPath() ? undefined : nav.home}
      actions={<Menu label="More" items={[
        partner && !theirHero && { label: say(WIZARD.peek, { partner: partner.name }), checked: draft.peek, onSelect: () => change({ peek: !draft.peek }) },
        { label: say(WIZARD.startOver), onSelect: () => void restart() },
      ]} />}
      banner={(
        <>
          <Dots step={step} d={draft} onGo={goTo} />
          {step !== 'sign' && (
            <Stage
              look={draft.look} name={cleanName(draft.name, NAME_MAX)} pose={poseFor(step, draft)} hop={hop} partnerName={partner?.name ?? null}
              theirs={theirHero} peek={peek} {...(face ? { expression: face } : {})}
            />
          )}
        </>
      )}
      footer={step === 'sign' ? (
        <div className="flex flex-col gap-1">
          <Button block size="lg" loading={signing !== 'no'} disabled={status === 'needs-update'} onClick={() => void sign()}>{say(WIZARD.sign)}</Button>
          <Button block variant="ghost" size="sm" disabled={signing !== 'no'} onClick={prev}>Back</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {missing && <p id="why-next" className="text-center text-sm font-semibold text-ink-2">{say(missing)}</p>}
          <div className={cx('grid gap-2', at > 0 && 'grid-cols-[auto_1fr]')}>
            {at > 0 && <Button variant="ghost" onClick={prev}>Back</Button>}
            <Button disabled={missing !== null} aria-describedby={missing ? 'why-next' : undefined} onClick={next}>Next</Button>
          </div>
        </div>
      )}
    >
      <div ref={top} />
      <div key={step} className="relative transition-[opacity,translate] duration-200 starting:translate-y-1.5 starting:opacity-0">
        {step === 'look' && <LookStep {...props} />}
        {step === 'name' && <NameField value={draft.name} seed={draft.seed} onChange={(name) => change({ name })} onSubmit={next} theirName={theirHero?.name ?? peek?.name} />}
        {step === 'origin' && <OriginStep {...props} />}
        {step === 'temperaments' && <TemperamentsStep {...props} />}
        {step === 'calling' && <CallingStep {...props} />}
        {step === 'traits' && <TraitsStep {...props} />}
        {step === 'sign' && <SignStep {...props} signing={signing} />}
      </div>
    </RpgScreen>
  );
}
