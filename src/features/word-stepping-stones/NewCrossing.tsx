// Finding a stream for two (spec 3.2).
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { newId, useConnection } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, PartnerGate, Screen, SegmentedControl, Switch } from '@/core/ui';
import { hashSeed, useDictionary } from '@/kits/word-kit';
import { useCalmMode } from '@/kits/word-play-kit';
import { warmUp } from '@/kits/word-puzzle-kit';
import { TIER_HINT, TIER_NAME, t } from './copy';
import { crossingFromPair, makeCrossing } from './generate';
import type { Side } from './meet';
import { DictNote, OfflineChip } from './parts';
import { LENGTHS, TIERS } from './rules';
import type { Len, PlayTier } from './rules';
import { LEN_SETTING, asLen, asTier } from './Solo';
import { createMeet, createRound, report } from './store';
import type { Stream } from './store';

type Shared = 'relay' | 'versus' | 'meet';
const MODES: { value: Shared; label: string }[] = [{ value: 'relay', label: 'Relay' }, { value: 'versus', label: 'Versus' }, { value: 'meet', label: 'Meet' }];
const ABOUT: Record<Shared, string> = {
  relay: 'One path, one stone each in turn. You cross together.',
  versus: 'The same stream for both, each in secret. Routes are shown side by side at the end.',
  meet: 'Start from opposite banks and lay stones whenever you like, until you meet.',
};

function Form({ stream, partner }: { stream: Stream; partner: Member }) {
  const nav = useNav();
  const { online } = useConnection();
  const { dict, status, retry } = useDictionary();
  const [lenSetting] = useMySetting<Len>(LEN_SETTING, 4);
  const [calm] = useCalmMode();
  const [clockSetting, setClockSetting] = useMySetting<boolean | null>('word-stepping-stones.clock', null);
  const asked = nav.query.get('mode');
  const [mode, setMode] = useState<Shared>(MODES.find((m) => m.value === asked)?.value ?? 'relay');
  const [len, setLen] = useState<Len | null>(nav.query.get('len') ? asLen(nav.query.get('len'), 4) : null);
  const [tier, setTier] = useState<PlayTier>(asTier(nav.query.get('dist')));
  const [first, setFirst] = useState<'me' | 'partner'>('me');
  const [side, setSide] = useState<Side>('n');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const letters = len ?? lenSetting;
  const clock = clockSetting ?? !calm;
  const full = stream.full[mode];

  const create = async () => {
    if (!dict) return;
    setProblem(null);
    if (mode === 'relay' && !online) return setProblem('Starting a relay needs a connection. Everything here stays as it is until then.');
    setBusy(true);
    try {
      warmUp(dict, letters === 4 ? 'ladder4' : 'ladder5');
      const [a, b] = import.meta.env.DEV ? nav.query.get('pair')?.split('-') ?? [] : [];
      const x = (a && b && crossingFromPair(dict, a, b, tier)) || makeCrossing(dict, hashSeed(newId()), { len: letters, tier });
      if (mode === 'relay') {
        const id = await stream.relays.create({ vs: 'partner', config: { v: 1, x }, first });
        if (id) nav.go(`/m/${id}`, { replace: true });
        else setProblem('That did not reach the far bank. Check the connection and try again.');
      } else if (mode === 'versus') nav.go(`/v/${await createRound(x, clock)}`, { replace: true });
      else nav.go(`/x/${await createMeet(x, side)}`, { replace: true });
    } catch (error) {
      report('crossing not created')(error);
      setProblem('That did not work. Try once more.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <div>
        <SegmentedControl label="Way across" value={mode} onChange={setMode} options={MODES} />
        <p className="mt-2 text-sm text-balance text-ink-2">{ABOUT[mode]}</p>
      </div>
      <div>
        <p className="mb-2 font-bold text-ink">Letters</p>
        <SegmentedControl label="Letters" value={letters} onChange={(n: Len) => setLen(n)} options={LENGTHS.map((n) => ({ value: n, label: `${n} letters` }))} />
      </div>
      <div>
        <p className="mb-2 font-bold text-ink">Distance</p>
        <SegmentedControl label="Distance" value={tier} onChange={setTier} options={TIERS.map((d) => ({ value: d, label: TIER_NAME[d] }))} />
        <p className="mt-2 text-sm text-ink-2">{TIER_NAME[tier]}: {TIER_HINT[tier]}</p>
      </div>
      {mode === 'relay' && (
        <div>
          <p className="mb-2 font-bold text-ink">First stone</p>
          <SegmentedControl label="First stone" value={first} onChange={setFirst} options={[{ value: 'me', label: 'Me' }, { value: 'partner', label: partner.name }]} />
        </div>
      )}
      {mode === 'versus' && (
        <Switch label="Count the clock" description="Off: same steps is always a tie." value={clock} onChange={(on) => void setClockSetting(on)} />
      )}
      {mode === 'meet' && (
        <div>
          <p className="mb-2 font-bold text-ink">My bank</p>
          <SegmentedControl label="My bank" value={side} onChange={setSide} options={[{ value: 'n', label: 'Near' }, { value: 'f', label: 'Far' }]} />
        </div>
      )}
      <DictNote status={status} retry={retry} />
      {(problem ?? (full && !busy)) && <p role="alert" className="rounded-card bg-warn-soft px-4 py-3 text-sm font-bold text-ink">{problem ?? t(`${mode}Full`)}</p>}
      <Button size="lg" block loading={busy || (!dict && status === 'loading')} disabled={full || !dict} onClick={() => void create()}>Find a stream</Button>
    </div>
  );
}

export function NewCrossing({ stream }: { stream: Stream }) {
  const nav = useNav();
  return (
    <Screen title="New crossing" back={() => nav.go('/')} actions={<OfflineChip />}>
      <PartnerGate title="Two otters needed" body="Relay, Versus and Meet want the both of you. Practice is open any time.">{(partner) => <Form stream={stream} partner={partner} />}</PartnerGate>
    </Screen>
  );
}
