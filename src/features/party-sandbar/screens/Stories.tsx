// Stories for later: a shared menu of things to tell each other in person (spec 3.4).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { dailySeed, rng } from '@/core/gamekit';
import { useMe, usePartner } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, EmptyState, Fab, Menu, Screen, SegmentedControl, Sheet, TextArea, TimeAgo, confirmDialog, cx, toast } from '@/core/ui';
import { PARTY_CATALOG, PartyError, gameTitle, useStoryQueue, type StoryOwed } from '@/kits/party-play-kit';
import { HERE } from '../links';
import { storyOrder, whoTells } from '../model/misc';
import { flushTold, tellSoon, undoTold, UNDO_MS } from '../store/told';
import { SERVING_LINES, STORIES } from '../strings';
import { dayWord, Eyebrow, OfflineChip } from '../ui/common';
import { VirtualList } from '../ui/VirtualList';

const STORY_MAX = 120;

function StoryText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [clamped, setClamped] = useState(false);
  const p = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (p.current && !open) setClamped(p.current.scrollHeight > p.current.clientHeight + 2); }, [text, open]);
  const body = <span ref={p} className={cx('font-display text-lg leading-snug text-ink [overflow-wrap:anywhere]', open ? 'block' : 'line-clamp-3')}>{text}</span>;
  if (!clamped) return <p>{body}</p>;
  return <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="min-h-11 w-full text-left">{body}</button>;
}

function StoryCard({ story, onTold, onRemove, serving }: { story: StoryOwed; onTold: (el: Element) => void; onRemove: () => void; serving?: string }) {
  const me = useMe();
  const partner = usePartner();
  const card = useRef<HTMLDivElement>(null);
  const game = PARTY_CATALOG.find((g) => g.id === story.moduleId);
  return (
    <div ref={card} data-story={story.id} className={cx('rounded-card border p-4 shadow-card', serving ? 'border-2 border-tone bg-tone-soft' : 'border-line bg-surface')}>
      {serving && <p data-serving="" className="mb-1.5 font-display text-base text-tone">{serving}</p>}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Eyebrow>{whoTells(story.owedBy, me.id, partner)}</Eyebrow>
          <div className="mt-1"><StoryText text={story.text} /></div>
        </div>
        <div className="-mr-2 -mt-2"><Menu label={STORIES.more} items={[{ label: STORIES.remove, icon: Trash2, danger: true, onSelect: onRemove }]} /></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 text-sm text-ink-2">
          <span aria-hidden="true">{game?.glyph ?? '✏️'} </span>{game ? gameTitle(story.moduleId) : STORIES.jotted} · <TimeAgo ts={story.createdAt} />
        </p>
        <Button size="sm" variant="secondary" icon={Check} aria-label={STORIES.toldA11y(story.text)} onClick={() => card.current && onTold(card.current)}>{STORIES.told}</Button>
      </div>
    </div>
  );
}

function JotSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe();
  const partner = usePartner();
  const { add } = useStoryQueue();
  const [text, setText] = useState('');
  const [who, setWho] = useState<'me' | 'them' | 'both'>('me');
  const [busy, setBusy] = useState(false);
  const clean = text.trim();
  const save = async () => {
    if (!clean || busy) return;
    setBusy(true);
    try {
      const owedBy = who === 'me' ? me.id : who === 'them' ? partner?.id : undefined;
      await add(clean, { moduleId: HERE, ...(owedBy ? { owedBy } : {}) });
      sfx.play('pop');
      toast(STORIES.saved);
      setText('');
      setWho('me');
      onClose();
    } catch (err) {
      if (!(err instanceof PartyError && err.code === 'queue-full')) throw err;
      toast(STORIES.full);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={STORIES.sheet} footer={<Button block disabled={!clean} loading={busy} onClick={() => void save()}>{STORIES.save}</Button>}>
      <div className="flex flex-col gap-4 pb-2">
        <TextArea label={STORIES.field} value={text} onChange={setText} maxLength={STORY_MAX} showCount placeholder={STORIES.placeholder} autoFocus />
        <div>
          <p className="mb-2 text-sm font-bold text-ink">{STORIES.who}</p>
          <SegmentedControl label={STORIES.who} value={who} onChange={setWho}
            options={[{ value: 'me', label: STORIES.whoMe }, ...(partner ? [{ value: 'them' as const, label: partner.name }] : []), { value: 'both', label: STORIES.whoBoth }]} />
        </div>
      </div>
    </Sheet>
  );
}

const TOLD_H = 76;
const toldHeight = () => TOLD_H;

