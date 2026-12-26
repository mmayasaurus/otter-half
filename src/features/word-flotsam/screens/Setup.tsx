import { useState, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { OfflineError, useConnection, useMe, usePartner, usePresence } from '@/core/sdk';
import { Button, PartnerGate, Screen, SegmentedControl, toast } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { useCalmMode } from '@/kits/word-play-kit';
import { Waterline } from '../components/art';
import { Words } from '../components/Gate';
import { roomPath } from '../components/ResultParts';
import { MAX_OPEN, SETTING } from '../config';
import { KIND_BLURB, STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { createRound } from '../hooks/rounds';
import { useArrive } from '../hooks/useArrive';
import { useRounds } from '../hooks/useRounds';
import type { RoundKind, Setup as Choice, Style, Way } from '../logic/types';
import { openRounds } from '../logic/views';

const DEFAULTS: Choice = { kind: 'rack', style: 'clash', way: 'ghost' };

/** Whatever was stored, a complete and valid choice comes out. */
const sane = (v: Partial<Choice> | null): Choice => ({
  kind: v?.kind === 'untangle' ? 'untangle' : 'rack', style: v?.style === 'echo' ? 'echo' : 'clash', way: v?.way === 'live' ? 'live' : 'ghost',
});

function Field({ children, text }: { children: ReactNode; text: string }) {
  return <div>{children}<p className="mt-2 text-center text-ink-2 text-balance">{text}</p></div>;
}

export function Setup() {
  return (
    <Screen title="New rack">
      <PartnerGate title="Racing takes two" body="Solo run works on your own. The rest starts once your partner is on the Raft.">
        <Words>{(dict) => <Form dict={dict} />}</Words>
      </PartnerGate>
    </Screen>
  );
}

function Form({ dict }: { dict: Dictionary }) {
  const nav = useNav();
  const arrive = useArrive();
  const me = useMe();
  const partner = usePartner();
  const presence = usePresence();
  const { online } = useConnection();
  const [calm] = useCalmMode();
  const [last, saveLast] = useMySetting<Partial<Choice>>(SETTING.lastSetup, DEFAULTS);
  const [edits, setEdits] = useState<Partial<Choice>>({});
  const choice = { ...sane(last), ...edits };
  const change = (patch: Partial<Choice>): void => setEdits((e) => ({ ...e, ...patch }));
  const { rows, loading } = useRounds();
  const [busy, setBusy] = useState(false);
  const name = partner?.name ?? 'Your partner';
  const rack = choice.kind === 'rack';

  const reason = !online
    ? 'Shared racks need a connection to start. Solo run works offline.'
    : openRounds(rows, [me.id, ...(partner ? [partner.id] : [])]) >= MAX_OPEN
      ? 'Five racks are already waiting on the tideline. Race one first.'
      : null;

  const wash = async (): Promise<void> => {
    setBusy(true);
    void saveLast(choice);
    try {
      const { id, round } = await createRound(choice, dict, me);
      arrive(roomPath(id, round), { replace: true });
    } catch (err) {
      setBusy(false);
      if (!(err instanceof OfflineError)) console.warn('word-flotsam: could not lay a rack', err);
      toast(err instanceof OfflineError ? 'The connection dropped. Try again in a moment.' : "That rack wouldn't wash ashore. Try again.");
    }
  };

  return (
    <div className="flex min-h-full flex-col gap-6">
      <Field text={KIND_BLURB[choice.kind]}>
        <SegmentedControl<RoundKind> label="Game" value={choice.kind} onChange={(kind) => change({ kind })} options={[{ value: 'rack', label: 'Rack race' }, { value: 'untangle', label: 'Untangle' }]} />
      </Field>
      {rack && (
        <>
          <Field text={STYLE_BLURB[choice.style]}>
            <SegmentedControl<Style> label="Style" value={choice.style} onChange={(style) => change({ style })} options={[{ value: 'clash', label: STYLE_LABEL.clash }, { value: 'echo', label: STYLE_LABEL.echo }]} />
          </Field>
          <Field text={choice.way === 'ghost' ? `Play now; ${name} races your trail later.` : `Both here now, one countdown.${presence.online ? '' : ` ${name} isn't around right now.`}`}>
            <SegmentedControl<Way> label="Way to play" value={choice.way} onChange={(way) => change({ way })} options={[{ value: 'ghost', label: 'Ghost' }, { value: 'live', label: 'Live' }]} />
          </Field>
        </>
      )}
      {calm && <p className="rounded-card bg-surface-2 p-3 text-center text-sm">Races between you always have a clock, so they stay fair. Solo run keeps it calm.</p>}
      <div className="mt-auto">
        <Waterline className="mb-4 -mx-4 w-[calc(100%+2rem)]!" />
        <Button block size="lg" loading={busy} disabled={reason !== null || loading} onClick={() => void wash()}>Wash them ashore</Button>
        {reason && (
          <div className="mt-3 flex flex-col items-center gap-2 text-center text-ink-2" role="status">
            <p>{reason}</p>
            <Button variant="secondary" onClick={() => nav.go(online ? '/' : '/solo')}>{online ? 'To the lobby' : 'Solo run'}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
