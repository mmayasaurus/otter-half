// The open chest (spec 3.8). Reached only through the lid. Toasts here never say what was moved.
import type { ReactElement, ReactNode } from 'react';
import { EyeOff, Plus, X } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Badge, Button, Card, EmptyState, Fab, Menu, Section, Skeleton, formatDate } from '@/core/ui';
import { useKeyDates } from '@/kits/us-common-kit';
import { Fold, LinkButton } from '../components/common';
import { Bubble, Chest } from '../components/Parcel';
import { hush } from '../components/stash';
import { KEY } from '../constants';
import { COPY, STATUS, inDays } from '../copy';
import { useWishRows, useWishesApp } from '../hooks';
import { stashView, type StashRow } from '../logic/occasions';
import { markState } from '../logic/wishes';
import { dropMark, saveIdea, useMarks, useStash } from '../private/store';
import { routes } from '../refs';
import type { Occ, StashStatus } from '../types';
import { TabScreen } from './Tabs';

const PROP: Record<StashStatus, string> = { idea: '💭', got: '🛍️', wrapped: '🎀', given: '🎁' };

function Idea({ row, note, children }: { row: StashRow; note?: ReactNode; children?: ReactNode }): ReactElement {
  const { go } = useNav();
  return (
    <Card variant="flat" padded={false}>
      <button type="button" onClick={() => go(routes.stashItem(row.id))} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:opacity-70">
        <span className="min-w-0 flex-1">
          <span className="block font-bold break-words text-ink">{row.data.title}</span>
          {note && <span className="block text-sm text-ink-2">{note}</span>}
        </span>
        <Badge tone={row.data.status === 'idea' ? 'neutral' : 'shell'}>{PROP[row.data.status]} {STATUS[row.data.status]}</Badge>
      </button>
      {children && <div className="flex flex-wrap gap-2 px-4 pb-3">{children}</div>}
    </Card>
  );
}

