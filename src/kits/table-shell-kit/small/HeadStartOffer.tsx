import { useState, type ReactElement } from 'react';
import { useSession } from '@/core/sdk';
import { Select, Switch } from '@/core/ui';
import { headToHead, useResults } from '@/kits/table-core-kit';
import type { HeadStart } from '@/kits/table-core-kit';
import { seatOfMember } from '../newMatch';
import type { AnyTableDef } from '../types';

/** One row that lends the trailing partner a hand. Nothing without options or without a lopsided run. */
export function HeadStartOffer(
  { def, onAccept, value, onClear }: { def: AnyTableDef; onAccept(h: HeadStart): void; value?: HeadStart | null; onClear?(): void },
): ReactElement | null {
  const { me, partner } = useSession();
  const results = useResults({ game: def.game.id });
  const options = def.headStarts ?? [];
  const [choice, setChoice] = useState(value?.optionId ?? options[0]?.id ?? '');
  const [local, setLocal] = useState<HeadStart | null>(null);
  if (!options.length || !me || !partner) return null;
  const { lopsided } = headToHead(results, [me.id, partner.id]);
  if (!lopsided) return null;
  const mine = seatOfMember(me, partner);
  const forMe = lopsided !== me.id;
  const forSeat = forMe ? mine : mine === 0 ? 1 : 0;
  const active = value === undefined ? local : value;
  const accept = (optionId: string): void => {
    const h: HeadStart = { forSeat, optionId };
    setLocal(h);
    onAccept(h);
  };
  return (
    <div className="flex flex-col gap-2">
      <Switch
        label={`Head Start for ${forMe ? me.name : partner.name}`} description="A small lift for one game. It's counted apart from the plain record."
        value={active !== null}
        onChange={(on) => {
          if (on) accept(choice);
          else {
            setLocal(null);
            onClear?.();
          }
        }}
      />
      {active && options.length > 1 && (
        <Select
          label="What kind" value={active.optionId} options={options.map((o) => ({ value: o.id, label: o.label }))}
          onChange={(id) => {
            setChoice(id);
            accept(id);
          }}
        />
      )}
      {active && options.length === 1 && <p className="text-sm text-ink-2">{options[0]!.label}</p>}
    </div>
  );
}
