// The story behind a gift (spec 3.11). The giver is never told whether or when it was opened.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { Pencil, Undo2 } from 'lucide-react';
import { celebrate, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { blobs, now } from '@/core/sdk';
import { notify, useMySetting } from '@/core/services';
import { Avatar, Button, Card, EmptyState, Menu, OtterAvatar, Screen, Sheet, Skeleton, TextField, confirmDialog, formatDate } from '@/core/ui';
import { ReactionRow, SyncWave, ThreadButton, WhoDot, canHandoff, handoff, useKeepsakes } from '@/kits/us-common-kit';
import { DayField, Gone, type PhotoChoice } from '../components/common';
import { GiftForm, type GiftFields } from '../components/GiftForm';
import { Wrapping } from '../components/Parcel';
import { FEATURE, KEY, LINE_MAX } from '../constants';
import { COPY } from '../copy';
import { useGifts, useWishesApp } from '../hooks';
import { isUnwrapped, withUnwrapped, type GiftRow } from '../logic/gift';
import { giftRef, routes } from '../refs';
import { addGiftSide, background, editGift, giftKey, takeBackGift, uploadPhoto } from '../store';

const PALETTE = ['❤️', '🥹', '😂', '🙌', '🎁', '🦦'];

export function GiftPage({ id }: { id: string }): ReactElement {
  const { gifts, loading } = useGifts();
  const row = gifts.find((r) => r.id === id);
  if (row) return <Gift row={row} />;
  if (loading) return <Screen title="A gift"><Skeleton height={320} /></Screen>;
  return <Gone to={routes.home} label="Back to Wishes" />;
}

function Gift({ row }: { row: GiftRow }): ReactElement {
  const { me, partner, name } = useWishesApp();
  const { go } = useNav();
  const card = row.data;
  const mine = card.by === me.id;
  const [opened, setOpened] = useMySetting<Record<string, number>>(KEY.unwrapped, {});
  const [justNow, setJustNow] = useState(false);
  const [sheet, setSheet] = useState<'edit' | 'side' | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const open = justNow || isUnwrapped(row.id, card, me.id, opened);
  const ref = giftRef(row.id, card.title);
  const kept = useKeepsakes({ kinds: ['gift'], includeHidden: true }).find((k) => k.source.module === FEATURE && k.source.id === row.id);
  const sides = [me, partner].flatMap((m) => (m && kept?.sides?.[m.id] ? [{ id: m.id, line: kept.sides[m.id] as string }] : []));

  useEffect(() => {
    if (!mine) background(notify.clear(giftKey(row.id), { who: 'me' }));
  }, [mine, row.id]);
  const unwrap = (): void => {
    setJustNow(true);
    sfx.play('flip');
    background(setOpened(withUnwrapped(opened, row.id, now())));
    void celebrate('hearts', { origin: box.current ?? undefined });
  };
  const takeBack = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this card back?', body: COPY.gift.back, confirmLabel: 'Take it back', cancelLabel: 'Leave it', danger: true })) return;
    background(takeBackGift(me.id, row.id));
    go(routes.gifts, { replace: true });
  };
  const lines = (card.thought ?? '').split('\n');
  return (
    <Screen title={mine ? 'Your story' : `From ${name}`} actions={mine && <Menu label="More" items={[
      { label: 'Edit', icon: Pencil, onSelect: () => setSheet('edit') },
      { label: 'Take this card back', icon: Undo2, danger: true, onSelect: () => void takeBack() },
    ]} />}>
      <div className="flex flex-col gap-5 pb-6">
        <div ref={box}>
          <Wrapping open={open} tag={`From ${name}`} action={<Button size="lg" onClick={unwrap}>Unwrap the story</Button>}>
            <Card tone="accent" className="min-h-72" data-gift={row.id}>
              <div className="flex items-center justify-between gap-3">
                <p className="nums text-sm font-bold text-ink-2">{card.occasion && `${card.occasion.emoji ?? ''} ${card.occasion.title} · `}{formatDate(card.day)}</p>
                <SyncWave pending={row.pending} />
                <Avatar member={mine ? me : partner} size={36} />
              </div>
              <h2 className="mt-3 font-display text-3xl leading-tight font-semibold text-balance break-words text-ink">{card.title}</h2>
              {card.thought && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-ink-2">The thought behind it</h3>
                  <div className="mt-1 font-display text-xl leading-relaxed text-ink italic">
                    {lines.map((l, i) => <p key={i} className={justNow ? 'usw-line break-words' : 'break-words'} style={{ '--at': `${500 + i * 260}ms` } as CSSProperties}>{l || '\u00a0'}</p>)}
                  </div>
                </div>
              )}
              {card.photo && <img src={blobs.url(card.photo)} alt={card.title} className="mt-5 w-full rounded-card border border-line object-cover" />}
            </Card>
          </Wrapping>
        </div>
        {open && (
          <>
            {sides.map((s) => <div key={s.id} className="rounded-control bg-surface-2 px-4 py-3"><WhoDot who={s.id} label /><p className="mt-0.5 font-display text-lg break-words text-ink">“{s.line}”</p></div>)}
            {!mine && (
              <div className="flex flex-wrap gap-2">
                <Button className="flex-1" variant="secondary" onClick={() => setSheet('side')}>{kept?.sides?.[me.id] ? 'Edit my side' : 'Add my side'}</Button>
                {canHandoff('us-jar', 'new-thanks') && <Button className="flex-1" onClick={() => handoff({ to: 'us-jar', action: 'new-thanks', draft: { to: card.by, about: ref } })}>Say thanks</Button>}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2"><ReactionRow target={ref} palette={PALETTE} /><ThreadButton target={ref} /></div>
          </>
        )}
      </div>
      {sheet === 'edit' && <EditSheet row={row} onClose={() => setSheet(null)} />}
      {sheet === 'side' && <SideSheet start={kept?.sides?.[me.id] ?? ''} onClose={() => setSheet(null)} onSave={(line) => background(addGiftSide(row.id, card.title, line))} />}
    </Screen>
  );
}

function SideSheet({ start, onSave, onClose }: { start: string; onSave(line: string): void; onClose(): void }): ReactElement {
  const [line, setLine] = useState(start);
  const save = (): void => {
    onSave(line);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Your side of it" footer={<Button block disabled={line.trim() === start} onClick={save}>Save</Button>}>
      <TextField label="One line" hideLabel autoFocus value={line} maxLength={LINE_MAX} placeholder="What it was like to open it" onChange={setLine} onSubmit={save} />
    </Sheet>
  );
}

function EditSheet({ row, onClose }: { row: GiftRow; onClose(): void }): ReactElement {
  const { me } = useWishesApp();
  const card = row.data;
  const [value, setValue] = useState<GiftFields>({ title: card.title, thought: card.thought ?? '', withOcc: card.occasion !== undefined });
  const [day, setDay] = useState(card.day);
  const [photo, setPhoto] = useState<PhotoChoice>(card.photo ? { kind: 'kept', id: card.photo } : { kind: 'none' });
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    let blob = photo.kind === 'kept' ? photo.id : null;
    if (photo.kind === 'new') {
      try {
        blob = await uploadPhoto(photo.file);
      } catch {
        // The sheet stays open and says so; taking the photo off saves the rest.
        setFailed(true);
        setBusy(false);
        return;
      }
    }
    background(editGift(me.id, row.id, { title: value.title.trim() || card.title, day, thought: value.thought, occasion: value.withOcc ? card.occasion ?? null : null, photo: blob }));
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Edit the card" footer={<Button block loading={busy} onClick={() => void save()}>Save</Button>}>
      <div className="flex flex-col gap-4">
        <DayField label="When?" value={day} onChange={setDay} />
        <GiftForm value={value} onChange={(p) => setValue({ ...value, ...p })} occasion={card.occasion ?? null} day={day} photo={photo} onPhoto={(p) => { setPhoto(p); setFailed(false); }} failed={failed} />
      </div>
    </Sheet>
  );
}

