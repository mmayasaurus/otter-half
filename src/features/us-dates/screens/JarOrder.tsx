// Three from the jar: put them in order in private, seal it, wait for the other one (spec 3.6 B and C).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, confirmDialog, cx, IconButton, Screen, toast } from '@/core/ui';
import { WaveButton } from '@/kits/us-common-kit';
import { Clam, sealErrorMessage, useSealedPair } from '@/kits/us-seal-kit';
import { Announce, OfflineLine } from '../components/bits';
import { EmojiTile, TagRow } from '../components/DateCardFace';
import { loosenedLine, pickLine, SEALED, tagLine } from '../copy';
import { RANK_OPTIONS, useDates, type Order } from '../context';
import { canReshake, MAX_RESHAKES, moveRank, pairIdOf, toggleRank, type CurrentDraw } from '../logic/jar';
import { drawRef } from '../refs';
import { closeDraw, COLL, orderSealed, soloPick } from '../store';
import type { Idea } from '../types';
import type { Shake } from './Jar';

const NTH = ['First', 'Second', 'Third'];
const COUNT = ['none', 'one', 'two', 'three'];

export function JarOrder({ current, shake, onShelve }: { current: CurrentDraw; shake: Shake; onShelve(): void }): ReactElement {
  const { draw } = current;
  const { cardOf, titleOf, partner, partnerName, me, completes, online } = useDates();
  const pair = useSealedPair<Order>(COLL.ranks, pairIdOf(draw.id), RANK_OPTIONS);
  const phase = current.phase.phase === 'ordering' ? current.phase : { mineSealed: false, theirsSealed: false, waitingOnSync: false };
  const { mineSealed, theirsSealed, waitingOnSync } = phase;
  const [order, setOrder] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const still = useReducedMotion();
  const three = draw.cardIds.length === 3;

  // Three slips land, one after the other.
  useEffect(() => {
    if (mineSealed) return;
    draw.cardIds.forEach((_, i) => sfx.play('pop', { delay: 0.12 * i, pitch: 1 + i * 0.08 }));
    haptics.tap();
    // The key of this screen is the draw: once per draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Their clam drops in while I watch.
  const knew = useRef(theirsSealed);
  useEffect(() => {
    if (theirsSealed && !knew.current) {
      sfx.play('pop', { volume: 0.5 });
      haptics.tap();
    }
    knew.current = theirsSealed;
  }, [theirsSealed]);

  const attempt = async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    try {
      await work();
      return true;
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const seal = async (): Promise<void> => {
    if (order.length === 0) return;
    const completing = theirsSealed;
    if (completing) completes.current.add(draw.id);
    sfx.play('place');
    haptics.light();
    if (await attempt(() => pair.seal({ order }))) orderSealed(draw, completing);
    else completes.current.delete(draw.id);
  };
  const reshake = async (): Promise<void> => {
    if (mineSealed && !(await attempt(() => pair.unsend()))) return;
    sfx.play('whoosh');
    haptics.medium();
    if (!shake(draw.filters, { draw, ordering: true })) toast('Nothing else fits those settings.');
  };
  const shelve = (): void => {
    onShelve();
    closeDraw(draw, 'shelved');
    sfx.play('slide');
  };
  const goWith = async (id: string | undefined): Promise<void> => {
    if (!id || !(await confirmDialog({ title: `Go with '${titleOf(id)}' for tonight?`, confirmLabel: 'Go with it', cancelLabel: 'Not yet', icon: cardOf(id)?.emoji }))) return;
    soloPick(draw, id, titleOf(id));
  };
  const change = async (): Promise<void> => {
    const kept = pair.state.mine?.body?.order ?? [];
    if (await attempt(() => pair.unsend())) setOrder(kept);
  };

  const left = MAX_RESHAKES - draw.shake;
  const again = canReshake(current) && <Button variant="ghost" size="sm" disabled={busy} onClick={() => void reshake()}>Shake again ({left} left)</Button>;
  const away = <Button variant="ghost" size="sm" disabled={busy} onClick={shelve}>Put the jar back</Button>;
  const announced = `${three ? 'Three' : 'Two'} ideas from the jar: ${draw.cardIds.map(titleOf).join(', ')}.`;

  if (mineSealed) {
    const sealed = pair.state.mine?.body?.order ?? [];
    return (
      <Screen title="Your order is in" subtitle={waitingOnSync ? undefined : 'Nobody can see it until you are both done.'}>
        <OfflineLine />
        <Announce>Your order is sealed.</Announce>
        <div className="flex items-end justify-center gap-6 py-4">
          <Side name="You"><Clam color={me.color} state="sealed" size={118} label="Your order, sealed" /></Side>
          {partner && <Side name={partner.name}><Clam color={partner.color} state={theirsSealed ? 'sealed' : 'dim'} size={118} label={theirsSealed ? `${partner.name}'s order, sealed` : `${partner.name}'s clam`} /></Side>}
        </div>
        <p className="text-center font-display text-lg text-balance">
          {waitingOnSync || (theirsSealed && !online) ? "This opens as soon as you're back in range." : partner ? pickLine(SEALED, draw.id, { name: partner.name }) : 'Tucked in.'}
        </p>
        <ol className="mt-4 overflow-hidden rounded-card border border-line">
          {sealed.map((id, i) => (
            <li key={id} className="flex items-center gap-3 border-b border-line bg-surface p-2.5 last:border-b-0">
              <Badge n={i + 1} /><span aria-hidden="true" className="text-2xl">{cardOf(id)?.emoji}</span><span className="min-w-0 flex-1 font-semibold">{titleOf(id)}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-col gap-2">
          {!theirsSealed && <Button block disabled={busy} onClick={() => void goWith(sealed[0])}>Go with my top pick</Button>}
          {!theirsSealed && <Button block variant="secondary" loading={busy} onClick={() => void change()}>Change my order</Button>}
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">{again}{away}</div>
          {partner && !theirsSealed && <div className="flex justify-center"><WaveButton about={drawRef(draw.id)} presets={['left-you-something']} variant="ghost" label={`Let ${partner.name} know`} /></div>}
        </div>
      </Screen>
    );
  }

  const loosened = loosenedLine(draw.relaxed, draw.cardIds.length);
  return (
    <Screen
      title={three ? 'Three from the jar' : 'Two from the jar'} subtitle={loosened ?? undefined}
      footer={
        <div className="flex flex-col gap-1">
          {partner ? <Button block loading={busy} disabled={order.length === 0} onClick={() => void seal()}>Seal my order</Button>
            : <Button block disabled={order.length === 0} onClick={() => void goWith(order[0])}>Go with my top pick</Button>}
          <div className="flex flex-wrap justify-center gap-x-2">{again}{away}</div>
        </div>
      }
    >
      <OfflineLine />
      <Announce>{announced}</Announce>
      {theirsSealed && partner && (
        <div role="status" className="mb-3 flex items-center gap-3 rounded-card bg-together-soft p-3">
          <Clam color={partner.color} state="sealed" size={52} label="" />
          <p className="text-sm font-semibold">{partnerName}&rsquo;s order is in their clam. Seal yours and the otters will pick.</p>
        </div>
      )}
      <p className="mb-3 text-ink-2">Tap them in the order you&rsquo;d choose. Leave out what isn&rsquo;t for tonight.</p>
      <ul className="flex flex-col gap-3">
        {draw.cardIds.map((id, i) => {
          const card = cardOf(id);
          const slip = { initial: still ? { opacity: 0 } : { opacity: 0, y: -90, rotate: [-14, 6, 16][i], scale: 0.5 }, animate: { opacity: 1, y: 0, rotate: 0, scale: 1 }, transition: still ? { duration: 0.2 } : { type: 'spring' as const, stiffness: 260, damping: 20, delay: 0.12 * i } };
          return card ? (
            <motion.li key={id} {...slip}><Slip card={card} order={order} total={draw.cardIds.length} onOrder={(next) => { sfx.play('tick'); haptics.tap(); setOrder(next); }} /></motion.li>
          ) : null;
        })}
      </ul>
    </Screen>
  );
}

function Slip({ card, order, total, onOrder }: { card: Idea; order: readonly string[]; total: number; onOrder(next: string[]): void }): ReactElement {
  const [open, setOpen] = useState(false);
  const at = order.indexOf(card.id);
  const on = at >= 0;
  return (
    <div className={cx('rounded-card border-2 bg-surface shadow-card transition-colors duration-150', on ? 'border-tone' : 'border-line')}>
      <div className="flex items-center gap-1 pr-1">
        <button type="button" aria-pressed={on} aria-label={on ? `${NTH[at]} of ${COUNT[total]}: ${card.title}` : `Not numbered: ${card.title}`} onClick={() => onOrder(toggleRank(order, card.id))} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
          <span className="relative"><EmojiTile card={card} size="lg" /><span className="absolute -top-2 -left-2"><Badge n={on ? at + 1 : undefined} /></span></span>
          <span className="min-w-0 flex-1"><span className="block font-display text-lg leading-tight font-semibold">{card.title}</span><span className="mt-0.5 block text-sm text-ink-2">{tagLine(card)}</span></span>
        </button>
        <IconButton label={open ? `Fold ${card.title}` : `Read ${card.title}`} icon={ChevronDown} className={cx('transition-transform duration-200', open && 'rotate-180')} aria-expanded={open} onClick={() => setOpen((o) => !o)} />
      </div>
      {open && (
        <div className="flex flex-col gap-2 border-t border-line px-4 py-3">
          {card.how.filter(Boolean).map((line) => <p key={line} className="text-ink-2">{line}</p>)}
          {card.twist && <p className="font-display">Twist: {card.twist}</p>}
          <TagRow card={card} />
        </div>
      )}
      {on && order.length > 1 && (
        <div className="flex flex-wrap gap-1 border-t border-line px-2 py-1">
          <Button size="sm" variant="ghost" icon={ArrowUp} disabled={at === 0} aria-label={`Move up: ${card.title}`} onClick={() => onOrder(moveRank(order, card.id, -1))}>Move up</Button>
          <Button size="sm" variant="ghost" icon={ArrowDown} disabled={at === order.length - 1} aria-label={`Move down: ${card.title}`} onClick={() => onOrder(moveRank(order, card.id, 1))}>Move down</Button>
        </div>
      )}
    </div>
  );
}

/** A number, stamped in. An empty ring where one would go. */
function Badge({ n }: { n?: number }): ReactElement {
  const still = useReducedMotion();
  return (
    <motion.span key={n ?? 'none'} aria-hidden="true" initial={still || n === undefined ? false : { scale: 1.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 16 }}
      className={cx('grid size-7 shrink-0 place-items-center rounded-pill font-display text-base font-bold', n ? 'bg-tone text-tone-ink shadow-card' : 'border-2 border-dashed border-line-strong bg-surface')}>
      {n}
    </motion.span>
  );
}

function Side({ name, children }: { name: string; children: ReactElement }): ReactElement {
  return <div className="flex flex-col items-center gap-1">{children}<span className="text-sm font-semibold text-ink-2">{name}</span></div>;
}
