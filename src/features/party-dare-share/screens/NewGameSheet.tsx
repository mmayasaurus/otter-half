import { useState } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { useMe, type Member } from '@/core/sdk';
import { Button, SegmentedControl, Sheet, Switch, toast } from '@/core/ui';
import { useComfort } from '@/kits/party-deck-kit';
import type { DsConfig } from '../game';
import { actions } from '../matchApi';
import { memory, type First } from '../memory';
import { FilterFields, TonightChips } from '../parts/controls';
import { COPY, MODULE, draftId, draftNow, dropDraft } from '../store';

export function NewGameSheet({ open, onClose, partner, full, putBack }: { open: boolean; onClose: () => void; partner: Member; full: boolean;
  /** Returns a card that was drawn for a new game with other choices to the deck. */
  putBack: () => Promise<void> }) {
  const nav = useNav();
  const me = useMe();
  const { heatCap } = useComfort();
  const [warmDefault, setWarmDefault] = useMySetting<boolean>(`${MODULE}.warmDefault`, true);
  const [first, setFirst] = useState<First>(memory.first);
  const [busy, setBusy] = useState(false);
  const mayWarm = heatCap >= 2;

  const deal = async () => {
    const config: DsConfig = { warm: mayWarm && warmDefault, cap: null };
    if (first === 'me') {
      const held = draftNow(draftId('new', me.id));
      if (held && (held.pending?.config.warm ?? false) !== config.warm) { await putBack(); await dropDraft(draftId('new', me.id)); }
      memory.config = config;
      memory.first = 'me';
      nav.go('/new', { replace: true });
      return;
    }
    setBusy(true);
    const made = await actions.create({ vs: 'partner', first, config });
    setBusy(false);
    if (made.ok) { memory.first = 'me'; nav.go(`/m/${made.id}`, { replace: true }); return; }
    toast(made.reason === 'offline' ? `Starting with ${partner.name} needs a connection. You can start yourself and it will send later.` : COPY.wrong, { key: 'ds-new' });
  };

  return (
    <Sheet open={open} onClose={onClose} title="New game"
      footer={<Button size="lg" block loading={busy} disabled={full} onClick={() => void deal()}>Deal</Button>}>
      <div className="flex flex-col gap-5">
        <TonightChips label="Where are you two right now?" />
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-ink-2">Who starts?</p>
          <SegmentedControl label="Who starts?" value={first} onChange={setFirst}
            options={[{ value: 'me', label: 'Me' }, { value: 'partner', label: <span className="block max-w-28 truncate">{partner.name}</span>, ariaLabel: partner.name }, { value: 'random', label: 'Otter picks' }]} />
        </div>
        <FilterFields />
        {mayWarm ? (
          <Switch label="Warm deck" value={warmDefault} onChange={(on) => void setWarmDefault(on)}
            description="You both switched this on. Flirtier cards join the deck. Warm games stay quiet: no photos, nothing in the feed." />
        ) : null}
        {full ? <p className="text-sm font-semibold text-ink-2">{COPY.full}</p> : null}
      </div>
    </Sheet>
  );
}