export function Gifts(): ReactElement {
  const { me, partner, name } = useWishesApp();
  const { gifts, loading } = useGifts();
  const [opened] = useMySetting<Record<string, number>>(KEY.unwrapped, {});
  const { go } = useNav();
  return (
    <Screen title="Gifts">
      {loading && gifts.length === 0 && <Skeleton height={72} />}
      {!loading && gifts.length === 0 && <EmptyState icon={<OtterAvatar look={me.otter} mood="happy" size={96} />} title="Stories to come" body={COPY.gift.none} />}
      <ul className="flex flex-col gap-2 pb-6">
        {gifts.map((r) => {
          const open = isUnwrapped(r.id, r.data, me.id, opened);
          return (
            <li key={r.id}>
              <Card variant="flat" padded={false}>
                <button type="button" onClick={() => go(routes.gift(r.id))} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left active:opacity-70">
                  <Avatar member={r.data.by === me.id ? me : partner} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold break-words text-ink">{open ? r.data.title : `A story from ${name}`}</span>
                    <span className="nums block text-sm text-ink-2">{open ? formatDate(r.data.day) : 'Still wrapped'}</span>
                  </span>
                  <SyncWave pending={r.pending} />
                  {!open && <span aria-hidden="true" className="text-2xl">🎁</span>}
                </button>
              </Card>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
