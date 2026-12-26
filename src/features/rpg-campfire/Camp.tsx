// One stop at the fire, in five stages. Which one this phone shows is its own business; the facts are in the documents.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, useKeyboardInset } from '@/core/ui';
import { CampScene, REGION_LABELS } from '@/kits/rpg-art-world';
import type { KettleState, RegionId } from '@/kits/rpg-art-world';
import { rollInt, rollKey } from '@/kits/rpg-engine';
import { rpgLinks } from '@/kits/rpg-save';
import { RewardSummary, RpgNotice, RpgScreen, TetherMeter, useRpgUiPrefs } from '@/kits/rpg-ui';
import type { RpgPartyView } from '@/kits/rpg-ui';
import { Actions } from './Actions';
import { BANKED } from './content/lines';
import { useAnswer } from './forms';
import { gainText } from './gain-text';
import { formOf, stageOf } from './keep';
import { Kettle } from './Kettle';
import { Outcome } from './Outcome';
import { t } from './strings';
import type { NightDoc, Stage } from './types';
import { useNight } from './useNight';
import type { NightView } from './useNight';

export const regionName = (id: string): string => REGION_LABELS[id as RegionId] ?? t('title.camp');
const ART: Record<Stage, KettleState> = { settle: 'cold', actions: 'cold', outcome: 'warming', kettle: 'whistling', banked: 'cold' };
/** Banter heard on this phone since it was opened. */
const heard = new Set<string>();

export function useOpenPath(): (path: string, replace?: boolean) => void {
  const nav = useNav();
  return (path, replace) => {
    const to = rpgLinks.parse(path) ?? rpgLinks.parse(rpgLinks.hub())!;
    nav.open(to.moduleId, to.rest, { replace });
  };
}

function Scene({ v, stage }: { v: NightView; stage: Stage }) {
  const typing = useKeyboardInset() > 0;
  const { a, b } = v.heroes;
  const look = a.build?.look ?? b.build?.look;
  // presence ends with the stop: from then on the picture remembers who took part
  const cameBy = v.camp?.[v.other].by === 'self' || v.pair.theirs !== undefined;
  const away = v.done ? !cameBy : !v.partnerHere;
  if (!look) return null;
  return (
    // the fire stays in the picture; the sky makes room first when there is something to write
    <div className="-mx-4 -mt-4 flex items-end justify-center overflow-hidden bg-surface-2 transition-[max-height] duration-300" style={{ maxHeight: `${typing ? 16 : stage === 'kettle' ? 21 : 34}vh` }}>
      <div className="w-full" style={{ maxWidth: '60vh' }}>
        <CampScene
          regionId={v.regionId} a={look} b={b.build?.look} kettle={ART[stage]} frayHolds={away} frayHoldsSeat={v.other} me={v.seat}
          aName={a.name} bName={b.name} className="block"
        />
      </div>
    </div>
  );
}

const MS_PER_LETTER = 26;
function Typed({ text, done, onDone }: { text: string; done: boolean; onDone(): void }) {
  const letters = useMemo(() => [...text], [text]);
  const [n, setN] = useState(0);
  const all = done || n >= letters.length;
  useEffect(() => {
    if (all) return undefined;
    const timer = setInterval(() => setN((x) => x + 1), MS_PER_LETTER);
    return () => clearInterval(timer);
  }, [all]);
  useEffect(() => { if (!done && n >= letters.length) onDone(); }, [done, n, letters.length, onDone]);
  return (
    <p className="font-display text-xl leading-snug">
      <span className="oh-sr">{text}</span>
      <span aria-hidden="true">{all ? text : <>{letters.slice(0, n).join('')}<span className="invisible">{letters.slice(n).join('')}</span></>}</span>
    </p>
  );
}

