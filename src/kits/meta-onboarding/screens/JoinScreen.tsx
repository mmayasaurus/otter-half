// S8 /join: enter the code, see who is behind it, and only then go on.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { OfflineError } from '@/core/sdk';
import { formatTime, Button, Sheet } from '@/core/ui';
import { sfx, useReducedMotion } from '@/core/fx';
import { Figure } from '../art/scene';
import { isWhole, parseCode } from '../codes';
import { sameColor } from '../content/colors';
import { PRESETS } from '../content/otters';
import { PREFS } from '../docs';
import { codeFromSearch } from '../gate';
import { useDraft, useRaft } from '../hooks';
import { meIn, pairStateOf } from '../logic/pairing';
import { runJoin, useFlow } from '../ops/flow';
import { readPendingCode, savePendingCode } from '../ops/pairing';
import { useEnv } from '../ports';
import { t } from '../strings';
import type { JoinFailure, RaftPeek } from '../types';
import { CodeInput } from './CodeInput';
import { Frame, TextButton, Trouble } from './parts';
import { Tying } from './Setup';

type Phase =
  | { kind: 'typing' }
  | { kind: 'looking'; slow: boolean }
  | { kind: 'found'; peek: RaftPeek | null }
  | { kind: 'failed'; reason: JoinFailure | 'error' };
const SLOW_MS = 5000;

