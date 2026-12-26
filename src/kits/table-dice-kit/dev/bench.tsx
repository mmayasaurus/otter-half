// The two-phone bench: one shared document, five dice, compare-and-set rolls. It proves without any game that
// both phones see the same dice, that a reload cannot re-roll, and that two rolls at once are one roll.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { ConflictError, OfflineError, db, useChannel, useDoc, useMe, useSession, useSpace } from '@/core/sdk';
import { Button, Screen, toast } from '@/core/ui';
import { newSeed, type SeedCursor } from '@/kits/table-core-kit';
import {
  BLANK, DICE_COPY, DiceTray, RollButton, RollsButton, luckReport, rerollUnheld, rollDice, type RollRecord,
} from '..';
import { LuckCard } from './LuckCard';

const BENCH = 'table-dice-kit.bench';
const EMPTY = [BLANK, BLANK, BLANK, BLANK, BLANK];
const NONE = EMPTY.map(() => false);

interface BenchDoc {
  cur: SeedCursor;
  dice: number[];
  held: boolean[];
  rollNo: number;
  rolls: RollRecord[];
}

/** Three rolls a turn. The first roll of a turn keeps nothing, so it has no `kept`. */
function rollsLeft(b: BenchDoc): number {
  if (b.dice.every((v) => v === BLANK)) return 3;
  const first = b.rolls.findLastIndex((r) => r.kept === undefined);
  return 3 - (b.rolls.length - first);
}

export function Bench({ id }: { id: string }): ReactElement {
  const { status } = useSession();
  if (status !== 'ready') return <p className="p-6 text-ink-2">{status === 'loading' ? 'Opening the bench…' : 'Open this page signed in.'}</p>;
  return <Table id={id} />;
}

function Table({ id }: { id: string }): ReactElement {
  const me = useMe();
  const members = useSpace().members;
  const { doc, loading } = useDoc<BenchDoc>(BENCH, id);
  // The SDK shows a compare-and-set write at once and takes it back if the server refuses. Dice must not do that:
  // the tray gets the newest revision the server has confirmed, and wobbles until there is a newer one.
  const [committed, setCommitted] = useState<{ rev: number; data: BenchDoc } | null>(null);
  if (doc && doc.rev > 0 && !doc.pending && doc.rev !== committed?.rev) setCommitted({ rev: doc.rev, data: doc.data });
  const data = committed?.data;
  const [held, setHeld] = useState<boolean[]>(NONE);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<number | null>(null); // the last roll this phone has watched
  const [ghost, setGhost] = useState<{ no: number; held: boolean[] } | null>(null);
  const sendGhost = useChannel<{ no: number; held: boolean[] }>(`${BENCH}.${id}`, (m) => setGhost(m));

  useEffect(() => {
    if (loading) return;
    let live = true;
    void db.load(BENCH).then(() => {
      if (!live || db.get(BENCH, id)) return;
      const fresh: BenchDoc = { cur: { seed: newSeed(id), n: 0 }, dice: EMPTY, held: NONE, rollNo: 0, rolls: [] };
      db.set(BENCH, id, fresh, { ifRev: 0 }).catch(ignoreRace);
    });
    return () => {
      live = false;
    };
  }, [id, loading]);

  const rollNo = data?.rollNo;
  const heldKey = data?.held.join();
  useEffect(() => {
    if (rollNo === undefined || heldKey === undefined) return;
    setHeld(heldKey.split(',').map((v) => v === 'true'));
    setShown((s) => s ?? rollNo); // a roll from before this page opened is shown settled, not replayed
  }, [rollNo, heldKey]);

  const names = useMemo((): [string, string] => [members[0]?.name ?? 'First', members[1]?.name ?? 'Second'], [members]);
  if (!committed || !data) return <p className="p-6 text-ink-2">Setting out the dice…</p>;

  const left = rollsLeft(data);
  const seat = members[0]?.id === me.id ? 0 : 1;
  const rolling = shown !== null && shown !== data.rollNo;
  const canHold = left < 3 && left > 0;

  const write = async (next: BenchDoc): Promise<void> => {
    setBusy(true);
    try {
      await db.set(BENCH, id, next, { ifRev: committed.rev });
    } catch (e) {
      if (e instanceof OfflineError) toast(DICE_COPY.offline);
      else ignoreRace(e); // the other phone's roll stands
    } finally {
      setBusy(false);
    }
  };

  const onRoll = (): void => {
    const no = data.rollNo + 1;
    const first = left === 3;
    const [dice, cur, kept] = ((): [number[], SeedCursor, boolean[] | undefined] => {
      if (first) return [...rollDice(data.cur, 5), undefined];
      const r = rerollUnheld(data.cur, data.dice, held);
      return [r.dice, r.cur, r.kept];
    })();
    const record: RollRecord = { seat, dice, commitNo: no, ...(kept ? { kept } : {}) };
    void write({ cur, dice, held: kept ?? NONE, rollNo: no, rolls: [...data.rolls, record].slice(-12) });
  };

  const toggle = (i: number): void => {
    const next = held.map((h, k) => (k === i ? !h : h));
    setHeld(next);
    sendGhost({ no: data.rollNo, held: next });
  };

  return (
    <Screen title="Dice bench" subtitle={`${me.name}, roll ${data.rollNo}`} back={false} tone="play" actions={<RollsButton rolls={data.rolls} names={names} />}>
      <div className="flex flex-col gap-4 pb-8" data-roll={data.rollNo} data-settled={shown === data.rollNo ? 'true' : 'false'}>
        <DiceTray
          dice={data.dice}
          held={rolling ? data.held : held}
          ghostHeld={ghost?.no === data.rollNo && !rolling ? ghost.held : undefined}
          rolling={rolling}
          rollId={data.rollNo}
          shaking={busy}
          selectable={data.dice.map(() => canHold)}
          onToggle={toggle}
          onSettled={() => setShown(data.rollNo)}
        />
        <RollButton left={left} busy={busy} disabled={rolling} onRoll={onRoll} />
        <Button variant="secondary" block disabled={left === 3 || rolling || busy} onClick={() => void write({ ...data, dice: EMPTY, held: NONE })}>
          New turn
        </Button>
        <LuckCard report={luckReport(data.rolls, { names })} names={names} />
      </div>
    </Screen>
  );
}

function ignoreRace(e: unknown): void {
  if (!(e instanceof ConflictError)) throw e;
}
