// The hub: what is next, and the three doors (spec 3.1).
import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { EllipsisVertical, Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { Button, Card, cx, EmptyState, ListRow, Menu, Screen, Section } from '@/core/ui';
import { SyncWave, TwoSkies } from '@/kits/us-common-kit';
import { CardFan, JarArt, StampFan, TINT } from '../components/art';
import { OfflineLine } from '../components/bits';
import { SettingsSheet, startOver } from '../components/SettingsSheet';
import { DID_IT, PAW, pickLine, plural, shortDay } from '../copy';
import { useDates } from '../context';
import { hubCards, type NowCard } from '../logic/done';
import { comingUp } from '../logic/pile';
import { COLL } from '../store';

export function Hub(): ReactElement {
  const d = useDates();
  const { me, partner, partnerName, today, profile, ctx, current, scouts, bm, pile, book, titleOf, cardOf, pending } = d;
  const nav = useNav();
  const [settings, setSettings] = useState(false);
  const [all, setAll] = useState(false);
  const cards = useMemo(
    () => hubCards({ pile: ctx, today, me: me.id, partner: partner?.id, current, scouts, queue: bm.queue }),
    [ctx, today, me.id, partner?.id, current, scouts, bm.queue],
  );
  const ahead = useMemo(() => comingUp(ctx, today), [ctx, today]);
  const fresh = pile.length === 0 && ctx.plans.size === 0 && ctx.done.size === 0;
  const shown = all ? cards : cards.slice(0, 2);

  const say = (c: NowCard): { emoji: string; line: string; to: string } => {
    switch (c.kind) {
      case 'picked': return { emoji: '🫙', line: `The jar has spoken: ${titleOf(c.cardId)}`, to: '/jar' };
      case 'no-overlap': return { emoji: '🫙', line: 'The jar has news for you both.', to: '/jar' };
      case 'order': return { emoji: '🫙', line: `${current?.draw.cardIds.length === 2 ? 'Two' : 'Three'} ideas are in the jar. Order yours?`, to: '/jar' };
      case 'paw': return { emoji: '🐾', line: pickLine(PAW, c.planId, { name: partnerName, title: c.title }), to: `/done/${c.planId}` };
      case 'happened': return { emoji: cardOf(c.cardId)?.emoji ?? '📮', line: pickLine(DID_IT, c.key, { title: c.title }), to: `/idea/${c.cardId}` };
      case 'tonight': return { emoji: cardOf(c.cardId)?.emoji ?? '🌙', line: `Tonight: ${c.title}`, to: `/idea/${c.cardId}` };
      case 'scout': return { emoji: '🔭', line: `${partnerName} scouted ${plural(c.count, 'idea')} for you`, to: `/deck?scout=${c.scoutId}` };
    }
  };
  return (
    <Screen
      title="Dates" back={false}
      actions={<Menu label="Dates options" icon={EllipsisVertical} items={[
        { label: 'Settings', onSelect: () => setSettings(true) },
        { label: 'Start my swipes over', onSelect: () => void startOver(() => bm.resetMine()) },
      ]} />}
    >
      <OfflineLine />
      {profile.apartMode && <div className="mb-4"><TwoSkies compact /></div>}
      {shown.length > 0 && (
        <div className="mb-5 flex flex-col gap-2.5">
          {shown.map((c) => {
            const { emoji, line, to } = say(c);
            return (
              <Card key={c.key} tone="together" padded="sm" onClick={() => nav.go(to)}>
                <span className="flex items-center gap-3 text-left">
                  <span aria-hidden="true" className="text-2xl">{emoji}</span>
                  <span className="min-w-0 flex-1 font-semibold text-balance">{line}</span>
                </span>
              </Card>
            );
          })}
          {!all && cards.length > 2 && <Button variant="ghost" size="sm" icon={Plus} className="self-start" onClick={() => setAll(true)}>{cards.length - 2} more</Button>}
        </div>
      )}

      <div className="@container">
        <div className="grid grid-cols-1 gap-3 @min-[17rem]:grid-cols-3">
          <Door title="The Deck" caption={bm.queue.length === 0 ? "You've seen them all" : 'A fresh handful'} pulse={fresh} tint="bg-warn-soft" onClick={() => nav.go('/deck')}><CardFan /></Door>
          <Door title="Date Jar" caption="Can't decide? Shake." tint="bg-cove-soft" onClick={() => nav.go('/jar')}>
            <JarArt size={64} mine={me.color} theirs={partner?.color ?? 'var(--oh-together)'} />
          </Door>
          <Door title="Passport" caption={book.stamps.length === 0 ? 'Your first stamp goes here' : plural(book.stamps.length, 'stamp')} tint="bg-accent-soft" onClick={() => nav.go('/passport')}><StampFan filled={book.stamps.length > 0} /></Door>
        </div>
      </div>

      {fresh ? (
        <EmptyState icon="🎟️" title="What shall we do?" body="Swipe a few ideas each. Only the ones you both want will show up here."
          action={<Button onClick={() => nav.go('/deck')}>Open the deck</Button>} />
      ) : (
        <>
          {ahead.length > 0 && (
            <Section title="Coming up">
              <Card padded={false}>
                {ahead.map((p) => (
                  <ListRow key={p.id} leading={p.emoji} title={p.title} clamp={false} chevron onClick={() => nav.go(`/idea/${p.cardId}`)}
                    subtitle={<span className="inline-flex items-center gap-1.5">{shortDay(p.day)}<SyncWave pending={pending.has(`${COLL.plans}/${p.id}`)} /></span>} />
                ))}
              </Card>
            </Section>
          )}
          <Section title="Yes pile" action={pile.length > 0 ? <Button size="sm" variant="ghost" onClick={() => nav.go('/pile')}>See all {pile.length}</Button> : undefined}>
            {pile.length === 0 ? <p className="text-ink-2">Nothing here yet. Swipe a handful each and see where you overlap.</p> : (
              <div className="@container">
                <ul className="grid grid-cols-1 gap-2.5 @min-[16rem]:grid-cols-2">
                  {pile.slice(0, 4).map(({ card }) => (
                    <li key={card.id}>
                      <button type="button" onClick={() => nav.go(`/idea/${card.id}`)}
                        className={cx('flex h-full min-h-24 w-full flex-col justify-between gap-2 rounded-card border border-line p-3 text-left transition-transform duration-150 active:scale-[0.97]', TINT[card.cat], card.cat === 'ours' && 'border-dashed border-line-strong')}>
                        <span aria-hidden="true" className="text-2xl leading-none">{card.emoji}</span>
                        <span className="font-display text-base leading-tight font-semibold text-balance">{card.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>
        </>
      )}
      <div className="mt-6"><Button variant="secondary" block icon={Plus} onClick={() => nav.go('/new')}>We made this up</Button></div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}

function Door({ title, caption, tint, pulse = false, onClick, children }: { title: string; caption: string; tint: string; pulse?: boolean; onClick(): void; children: ReactNode }): ReactElement {
  const still = useReducedMotion();
  return (
    <motion.button type="button" onClick={onClick} animate={pulse && !still ? { scale: [1, 1.06, 1] } : undefined} transition={{ duration: 0.7, delay: 0.5 }} whileTap={still ? undefined : { scale: 0.96 }}
      className="flex min-w-0 items-center gap-3 overflow-hidden rounded-card border border-line bg-surface p-2 text-left shadow-card @min-[17rem]:flex-col @min-[17rem]:items-stretch @min-[17rem]:gap-1.5 @min-[17rem]:text-center">
      <span className={cx('grid h-[84px] w-[92px] shrink-0 place-items-center rounded-control @min-[17rem]:w-full', tint)}>{children}</span>
      <span className="min-w-0 px-0.5 pb-1">
        <span className="block font-display text-base leading-tight font-semibold">{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-balance text-ink-2">{caption}</span>
      </span>
    </motion.button>
  );
}
