// Everything a signed-out phone sees: the welcome page, starting or joining a Raft, designing an otter, and
// signing in a second device. Each step has its own address, and the answers survive a reload (draft.ts).
import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useLocation } from 'wouter';
import { Button, OtterAvatar, Screen, TextField, otterLookFrom, OTTER_FURS } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { newId, session } from '@/core/sdk';
import { go, matchPath } from '@/core/nav';
import { setLanding } from '../boot/landing';
import { classifyCodeError, extractCode, looksLikeCode, type CodeProblem } from '../logic/codes';
import { randomColor } from '../logic/look';
import { ColorPicker } from '../parts/ColorPicker';
import { OtterDesigner } from '../parts/OtterDesigner';
import { CodeEntry, CodeProblemNote } from './CodeEntry';
import { cleanName, clearDraft, patchDraft, raftNameIdeas, useDraft } from './draft';

const LEFT_OTTER = { fur: OTTER_FURS[1].fur, belly: OTTER_FURS[1].belly, eyes: 'round' as const, hat: 'kelp' };
const RIGHT_OTTER = { fur: OTTER_FURS[5].fur, belly: OTTER_FURS[5].belly, eyes: 'round' as const, accessory: 'scarf' };

/** A band of water from x = -80 to 520 in a 400 wide view: it can drift 80 either way without showing an edge. */
function wave(y: number, height: number): string {
  return `M-80 ${y}q20-${height} 40 0${'t40 0'.repeat(14)}V120H-80z`;
}

function Water({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <motion.path
        d={wave(26, 13)}
        className="fill-primary/55 dark:fill-primary/30"
        animate={{ x: [0, -80] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'linear' }}
      />
      <motion.path
        d={wave(44, 12)}
        className="fill-primary dark:fill-[color-mix(in_oklab,var(--color-primary)_50%,var(--color-bg))]"
        animate={{ x: [-80, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
      />
    </svg>
  );
}

/** Two otters drift in from the edges and catch each other's paw: the whole idea of the app in one second. */
function Welcome() {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-shell-soft dark:bg-bg">
      <div className="px-7 pt-safe-10 text-center">
        <h1 className="mt-6 font-display text-[3.1rem] font-semibold leading-none tracking-tight text-ink">Otter Half</h1>
        <p className="mx-auto mt-4 max-w-[19rem] text-[1.06rem] leading-snug text-ink-2">Sea otters hold hands while they sleep, so they never drift apart. This is a raft for the two of you.</p>
      </div>
      <div className="relative mt-auto h-64 shrink-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-x-0 bottom-8 flex justify-center">
          <motion.div initial={{ x: -120, rotate: -10 }} animate={{ x: 10, rotate: 4 }} transition={{ type: 'spring', stiffness: 34, damping: 11, delay: 0.15 }}>
            <OtterAvatar look={LEFT_OTTER} size={156} mood="happy" />
          </motion.div>
          <motion.div initial={{ x: 120, rotate: 10 }} animate={{ x: -10, rotate: -4 }} transition={{ type: 'spring', stiffness: 34, damping: 11, delay: 0.15 }}>
            <OtterAvatar look={RIGHT_OTTER} size={156} mood="happy" />
          </motion.div>
        </div>
        <motion.svg viewBox="0 0 24 22" className="absolute top-3 left-1/2 w-9 -translate-x-1/2 fill-accent" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.25, type: 'spring', stiffness: 300, damping: 12 }}>
          <path d="M12 21C4.5 15.6.8 11.6.8 7A6 6 0 0 1 12 4a6 6 0 0 1 11.200 3c0 4.600-3.700 8.600-11.200 14z" />
        </motion.svg>
        <Water className="absolute inset-x-0 bottom-0 h-24 w-full" />
      </div>
      <div className="shrink-0 bg-bg px-5 pt-6 pb-safe-6">
        <div className="mx-auto flex max-w-[24rem] flex-col gap-3">
          <Button
            size="lg"
            block
            onClick={() => {
              patchDraft({ joinCode: '' });
              go('/start/you');
            }}
          >
            Start a new Raft
          </Button>
          <Button size="lg" block variant="secondary" onClick={() => go('/join')}>I have an invite</Button>
          <Button block variant="ghost" onClick={() => go('/link')}>My Raft is on another device</Button>
        </div>
      </div>
    </div>
  );
}

