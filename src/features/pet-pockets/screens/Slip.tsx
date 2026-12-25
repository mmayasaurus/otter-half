// The paper composer: one note or one coupon, wrapped and tucked in (spec 3.3).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { del, get, set } from 'idb-keyval';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Chip, PartnerGate, Screen, SegmentedControl, TextArea, cx, toast } from '@/core/ui';
import { DEFAULT_WRAP, ItemArt, findItems, getItem, itemName } from '@/kits/pet-goods-kit';
import { sendPaper } from '../act/paper';
import { COUPON_IDEAS, NOTE_OPENERS } from '../content/paper';
import { S } from '../content/strings';
import { usePockets } from '../context';
import { useParcels } from '../data';
import { COUPON_MAX, DRAFT_KEEP_MS, NOTE_MAX } from '../limits';
import { paperLeftToday } from '../logic/parcels';
import { cleanText, textLength } from '../logic/text';
import type { ItemId, PaperKind } from '../types';
import { Ticket } from '../ui/Ticket';
import { useQuery } from '../ui/useQuery';

const DRAFT = 'pet-pockets.draft';
interface Draft { kind: PaperKind; note: string; coupon: string; wrap: ItemId; savedAt: number }
const WRAPS = findItems({ kind: 'wrap' });
const quiet = (e: unknown): void => console.warn('pet-pockets: draft', e);

/** The field's own guard: whatever is typed or pasted stops at the limit, counted in code points. */
const clip = (text: string, max: number): string => (textLength(text) > max ? [...text].slice(0, max).join('') : text);

export function Slip(): ReactNode {
  const nav = useNav();
  return (
    <PartnerGate fallback={<Screen title={S.slip.title}><PartnerGate body={S.slip.gate}>{null}</PartnerGate></Screen>}>
      <Composer key="composer" leave={() => nav.go('/', { replace: true })} />
    </PartnerGate>
  );
}

function ChipRow({ label, items, onPick, disabled = false }: { label: string; items: readonly string[]; onPick(text: string): void; disabled?: boolean }): ReactNode {
  return (
    <div role="group" aria-label={label} className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {items.map((text) => <Chip key={text} className="shrink-0" disabled={disabled} onClick={() => onPick(text)}>{text}</Chip>)}
    </div>
  );
}

