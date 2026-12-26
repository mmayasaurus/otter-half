// The Laugh Vault (spec 3.8): bank a joke in five seconds, pull one out when you need it.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ImagePlus, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { rng } from '@/core/gamekit';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Avatar, Button, Card, ChipGroup, EmptyState, IconButton, Sheet, Skeleton, TextArea, TextField, cx, toast, useKeyboardInset } from '@/core/ui';
import { ReactionRow, SyncWave } from '@/kits/us-common-kit';
import { ChestArt, EmptyScene } from './art';
import { BANKED, COPY, LAUGH_HINTS } from './copy';
import { useAbout, useAnswered, useDriftwood } from './hooks';
import { kidOf, pickIndex } from './ids';
import { CoverButton, Over } from './KeepsakeCard';
import { CreditField, TYPE_OPTIONS } from './LaughBlock';
import { agoLabel, laughTitle } from './logic';
import { LAUGH_MAX, LAUGH_TYPES, SEARCH_FROM, bareRef, laughRef, type Laugh, type LaughType } from './model';
import type { StagedPhoto } from './outbox';
import { Picture, localUrlsOf, photoSrc, prepPhoto, shotsOf } from './photos';
import { bankLaugh, newSlot, noticeKeys, report } from './store';
import { useSettled } from './Timeline';
import { TopScreen } from './TopScreen';
import { LaughEcho, useWashedUp } from './WashedUp';

