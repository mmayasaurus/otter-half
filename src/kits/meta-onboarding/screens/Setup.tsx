// S2 to S5: hello, name and colour, otter, Raft name. Every change is saved to the device draft at once.
import { useEffect, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Dices } from 'lucide-react';
import { haptics, semitones, sfx, useReducedMotion } from '@/core/fx';
import { Button, Chip, TextField } from '@/core/ui';
import { KnotArt } from '../art/things';
import { Figure, RaftScene } from '../art/scene';
import { defaultColor, sameColor } from '../content/colors';
import { PRESETS } from '../content/otters';
import { RAFT_NAMES } from '../content/raftNames';
import { DRAFT_RESUME_MS, LIMIT, PREFS } from '../docs';
import { useDraft, useEnvPref, useRaft } from '../hooks';
import { clipTo, hash, shuffled, tidyName } from '../logic/text';
import { resetFlow, runJoin, runLaunch, useFlow } from '../ops/flow';
import { markTiming } from '../ops/store';
import { useEnv, type Env } from '../ports';
import { useSlots } from '../slots';
import { t, type StringKey } from '../strings';
import { Frame, Swatches, TextButton, Trouble } from './parts';

const resumed = new WeakSet<Env>();

/** The first launch in its new home: the lanterns come on one by one, with three soft notes. Once per device. */
function useLightsOn(): { playing: boolean; caption: string } {
  const env = useEnv();
  const [seen, setSeen] = useEnvPref<boolean>(PREFS.lightsOn, false);
  const [playing, setPlaying] = useState(!seen && env.device.standalone());
  const [caption] = useState(() => t(`lights.${1 + (hash(env.device.newId()) % 5)}` as StringKey));
  useEffect(() => {
    if (!playing) return;
    [0, 4, 7].forEach((n, i) => sfx.tone(392 * semitones(n), 0.35, { delay: 0.3 + i * 0.32, volume: 0.35 }));
    const timer = setTimeout(() => { setPlaying(false); setSeen(true); }, 2200);
    return () => clearTimeout(timer);
  }, [playing, setSeen]);
  return { playing, caption };
}

export function Hello(): ReactElement {
  const env = useEnv();
  const { draft, save } = useDraft();
  const reduced = useReducedMotion();
  const { playing, caption } = useLightsOn();
  useEffect(() => {
    if (resumed.has(env)) return;
    resumed.add(env);
    // An iPhone may have closed the app in the middle: pick up where it was, if that was a moment ago.
    if (draft.step !== 'hello' && env.device.now() - draft.touchedAt < DRAFT_RESUME_MS) env.nav.go(draft.step === 'join' ? '/join' : `/welcome/${draft.step}`);
  }, [env, draft]);
  const start = (path: string, step: 'you' | 'join') => {
    markTiming(env, 'firstTapAt');
    // Starting a Raft drops a join; the code screen may still have one to finish.
    save({ step, problem: undefined, ...(step === 'you' ? { joining: undefined } : null) });
    env.nav.go(path);
  };
  return (
    <Frame back={false} padded={false}>
      <div className="flex min-h-full flex-col bg-primary-soft">
        <div className="flex flex-1 flex-col justify-end pt-safe-8">
          <motion.div className="mb-6 px-6 text-center" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-[3.1rem] font-semibold leading-none tracking-tight text-ink">{t('hello.title')}</h1>
            <p className="mt-3 text-[1.15rem] text-ink-2" aria-live="polite">{playing ? caption : t('hello.line')}</p>
          </motion.div>
          <RaftScene
            otters={[{ look: PRESETS[2].look, color: '#0f8f8a', mood: 'happy' }, { look: PRESETS[1].look, color: '#c98a1b', mood: 'happy' }]}
            lit lightUp={playing} together height={248}
          />
        </div>
        <div className="flex flex-col gap-3 bg-bg px-5 pb-safe-4 pt-6">
          <Button size="lg" block onClick={() => start('/welcome/you', 'you')}>{t('hello.btn.start')}</Button>
          <Button size="lg" block variant="secondary" onClick={() => start('/join', 'join')}>{t('hello.btn.code')}</Button>
          <TextButton small onClick={() => env.nav.go('/aboard')}>{t('hello.back')}</TextButton>
        </div>
      </div>
    </Frame>
  );
}

