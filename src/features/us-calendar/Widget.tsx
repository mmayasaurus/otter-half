// Home, in three lines: what is waiting, what is next, what you are counting down to (spec 3.8).
// It also keeps the reminders going while Home is open, so its imports stay small.
import { useMemo, type ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { addDays, diffDays } from '@/kits/us-plan-kit';
import { FEATURE, occRoute, routes, type Occ } from './model';
import { expand } from './logic/expand';
import { faceOf } from './logic/face';
import { outcomeFrom, outcomeView } from './logic/outcome';
import { dateEmoji, shelfCards } from './logic/shelf';
import { clockText, dayText, instantsOf } from './logic/time';
import { useReminderRunner, useWaitingNotes } from './data/runner';
import { now } from '@/core/sdk';

interface Line { key: string; emoji: string; text: string; path: string; strong?: boolean }

const nextWords = (o: Occ, title: string, today: string): string => {
  const day = o.day <= today ? 'Today' : o.day === addDays(today, 1) ? 'Tomorrow' : dayText(o.day, today).slice(0, 3);
  return `${day}${!o.allDay && o.start ? ` ${clockText(o.start)}` : ''} · ${title}`;
};

export default function Widget(): ReactElement | null {
  const c = useReminderRunner();
  const notes = useWaitingNotes(c);
  const nav = useNav();
  const lines = useMemo<Line[]>(() => {
    if (c.loading) return [];
    const out: Line[] = [];
    const { coming } = shelfCards(c.dates, c.today);
    const at = now();
    const today = coming.find((d) => d.inDays === 0);
    const asked = today || notes[0] ? undefined
      : expand(c.events, c.exceptions, outcomeFrom(c.today), c.today).reverse().find((o) => outcomeView(o, c.me.id, at, c.tz).card);
    if (today) out.push({ key: 'today', emoji: dateEmoji(today.date), text: `Today: ${today.date.title}`, path: routes.date(today.date.id), strong: true });
    else if (notes[0]) out.push({ key: 'note', emoji: '💌', text: `A note is waiting in ${notes[0].title}`, path: routes.date(notes[0].dateId), strong: true });
    else if (asked) out.push({ key: 'asked', emoji: '🌙', text: `How was ${asked.title}?`, path: occRoute(asked), strong: true });

    const next = expand(c.events, c.exceptions, c.today, addDays(c.today, 7)).find((o) => instantsOf(o, c.tz).endAt > at);
    if (next) {
      const f = faceOf(next, c.me.id, c.plans);
      out.push({ key: 'next', emoji: f.emoji || '🗓️', text: nextWords(next, f.title, c.today), path: occRoute(next) });
    } else out.push({ key: 'free', emoji: '🌊', text: 'Nothing on this week', path: routes.home });

    const near = coming.find((d) => d.inDays > 0);
    if (near) {
      const n = diffDays(near.day, c.today);
      out.push({ key: 'near', emoji: dateEmoji(near.date), text: `${n} ${n === 1 ? 'day' : 'days'} to ${near.date.title}`, path: routes.date(near.date.id) });
    }
    return out;
  }, [c, notes]);

  if (lines.length === 0) return null;
  return (
    <ul className="space-y-0.5">
      {lines.map((l) => (
        <li key={l.key}>
          <button type="button" onClick={() => nav.open(FEATURE, l.path)} className="flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-control text-left active:opacity-70">
            <span aria-hidden="true" className="w-6 shrink-0 text-center text-lg leading-none">{l.emoji}</span>
            <span className={`min-w-0 flex-1 truncate ${l.strong ? 'font-bold' : ''}`}>{l.text}</span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}
