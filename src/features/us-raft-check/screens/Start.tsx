// Two choices, then go (spec 3.2).
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ArrowLeftRight, CalendarPlus } from 'lucide-react';
import { motion } from 'motion/react';
import type { Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Avatar, Button, Card, IconButton, PartnerGate, Screen, Section, SegmentedControl, Stack, cx } from '@/core/ui';
import { canHandoff, handoff } from '@/kits/us-common-kit';
import { RaftScene } from '../art/Raft';
import { STEP_SHORT } from '../content';
import { startRoom } from '../data';
import { emptyDraft, hasContent, lengthFor } from '../logic/half';
import { nextRoomId } from '../logic/ids';
import { nextFirstUp, stepsOf } from '../logic/room';
import { roomPath } from '../model';
import { useRaft } from '../raft';
import type { Mode, V1Length } from '../types';
import { useFeel } from '../ui/Calm';
import { RangeLine } from '../ui/bits';

const MODES: { mode: Mode; title: string; line: string; art: string }[] = [
  { mode: 'room', title: 'Side by side', line: 'One phone between you. Pass it like a paddle.', art: '🛶' },
  { mode: 'own', title: 'In our own time', line: 'Each fill in your half. They open together.', art: '🐚' },
];
const LEAVE_MS = 450;
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

export function Start(): ReactElement {
  return (
    <PartnerGateScreen>{(partner) => <Choices partner={partner} />}</PartnerGateScreen>
  );
}

/** Everything that takes two, before the other one is aboard. Notes work without them. */
export function PartnerGateScreen({ children }: { children: (partner: Member) => ReactElement }): ReactElement {
  const { partner } = useRaft();
  const nav = useNav();
  if (partner) return children(partner);
  return (
    <Screen title="Raft Check">
      <Stack gap={4}>
        <PartnerGate body="This one takes two. Your notes will keep until they're aboard." />
        <Button variant="ghost" block onClick={() => nav.go('/prep', { replace: true })}>Notes for next time</Button>
      </Stack>
    </Screen>
  );
}

function Choices({ partner }: { partner: Member }): ReactElement {
  const nav = useNav();
  const raft = useRaft();
  const feel = useFeel();
  const { me, checks, week, now, prefs, setPrefs, draft, setDraft, notches } = raft;
  const asked = nav.query.get('mode');
  const [mode, setMode] = useState<Mode>(asked === 'room' || asked === 'own' ? asked : prefs.mode ?? 'own');
  const [length, setLength] = useState<V1Length>(prefs.length);
  const [swapped, setSwapped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  const suggested = nextFirstUp(checks, [me.id, partner.id], nextRoomId(checks, week), now);
  const first = (suggested === me.id) !== swapped ? me : partner;
  const kept = mode === 'own' && lengthFor(hasContent(draft) ? draft : null, length) !== length;
  const parked = checks.some((c) => c.data.mode === 'own' && !c.data.deletedAt && Object.keys(c.data.at ?? {}).length === 1);

  const go = (): void => {
    if (left.current) return;
    left.current = true;
    setPrefs({ mode, length });
    feel.play('splash', 0.5);
    feel.touch('light');
    const on = (): void => {
      if (mode === 'room') return nav.go(roomPath(startRoom(raft, partner.id, first.id, length)), { replace: true });
      const base = draft && !draft.editing && hasContent(draft) ? draft : emptyDraft(length, now);
      setDraft({ ...base, length: lengthFor(base, length), step: 'thanks' });
      nav.go('/half/thanks', { replace: true });
    };
    if (feel.still) return on();
    setLeaving(true);
    setTimeout(on, LEAVE_MS);
  };

  return (
    <Screen title="Push off" footer={<Button size="lg" block disabled={leaving} onClick={go}>Push off</Button>}>
      <Stack gap={5}>
        <div className="relative overflow-hidden">
          <motion.div animate={leaving ? { x: '110%' } : { x: 0 }} transition={{ duration: LEAVE_MS / 1000, ease: 'easeIn' }}>
            <RaftScene left={partner} right={me} notches={notches} className="max-w-[250px]" />
          </motion.div>
          {leaving && (
            <svg viewBox="0 0 340 20" className="absolute inset-x-0 bottom-2 w-full" aria-hidden="true">
              <motion.path d="M10 10 q14 -7 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0" fill="none" stroke="var(--oh-cove)" strokeWidth="3" strokeLinecap="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: LEAVE_MS / 1000 }} />
            </svg>
          )}
        </div>
        <RangeLine />
        <Section title="How?">
          <div role="radiogroup" aria-label="How?" className="flex flex-col gap-3">
            {MODES.map((m) => (
              <label key={m.mode} className={cx('flex min-h-20 cursor-pointer items-center gap-4 rounded-card border-2 px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tone', mode === m.mode ? 'border-tone bg-tone-soft' : 'border-line bg-surface')}>
                <input type="radio" name="mode" value={m.mode} checked={mode === m.mode} onChange={() => setMode(m.mode)} className="sr-only" />
                <span className="text-3xl" aria-hidden="true">{m.art}</span>
                <span className="min-w-0 flex-1"><span className="block font-display text-xl text-ink">{m.title}</span><span className="block text-ink-2">{m.line}</span></span>
                <span aria-hidden="true" className={cx('grid size-6 flex-none place-items-center rounded-pill border-2', mode === m.mode ? 'border-tone' : 'border-line-strong')}>{mode === m.mode && <span className="size-3 rounded-pill bg-tone" />}</span>
              </label>
            ))}
          </div>
        </Section>
        <Section title="How long?">
          <SegmentedControl<V1Length> label="How long?" value={length} onChange={setLength} options={[{ value: 'quick', label: 'Quick' }, { value: 'standard', label: 'Standard' }]} />
          <p className="mt-2 text-ink-2"><span className="font-bold text-ink">{length === 'quick' ? 'About 5 minutes' : '15 to 20 minutes'}:</span> {stepsOf(length).map((s) => lowerFirst(STEP_SHORT[s])).join(', ')}.</p>
          {mode === 'own' && <p className="mt-1 text-sm text-ink-2">{kept ? "You've already written a bit more than Quick, so yours stays Standard." : "Yours and theirs don't have to match."}</p>}
        </Section>
        {mode === 'room' && (
          <Card>
            <div className="flex items-center gap-3">
              <Avatar member={first} size={44} />
              <p className="min-w-0 flex-1 font-bold break-words text-ink" aria-live="polite">{first.id === me.id ? 'You take the paddle first' : `${first.name} takes the paddle first`}</p>
              <IconButton label="Swap who goes first" icon={ArrowLeftRight} onClick={() => { feel.touch('tap'); setSwapped(!swapped); }} />
            </div>
            {parked && <p className="mt-2 text-sm text-ink-2">There's a half tucked in already. It'll keep.</p>}
          </Card>
        )}
        {canHandoff('us-calendar', 'new-event') && (
          <Button variant="ghost" block icon={CalendarPlus} onClick={() => handoff({ to: 'us-calendar', action: 'new-event', draft: { title: 'Raft Check', minutes: length === 'quick' ? 5 : 20 } })}>Pick a time instead</Button>
        )}
      </Stack>
    </Screen>
  );
}