function Composer({ leave }: { leave(): void }): ReactNode {
  const nav = useNav();
  const query = useQuery();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { afterSend, startTuck } = usePockets();
  const parcels = useParcels();
  const asked = query.get('kind');
  const kind: PaperKind = asked === 'coupon' ? 'coupon' : 'note';
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [wrap, setWrap] = useState<ItemId>(DEFAULT_WRAP);
  const [restored, setRestored] = useState(false);
  const sent = useRef(false);

  // The draft survives a reload and a phone call, for a day.
  useEffect(() => {
    let alive = true;
    get<Draft>(DRAFT).then((d) => {
      if (!alive || !d || Date.now() - d.savedAt > DRAFT_KEEP_MS) return;
      setNote((cur) => cur || clip(String(d.note ?? ''), NOTE_MAX));
      setCoupon((cur) => cur || clip(String(d.coupon ?? ''), COUPON_MAX));
      if (getItem(d.wrap)?.kind === 'wrap') setWrap(d.wrap);
      if (asked === null && d.kind === 'coupon') nav.go('/slip?kind=coupon', { replace: true });
    }).catch(quiet).finally(() => { if (alive) setRestored(true); });
    return () => { alive = false; };
    // Read once, on the way in.
  }, []);
  useEffect(() => {
    if (!restored || sent.current) return;
    const t = setTimeout(() => {
      const save = note || coupon ? set(DRAFT, { kind, note, coupon, wrap, savedAt: Date.now() } satisfies Draft) : del(DRAFT);
      save.catch(quiet);
    }, 300);
    return () => clearTimeout(t);
  }, [restored, kind, note, coupon, wrap]);

  const isNote = kind === 'note';
  const max = isNote ? NOTE_MAX : COUPON_MAX;
  const text = isNote ? note : coupon;
  const setText = (next: string): void => (isNote ? setNote : setCoupon)(clip(next, max));
  const left = max - textLength(text);
  const full = paperLeftToday(parcels, me.id, day.today(), day.key) === 0;
  const name = partner?.name ?? S.aPartner;

  const send = (): void => {
    if (sent.current) return;
    const result = sendPaper(me, partner, { kind, text, wrap });
    if (!result.ok) {
      if (result.why === 'full') toast(S.choose.paperFull);
      return;
    }
    sent.current = true;
    del(DRAFT).catch(quiet);
    sfx.play('whoosh');
    haptics.success();
    startTuck(result.wrap);
    toast(online ? S.slip.sent(name) : `${S.slip.sent(name)} ${S.offlineLine}`, { tone: 'good' });
    afterSend('paper');
    leave();
  };

  const count = <p className={cx('nums mt-1 text-right text-sm', left <= 20 ? 'font-bold text-warn' : 'text-ink-2')} aria-hidden="true">{max - left} / {max}</p>;
  return (
    <Screen title={S.slip.title}
      footer={
        <div className="flex flex-col gap-2">
          {full && <p className="text-center text-sm text-ink-2">{S.choose.paperFull}</p>}
          <Button block size="lg" disabled={full || !cleanText(text, max).ok} onClick={send}>{S.slip.send}</Button>
        </div>
      }>
      <div className="flex flex-col gap-4">
        <SegmentedControl label={S.slip.kind} value={kind} onChange={(k) => nav.go(`/slip?kind=${k}`, { replace: true })}
          options={[{ value: 'note', label: S.slip.note }, { value: 'coupon', label: S.slip.coupon }] as const} />
        {isNote ? (
          <div>
            <ChipRow label={S.slip.openers} items={NOTE_OPENERS} disabled={note.trim() !== ''} onPick={(o) => { if (note.trim() === '') setText(`${o} `); }} />
            <TextArea className="mt-2" label={S.slip.noteLabel} placeholder={S.slip.notePlaceholder} value={note} onChange={setText} minRows={4} hint={left === 0 ? S.slip.noteFull : undefined} />
            {count}
          </div>
        ) : (
          <div>
            <ChipRow label={S.slip.starters} items={COUPON_IDEAS} onPick={setText} />
            <Ticket className="mt-2" small={S.slip.ticketSmall}>
              <TextArea hideLabel label={S.slip.couponLabel} placeholder={S.slip.couponPlaceholder} value={coupon} onChange={(t) => setText(t.replace(/\n/g, ' '))} minRows={2} maxRows={4} hint={left === 0 ? S.slip.couponFull : undefined} />
            </Ticket>
            {count}
          </div>
        )}
        <p className="sr-only" role="status">{left === 20 || left === 0 ? S.slip.left(String(left)) : ''}</p>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-2 font-display text-lg font-semibold">{S.slip.wrap}</legend>
          <div className="grid grid-cols-6 gap-1.5" role="radiogroup" aria-label={S.slip.wrap}>
            {WRAPS.map((w) => (
              <button key={w.id} type="button" role="radio" aria-checked={wrap === w.id} aria-label={itemName(w.id)} onClick={() => { setWrap(w.id); haptics.light(); }}
                className={cx('pk-press grid min-h-14 place-items-center rounded-control border-2 focus-visible:outline-3 focus-visible:outline-tone', wrap === w.id ? 'border-tone bg-tone-soft' : 'border-transparent bg-surface-2')}>
                <ItemArt itemId={w.id} size={38} decorative />
              </button>
            ))}
          </div>
        </fieldset>
        <figure className="m-0 flex flex-col items-center gap-2 rounded-card bg-surface-2 py-4">
          <span key={wrap} className="pk-caption"><ItemArt itemId={wrap} size={104} decorative /></span>
          <figcaption className="text-sm text-ink-2">{S.slip.preview(name)}</figcaption>
        </figure>
      </div>
    </Screen>
  );
}
