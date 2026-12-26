// Search on the phone, over the loaded months, going further back on request (spec 3.7, 4.13).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { blobs } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Chip, EmptyState, OtterAvatar, Screen, TextField, formatDay } from '@/core/ui';
import { t } from '../content/copy';
import { background, labels } from '../data/env';
import { SETTING } from '../data/live';
import { useThread } from '../data/useThread';
import { monthLabel } from '../logic/months';
import { pushRecentSearch, queryReady, searchThread } from '../logic/search';

const TYPE_PAUSE_MS = 200;
const MONTHS_PER_PRESS = 3;
const ENOUGH_MORE = 20;
/** Coming back from a result finds the search as it was left. */
let left = { me: '', query: '' };

export function Search({ me, partner }: { me: Member; partner: Member | null }): ReactElement {
  const nav = useNav();
  const { view, store } = useThread();
  const [query, setQuery] = useState(() => (left.me === me.id ? left.query : ''));
  const [asked, setAsked] = useState(query);
  const [looking, setLooking] = useState(false);
  const [recent, setRecent] = usePref<string[]>(`us-chat.searches.${me.id}`, []);
  const [stickers] = useMySetting<string[]>(SETTING.stickers, []);
  useEffect(() => {
    left = { me: me.id, query };
    const timer = setTimeout(() => setAsked(query), TYPE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [query, me.id]);
  const ready = queryReady(asked);
  const hits = useMemo(() => (ready ? searchThread(view.messages, asked, labels) : []), [ready, asked, view.messages]);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const further = async (): Promise<void> => {
    setLooking(true);
    const had = hits.length;
    try {
      for (let i = 0; i < MONTHS_PER_PRESS && !gone.current; i++) {
        const more = await store.loadOneOlder();
        if (!more || searchThread(store.getView().messages, asked, labels).length >= had + ENOUGH_MORE) break;
      }
    } finally {
      setLooking(false);
    }
  };
  const hints = [...new Set(['photos', labels.sticker(stickers[0] ?? '') ?? 'hug', ...(partner ? [partner.name] : [])])];
  const oldest = view.months[0];

  return (
    <Screen
      title="Search"
      headerExtra={(
        <div className="px-4 pb-3">
          <TextField label={t('search.label')} hideLabel placeholder={t('search.label')} leading={SearchIcon} clearable autoFocus value={query} onChange={setQuery} enterKeyHint="search" autoComplete="off" />
        </div>
      )}
    >
      {!queryReady(query) ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-2">{hints.map((h) => <Chip key={h} onClick={() => setQuery(h)}>{h}</Chip>)}</div>
          {recent.length ? (
            <section>
              <h2 className="mb-2 text-sm font-extrabold text-ink-2">Lately</h2>
              <div className="flex flex-wrap gap-2">{recent.map((r) => <Chip key={r} size="sm" onClick={() => setQuery(r)}>{r}</Chip>)}</div>
            </section>
          ) : null}
          <div className="flex flex-col items-center gap-3 px-6 pt-8 text-center text-sm text-ink-2">
            <OtterAvatar look={me.otter} size={84} mood="calm" />
            <p>{t('search.idle')}</p>
          </div>
        </div>
      ) : (
        <div className="-mx-1 flex flex-col">
          {hits.map(({ msg, parts }) => {
            const author = msg.by === me.id ? me : partner;
            const thumb = msg.d.photos?.[0]?.thumb;
            return (
              <button
                key={msg.id} type="button" className="flex min-h-14 items-center gap-3 rounded-card px-2 py-2 text-left active:bg-surface-2"
                onClick={() => {
                  setRecent(pushRecentSearch(recent, query));
                  nav.go(`/m/${msg.m}/${msg.id}`);
                }}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-ink-2">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-pill" style={{ background: author?.color }} />
                    <span className="truncate">{msg.by === me.id ? 'You' : author?.name ?? 'Your partner'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">{formatDay(msg.d.at)}</span>
                  </span>
                  <span className="block truncate text-[0.9375rem] text-ink">
                    {parts.map((p, i) => (p.hit ? <mark key={i} className="rounded bg-accent-soft px-0.5 font-bold text-ink">{p.v}</mark> : <span key={i}>{p.v}</span>))}
                  </span>
                </span>
                {thumb ? <img src={blobs.url(thumb)} alt="" className="size-12 shrink-0 rounded-xl object-cover" /> : null}
              </button>
            );
          })}
          {ready && view.primed && hits.length === 0 ? <EmptyState compact icon="🔎" title={t('search.none')} /> : null}
          {ready && oldest ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-ink-2">
              {view.atBeginning ? <p>{t('search.whole')}</p> : (
                <>
                  <p>{view.blocked ? t('thread.olderOffline') : t('search.back', { month: monthLabel(oldest) })}</p>
                  <Button variant="secondary" size="sm" loading={looking} onClick={() => background('looking further back', further())}>{t('search.further')}</Button>
                </>
              )}
            </div>
          ) : null}
        </div>
      )}
    </Screen>
  );
}