function Step({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Screen title={title} subtitle={subtitle} tone="primary" footer={footer}>
      <div className="mx-auto flex max-w-[26rem] flex-col gap-6">{children}</div>
    </Screen>
  );
}

function JoinCode({ code }: { code: string }) {
  const draft = useDraft();
  return (
    <Step title="Climb aboard" subtitle="With the invite your partner sent">
      <div className="flex justify-center" aria-hidden="true">
        <OtterAvatar look={RIGHT_OTTER} size={132} mood="excited" />
      </div>
      <CodeEntry
        kind="join"
        initial={code || draft.joinCode}
        problem={null}
        busy={false}
        cta="That's my code"
        onEdit={() => undefined}
        onSubmit={(next) => {
          patchDraft({ joinCode: next });
          go('/start/you');
        }}
      />
    </Step>
  );
}

function You() {
  const draft = useDraft();
  const [missing, setMissing] = useState(false);
  const joining = draft.joinCode !== '';
  const color = draft.color ?? '';
  useEffect(() => {
    if (!draft.color) patchDraft({ color: randomColor(Math.random) });
  }, [draft.color]);
  const next = () => {
    const name = cleanName(draft.name);
    if (!name) {
      setMissing(true);
      return;
    }
    patchDraft({ name });
    go('/start/otter');
  };
  return (
    <Step title="First, you" subtitle={joining ? 'Joining your partner on their Raft' : 'Starting a new Raft'} footer={<Button size="lg" block onClick={next}>Next, your otter</Button>}>
      <TextField
        label="What should your partner see as your name?"
        value={draft.name}
        maxLength={24}
        autoComplete="given-name"
        enterKeyHint="next"
        onChange={(name) => {
          setMissing(false);
          patchDraft({ name });
        }}
        onSubmit={next}
        error={missing ? 'Type a name or a nickname to go on.' : undefined}
        hint="A nickname is perfect. You can change it any time."
      />
      <ColorPicker value={color} onChange={(c) => patchDraft({ color: c })} />
    </Step>
  );
}

function useSubmit(kind: 'join' | 'create'): { busy: boolean; problem: CodeProblem | null; submit: () => void; reset: () => void } {
  const draft = useDraft();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CodeProblem | null>(null);
  const submit = () => {
    if (busy) return;
    const name = cleanName(draft.name);
    if (!name || !draft.otter || !draft.color) {
      go('/start/you', { replace: true });
      return;
    }
    const me = { name, color: draft.color, otter: draft.otter };
    setBusy(true);
    setProblem(null);
    setLanding(kind === 'create' ? '/invite' : '/');
    const work = kind === 'create' ? session.createSpace(me, { name: cleanName(draft.raftName, 32) || 'Our Raft' }) : session.joinSpace(draft.joinCode, me);
    work.then(
      () => {
        clearDraft();
        sfx.play('success');
        haptics.success();
      },
      (error: unknown) => {
        setLanding(null);
        setBusy(false);
        setProblem(classifyCodeError(error));
        haptics.error();
      },
    );
  };
  return { busy, problem, submit, reset: () => setProblem(null) };
}

function Otter() {
  const draft = useDraft();
  const joining = draft.joinCode !== '';
  const join = useSubmit('join');
  useEffect(() => {
    if (!draft.otter) patchDraft({ otter: otterLookFrom(newId()) });
  }, [draft.otter]);
  useEffect(() => {
    if (!cleanName(draft.name)) go('/start/you', { replace: true });
  }, [draft.name]);
  if (!draft.otter) return null;
  // A code that can never work goes back to the code field; a dropped connection can simply be retried here.
  const codeIsBad = join.problem === 'unknown' || join.problem === 'expired' || join.problem === 'full';
  const footer = !joining ? (
    <Button size="lg" block onClick={() => go('/start/raft')}>That's me</Button>
  ) : (
    <div className="flex flex-col gap-2.5">
      {join.problem && <CodeProblemNote problem={join.problem} kind="join" />}
      {codeIsBad ? (
        <Button size="lg" block onClick={() => go('/join', { replace: true })}>Enter a different code</Button>
      ) : (
        <Button size="lg" block loading={join.busy} onClick={join.submit}>Climb aboard</Button>
      )}
    </div>
  );
  return (
    <Step title="Your otter" subtitle="It stands in for you everywhere" footer={footer}>
      <OtterDesigner look={draft.otter} onChange={(otter) => patchDraft({ otter })} />
    </Step>
  );
}