export function Stories() {
  const reduced = useReducedMotion();
  const today = useToday();
  const { items, markTold, remove } = useStoryQueue();
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [jotting, setJotting] = useState(false);
  const [presses, setPresses] = useState(0);
  const [toldOpen, setToldOpen] = useState(false);

  useEffect(() => flushTold, []); // leaving this screen settles whatever is still inside its four seconds

  const untold = useMemo(() => items.filter((s) => s.toldAt === undefined && !folded.has(s.id)).sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1)), [items, folded]);
  const told = useMemo(() => items.filter((s) => s.toldAt !== undefined).sort((a, b) => b.toldAt! - a.toldAt!), [items]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` is what the seed is made of
  const order = useMemo(() => storyOrder(untold, rng(dailySeed('party-sandbar.story'))), [untold, today]);
  const pick = presses > 0 && order.length > 0 ? order[(presses - 1) % order.length]! : null;
  const list = pick ? [pick, ...untold.filter((s) => s.id !== pick.id)] : untold;

  const tell = useCallback((s: StoryOwed, card: Element) => {
    sfx.play('flip');
    haptics.light();
    floatText(STORIES.toldFloat, card);
    setFolded((f) => new Set(f).add(s.id));
    tellSoon(s.id, () => void markTold(s.id));
    toast(STORIES.toldToast, {
      key: `party-sandbar:told:${s.id}`, duration: UNDO_MS,
      action: { label: STORIES.undo, onClick: () => {
        if (undoTold(s.id)) setFolded((f) => new Set([...f].filter((id) => id !== s.id)));
      } },
    });
  }, [markTold]);

  const drop = useCallback(async (s: StoryOwed) => {
    if (await confirmDialog({ title: STORIES.removeConfirm, confirmLabel: STORIES.removeYes, cancelLabel: STORIES.removeNo, danger: true })) await remove(s.id);
  }, [remove]);

  const jot = <Button icon={Plus} onClick={() => setJotting(true)}>{STORIES.fab}</Button>;
  return (
    <Screen title={STORIES.title} subtitle={STORIES.subtitle} headerExtra={<OfflineChip />}>
      {untold.length === 0
        ? <EmptyState icon="📜" title={STORIES.emptyTitle} body={STORIES.emptyBody} action={jot} />
        : (
          <>
            {untold.length > 1 && (
              <Button block variant="secondary" className="mb-4" icon="🍽️" onClick={() => { sfx.play('whoosh'); haptics.tap(); setPresses((n) => n + 1); }}>
                {pick ? STORIES.pickAgain : STORIES.pick}
              </Button>
            )}
            <ul className="flex flex-col" data-stories="">
              <AnimatePresence initial={false}>
                {list.map((s) => (
                  <motion.li key={s.id} layout={reduced ? false : 'position'} className="origin-top pb-3"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scaleY: 0, height: 0, paddingBottom: 0 }} transition={{ duration: reduced ? 0.15 : 0.26 }}>
                    <StoryCard story={s} serving={pick?.id === s.id ? SERVING_LINES[(presses - 1) % SERVING_LINES.length] : undefined}
                      onTold={(el) => tell(s, el)} onRemove={() => void drop(s)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </>
        )}
      {told.length > 0 && (
        <section className="mt-6" data-told="">
          <button type="button" aria-expanded={toldOpen} onClick={() => setToldOpen((v) => !v)}
            className="flex min-h-12 w-full items-center justify-between rounded-control bg-surface-2 px-4 text-left font-bold text-ink">
            {STORIES.toldSection(told.length)}
            <ChevronDown size={20} aria-hidden="true" className={cx('transition-transform', toldOpen && 'rotate-180')} />
          </button>
          {toldOpen && (
            <div className="mt-2">
              <VirtualList label={STORIES.toldSection(told.length)} count={told.length} heightOf={toldHeight} keyOf={(i) => told[i]!.id} renderRow={(i) => (
                <div className="flex h-full flex-col justify-center border-b border-line px-2">
                  <p className="line-clamp-2 text-ink [overflow-wrap:anywhere]">{told[i]!.text}</p>
                  <p className="text-xs text-ink-2">{STORIES.toldOn(dayWord(told[i]!.toldAt!))}</p>
                </div>
              )} />
            </div>
          )}
        </section>
      )}
      {untold.length > 0 && <Fab label={STORIES.fab} icon={Plus} extended onClick={() => setJotting(true)} />}
      <JotSheet open={jotting} onClose={() => setJotting(false)} />
    </Screen>
  );
}
