// What the home card says (spec 3.15). Pure.
import { nextMilestone, type KeyDate, type LocalDay, type Milestone } from '@/kits/us-common-kit';
import { diff } from './days';
import { countdownLabel, stripDates } from './keyDateView';
import { unitView } from './units';

export interface WidgetLine {
  emoji: string;
  text: string;
  sub?: string;
}

/** Null asks the question: no date is set and nothing is on today. */
export function widgetLine(since: LocalDay | undefined, today: LocalDay, dates: readonly KeyDate[], milestone: Milestone | undefined): WidgetLine | null {
  if (milestone) return { emoji: '🎉', text: milestone.label };
  // The together-since row is the counter itself, and its anniversaries are milestones.
  const next = stripDates(dates.filter((d) => !d.fixed), today)[0];
  if (next?.occ.inDays === 0) return { emoji: next.date.emoji ?? '📌', text: `${next.date.title} is today` };
  if (!since) return null;
  const { big, caption } = unitView('days', since, today);
  const ahead = nextMilestone(since, today);
  const coming = [
    ...(next ? [{ title: next.date.title, inDays: next.occ.inDays }] : []),
    ...(ahead ? [{ title: ahead.label, inDays: diff(today, ahead.day) }] : []),
  ].sort((a, b) => a.inDays - b.inDays)[0];
  const when = coming && (coming.inDays === 1 ? 'tomorrow' : `in ${countdownLabel(coming.inDays)}`);
  return { emoji: '📖', text: `${big} ${caption}`, ...(coming ? { sub: `${coming.title} ${when}` } : {}) };
}
