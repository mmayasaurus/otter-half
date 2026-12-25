// The two-phone sandbox (dev only): one shared document, compare-and-set moves, each phone rendering its own masked view.
import { useMemo } from 'react';
import { db, newId, useDoc, usePresence, useSession } from '@/core/sdk';
import { Button, EmptyState, toast } from '@/core/ui';
import { SandboxTable } from './SandboxTable';
import { dealTable, moveTable, viewTable, type TableMove, type TableState } from './sandboxTable';
import type { Seat } from './types';

const COLL = 'table-cards-kit.sandbox';
const ID = 'demo';

interface SandboxDoc extends TableState {
  seats: [string, string];
}

export function Sandbox() {
  const { me, partner, status } = useSession();
  const { data } = useDoc<SandboxDoc>(COLL, ID);
  const presence = usePresence();
  const seat: Seat | null = !data || !me ? null : data.seats[0] === me.id ? 0 : data.seats[1] === me.id ? 1 : null;
  // A move of mine arrives twice: at once, and again when the server confirms it. The same table must stay the
  // same object, or the second arrival would restart the flight.
  const content = data ? JSON.stringify(data) : null;
  const view = useMemo(() => (content && seat !== null ? viewTable(JSON.parse(content) as SandboxDoc, seat) : null), [content, seat]);

  if (status !== 'ready' || !me || !partner) {
    return <EmptyState icon="🃏" title="A table for two phones" body="Open this page on two signed-in phones of one Raft and deal a hand. Everything on the other tab works alone." />;
  }
  const failed = (): void => void toast('That did not reach the table. Check the connection and try again.');
  const onDeal = (): void => {
    // Whoever deals first sits down first; after that seats stay and the first turn alternates.
    db.update<SandboxDoc>(COLL, ID, (cur) => ({ ...dealTable(newId(), cur?.turn === 0 ? 1 : 0), seats: cur?.seats ?? [me.id, partner.id] })).catch(failed);
  };
  const onMove = (move: TableMove): void => {
    // Read, change, compare-and-set: when both phones tap at once only the seat whose turn it is moves.
    db.update<SandboxDoc>(COLL, ID, (cur) => {
      const at = cur?.seats.indexOf(me.id) ?? -1;
      const next = cur && at >= 0 ? moveTable(cur, at as Seat, move) : null;
      return cur && next ? { ...next, seats: cur.seats } : undefined;
    }).catch(failed);
  };

  if (!view || seat === null) {
    return <EmptyState icon="🃏" title="An empty table" body="Deal seven cards each and see how it feels." action={<Button onClick={onDeal}>Deal</Button>} />;
  }
  return <SandboxTable key={seat} view={view} me={seat} tableKey="sandbox" otherName={partner.name} thinking={presence.online && view.turn !== seat} onMove={onMove} onDeal={onDeal} />;
}