function Settle({ v, onNext }: { v: NightView; onNext(): void }) {
  const nav = useNav();
  const calm = useReducedMotion();
  const { typewriter, quickReveals } = useRpgUiPrefs();
  const [done, setDone] = useState(calm || quickReveals || !typewriter);
  const { older } = v;
  return (
    <section className="flex min-h-48 flex-col gap-4 text-center" data-testid="stage-settle" onClick={() => setDone(true)}>
      {v.vignette && <Typed text={v.vignette} done={done} onDone={() => setDone(true)} />}
      <Button block size="lg" onClick={() => { sfx.play('place'); onNext(); }}>{t('settle.sit')}</Button>
      {older && (
        <Button variant="ghost" size="sm" className="h-auto whitespace-normal" onClick={() => nav.go(`/${older.kind === 'festival' ? 'evening' : 'r'}/${encodeURIComponent(older.runId)}`)}>
          {t('settle.older')}
        </Button>
      )}
    </section>
  );
}

function Banked({ v, onKettle, onMap }: { v: NightView; onKettle(): void; onMap(): void }) {
  const nav = useNav();
  const line = BANKED[rollInt(v.seed, rollKey('camp', v.runId, 0, 'banked', 'pick'), BANKED.length)];
  const { receipt } = v;
  return (
    <section className="flex flex-col gap-3 text-center" data-testid="stage-banked">
      <motion.p className="font-display text-lg leading-snug" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>{line}</motion.p>
      {v.banked && v.banked.gains.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-2">{v.banked.gains.map((g) => <li key={'id' in g ? g.id : g.k} className="rounded-pill border border-line bg-good-soft px-3 py-1 text-sm font-bold">{gainText(g, v)}</li>)}</ul>
      )}
      {receipt ? <RewardSummary bundle={receipt} receipt={v.reward} title={t('banked.title')} onDone={onMap} doneLabel={t('footer.map')} instant={!v.banked} quiet={!v.banked} />
        : <Button block size="lg" onClick={onMap}>{t('footer.map')}</Button>}
      <div className="flex flex-wrap justify-center gap-2">
        {!v.pair.mine && <Button variant="ghost" onClick={onKettle}>{t('kettle.warm')}</Button>}
        <Button variant="ghost" onClick={() => nav.go('/')}>{t('banked.shelf')}</Button>
      </div>
    </section>
  );
}

/** The fire itself, once there is a night to sit in. */
function Fire({ v, kind }: { v: NightView; kind: NightDoc['kind'] }) {
  const open = useOpenPath();
  const answer = useAnswer(v);
  const typing = useKeyboardInset() > 0;
  const { camp, run } = v;
  const [stage, setStage] = useState<Stage>(() => (kind === 'festival' ? 'kettle' : stageOf({ done: v.done, night: v.night, pair: v.pair, banterRead: heard.has(v.runId) })));
  const [again, setAgain] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [passed, setPassed] = useState(false);
  const isMineOpen = camp?.[v.seat].by === 'stance' && v.open;

  // settled while I was choosing: by me, by the other phone, or by both lids at once (then the lids open first)
  const showing = v.pick.bothLocked && !revealed;
  const settledHere = stage === 'actions' && !again && camp !== undefined && !showing;
  useEffect(() => { if (settledHere) setStage('outcome'); }, [settledHere]);
  useEffect(() => { if (v.banked) setStage('banked'); }, [v.banked]);

  const toMap = (): void => open(kind === 'festival' ? rpgLinks.hub() : run?.returnTo ?? rpgLinks.hub());
  const pass = (): void => { if (kind === 'camp' && v.done) setStage('banked'); else setPassed(true); };

  let body: ReactNode;
  if (stage === 'settle') body = <Settle v={v} onNext={() => setStage(camp ? 'outcome' : v.done ? 'kettle' : 'actions')} />;
  else if (stage === 'actions') body = <Actions v={v} again={again} onDone={() => { setAgain(false); setStage('outcome'); }} onRevealed={() => setRevealed(true)} />;
  else if (stage === 'outcome' && camp) {
    body = <Outcome v={v} camp={camp} banterRead={heard.has(v.runId)} onRead={() => heard.add(v.runId)} onNext={() => setStage('kettle')} onAgain={isMineOpen ? () => { setAgain(true); setStage('actions'); } : undefined} />;
  } else if (stage === 'banked') body = <Banked v={v} onKettle={() => { setPassed(false); setStage('kettle'); }} onMap={toMap} />;
  else if (passed || !v.night) {
    body = (
      <section className="flex flex-col items-center gap-3 py-8 text-center" data-testid="kettle-passed">
        <span className="text-5xl" aria-hidden="true">🫖</span>
        {v.night && <Button variant="ghost" onClick={() => setPassed(false)}>{t('kettle.warm')}</Button>}
      </section>
    );
  } else body = <Kettle v={v} answer={answer} onPass={pass} />;

  const last = stage === 'kettle';
  const writing = last && typing && v.night && !v.pair.mine && !passed && formOf(v.night.prompt) !== 'either-or';
  const away = kind === 'festival' || v.done;
  const leave = (
    <Button
      block={!writing} size={writing ? 'md' : 'lg'} variant={last ? 'primary' : 'ghost'} loading={v.banking === 'busy'}
      onClick={away ? toMap : v.act.bank}
    >
      {t(kind === 'festival' ? 'footer.home' : v.done ? 'footer.map' : v.banking === 'waiting' || !v.online ? 'footer.bank.offline' : 'footer.bank')}
    </Button>
  );
  const footer = stage === 'banked' ? undefined : writing
    ? <div className="flex gap-2">{leave}<Button variant="secondary" className="flex-1" disabled={!answer.written} onClick={answer.seal}>{t('kettle.seal')}</Button></div> : leave;

  return (
    <Shell v={v} footer={footer} tether>
      <div className="flex flex-col gap-4"><Scene v={v} stage={stage} />{body}</div>
    </Shell>
  );
}