export function Stash(): ReactElement {
  const { partner, name, today } = useWishesApp();
  const { go } = useNav();
  const { items, loading } = useStash();
  const { marks } = useMarks();
  const { rows: wishes } = useWishRows();
  const dates = useKeyDates();
  const [hidden, setHidden] = useMySetting<Record<string, string>>(KEY.occHide, {});
  const view = stashView(items, dates, { partner: partner?.id ?? null, today, hidden });
  const waiting = marks.filter((m) => !m.data.stashId);
  const ideas = view.groups.length + view.justBecause.length + view.ask.length;
  const empty = !loading && items.length === 0 && waiting.length === 0;
  const addFor = (occ: Occ): void => go(`${routes.stashNew}?occ=${encodeURIComponent(occ.dateId)}`);

  return (
    <TabScreen tab="stash">
      <Fab label="Add an idea" icon={Plus} extended onClick={() => go(routes.stashNew)} />
      <div className="flex flex-col gap-6 pb-10" data-lid="open">
        <div className="relative -mb-3 text-center">
          <Chest open width={empty ? 210 : 132} />
          {empty && <Bubble className="usw-bubble" left="50%" />}
        </div>
        {loading && items.length === 0 && <Skeleton height={96} />}
        {empty && <EmptyState title="Room for a secret" body={COPY.stash.empty(name)} />}

        {view.comingUp.length > 0 && (
          <Section title="Coming up">
            <div className="flex flex-col gap-3">
              {view.comingUp.map(({ occ, ideas: list }) => (
                <Card key={occ.dateId} tone="shell" data-coming-up={occ.inDays}>
                  <div className="flex items-start gap-3">
                    <span aria-hidden="true" className="text-3xl">{occ.emoji ?? '📅'}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-lg leading-tight font-semibold break-words text-ink">{occ.title}</h3>
                      <p className="nums text-sm font-bold text-ink-2">{inDays(occ.inDays)}</p>
                    </div>
                    <Menu label={`More for ${occ.title}`} items={[{ label: 'Not this time', icon: EyeOff, onSelect: () => hush(setHidden({ ...hidden, [occ.dateId]: occ.day })) }]} />
                  </div>
                  {list.length > 0 ? (
                    <div className="mt-3 flex flex-col gap-2">
                      <p className="text-sm font-semibold text-ink-2">{list.length} {list.length === 1 ? 'idea' : 'ideas'} tucked away</p>
                      {list.map((r) => <Idea key={r.id} row={r} />)}
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="font-semibold text-ink-2">Ideas for this?</p>
                      <Button size="sm" variant="secondary" icon={Plus} onClick={() => addFor(occ)}>Add one</Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </Section>
        )}

        {waiting.length > 0 && (
          <Section title="On it">
            <div className="flex flex-col gap-2">
              {waiting.map((m) => {
                const wish = wishes.find((w) => w.id === m.id)?.data;
                const s = markState(m.data, wish);
                return (
                  <Card key={m.id} variant="flat" padded="sm" data-mark={s.state}>
                    <p className="font-bold break-words text-ink">{s.state === 'off-list' ? m.data.title : wish?.title}</p>
                    {s.was && <p className="text-sm text-ink-2">{COPY.onIt.was(s.was)}</p>}
                    {s.state !== 'open' && <p className="text-sm font-semibold text-ink-2">{s.state === 'has-it' ? COPY.onIt.hasIt(name) : COPY.onIt.off(name)}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {s.state === 'open'
                        ? <Button size="sm" variant="secondary" onClick={() => go(`${routes.stashNew}?wish=${encodeURIComponent(m.id)}`)}>Make a plan</Button>
                        : <Button size="sm" variant="ghost" icon={X} onClick={() => hush(dropMark(m.id))}>Clear</Button>}
                    </div>
                  </Card>
                );
              })}
            </div>
          </Section>
        )}

        {ideas > 0 && (
          <Section title="Ideas">
            <div className="flex flex-col gap-4">
              {view.ask.map(({ row, occ }) => (
                <Idea key={row.id} row={row} note={`Did ${occ.title} go well?`}>
                  <Button size="sm" onClick={() => go(routes.give(row.id))}>I gave it</Button>
                </Idea>
              ))}
              {view.groups.map((g) => (
                <div key={`${g.occ.dateId}-${g.occ.day}`} className="flex flex-col gap-2">
                  <h3 className="font-bold text-ink-2">{g.occ.emoji} {g.occ.title} · <span className="nums">{formatDate(g.occ.day)}</span></h3>
                  {g.ideas.map((r) => <Idea key={r.id} row={r} />)}
                </div>
              ))}
              {view.justBecause.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="font-bold text-ink-2">Just because</h3>
                  {view.justBecause.map(({ row, was }) => (
                    <Idea key={row.id} row={row} note={was && `was for ${was.title}`}>
                      {was?.next && <Button size="sm" variant="secondary" onClick={() => was.next && hush(saveIdea(row.id, { occ: { ...was.next, emoji: was.next.emoji ?? null } }))}>Use for next time</Button>}
                    </Idea>
                  ))}
                </div>
              )}
            </div>
          </Section>
        )}

        <Fold title="Given" count={view.given.length}>
          {view.given.map((r) => (
            <Idea key={r.id} row={r} note={r.data.shownAt !== undefined ? COPY.stash.hasStory(name) : COPY.stash.between}>
              {r.data.shownAt !== undefined
                ? <Button size="sm" variant="ghost" onClick={() => go(routes.gift(r.id))}>See the card</Button>
                : partner && <Button size="sm" variant="secondary" onClick={() => go(routes.give(r.id))}>Show {name} the story</Button>}
            </Idea>
          ))}
        </Fold>
        <LinkButton className="self-center" onClick={() => go(routes.stashRemoved)}>Recently removed</LinkButton>
      </div>
    </TabScreen>
  );
}