export function JoinScreen({ params }: { params?: Record<string, string> }): ReactElement {
  const env = useEnv();
  const raft = useRaft();
  const flow = useFlow();
  const reduced = useReducedMotion();
  const online = env.hooks.useOnline();
  const { path, search } = env.nav.useLocation();
  const { draft, save } = useDraft();
  const [handed] = useState(() => codeFromSearch(search) ?? parseCode(params?.code ?? path.split('/')[2] ?? '') ?? draft.problem?.code ?? readPendingCode(env) ?? '');
  const [code, setCode] = useState(isWhole(env.identity.codeShape, handed) ? handed : '');
  const [phase, setPhase] = useState<Phase>(() => (draft.problem ? { kind: 'failed', reason: draft.problem.reason } : { kind: 'typing' }));
  const [sheet, setSheet] = useState(false);
  const turn = useRef(0);
  const state = pairStateOf(raft);

  const look = useCallback(async (value: string) => {
    const mine = ++turn.current;
    setPhase({ kind: 'looking', slow: false });
    const timer = setTimeout(() => { if (turn.current === mine) setPhase({ kind: 'looking', slow: true }); }, SLOW_MS);
    try {
      const res = await env.identity.peekCode(value);
      if (turn.current !== mine) return;
      if (res.ok) {
        sfx.play('splash', { volume: 0.7 });
        setPhase({ kind: 'found', peek: res.value });
      } else {
        if (res.reason === 'offline') savePendingCode(env, value);
        else env.prefs.set(PREFS.pendingCode, null);
        setPhase({ kind: 'failed', reason: res.reason });
      }
    } catch (error) {
      if (turn.current !== mine) return;
      console.warn('[meta-onboarding] peek:', error);
      setPhase({ kind: 'failed', reason: error instanceof OfflineError ? 'offline' : 'error' });
    } finally {
      clearTimeout(timer);
    }
  }, [env]);

  // A code that came with the link (or was kept from last time) is looked up by itself.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (draft.problem) save({ problem: undefined });
    else if (code && (state === 'no-raft' || state === 'solo-float')) void look(code);
  }, [code, state, draft.problem, look, save]);
  // …and again when the signal is back.
  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current && phase.kind === 'failed' && phase.reason === 'offline' && code) void look(code);
    wasOnline.current = online;
  }, [online, phase, code, look]);

  if (flow.kind === 'tying' || flow.kind === 'tied') return <Tying tight={flow.kind === 'tied'} />;
  if (state === 'awaiting-confirm' || state === 'paired') {
    return (
      <Frame title={t('join.title')} back={() => env.nav.go('/')} footer={<Button size="lg" block onClick={() => env.nav.go('/')}>{t('invite.btn.raft')}</Button>}>
        <p className="mt-6 text-center text-lg text-ink">{t('join.aboard', { raft: raft?.name ?? '' })}</p>
        <TextButton onClick={() => env.nav.go('/settings')}>{t('join.aboard.btn')}</TextButton>
      </Frame>
    );
  }

  const peek = phase.kind === 'found' ? phase.peek : null;
  const clear = () => {
    turn.current += 1;
    setCode('');
    setPhase({ kind: 'typing' });
    env.prefs.set(PREFS.pendingCode, null);
  };
  const go = () => {
    if (state === 'solo-float') return setSheet(true);
    save({ joining: { code, peek }, step: 'you', problem: undefined });
    env.nav.go('/welcome/you');
  };
  const leaveAndJoin = () => {
    if (!raft) return;
    const me = meIn(raft);
    setSheet(false);
    const next = save({ name: me.name, color: me.color, otter: me.otter, joining: { code, peek, switching: true }, step: 'you', problem: undefined });
    if (sameColor(me.color, peek?.inviter.color)) env.nav.go('/welcome/you');
    else void runJoin(env, next);
  };
  const retryAt = env.identity.retryAt();
  const failure = phase.kind !== 'failed' ? null
    : phase.reason === 'unknown' ? t('join.unknown')
      : phase.reason === 'slow-down' ? (retryAt ? t('join.slow-down', { time: formatTime(retryAt) }) : t('join.slow-down.plain'))
        : t(`join.${phase.reason}`);
  const blocked = phase.kind === 'failed' && phase.reason === 'slow-down' && retryAt !== undefined && retryAt > env.device.now();
  const found = phase.kind === 'found';

  return (
    <Frame
      title={t('join.title')} back={() => env.nav.go(raft ? '/welcome/invite' : '/welcome')}
      footer={found ? (
        <div className="flex flex-col gap-1">
          <Button size="lg" block onClick={go}>{t(peek ? 'join.btn.yes' : 'join.btn.yes.plain')}</Button>
          <TextButton onClick={clear}>{t(peek ? 'join.btn.no' : 'join.btn.no.plain')}</TextButton>
        </div>
      ) : undefined}
    >
      <div className="mx-auto flex max-w-[26rem] flex-col gap-5 pt-3">
        <CodeInput
          value={code} disabled={blocked} pulsing={phase.kind === 'looking'} locked={found}
          onChange={(next) => { if (next === code) return; turn.current += 1; setCode(next); setPhase({ kind: 'typing' }); }}
          onWhole={(whole) => void look(whole)}
        />
        <div aria-live="polite">
          {phase.kind === 'looking' && (phase.slow
            ? <Trouble text={t('join.slow')} onRetry={() => void look(code)} />
            : <p className="text-center text-ink-2">{t('join.looking')}</p>)}
          {failure && <Trouble text={failure} onRetry={phase.kind === 'failed' && (phase.reason === 'error' || phase.reason === 'offline') ? () => void look(code) : undefined} />}
          {found && (
            <motion.div
              className="flex flex-col items-center text-center"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
              transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 120, damping: 12 }}
            >
              <span className="rounded-pill bg-surface p-2" style={{ boxShadow: `0 0 0 5px ${peek?.inviter.color ?? 'var(--oh-primary)'}` }}>
                <Figure look={peek?.inviter.otter ?? PRESETS[1].look} pose="wave" mood="excited" size={138} />
              </span>
              <p className="mt-5 text-balance font-display text-[1.6rem] leading-tight text-ink">
                {peek ? t('join.found', { name: peek.inviter.name, raft: peek.raftName }) : t('join.found.plain')}
              </p>
              {!peek && <p className="mt-2 text-ink-2">{t('join.found.plain.body')}</p>}
            </motion.div>
          )}
        </div>
        {!found && <p className="text-center text-[0.95rem] text-ink-2">{t('join.scan')}</p>}
      </div>
      <Sheet
        open={sheet} onClose={() => setSheet(false)} title={peek ? t('join.switch.title', { raft: peek.raftName }) : t('join.switch.title.plain')}
        footer={(
          <div className="flex flex-col gap-2">
            <Button block onClick={leaveAndJoin}>{peek ? t('join.switch.btn', { raft: peek.raftName }) : t('join.switch.btn.plain')}</Button>
            <Button block variant="ghost" onClick={() => setSheet(false)}>{t('join.switch.btn.stay')}</Button>
          </div>
        )}
      >
        <p className="text-ink-2">{t('join.switch.body')}</p>
        {!peek && <p className="mt-3 font-bold text-ink">{t('join.switch.check')}</p>}
      </Sheet>
    </Frame>
  );
}