function Shell({ v, footer, tether, children }: { v: NightView; footer?: ReactNode; tether?: boolean; children: ReactNode }) {
  const party: RpgPartyView = {
    meId: v.me.id,
    heroes: (['a', 'b'] as const).flatMap((s) => {
      const { name, build } = v.heroes[s];
      return build ? [{ memberId: build.memberId, name, look: build.look }] : [];
    }),
  };
  return (
    <RpgScreen
      title={regionName(v.regionId)} subtitle={t('title.camp')} regionId={v.regionId} back={v.run?.returnTo ?? rpgLinks.hub()} party={party} names={v.names} footer={footer}
      actions={tether && v.pockets ? <TetherMeter value={v.pockets.tether} compact /> : undefined}
    >
      {children}
    </RpgScreen>
  );
}

export function Camp({ runId, kind }: { runId: string; kind: NightDoc['kind'] }) {
  const v = useNight(runId, kind);
  const nav = useNav();
  const open = useOpenPath();
  const { status, run } = v;

  // an address for another kind of stop, or a festival opened by a notice: go where it belongs
  useEffect(() => {
    if (status !== 'elsewhere' || !run) return;
    if (run.kind === 'tieup' && run.status === 'done' && kind === 'camp') nav.go(`/evening/${encodeURIComponent(runId)}`, { replace: true });
    else open(rpgLinks.run(run), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one redirect per run, not per render
  }, [status, run?.id]);

  if (status === 'ready') return <Fire v={v} kind={kind} />;
  const home = (): void => open(rpgLinks.hub());
  return (
    <Shell v={v}>
      {status === 'moved' ? (
        <div className="flex flex-col items-center gap-4">
          <RpgNotice kind="error" detail={t('notice.moved')} />
          <Button onClick={home}>{t('notice.hub')}</Button>
        </div>
      ) : status === 'no-hero' ? <RpgNotice kind="no-hero" onAction={() => open(rpgLinks.hero())} />
        : status === 'missing' ? <RpgNotice kind="missing-chapter" onAction={() => { if (run) open(run.returnTo); else home(); }} />
          : status === 'needs-update' ? <RpgNotice kind="needs-update" onAction={() => window.location.reload()} />
            : <RpgNotice kind="loading" />}
    </Shell>
  );
}
