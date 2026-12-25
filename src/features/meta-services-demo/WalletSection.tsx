import { useState } from 'react';
import { OfflineError, newId, useMe, usePartner } from '@/core/sdk';
import { rewards, useDailyRoom, useLedger, useRewardGranted, useWallet } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { Button, Card, Currency, ListRow, ProgressBar, Row, Section, Stack } from '@/core/ui';
import { FEATURE } from './ids';

const PRICE = 10;
const BOTTLE = `${FEATURE}:bottle`;

function describe(receipt: GrantReceipt): string {
  if (receipt.duplicate) return 'Already collected, once is enough';
  if (receipt.queued) return 'Saved for when you are back online';
  if (receipt.capped && receipt.shells === 0 && receipt.pearls === 0) return 'Your shells are resting until morning';
  return `Collected ${receipt.shells} Shells and ${receipt.pearls} Pearls`;
}

export function WalletSection() {
  const wallet = useWallet();
  const room = useDailyRoom(FEATURE);
  const { entries } = useLedger(4);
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
  const buyBoat = (): Promise<void> =>
    online(async () => {
      const key = `${FEATURE}:boat:${newId()}`;
      if (!(await rewards.spend({ feature: FEATURE, reason: 'A paper boat', shells: PRICE, key }))) return 'Not quite enough Shells yet';
      setBoat(key);
      return 'One paper boat, folded for you';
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
          <div data-testid="level">
            <ProgressBar value={wallet.levelProgress} label={`Bond level ${wallet.level}`} showValue={`${wallet.xpIntoLevel} of ${wallet.xpForNext}`} />
          </div>
          <Row gap={2} wrap>
            <Button size="sm" onClick={() => void grant({ reason: 'Skipped a stone', shells: 5 })}>Collect 5 Shells</Button>
            <Button size="sm" variant="accent" onClick={() => void grant({ reason: 'Found a tide pool together', shells: 5, pearls: 1, key: `${FEATURE}:tide-pool` })}>
              Shared find
            </Button>
            <Button size="sm" variant="accent" onClick={() => void grant({ reason: 'A message in a bottle', pearls: 1, key: BOTTLE })}>
              Open the bottle
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void grant({ reason: 'A whole bucket', shells: 100 })}>Collect a bucket</Button>
            <Button size="sm" variant="secondary" onClick={() => void buyBoat()}>Buy a boat for {PRICE}</Button>
            {boat && <Button size="sm" variant="secondary" onClick={() => void returnBoat(boat)}>Return the boat</Button>}
            <Button size="sm" variant="ghost" onClick={() => void undoBottle()}>Put the bottle back</Button>
          </Row>
          <p role="status" data-testid="receipt" className="text-ink-2">{last}</p>
          <p className="text-ink-3 text-sm">
            <span data-testid="room">{room.resting ? 'Resting until morning' : `${room.shells} Shells left to find here today`}</span>
            {' · '}
            <span data-testid="events">{events}</span> {events === 1 ? 'reward' : 'rewards'} on this phone
          </p>
        </Stack>
      </Card>
      {entries.length > 0 && (
        <Card padded={false} data-testid="ledger">
          {entries.map((entry) => (
            <ListRow
              key={entry.id}
              title={entry.reason}
              subtitle={`${entry.by === me.id ? 'You' : (partner?.name ?? 'Your partner')}${entry.n > 1 ? `, ${entry.n} times` : ''}`}
              trailing={<Currency kind="shells" amount={entry.shells} size="sm" signed />}
            />
          ))}
        </Card>
      )}
    </Section>
  );
}
