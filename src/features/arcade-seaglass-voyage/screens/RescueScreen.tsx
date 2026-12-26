// One shared board request, from whichever side I am on.
import { useEffect, useMemo, useState } from 'react';
import { now, useDoc } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Button, EmptyState, OtterAvatar, Screen, Skeleton, toast } from '@/core/ui';
import { MOORED_LINES, copy, pick } from '../content/copy';
import { COLL, cancelRescue, helpId, saveBoard, useCaughtUp, voyageId, type Voyage } from '../data/store';
import { unpackAttempt } from '../logic/attempt';
import { RULES_VERSION } from '../logic/constants';
import { effectiveStatus, runHelp } from '../logic/rescue';
import type { AttemptDoc, HelpDraftDoc } from '../logic/types';
import { HelperView } from './rescue/HelperView';
import { ReplayView } from './rescue/ReplayView';

export function RescueScreen({ voyage, rid }: { voyage: Voyage; rid: string }) {
  const nav = useNav();
  const { me, partner, loading } = voyage;
  const name = partner?.name ?? 'your partner';
  const rescue = voyage.rescues.find((r) => r.id === rid);
  const data = rescue?.data;
  const caughtUp = useCaughtUp(0);
  const saved = useDoc<AttemptDoc>(COLL.attempts, voyageId(me.id));
  const draft = useDoc<HelpDraftDoc>(COLL.attempts, helpId(me.id));
  const mine = useMemo(() => unpackAttempt(saved.data), [saved.data]);
  const [busy, setBusy] = useState(false);

  const isPass = data?.kind === 'pass';
  const passLevel = data?.level;
  useEffect(() => { if (isPass) nav.go(`/level/${passLevel}`, { replace: true }); }, [isPass, passLevel, nav]);

  const status = data ? effectiveStatus(data, now()) : undefined;
  // Opened as the helper: the board stays on screen even if the author takes it back meanwhile, and while my own
  // return is still on its way to the server (it may be refused and come back). The helper view leaves by itself.
  const helping = !!data && data.kind === 'wheel' && data.from !== me.id && status === 'open';
  const [entered, setEntered] = useState(false);
  useEffect(() => { if (helping) setEntered(true); }, [helping]);
  const start = useMemo(
    () => (data?.before && !draft.loading && data.rv === RULES_VERSION ? safeRun(data.before, draft.data?.rid === rid ? draft.data.moves : []) : null),
    // The draft is read once, when the board is first laid out; later saves are our own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data?.before, data?.rv, draft.loading, rid],
  );

  if (loading || isPass || (!data && !caughtUp) || saved.loading || draft.loading) {
    return <Screen title="Shared board" back tone="play"><div className="flex flex-col gap-4 pt-3"><Skeleton variant="card" height={90} /><Skeleton variant="card" height={320} /></div></Screen>;
  }
  if (data && rescue && data.kind === 'wheel' && (status === 'open' || status === 'returned' || (entered && status === 'cancelled')) && (data.rv !== RULES_VERSION || !start)) {
    return (
      <Screen title="Shared board" back tone="play">
        <EmptyState icon="🗺️" title="Two different charts" body={copy.otherPrint(name)} action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>} />
      </Screen>
    );
  }
  if (data && rescue && start && data.kind === 'wheel' && data.from !== me.id && (status === 'open' || entered)) {
    return <HelperView key={rid} rescue={rescue} partner={partner} initial={start} />;
  }
  if (data && rescue && status === 'returned') return <ReplayView key={rid} rescue={rescue} me={me} partner={partner} saved={mine} />;

  if (data && (status === 'open' || busy)) {
    const playMyself = async (): Promise<void> => {
      setBusy(true);
      const result = await cancelRescue(rid);
      setBusy(false);
      if (result === 'offline') { toast(copy.cancelOffline); return; }
      if (result === 'gone') return;                      // it just came back: this screen turns into the replay
      if (mine?.rescueId === rid) {
        const { rescueId: _with, ...rest } = mine;
        saveBoard(voyageId(me.id), rest);
        nav.go(`/level/${data.level}?play=1`, { replace: true });
      } else nav.go(`/level/${data.level}`, { replace: true });
    };
    return (
      <Screen title={`Moored with ${name}`} subtitle={`Level ${data.level}`} back tone="play"
        footer={<Button block variant="secondary" loading={busy} onClick={() => void playMyself()}>Play it myself instead</Button>}
      >
        <EmptyState icon={<OtterAvatar look={partner?.otter} size={110} mood="happy" />} title="No rush." body={pick(MOORED_LINES, data.level)(name)} />
      </Screen>
    );
  }
  return (
    <Screen title="Shared board" back tone="play">
      <EmptyState icon="🌊" title={copy.driftedOff} action={<Button onClick={() => nav.go('/map', { replace: true })}>Back to the chart</Button>} />
    </Screen>
  );
}

/** null = the board that travelled cannot be read here. */
function safeRun(before: string, moves: HelpDraftDoc['moves']): ReturnType<typeof runHelp> | null {
  try { return runHelp(before, moves); } catch { return null; }
}
