import { useState } from 'react';
import { OfflineError, newId, useMe, usePartner } from '@/core/sdk';
import { rewards, useDailyRoom, useLedger, useRewardGranted, useWallet } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { Button, Card, Currency, ListRow, ProgressBar, Row, Section, Stack } from '@/core/ui';
import { FEATURE } from './ids';

const BOTTLE = `${FEATURE}:bottle`;

function describe(receipt: GrantReceipt): string {
  if (receipt.duplicate) return 'Already collected, once is enough';
  if (receipt.queued) return 'Saved for when you are back online';
  if (receipt.capped && receipt.shells === 0 && receipt.pearls === 0) return 'Your shells are resting until morning';
  return `Collected ${receipt.shells} Shells and ${receipt.pearls} ${receipt.pearls === 1 ? 'Pearl' : 'Pearls'}`;
}

export function WalletSection() {
  const wallet = useWallet();
  const room = useDailyRoom(FEATURE);
  const { entries } = useLedger(200);
  // Other modules pay into the same purse, so this page also keeps count of its own lines.
  const own = entries.filter((entry) => entry.feature === FEATURE);
  const ownShells = own.reduce((sum, entry) => sum + entry.shells, 0);
  const ownPearls = own.reduce((sum, entry) => sum + entry.pearls, 0);
  const me = useMe();
  const partner = usePartner();
  const [last, setLast] = useState('Nothing collected yet');
  const [events, setEvents] = useState(0);
  const [boat, setBoat] = useState<string | null>(null);
  useRewardGranted((event) => {
    if (event.feature === FEATURE) setEvents((n) => n + 1);
  });

  const grant = async (request: { reason: string; shells?: number; pearls?: number; key?: string }): Promise<void> => {
    setLast(describe(await rewards.grant({ feature: FEATURE, ...request })));
  };
  /** Spending and undoing need the server; say so kindly when it is out of reach. */
  const online = async (run: () => Promise<string>): Promise<void> => {
    try {
      setLast(await run());
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
      setLast('This needs a connection. Try again in a moment');
    }
  };
  /** Costs the whole purse: when both phones buy at once, only one can have it. */
  const buyBoat = (): Promise<void> =>
    online(async () => {
      const key = `${FEATURE}:boat:${newId()}`;
      if (!(await rewards.spend({ feature: FEATURE, reason: 'A very fine boat', shells: wallet.shells, key }))) return 'Not quite enough Shells yet';
      setBoat(key);
      return 'One very fine boat, all yours';
    });
  const returnBoat = (key: string): Promise<void> =>
    online(async () => {
      setBoat(null);
      return (await rewards.refund(key)) ? 'Boat returned, Shells are back' : 'That boat was already returned';
    });
  const undoBottle = (): Promise<void> =>
    online(async () => ((await rewards.revoke(BOTTLE)) ? 'The bottle is back in the sea' : 'No bottle to put back'));

  return (
    <Section title="Wallet" description="One purse for both of you">
      <Card>
        <Stack gap={4}>
          <Row gap={4} wrap>
            <span data-testid="shells"><Currency kind="shells" amount={wallet.shells} size="lg" /></span>
            <span data-testid="pearls"><Currency kind="pearls" amount={wallet.pearls} size="lg" /></span>
          </Row>
          <div>
            <p className="mb-1 font-semibold" data-testid="level">Bond level {wallet.level}</p>
            <ProgressBar value={wallet.levelProgress} label={`Bond level ${wallet.level}`} showValue={`${wallet.xpIntoLevel} of ${wallet.xpForNext}`} />
          </div>
          <Row gap={2} wrap>
            <Button size="sm" onClick={() => void grant({ reason: 'Skipped a stone', shells: 5 })}>Collect 5 Shells</Button>
            <Button size="sm" variant="secondary" onClick={() => void grant({ reason: 'Found a tide pool together', shells: 5, pearls: 1, key: `${FEATURE}:tide-pool` })}>
              Shared find
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void grant({ reason: 'A message in a bottle', pearls: 1, key: BOTTLE })}>
              Open the bottle
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void grant({ reason: 'A whole bucket', shells: 100 })}>Collect a bucket</Button>
            <Button size="sm" variant="secondary" disabled={wallet.shells === 0} onClick={() => void buyBoat()}>Spend it all on a boat</Button>
            {boat && <Button size="sm" variant="secondary" onClick={() => void returnBoat(boat)}>Return the boat</Button>}
            <Button size="sm" variant="ghost" onClick={() => void undoBottle()}>Put the bottle back</Button>
          </Row>
          <p role="status" data-testid="receipt" className="text-ink-2">{last}</p>
          <p className="text-ink-2 text-sm" data-testid="own">From this page: {ownShells} Shells, {ownPearls} Pearls</p>
          <p className="text-ink-3 text-sm">
            <span data-testid="room">{room.resting ? 'Resting until morning' : `${room.shells} Shells left to find here today`}</span>
            {' · '}
            <span data-testid="events">{events}</span> {events === 1 ? 'reward' : 'rewards'} on this phone
          </p>
        </Stack>
      </Card>
      {own.length > 0 && (
        <Card padded={false} data-testid="ledger">
          {own.slice(0, 4).map((entry) => (
            <ListRow
              key={entry.id}
              title={entry.reason}
              subtitle={`${entry.by === me.id ? 'You' : (partner?.name ?? 'Your partner')}${entry.n > 1 ? `, ${entry.n} times` : ''}`}
              trailing={entry.shells !== 0 || entry.pearls === 0 ? <Currency kind="shells" amount={entry.shells} size="sm" signed /> : <Currency kind="pearls" amount={entry.pearls} size="sm" signed />}
            />
          ))}
        </Card>
      )}
    </Section>
  );
}
