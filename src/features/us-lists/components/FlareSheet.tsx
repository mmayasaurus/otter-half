// A flare: one thing, named, pinged right away (spec 4.11).
import { useState } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button, Chip, Sheet, TextField, toast } from '@/core/ui';
import { parseQuickAdd, splitQuickAdd } from '@/kits/us-plan-kit';
import { EMPTY_FLARE_LOG, flaresLeft } from '../logic/flare';
import { COPY, nice } from '../content/copy';
import { MAX_TITLE, SETTING } from '../constants';
import { useListsApp } from '../hooks';
import type { ListRowData } from '../hooks';
import type { ItemRow } from '../logic/itemState';
import type { FlareLog } from '../types';

/** Send it and say what happened, in the same words wherever it came from. */
export function sayFlare(res: { title: string; pinged: boolean; spent: boolean }, partnerName: string): void {
  if (!res.title) return;
  if (res.pinged) {
    sfx.play('whoosh');
    haptics.success();
    celebrate('stars', { count: 12, power: 0.7, sound: false });
    toast(`Flare up. ${partnerName} knows about ${res.title}.`, { icon: '🚩' });
  } else toast(res.spent ? COPY.flareSpent : COPY.flareSoon, { icon: '🚩' });
}

export function FlareSheet({ list, open, onClose, suggest }: {
  list: ListRowData; open: boolean; onClose(): void; suggest?(prefix: string): { label: string; hint?: string }[];
}) {
  const { act, me, partner, today, weekStartsOn } = useListsApp();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const [log] = useMySetting<FlareLog>(SETTING.flares, EMPTY_FLARE_LOG);
  const left = flaresLeft(log, today);
  const pieces = splitQuickAdd(text);
  const parsed = pieces.length === 1
    ? parseQuickAdd(pieces[0], { today, weekStartsOn, me: me.id, partner: partner?.id ?? null, mode: list.data.kind === 'todo' ? 'todo' : 'item' })
    : null;
  const many = pieces.length > 1;
  const send = (): void => {
    if (!parsed?.title) {
      setTried(true);
      haptics.error();
      return;
    }
    const { title, qty, unit, note, day, time, who, repeat } = parsed;
    sayFlare(act.flare(list, { title, qty, unit, note, day, time, who, repeat }), partner?.name ?? 'Your partner');
    setText('');
    setTried(false);
    onClose();
  };
  const offers = parsed?.title && suggest ? suggest(parsed.title).filter((s) => s.label.toLowerCase() !== text.trim().toLowerCase()).slice(0, 4) : [];
  return (
    <Sheet open={open} onClose={onClose} title="Send a flare" footer={<Button block onClick={send}>Send flare 🚩</Button>}>
      <TextField
        label="The one thing" value={text} onChange={setText} onSubmit={send} autoFocus maxLength={MAX_TITLE}
        placeholder="lemons for tonight"
        error={many ? COPY.flareMany : tried && !parsed?.title ? 'Name one thing first.' : undefined}
        hint={left > 0
          ? `A flare pings ${partner?.name ?? 'your partner'} right away. One item, ${left} left today.`
          : 'Today’s flares are used. It still goes to the top of the list.'}
      />
      {offers.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {offers.map((o) => <Chip key={o.label} onClick={() => setText(o.label)}>{nice(o.label)}</Chip>)}
        </div>
      )}
    </Sheet>
  );
}
