import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Screen, TextArea, TextField, cx, toast } from '@/core/ui';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { COPY, RIBBONS, type RibbonId } from '../content/copy';
import type { DraftDoc } from '../data/model';
import { draftInks, inksToMask, saveDraft, sendGift, useDebouncedSave, useDraft, useGifts, usePeople } from '../data/store';
import { GIFTS_WAITING_MAX, GIFT_SIZE, NOTE_MAX, TITLE_MAX } from '../logic/constants';
import { validatePicture } from '../logic/validate';
import { Thumb } from '../render/Thumb';
import { inkPicture } from '../render/palette';
import { Blank } from '../ui/Frame';
import { Parcel } from '../ui/Parcel';

export function WrapScreen() {
  const nav = useNav();
  const { draft, loading } = useDraft();
  const { partner } = usePeople();
  const [kept] = useState(draft);
  const start = kept ?? draft;
  const check = useMemo(() => (start ? validatePicture(inksToMask(draftInks(start)), GIFT_SIZE, start.givens) : null), [start]);
  const wrong = !loading && (!start || !partner || check?.kind !== 'fair');
  useEffect(() => { if (wrong) nav.go('/draw', { replace: true }); }, [wrong, nav]);
  if (!start || wrong || check?.kind !== 'fair') return <Blank />;
  return <Wrap saved={start} grade={check.grade} />;
}

function Wrap({ saved, grade }: { saved: DraftDoc; grade: 'gentle' | 'standard' | 'deep' }) {
  const nav = useNav();
  const me = useMe();
  const people = usePeople();
  const calm = useCalmEffects();
  const { sent } = useGifts();
  const [title, setTitle] = useState(saved.title);
  const [note, setNote] = useState(saved.note);
  const [ribbon, setRibbon] = useState<RibbonId>(saved.ribbon);
  const [sending, setSending] = useState(false);
  const { save } = useDebouncedSave<DraftDoc>(useCallback((d) => saveDraft(me.id, d), [me.id]));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!sending) save({ ...saved, title, note, ribbon });
  }, [title, note, ribbon, saved, save, sending]);
  const picture = useMemo(() => inkPicture(draftInks(saved)), [saved]);
  const full = !sending && sent.length >= GIFTS_WAITING_MAX;
  const shown = saved.givens.length;

  const send = (): void => {
    save(null);
    if (!sendGift(people, { ...saved, title, note, ribbon }, grade)) return;
    setSending(true);
    sfx.play('whoosh');
    haptics.success();
    setTimeout(() => {
      nav.go('/', { replace: true });
      toast(COPY.giftSent(people.partnerName), { icon: '🎁', tone: 'good' });
    }, calm ? 500 : 2100);
  };
  if (sending) return <Sending picture={picture} ribbon={ribbon} calm={calm} name={people.partnerName} />;
  return (
    <Screen
      title="Wrap and send"
      footer={(
        <div className="flex flex-col gap-2">
          {full && <p className="text-center text-sm font-bold text-ink-2">{COPY.shoreFull(people.partnerName)}</p>}
          <Button block size="lg" disabled={!title.trim() || full} onClick={send}>Send to {people.partnerName}</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-5 pb-4 pt-3">
        <div className="flex items-center justify-center gap-5">
          <Thumb picture={picture} className="w-32 rounded-xl shadow-card" label="Your drawing" />
          <Parcel ribbon={ribbon} size={112} />
        </div>
        <p className="text-center text-sm font-bold text-ink-2" data-testid="ss-fairline">
          Fair · {grade}{shown > 0 && ` · ${shown} ${shown === 1 ? 'grain' : 'grains'} revealed`}
        </p>
        <TextField label="Title" value={title} onChange={setTitle} maxLength={TITLE_MAX} placeholder="Give it a name" showCount />
        <TextArea label="Note" optional value={note} onChange={setNote} maxLength={NOTE_MAX} placeholder="A few words for when they uncover it" showCount />
        <div>
          <p className="mb-2 font-bold" id="ss-ribbon">Wrapping</p>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-labelledby="ss-ribbon">
            {RIBBONS.map((r) => (
              <button
                key={r.id} type="button" role="radio" aria-checked={ribbon === r.id} onClick={() => setRibbon(r.id)}
                className={cx('flex flex-col items-center gap-1 rounded-control bg-surface-2 px-1 py-2 text-xs font-bold leading-tight active:scale-95', ribbon === r.id && 'outline-3 outline-tone')}
              >
                <Parcel ribbon={r.id} size={52} />{r.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Screen>
  );
}

/** The drawing folds into its parcel, and a small wave carries it off. */
function Sending({ picture, ribbon, calm, name }: { picture: ReturnType<typeof inkPicture>; ribbon: RibbonId; calm: boolean; name: string }) {
  return (
    <Screen hideHeader scroll={false}>
      <div className="flex h-full flex-col items-center justify-center overflow-hidden" data-testid="ss-sending">
        <motion.div className="relative size-48" animate={calm ? {} : { y: [0, 0, -8, -640], rotate: [0, 0, -3, 4] }} transition={{ duration: 2, times: [0, 0.6, 0.7, 1], ease: 'easeIn' }}>
          <motion.div className="absolute inset-4" initial={{ scale: 1, opacity: 1 }} animate={{ scale: [1, 0.6, 0.2], rotate: calm ? 0 : [0, 0, 12], opacity: [1, 1, 0] }} transition={{ duration: calm ? 0.2 : 0.6 }}>
            <Thumb picture={picture} className="w-full rounded-xl" />
          </motion.div>
          <motion.div className="absolute inset-0" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={calm ? { duration: 0.2 } : { delay: 0.4, type: 'spring', stiffness: 320, damping: 15 }}>
            <Parcel ribbon={ribbon} size={192} />
          </motion.div>
          <svg viewBox="0 0 200 40" className="absolute -bottom-6 left-1/2 w-56 -translate-x-1/2 text-cove" aria-hidden="true">
            <path d="M0 22 q12 -16 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V40 H0Z" fill="currentColor" opacity="0.75" />
          </svg>
        </motion.div>
        <p className="mt-10 font-display text-xl" role="status">Off to {name}'s shore</p>
      </div>
    </Screen>
  );
}