export function You(): ReactElement {
  const env = useEnv();
  const { draft, save } = useDraft();
  const taken = draft.joining?.peek?.inviter;
  const color = draft.color && !sameColor(draft.color, taken?.color) ? draft.color : defaultColor(hash(draft.id), taken?.color);
  const ready = tidyName(draft.name ?? '', LIMIT.name) !== '';
  const next = () => {
    if (!ready) return;
    save({ name: tidyName(draft.name ?? '', LIMIT.name), color, step: 'otter' });
    env.nav.go('/welcome/otter');
  };
  return (
    <Frame title={t('you.title')} footer={<Button size="lg" block disabled={!ready} onClick={next}>Next</Button>}>
      <div className="mx-auto flex max-w-[26rem] flex-col gap-7">
        <TextField
          label={t('you.name')} hint={t('you.name.hint')} value={draft.name ?? ''} autoFocus autoCapitalize="words" autoComplete="nickname" enterKeyHint="next"
          onChange={(name) => save({ name: clipTo(name, LIMIT.name), step: 'you' })} onSubmit={next}
        />
        <div>
          <p className="font-bold text-ink">{t('you.colour')}</p>
          <p className="mb-3 text-[0.95rem] text-ink-2">{t('you.colour.hint')}</p>
          <Swatches value={color} onChange={(c) => save({ color: c })} taken={taken} />
        </div>
      </div>
    </Frame>
  );
}