function RaftName() {
  const draft = useDraft();
  const create = useSubmit('create');
  const ready = cleanName(draft.name) !== '' && draft.otter !== null;
  useEffect(() => {
    if (!ready) go('/start/you', { replace: true });
  }, [ready]);
  if (!draft.otter) return null;
  const offline = create.problem === 'offline';
  return (
    <Step
      title="Name your Raft"
      subtitle="The little world you two will share"
      footer={
        <div className="flex flex-col gap-2.5">
          {create.problem && (
            <div role="alert" className="rounded-card bg-warn-soft px-4 py-3">
              <p className="font-extrabold text-ink">{offline ? 'No connection right now' : create.problem === 'busy' ? 'A little too fast' : 'The Raft did not launch'}</p>
              <p className="mt-0.5 text-sm text-ink-2">{offline ? 'Launching needs the internet for a moment. Everything you chose is kept here.' : 'Everything you chose is kept here. Try again in a minute.'}</p>
            </div>
          )}
          <Button size="lg" block loading={create.busy} onClick={create.submit}>Launch the Raft</Button>
        </div>
      }
    >
      <div className="relative -mx-4 -mt-5 h-44 overflow-hidden bg-cove-soft" aria-hidden="true">
        <div className="absolute inset-x-0 bottom-4 flex items-end justify-center">
          <OtterAvatar look={draft.otter} size={128} mood="happy" />
        </div>
        <Water className="absolute inset-x-0 bottom-0 h-16 w-full" />
      </div>
      <TextField label="Raft name" value={draft.raftName} maxLength={32} placeholder="Our Raft" enterKeyHint="go" onChange={(raftName) => patchDraft({ raftName })} onSubmit={create.submit} hint="Either of you can rename it later." />
      <div>
        <p className="mb-2 text-sm font-bold text-ink-2">Or borrow one of these</p>
        <div className="flex flex-wrap gap-2">
          {raftNameIdeas(draft.name).map((idea) => (
            <button key={idea} type="button" onClick={() => patchDraft({ raftName: idea })} className="min-h-11 rounded-pill bg-surface-2 px-4 font-bold text-ink active:scale-95">{idea}</button>
          ))}
        </div>
      </div>
    </Step>
  );
}

function LinkThisDevice({ code }: { code: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CodeProblem | null>(null);
  const claim = (value: string) => {
    setBusy(true);
    setProblem(null);
    setLanding('/');
    session.claimDevice(value).then(
      () => {
        clearDraft();
        sfx.play('success');
      },
      (error: unknown) => {
        setLanding(null);
        setBusy(false);
        setProblem(classifyCodeError(error));
        haptics.error();
      },
    );
  };
  return (
    <Step title="Sign in here too" subtitle="Same Raft, same otter, another device">
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-ink-2 marker:font-extrabold marker:text-ink">
        <li>Open Otter Half on the device you already use.</li>
        <li>Go to Settings, then Link another device.</li>
        <li>Type the code it shows, or scan it with this phone's camera.</li>
      </ol>
      <CodeEntry kind="link" initial={code} problem={problem} busy={busy} cta="Sign in" onEdit={() => setProblem(null)} onSubmit={claim} />
    </Step>
  );
}

export function Onboarding() {
  const [path] = useLocation();
  const join = matchPath('/join/:code', path) ?? (path.replace(/\/+$/, '') === '/join' ? { code: '' } : null);
  const claim = matchPath('/link/:code', path) ?? (path.replace(/\/+$/, '') === '/link' ? { code: '' } : null);
  const joinCode = join ? extractCode(join.code) : '';

  // An invite link that was opened: remember its code, so the rest of the flow knows we are joining.
  useEffect(() => {
    if (looksLikeCode(joinCode)) patchDraft({ joinCode });
  }, [joinCode]);

  if (join) return <JoinCode key={joinCode} code={joinCode} />;
  if (claim) return <LinkThisDevice code={extractCode(claim.code)} />;
  if (path === '/start/you') return <You />;
  if (path === '/start/otter') return <Otter />;
  if (path === '/start/raft') return <RaftName />;
  return <Welcome />;
}
