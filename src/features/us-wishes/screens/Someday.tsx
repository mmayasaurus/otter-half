// Someday (spec 3.1): your dreams as a sky and as a list, and one field that adds the next one.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Pencil, Settings2, SlidersHorizontal, Trash2 } from 'lucide-react';
import { prefersReducedMotion, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { now } from '@/core/sdk';
import { notify, useMySetting } from '@/core/services';
import { Button, Card, Chip, IconButton, Menu, Sheet, Skeleton, TextField, cx } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { canPick, letFairPickDecide } from '../actions';
import { AlreadyThere, DreamSheet } from '../components/DreamSheet';
import { LinkButton, SortableList, WantMarks, moveItems, undoToast } from '../components/common';
import { flyToSky } from '../components/fly';
import { FloatingPair, SkyBox, StarField, useSkyStars } from '../components/Sky';
import { SparkRows, SparkSheet } from '../components/Sparks';
import { Spotlight, useSpotlight } from '../components/Spotlight';
import { DONE_CARD_DAYS, KEY, SPOTLIGHT_MIN } from '../constants';
import { CATEGORY } from '../content/categories';
import { DREAM_PLACEHOLDERS } from '../content/placeholders';
import { COPY } from '../copy';
import { useDreams, useGifts, usePick, useWishesApp } from '../hooks';
import { digestKey } from '../logic/digest';
import { askedOfMe, pruned, sameTitle, wantedByBoth, type DreamRow } from '../logic/dreams';
import { routes } from '../refs';
import Settings from '../Settings';
import { addDreams, background, editDream, moveDream, removeDream, restoreDream, titlesFrom, type DreamInput } from '../store';
import { CATEGORIES, type DreamCategory } from '../types';
import { TabScreen } from './Tabs';

type Filter = 'all' | 'both' | DreamCategory;
const FALLING_MAX = 5;

/** Stars from my partner that came since this phone last looked fall in one after another. */
function useFalling(open: readonly DreamRow[], loading: boolean): readonly string[] {
  const { partner } = useWishesApp();
  const [ids, setIds] = useState<readonly string[]>([]);
  const looked = useRef(false);
  useEffect(() => {
    if (loading || looked.current || !partner) return;
    looked.current = true;
    const key = 'us-wishes.lastSky';
    const last = getPref<number>(key, 0);
    setPref(key, now());
    if (last === 0 || prefersReducedMotion()) return;
    const fresh = open.filter((r) => r.data.by === partner.id && r.data.createdAt > last).slice(0, FALLING_MAX).map((r) => r.id);
    fresh.forEach((_, i) => sfx.play('tick', { delay: i * 0.15 + 0.4, volume: 0.6 }));
    setIds(fresh);
  }, [loading, open, partner]);
  return ids;
}

export function Someday({ adding }: { adding: boolean }): ReactElement {
  const { me, partner, name } = useWishesApp();
  const { go } = useNav();
  const { all, open, done, loading } = useDreams();
  const { gifts } = useGifts();
  const [notMe, setNotMe] = useMySetting<Record<string, number>>(KEY.notMe, {});
  const [text, setText] = useState('');
  const [twin, setTwin] = useState<DreamRow | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<DreamRow | null>(null);
  const [sheet, setSheet] = useState<'spark' | 'settings' | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<string> | null>(null);
  const [coming, setComing] = useState<ReadonlySet<string>>(new Set());
  const [landed, setLanded] = useState<string | null>(null);
  const spotlight = useSpotlight();
  const placeholder = usePick(DREAM_PLACEHOLDERS);
  const field = useRef<HTMLInputElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const stars = useSkyStars(open);
  const falling = useFalling(open, loading);
  const partnerId = partner?.id;

  useEffect(() => {
    if (partnerId) background(notify.clear(digestKey('dreams', partnerId), { who: 'me' }));
  }, [partnerId]);

  const cats = CATEGORIES.filter((c) => open.some((r) => r.data.cat === c));
  const both = open.some((r) => wantedByBoth(r.data));
  // A filter whose last dream has gone would leave an empty list behind.
  const active: Filter = filter === 'both' ? (both ? 'both' : 'all') : filter === 'all' || cats.includes(filter) ? filter : 'all';
  const shown = useMemo(() => (active === 'all' ? open : open.filter((r) => (active === 'both' ? wantedByBoth(r.data) : r.data.cat === active))), [open, active]);
  const asked = partner ? askedOfMe(all, me.id, notMe, now()) : null;

  const add = (inputs: DreamInput[], from: Element | null): void => {
    const ids = addDreams(me.id, inputs);
    setComing((c) => new Set([...c, ...ids]));
    // The star has to be in the sky before anything can fly to it.
    requestAnimationFrame(() => ids.forEach((id, i) => {
      flyToSky(inputs[i].title, from, sky.current?.querySelector(`[data-star="${CSS.escape(id)}"]`) ?? null, i * 120)
        .catch(() => undefined)
        .finally(() => {
          setComing((c) => new Set([...c].filter((x) => x !== id)));
          setLanded(id);
        });
    }));
  };
  const cat = active === 'all' || active === 'both' ? 'adventures' : active;
  const submit = (anyway = false): void => {
    const titles = titlesFrom(text);
    if (titles.length === 0) return;
    const same = titles.length === 1 && !anyway ? sameTitle(open, titles[0]) : undefined;
    if (same) return setTwin(same);
    add(titles.map((title) => ({ title, cat })), field.current);
    setText('');
    setTwin(null);
    field.current?.focus();
  };
  const closeAdd = (): void => {
    if (adding) go(routes.home, { replace: true });
  };
  const remove = (r: DreamRow): void => {
    background(removeDream(me.id, r.id));
    undoToast('Taken down from the sky', () => background(restoreDream(r.id)));
  };
  const toggle = (id: string): void => setChosen((c) => {
    const next = new Set(c);
    if (!next.delete(id) && next.size < 6) next.add(id);
    return next;
  });
  const empty = !loading && open.length === 0;

  return (
    <TabScreen
      tab="someday"
      padded={false}
      actions={<Menu label="More" items={[
        canPick() && open.length >= 2 && { label: 'Choose between a few…', icon: '🎲', onSelect: () => setChosen(new Set()) },
        { label: 'Settings', icon: Settings2, onSelect: () => setSheet('settings') },
      ]} />}
      footer={chosen && (
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setChosen(null)}>Never mind</Button>
          <Button className="flex-1" disabled={chosen.size < 2} onClick={() => letFairPickDecide(open.filter((r) => chosen.has(r.id)).map((r) => r.data.title))}>{chosen.size < 2 ? 'Pick 2 to 6' : 'Let Fair Pick decide'}</Button>
        </div>
      )}
    >
      <SkyBox height={180} dim={spotlight.id !== null}>
        <div ref={sky} className="oh-night absolute inset-0">
          <div aria-hidden="true">{empty ? <StarField stars={[{ id: 'faint-1', tints: [] }, { id: 'faint-2', tints: [] }]} /> : <StarField stars={stars} coming={coming} falling={falling} landed={landed} />}</div>
          <div className="usw-water" aria-hidden="true" />
          <FloatingPair />
          <button type="button" aria-label={done.length ? `Made real: ${done.length}` : 'Made real'} onClick={() => go(routes.made)} className="absolute inset-0 flex items-end justify-between px-3 pb-1.5 text-left text-[0.8125rem] font-extrabold text-ink">
            <span className="nums max-w-[32%] leading-tight" data-sky-count>{open.length > 0 && COPY.sky.up(open.length)}</span>
            <span className="nums max-w-[32%] text-right leading-tight">{done.length > 0 && COPY.sky.made(done.length)}</span>
          </button>
        </div>
      </SkyBox>

      <div className="flex flex-col gap-4 px-4 pt-4 pb-8">
        {asked && (
          <Card tone="shell" data-asked={asked.id}>
            <p className="font-bold text-ink">{COPY.asked(name, asked.data.title)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => go(routes.done(asked.id))}>I was there too</Button>
              <Button size="sm" variant="ghost" onClick={() => background(setNotMe({ ...pruned(notMe, now(), DONE_CARD_DAYS), [asked.id]: now() }))}>Not me</Button>
            </div>
          </Card>
        )}
        {empty && <p className="text-center font-display text-xl leading-snug font-semibold text-balance text-ink">{COPY.sky.empty}</p>}

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <TextField
              ref={field} className="min-w-0 flex-1" label="Add a dream" hideLabel value={text} placeholder={placeholder} enterKeyHint="done"
              onChange={(v) => { setText(v); setTwin(null); }} onSubmit={() => submit()}
              onPaste={(e) => {
                // A one-line field would glue the lines together; keep them as separate dreams.
                const pasted = e.clipboardData.getData('text');
                const titles = titlesFrom(pasted);
                if (titles.length < 2) return;
                e.preventDefault();
                add(titles.map((title) => ({ title, cat })), field.current);
              }}
            />
            <Button disabled={!text.trim()} onClick={() => submit()}>Add</Button>
            <IconButton label="More options" icon={SlidersHorizontal} variant="soft" onClick={() => go(routes.add, { replace: true })} />
          </div>
          {twin && <AlreadyThere row={twin} onOpen={() => go(routes.dream(twin.id))} onAnyway={() => submit(true)} />}
        </div>

        {empty && <SparkRows onAdd={(s, from) => add([{ title: s.title, cat: s.cat }], from)} />}
        {loading && open.length === 0 && [0, 1, 2].map((i) => <Skeleton key={i} height={64} />)}
        {open.length >= SPOTLIGHT_MIN && !chosen && <Button block variant="secondary" icon="🌠" onClick={spotlight.draw}>What about this one?</Button>}

        {(cats.length > 1 || both) && (
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            <Chip selected={active === 'all'} onClick={() => setFilter('all')}>All</Chip>
            {cats.map((c) => <Chip key={c} icon={CATEGORY[c].emoji} selected={active === c} onClick={() => setFilter(c)}>{CATEGORY[c].label}</Chip>)}
            {both && <Chip icon="💫" selected={active === 'both'} onClick={() => setFilter('both')}>Both of us</Chip>}
          </div>
        )}

        {shown.length > 0 && (
          <SortableList
            label="Dreams" rows={shown} onMove={active === 'all' && !chosen ? (id, to) => moveDream(open, id, to) : undefined}
            render={(r, i, grip) => {
              const move = (to: number): void => moveDream(open, r.id, to);
              return (
                <Card variant="flat" padded={false} className={cx('flex items-center gap-1 pr-2', chosen?.has(r.id) && 'outline-2 outline-primary')}>
                  <button type="button" role={chosen ? 'checkbox' : undefined} aria-checked={chosen ? chosen.has(r.id) : undefined} onClick={() => (chosen ? toggle(r.id) : go(routes.dream(r.id)))} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left active:opacity-70">
                    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-control bg-tone-soft text-xl">{CATEGORY[r.data.cat].emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-bold break-words text-ink">{r.data.title}</span>
                      {r.data.why && <span className="block truncate text-sm text-ink-2">{r.data.why}</span>}
                    </span>
                    <WantMarks wants={r.data.wants} />
                    <SyncWave pending={r.pending} />
                  </button>
                  {!chosen && (
                    <Menu label={`More for ${r.data.title}`} items={[
                      ...(active === 'all' ? moveItems(i, shown.length, move) : []),
                      { label: 'Edit', icon: Pencil, onSelect: () => setEditing(r) },
                      { label: 'Remove', icon: Trash2, danger: true, onSelect: () => remove(r) },
                    ]} />
                  )}
                  {grip}
                </Card>
              );
            }}
          />
        )}

        {!empty && <LinkButton className="self-center" onClick={() => setSheet('spark')}>Need a spark?</LinkButton>}
        <div className="flex flex-wrap items-center justify-center gap-x-4">
          <LinkButton onClick={() => go(routes.made)}>Made real</LinkButton>
          {gifts.length > 0 && <LinkButton onClick={() => go(routes.gifts)}>Gifts</LinkButton>}
          <LinkButton onClick={() => go(routes.removed)}>Recently removed</LinkButton>
        </div>
      </div>

      {adding && <DreamSheet initial={{ title: text, cat }} onClose={closeAdd} onOpen={(id) => go(routes.dream(id), { replace: true })} onSave={(d) => { setText(''); add([d], field.current); }} />}
      {editing && <DreamSheet editing={editing} onClose={() => setEditing(null)} onOpen={(id) => go(routes.dream(id))} onSave={(d) => background(editDream(me.id, editing.id, d))} />}
      <SparkSheet open={sheet === 'spark'} onClose={() => setSheet(null)} onAdd={(s, from) => add([{ title: s.title, cat: s.cat }], from)} />
      <Sheet open={sheet === 'settings'} onClose={() => setSheet(null)} title="Settings"><Settings /></Sheet>
      <Spotlight id={spotlight.id} onAnother={spotlight.draw} onClose={spotlight.close} />
    </TabScreen>
  );
}