export function OtterStep(): ReactElement {
  const env = useEnv();
  const { draft, save } = useDraft();
  const { OtterCreator, otterProblem, finishOtter } = useSlots();
  const flow = useFlow();
  const seeded = PRESETS[hash(draft.id) % PRESETS.length].look;
  const value = draft.otter ?? seeded;
  const joining = Boolean(draft.joining);
  const problem = otterProblem?.(value);
  useEffect(() => { if (!draft.name && !joining) env.nav.go('/welcome/you', { replace: true }); }, [draft.name, joining, env]);
  if (flow.kind === 'tying' || flow.kind === 'tied') return <Tying tight={flow.kind === 'tied'} />;

  const next = () => {
    const kept = save({ otter: finishOtter ? finishOtter(value) : value, step: joining ? 'otter' : 'raft' });
    if (joining) void runJoin(env, kept);
    else env.nav.go('/welcome/raft');
  };
  const pick = () => {
    const at = PRESETS.findIndex((p) => p.look === value || JSON.stringify(p.look) === JSON.stringify(value));
    sfx.play('pop');
    save({ otter: PRESETS[(at + 1 + (hash(`${draft.id}:${draft.touchedAt}`) % (PRESETS.length - 1))) % PRESETS.length].look });
  };
  return (
    <Frame title={t('otter.title')} footer={<Button size="lg" block disabled={Boolean(problem)} onClick={next}>{joining ? 'Climb aboard' : 'Next'}</Button>}>
      <div className="mx-auto flex max-w-[26rem] flex-col gap-4">
        <p className="text-ink-2">{t('otter.line')}</p>
        {OtterCreator ? (
          <OtterCreator value={value} onChange={(otter) => save({ otter })} />
        ) : (
          <div role="radiogroup" aria-label={t('otter.title')} className="flex flex-col gap-3">
            {PRESETS.map((p) => {
              const on = JSON.stringify(p.look) === JSON.stringify(value);
              return (
                <button
                  key={p.id} type="button" role="radio" aria-checked={on} onClick={() => { sfx.play('pop'); save({ otter: p.look }); }}
                  className={`flex min-h-[104px] items-center gap-4 rounded-card border-[3px] bg-surface px-4 py-2 text-left shadow-card transition-transform active:scale-[0.985] ${on ? 'border-primary' : 'border-transparent'}`}
                >
                  <span className="rounded-pill p-1" style={{ boxShadow: `0 0 0 4px ${draft.color ?? 'var(--oh-line)'}` }}><Figure look={p.look} size={78} mood={on ? 'excited' : 'calm'} /></span>
                  <span className="pl-1">
                    <span className="block font-display text-xl text-ink">{p.name}</span>
                    <span className="block text-ink-2">{p.line}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {!OtterCreator && <Button variant="ghost" icon={Dices} className="self-center" onClick={pick}>{t('otter.btn.pick')}</Button>}
      </div>
    </Frame>
  );
}

/** The join hides behind a rope that is pulled tight exactly when the answer is in. */
export function Tying({ tight }: { tight: boolean }): ReactElement {
  useEffect(() => {
    if (!tight) return;
    sfx.play('match');
    haptics.pattern(20);
  }, [tight]);
  return (
    <Frame back={false}>
      <div className="flex h-full min-h-[70vh] flex-col items-center justify-center gap-6 text-center" role="status">
        <KnotArt tight={tight} width={280} />
        <p className="font-display text-2xl text-ink">{t('join.tying')}</p>
      </div>
    </Frame>
  );
}

export function RaftName(): ReactElement {
  const env = useEnv();
  const raft = useRaft();
  const { draft, save, clear } = useDraft();
  const flow = useFlow();
  const [page, setPage] = useState(0);
  const names = shuffled(RAFT_NAMES, draft.id);
  const ideas = names.slice(page * 6, page * 6 + 6);
  const ready = tidyName(draft.raftName ?? '', LIMIT.raft) !== '';
  const busy = flow.kind === 'launching';
  const missing = !draft.name || !draft.color || !draft.otter;
  useEffect(() => {
    if (busy) return;
    // The Raft exists already (the app was closed just after it was made): go on to the code.
    if (raft) {
      env.nav.go('/welcome/invite', { replace: true });
      clear();
    } else if (missing) env.nav.go('/welcome/you', { replace: true });
  }, [raft, busy, missing, env, clear]);
  const launch = () => { if (ready && !missing) void runLaunch(env, draft); };
  return (
    <Frame title={t('raft.title')} footer={<Button size="lg" block disabled={!ready} loading={busy} onClick={launch}>{t('raft.btn.launch')}</Button>}>
      <div className="mx-auto flex max-w-[26rem] flex-col gap-5">
        <div className="-mx-4 -mt-5 bg-primary-soft pt-5">
          <RaftScene otters={[{ look: draft.otter, color: draft.color ?? '' }, null]} flag={draft.raftName?.trim() || undefined} flagColor={draft.color} height={232} />
        </div>
        <TextField
          label={t('raft.field')} hint={t('raft.line')} value={draft.raftName ?? ''} disabled={busy} autoComplete="off" enterKeyHint="go"
          onChange={(raftName) => save({ raftName: clipTo(raftName, LIMIT.raft), step: 'raft' })} onSubmit={launch}
        />
        <div>
          <p className="mb-2 font-bold text-ink-2">{t('raft.ideas')}</p>
          <div className="flex flex-wrap gap-2">
            {ideas.map((name) => <Chip key={name} selected={draft.raftName === name} onClick={() => save({ raftName: name })}>{name}</Chip>)}
          </div>
          <Button className="mt-2" size="sm" variant="ghost" icon={Dices} onClick={() => setPage((p) => (p + 1) % 4)}>{t('raft.btn.more')}</Button>
        </div>
        <div aria-live="polite">
          {flow.kind === 'launch-failed' && <Trouble text={t(flow.reason === 'offline' ? 'raft.offline' : 'raft.error')} onRetry={() => { resetFlow(env); launch(); }} />}
        </div>
      </div>
    </Frame>
  );
}
