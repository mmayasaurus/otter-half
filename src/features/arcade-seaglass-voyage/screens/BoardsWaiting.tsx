// Boards that travel between us: the ones that want my paw go up front, my own that is still out waits quietly below.
import { useState } from 'react';
import { now, type Doc } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Avatar, Button, Card, ListRow, Section, toast } from '@/core/ui';
import { copy } from '../content/copy';
import { cancelRescue, rescueRows, type Voyage } from '../data/store';
import type { RescueDoc } from '../logic/types';

/** `forMe`: theirs to help with, mine to take back, levels passed to me. Otherwise: my board that is still out. */
export function BoardsWaiting({ voyage, forMe }: { voyage: Voyage; forMe: boolean }) {
  const nav = useNav();
  const { me, partner } = voyage;
  const [busy, setBusy] = useState<string | null>(null);
  const rows = rescueRows(voyage, me.id, now());
  const count = forMe ? rows.toHelp.length + rows.back.length + rows.passed.length : rows.out.length;
  if (count === 0) return null;
  const name = partner?.name ?? 'Your partner';
  const avatar = <Avatar member={partner} size={40} decorative />;

  const cancel = async (r: Doc<RescueDoc>): Promise<void> => {
    setBusy(r.id);
    const result = await cancelRescue(r.id);
    setBusy(null);
    toast(result === 'ok' ? 'Your board is back with you.' : result === 'offline' ? copy.cancelOffline : 'That board just came back. Have a look.');
  };

  if (!forMe) {
    return (
      <Section title="Out on the water">
        <Card padded={false} data-testid="sgv-boards-out">
          {rows.out.map((r) => (
            <ListRow key={r.id} leading={avatar} clamp={false} title={`Your Level ${r.data.level} board is with ${name}`} subtitle="No rush."
              trailing={<Button size="sm" variant="ghost" loading={busy === r.id} onClick={() => void cancel(r)}>Cancel</Button>} />
          ))}
        </Card>
      </Section>
    );
  }
  return (
    <Section title="Boards waiting">
      <Card tone="play" padded={false} data-testid="sgv-boards">
        {rows.toHelp.map((r) => (
          <ListRow key={r.id} leading={avatar} clamp={false} title={`${name} needs a paw · Level ${r.data.level}`} subtitle={r.data.note ?? 'Three free moves on their board.'} onClick={() => nav.go(`/rescue/${r.id}`)} chevron />
        ))}
        {rows.back.map((r) => (
          <ListRow key={r.id} leading={avatar} clamp={false} title={`${name} took the wheel on your Level ${r.data.level} board`} subtitle={r.data.backNote ?? 'Watch what they did.'} onClick={() => nav.go(`/rescue/${r.id}`)} chevron />
        ))}
        {rows.passed.map((r) => (
          <ListRow key={r.id} leading={avatar} clamp={false} title={`${name} passed Level ${r.data.level} to you`} subtitle={r.data.note ?? 'Whoever clears it opens the next one for you both.'} onClick={() => nav.go(`/level/${r.data.level}`)} chevron />
        ))}
      </Card>
    </Section>
  );
}
