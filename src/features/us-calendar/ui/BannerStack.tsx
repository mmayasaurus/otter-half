// Home's banners: at most two, then "+n more" (spec 3.1).
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Button, Card, IconButton } from '@/core/ui';
import { celebrate, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { settings, useMySetting } from '@/core/services';
import { useEnvelopes } from '@/kits/us-seal-kit';
import { whoName } from '@/kits/us-common-kit';
import { SETTING, SLOTS, occRoute, routes, type SlotBody } from '../model';
import { NOTES, SURPRISE, fill } from '../content/copy';
import { relativeTag } from '../logic/time';
import { turningText } from '../logic/shelf';
import { useBanners, useCalendar, useNowTick, type Banner } from '../data/hooks';
import { closeReminder } from '../data/runner';
import { BannerOtters } from './CountdownCard';
import { BackCard, OutcomeCard } from './KindCards';
import { NoteCard } from './NoteCard';
import { useReveal } from './SurpriseCard';

const MAX = 2;

/** One celebration per member for each key date on its day, however often the screen opens. */
function useCheer(banners: readonly Banner[]): void {
  const { loading } = useCalendar();
  const [cheered] = useMySetting<string>(SETTING.cheered, '');
  const todays = banners.flatMap((b) => (b.type === 'date' ? [{ key: `${b.card.date.id}.${b.card.day}`, kind: b.card.date.kind }] : []));
  const fresh = todays.filter((t) => !cheered.split(' ').includes(t.key));
  const wanted = fresh.map((t) => t.key).join(' ');
  const kind = fresh[0]?.kind;
  const all = todays.map((t) => t.key).join(' ');
  useEffect(() => {
    if (!wanted || loading) return;
    // A moment for my settings to arrive from the server, so another phone's cheer counts here too.
    const timer = setTimeout(() => {
      if (settings.getMine(SETTING.cheered, '').split(' ').includes(wanted.split(' ')[0])) return;
      celebrate(kind === 'anniversary' ? 'hearts' : kind === 'birthday' ? 'confetti' : 'stars');
      void settings.setMine(SETTING.cheered, all);
    }, 700);
    return () => clearTimeout(timer);
  }, [wanted, kind, all, loading]);
}

export function BannerStack(): ReactElement | null {
  const envelopes = useEnvelopes<SlotBody>(SLOTS);
  const ready = useMemo(() => new Set(envelopes.filter((e) => !e.mine && e.state === 'openable').map((e) => e.id)), [envelopes]);
  const isNoteOpen = useCallback((env: string) => ready.has(env), [ready]);
  const banners = useBanners(isNoteOpen);
  const [all, setAll] = useState(false);
  useCheer(banners);
  if (banners.length === 0) return null;
  const shown = all ? banners : banners.slice(0, MAX);
  return (
    <div className="space-y-2" role="region" aria-label="Right now">
      <AnimatePresence initial={false}>
        {shown.map((b) => (
          <motion.div key={b.key} data-banner={b.type} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }}>
            <BannerCard banner={b} />
          </motion.div>
        ))}
      </AnimatePresence>
      {banners.length > shown.length && <Button size="sm" variant="ghost" block onClick={() => setAll(true)}>+{banners.length - shown.length} more</Button>}
    </div>
  );
}

function BannerCard({ banner: b }: { banner: Banner }): ReactElement {
  const nav = useNav();
  const { face } = useCalendar();
  if (b.type === 'date') {
    const { card } = b;
    return (
      <Card onClick={() => nav.go(routes.date(card.date.id))} className="bg-accent-soft">
        <span className="flex items-center gap-3">
          <BannerOtters size={38} />
          <span className="min-w-0 flex-1 font-display text-lg leading-tight break-words">
            Today: {card.date.title}
            {turningText(card) && <span className="block font-sans text-sm text-ink-2">{turningText(card)}</span>}
          </span>
        </span>
      </Card>
    );
  }
  if (b.type === 'note') return <NoteBanner banner={b} />;
  if (b.type === 'reveal') {
    return <RevealBanner occ={b.occ} title={face(b.occ).title} line={b.past ? SURPRISE.after : SURPRISE.today} />;
  }
  if (b.type === 'reminder') return <ReminderCard banner={b} />;
  if (b.type === 'outcome') return <OutcomeCard occ={b.occ} />;
  return <BackCard occ={b.occ} />;
}

function NoteBanner({ banner }: { banner: Extract<Banner, { type: 'note' }> }): ReactElement {
  const { me, partner } = useCalendar();
  useEffect(() => sfx.play('pop'), []);
  return (
    <Card>
      <p className="mb-2 font-bold">{fill(NOTES.waiting, { name: whoName(banner.slot.data.by, me, partner) })}</p>
      <NoteCard slot={banner.slot} size="row" />
    </Card>
  );
}

function RevealBanner({ occ, title, line }: { occ: Extract<Banner, { type: 'reveal' }>['occ']; title: string; line: string }): ReactElement {
  const nav = useNav();
  const reveal = useReveal(occ);
  return (
    <Card>
      <p className="font-bold break-words"><span aria-hidden="true">🤫 </span>{title}</p>
      <p className="mb-2 text-sm text-ink-2">{line}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={reveal}>{SURPRISE.reveal}</Button>
        <Button size="sm" variant="ghost" onClick={() => nav.go(occRoute(occ))}>See the plan</Button>
      </div>
    </Card>
  );
}

function ReminderCard({ banner }: { banner: Extract<Banner, { type: 'reminder' }> }): ReactElement {
  const nav = useNav();
  const at = useNowTick();
  const r = banner.reminder;
  return (
    <Card className="flex items-center gap-2">
      <button type="button" onClick={() => nav.go(r.path)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
        <span aria-hidden="true" className="text-xl leading-none">{r.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold break-words">{r.line}</span>
          {r.timed && <span className="nums text-sm text-ink-2">{relativeTag(r.startAt, at)}</span>}
        </span>
      </button>
      <IconButton label="Close reminder" size="sm" variant="plain" icon={<X />} onClick={() => closeReminder(r.id)} />
    </Card>
  );
}
