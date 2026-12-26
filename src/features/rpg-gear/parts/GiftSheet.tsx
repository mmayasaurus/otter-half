// Wrapping something up for the partner. The draft of the note stays on this phone until it is sent.
import { useEffect, useRef, useState } from 'react';
import { Gift, Info, Shuffle } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Chip, PartnerGate, Sheet, TextArea, toast } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { hash32 } from '@/kits/rpg-engine';
import type { ItemInstance } from '@/kits/rpg-engine';
import { HeroPortrait } from '@/kits/rpg-art';
import { rpg } from '@/kits/rpg-save';
import { ItemCard } from '@/kits/rpg-ui';
import { firstTry, useChanges } from '../actions';
import { COPY, NOTE_MAX, NOTE_STARTERS, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { readNote, writeNote } from '../local';
import { twinOfItem, viewItem } from '../logic/adapt';
import { DiffLines } from './bits';
import { ParcelArt, paperOf } from './Parcel';
import { withoutNote } from './UnwrapDialog';

const COUNT_FROM = 100;
const RIBBON_MS = 760;

/** Three openers for this thing, and another three for every shuffle. */
export function starters(uid: string, shuffles: number): readonly { id: string; text: string }[] {
  const n = NOTE_STARTERS.length;
  const from = hash32(`${uid}${shuffles}`) % n;
  return [0, 1, 2].map((i) => NOTE_STARTERS[(from + i * 7) % n]!);
}

/** Said kindly when there is nobody to give to yet. */
export function AloneNote() {
  const { alone, partnerName } = useGear();
  if (alone === 'unpaired') return <PartnerGate compact title={COPY.needsPartnerTitle} body={COPY.needsPartnerBody} />;
  return <p className="rounded-card bg-surface-2 p-4 leading-snug">{say(COPY.needsTender, { partner: partnerName })}</p>;
}

export function GiftSheet({ open, item, onClose }: { open: boolean; item: ItemInstance; onClose(): void }) {
  const g = useGear();
  const nav = useNav();
  const reduced = useReducedMotion();
  const { busy, run } = useChanges();
  const [note, setNote] = useState(() => readNote(item.uid));
  const [shuffles, setShuffles] = useState(0);
  const [tied, setTied] = useState(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  useHold(open);
  const edit = (text: string): void => { setNote(text); writeNote(item.uid, text); };

  const v = viewItem(item, g.c);
  const them = g.theirs;
  const title = say(COPY.giftSheetTitle, { partner: g.partnerName });
  if (!them) {
    return (
      <Sheet open={open} onClose={onClose} title={g.alone === 'unpaired' ? COPY.wrap : title} tone="adventure">
        <div className="pb-2"><AloneNote /></div>
      </Sheet>
    );
  }

  const twin = twinOfItem(item.baseId, g.c);
  const warnings = [
    g.mine.wornSet.has(item.uid) && COPY.warnWorn,
    twin && them.items.some((i) => i.baseId === twin.otherId) && COPY.warnTwin,
    item.giftedBy && item.giftedBy !== g.me && say(COPY.warnGift, { giver: g.heroName(item.giftedBy) }),
  ].filter((w): w is string => Boolean(w));

  const send = async (): Promise<void> => {
    const ok = await run('gift', async () => { await rpg.gift(item.uid, note.trim() || undefined); return true; });
    if (!ok) return;
    g.forget(item.uid);
    writeNote(item.uid, '');
    firstTry();
    setTied(true);
    sfx.play('slide');
    sfx.play('pop', { delay: 0.32 });
    haptics.light();
    leaving.current = setTimeout(() => {
      toast(COPY.wrapped, { tone: 'good', icon: '🎁' });
      onClose();
      nav.go('/', { replace: true });
    }, reduced ? 0 : RIBBON_MS);
  };

  return (
    <Sheet
      open={open} onClose={onClose} title={title} tone="adventure" dismissible={busy === null && !tied}
      footer={!tied && <Button block icon={Gift} loading={busy === 'gift'} disabled={!g.online} onClick={() => void send()}>{COPY.tie}</Button>}
    >
      {tied ? (
        <div role="status" className="flex flex-col items-center gap-2 py-8">
          <ParcelArt paper={paperOf('gift', g.mine.hero.look)} size={168} {...(reduced ? {} : { className: 'gear-a-tie' })} />
          <span className="oh-sr">{COPY.wrapped}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-2">
          <ItemCard compact item={withoutNote(item)} base={v.base} />
          <section className="flex items-start gap-3 rounded-card bg-surface-2 p-3" aria-label={say(COPY.onPartner, { partner: them.hero.name })}>
            <HeroPortrait look={them.hero.look} size={44} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3 className="text-sm font-bold">{say(COPY.onPartner, { partner: them.hero.name })}</h3>
              {v.slot && !them.worn[v.slot] && <p className="text-sm text-ink-2">{COPY.onPartnerEmpty}</p>}
              {v.slot && <DiffLines lines={g.diff('theirs', v.slot, item)} />}
            </div>
          </section>
          <TextArea label={COPY.noteLabel} value={note} onChange={edit} maxLength={NOTE_MAX} showCount={note.length >= COUNT_FROM} minRows={2} />
          <div className="-mt-1 flex flex-col items-start gap-2" role="group" aria-label={COPY.startersLabel}>
            {starters(item.uid, shuffles).map((s) => <Chip key={s.id} onClick={() => edit(s.text)} className="gear-starter">{s.text}</Chip>)}
            <Button size="sm" variant="ghost" icon={Shuffle} onClick={() => setShuffles((n) => n + 1)}>{COPY.another}</Button>
          </div>
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 rounded-control bg-warn-soft px-3 py-2 text-sm leading-snug"><Info size={18} aria-hidden="true" className="mt-px flex-none" />{w}</p>
          ))}
        </div>
      )}
    </Sheet>
  );
}