export function Vault({ adding }: { adding: boolean }): ReactElement {
  const { laughs, ctx } = useDriftwood();
  const { laugh: floated } = useWashedUp();
  const still = useReducedMotion();
  const body = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [pulling, setPulling] = useState(false);
  const [mountedAt] = useState(now);
  const settled = useSettled(laughs.length > 0);
  const theirs = noticeKeys.laugh(ctx.partner?.id ?? '');
  useAnswered((n) => n.key === theirs);

  const needle = query.trim().toLocaleLowerCase();
  const found = useMemo(
    () => (needle ? laughs.filter((l) => `${l.text}\n${l.credit ?? ''}`.toLocaleLowerCase().includes(needle)) : laughs), [laughs, needle],
  );
  return (
    <TopScreen tab="/vault" subtitle={settled ? `${laughs.length} banked` : ''} bodyRef={body} footer={<QuickAdd focus={adding} onBanked={() => { setQuery(''); body.current?.scrollTo({ top: 0, behavior: 'smooth' }); }} />}>
      <div className="flex flex-col gap-4 p-4">
        {!settled ? <><Skeleton variant="card" height={84} /><Skeleton variant="card" height={84} /></> : laughs.length === 0 ? (
          <EmptyScene art={<ChestArt />} title={COPY.vaultEmpty} body={COPY.vaultEmptyBody} />
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-card bg-surface p-3 pl-4 shadow-card">
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold text-ink">{laughs.length} banked</p>
                <Button size="md" variant="accent" className="mt-1.5" onClick={() => setPulling(true)}>Pull one out</Button>
              </div>
              <ChestArt size={104} />
            </div>
            {floated && !needle ? <LaughEcho laugh={floated} /> : null}
            {laughs.length > SEARCH_FROM ? <TextField label="Search the vault" hideLabel placeholder="Search the vault" type="search" leading={Search} clearable value={query} onChange={setQuery} /> : null}
            {found.length === 0 ? <EmptyState compact icon="🔎" title={COPY.vaultNoHit} /> : (
              <ul className="flex flex-col gap-2.5">
                <AnimatePresence initial={false}>
                  {found.map((l) => (
                    <motion.li key={l.id} layout={still ? false : 'position'}
                      initial={l.at > mountedAt ? (still ? { opacity: 0 } : { opacity: 0, y: 90, scale: 0.7 }) : false} animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={still ? { duration: 0.12 } : { type: 'spring', stiffness: 260, damping: 22 }}>
                      <LaughRow laugh={l} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </>
        )}
      </div>
      <Sheet open={pulling} onClose={() => setPulling(false)} title="From the vault">{pulling ? <Draw laughs={laughs} /> : null}</Sheet>
    </TopScreen>
  );
}

function LaughRow({ laugh }: { laugh: Laugh }): ReactElement {
  const nav = useNav();
  const { ctx } = useDriftwood();
  const { meta, item } = useAbout(kidOf(bareRef('laugh', laugh.id)));
  const waiting = item ? shotsOf([], meta, item)[0] : undefined;
  const thumb = waiting?.thumb ?? (laugh.photo ? photoSrc(laugh.photo.id, meta, 'thumb') : null);
  const type = LAUGH_TYPES[laugh.type] ?? LAUGH_TYPES.joke;
  return (
    <Card as="article" padded="sm" className="relative transition-transform duration-150 has-[>button:active]:scale-[0.985]" data-laugh={laugh.id}>
      <CoverButton name={`${type.label}: ${laughTitle(laugh)}`} onClick={() => nav.go(`/laugh/${laugh.id}`)} />
      <Over className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-surface-2 text-xl">{type.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 break-words font-semibold leading-snug text-ink">{laughTitle(laugh)}</p>
          <p className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-ink-2">
            <span className="truncate">{laugh.credit ? `${laugh.credit} · ` : ''}{agoLabel(laugh.day, ctx.today)}</span>
            <SyncWave pending={laugh.pending === true || !!waiting} />
          </p>
        </div>
        {thumb ? <span className="size-12 flex-none overflow-hidden rounded-control"><Picture src={thumb} alt="" /></span> : null}
      </Over>
    </Card>
  );
}

/** A shuffled round of the vault: nothing repeats until everything has been out once. */
function Draw({ laughs }: { laughs: Laugh[] }): ReactElement {
  const still = useReducedMotion();
  const [round, setRound] = useState(() => rng(String(now())).shuffle(laughs.map((l) => l.id)));
  const [at, setAt] = useState(0);
  const [out, setOut] = useState(still);
  useEffect(() => {
    if (still) {
      sfx.play('flip');
      return;
    }
    haptics.light();
    const flip = setTimeout(() => sfx.play('flip'), 420);
    const rise = setTimeout(() => setOut(true), 700);
    return () => { clearTimeout(flip); clearTimeout(rise); };
  }, [still]);
  const laugh = laughs.find((l) => l.id === round[at]);
  const { meta } = useAbout(kidOf(bareRef('laugh', laugh?.id ?? '')));
  const another = (): void => {
    sfx.play('flip');
    if (at + 1 < round.length) {
      setAt(at + 1);
      return;
    }
    const next = rng(String(now())).shuffle(laughs.map((l) => l.id));
    // A new round must not open with the one just seen.
    if (next.length > 1 && next[0] === round[at]) next.push(...next.splice(0, 1));
    setRound(next);
    setAt(0);
  };
  return (
    <div className="flex flex-col items-center gap-3 pb-2 text-center">
      <ChestArt size={132} open className={cx(!still && 'dw-rattle')} />
      <div className="flex min-h-44 w-full flex-col items-center justify-center" aria-live="polite">
        {laugh && out ? (
          <motion.div key={laugh.id} initial={still ? { opacity: 0 } : { opacity: 0, y: -46, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={still ? { duration: 0.12 } : { type: 'spring', stiffness: 220, damping: 18 }} className="flex w-full flex-col items-center gap-3 rounded-card bg-shell-soft p-5" data-drawn={laugh.id}>
            {laugh.photo ? <span className="h-36 w-full overflow-hidden rounded-control"><Picture src={photoSrc(laugh.photo.id, meta, 'thumb')} alt="" /></span> : null}
            <p className="whitespace-pre-line break-words font-display text-2xl font-semibold leading-snug text-balance text-ink">{laugh.type === 'quote' && laugh.text ? `“${laugh.text}”` : laugh.text || laughTitle(laugh)}</p>
            {laugh.credit ? <p className="font-semibold text-ink-2">said by {laugh.credit}</p> : null}
            <ReactionRow target={laughRef(laugh.id, laughTitle(laugh))} />
          </motion.div>
        ) : null}
      </div>
      <Button block variant="secondary" disabled={laughs.length < 2} onClick={another}>Another</Button>
    </div>
  );
}

function QuickAdd({ focus, onBanked }: { focus: boolean; onBanked(): void }): ReactElement {
  const { ctx, outbox } = useDriftwood();
  const keyboard = useKeyboardInset();
  const [type, setType] = useState<LaughType>('joke');
  const [text, setText] = useState('');
  const [credit, setCredit] = useState('');
  const [photo, setPhoto] = useState<StagedPhoto | null>(null);
  const [giggle, setGiggle] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  useEffect(() => { if (focus) field.current?.focus(); }, [focus]);

  const pick = async (f: File | undefined): Promise<void> => {
    if (!f) return;
    if (outbox.room() < 1) {
      toast(COPY.outboxFull, { tone: 'warn' });
      return;
    }
    try {
      setPhoto(await prepPhoto(f, newSlot()));
    } catch (e) {
      console.warn('[us-memories] a picked file could not be read:', e);
      toast(COPY.badPhoto, { tone: 'warn' });
    }
  };
  const bank = async (): Promise<void> => {
    if (busy.current || (!text.trim() && !photo)) return;
    busy.current = true;
    // Cleared at once and the field keeps the focus, so the next one can follow straight on.
    const entry = { type, text, credit, photo };
    setText('');
    setCredit('');
    setPhoto(null);
    field.current?.focus();
    try {
      const id = await bankLaugh(ctx, outbox, entry);
      if (id) {
        sfx.play('pop');
        haptics.light();
        setGiggle((n) => n + 1);
        toast(BANKED[pickIndex(id, BANKED.length)] ?? BANKED[0], { icon: '😂', key: 'us-memories.banked', duration: 1600 });
        onBanked();
      }
    } catch (e) {
      report('banking a laugh')(e);
      setText(entry.text);
      setCredit(entry.credit);
      setPhoto(entry.photo);
      toast(COPY.notKept, { tone: 'warn' });
    } finally {
      busy.current = false;
    }
  };
  const hints = LAUGH_HINTS[type];
  return (
    <div style={{ paddingBottom: keyboard || undefined }} role="group" aria-label="Bank a laugh" className="flex flex-col gap-2">
      <div className="dw-chips -mx-4"><ChipGroup label="What is it" hideLabel options={TYPE_OPTIONS} value={type} onChange={setType} /></div>
      {type === 'quote' ? <CreditField value={credit} onChange={setCredit} /> : null}
      <div className="flex items-end gap-2">
        <span key={giggle} className={cx('mb-1 flex-none max-[359px]:hidden', giggle > 0 && 'dw-giggle')}><Avatar member={ctx.me} size={38} decorative mood="happy" /></span>
        <TextArea ref={field} className="min-w-0 flex-1" label="The laugh" hideLabel value={text} maxLength={LAUGH_MAX} minRows={1} maxRows={5} placeholder={hints[pickIndex(`${ctx.today}/${type}`, hints.length)]} onChange={setText} onSubmit={() => void bank()} />
        {photo ? (
          <button type="button" aria-label="Remove the photo" onClick={() => setPhoto(null)} className="size-12 flex-none overflow-hidden rounded-control ring-2 ring-tone"><img src={localUrlsOf(photo).thumb} alt="" className="size-full object-cover" /></button>
        ) : <IconButton label="Add a photo" icon={ImagePlus} size="lg" onClick={() => file.current?.click()} />}
      </div>
      {/* Keeps the text field focused, so the keyboard stays open between two laughs. */}
      <Button block disabled={!text.trim() && !photo} onPointerDown={(e) => e.preventDefault()} onClick={() => void bank()}>Bank it</Button>
      <input ref={file} type="file" accept="image/*" hidden aria-label="Add a photo to this laugh" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
    </div>
  );
}
