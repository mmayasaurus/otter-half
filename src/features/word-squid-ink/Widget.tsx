// The home card (spec 3.10): the first thing that applies, in one line, with one place to go.
import { useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { go, link } from '@/core/nav';
import { formatDate } from '@/core/ui';
import { sweepMail } from '@/kits/word-duo-kit';
import { t } from './copy';
import { Squid } from './parts/Squid';
import { MODULE_ID, isFinished } from './rules';
import { myFill } from './screens/Lobby';
import { report, useShore } from './useNote';
import './ink.css';

export default function Widget() {
  const shore = useShore();
  const { all, me, partner } = shore;
  // Only the writer's phone can open the words of a solved note, so it does so as soon as it is about.
  useEffect(() => {
    sweepMail(MODULE_ID).catch(report('mail not swept'));
  }, []);
  const p = partner?.name ?? '';
  const waiting = all.filter((m) => m.to === me.id && !isFinished(m));
  const fresh = waiting.find((m) => m.status === 'sent');
  const begun = waiting.find((m) => m.status === 'opened');
  const wanted = all.find((m) => m.from === me.id && m.status === 'gave-up' && !m.secretOpen && shore.progressOf(m).askedAt !== undefined);
  const last = all.filter((m) => m.status === 'solved').reduce((at, m) => Math.max(at, m.finishedAt ?? 0), 0);
  const [text, sub, path] = !partner ? [t('tagline'), t('soloAction'), '/solo']
    : fresh ? [t('widgetNew', { p }), fresh.title ?? null, `/note/${fresh.id}`]
      : begun ? [begun.title ?? t('noteFrom', { p }), myFill(begun, shore), `/note/${begun.id}`]
        : wanted ? [t('asked', { p }), wanted.title ?? null, `/note/${wanted.id}`]
          : [t('widgetWrite'), last > 0 ? t('widgetLast', { d: formatDate(last) }) : null, '/write'];
  return (
    <button type="button" onClick={() => go(link(MODULE_ID, path))} className="flex min-h-14 w-full items-center gap-3 text-left">
      <Squid size={48} mood={fresh ? 'pleased' : 'idle'} className="flex-none" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-ink">{text}</span>
        {sub && <span className="block text-sm text-ink-2">{sub}</span>}
      </span>
      <ChevronRight className="size-5 flex-none text-ink-2" aria-hidden="true" />
    </button>
  );
}
