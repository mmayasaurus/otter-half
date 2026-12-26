// One corner of the reef: its answers, newest first, and one of them up close.
import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import { Clock, Shell, Sprout, Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, EmptyState, ListRow, Screen, SegmentedControl, Sheet, Skeleton, confirmDialog, formatDate, formatDay, toast } from '@/core/ui';
import { removeKeepsake, useStoryQueue } from '@/kits/party-play-kit';
import { SealedBubble } from '@/kits/party-stage-kit';
import { areaOf, isArea, stageName } from '../areas';
import { quietly, returnToSea } from '../commit';
import { CoralPortrait } from '../components/Coral';
import { coralText, discoveryKeepsakeId, hiddenSessions } from '../reef';
import type { CoralRow } from '../reef';
import { MODULE_ID } from '../types';
import type { AreaId, KyCoral } from '../types';
import { useReef } from '../useReef';
import { usePair } from '../useRound';
import '../components/reef.css';

function Mark({ c }: { c: KyCoral }): JSX.Element | null {
  const sync = c.family === 'us' ? c.twin === true : c.known === true;
  const fresh = c.family === 'us' ? c.twin === false : c.known === false;
  if (sync) return <Badge tone="accent" icon={Shell}>{c.family === 'us' ? 'Twin Tide' : 'In sync'}</Badge>;
  if (fresh) return <Badge tone="pearl" icon={Sprout}>{c.family === 'us' ? 'Two tellings' : 'New discovery'}</Badge>;
  return null;
}

function Tellings({ c, big }: { c: KyCoral; big?: boolean }): JSX.Element {
  const { members, names } = usePair();
  const size = big ? 'text-[1.375rem]' : 'text-[1.0625rem]';
  if (c.family === 'me') {
    return (
      <>
        <p className={`font-display font-semibold leading-snug text-ink [overflow-wrap:anywhere] ${size}`}>{c.answer?.text}</p>
        {c.note ? <p className="mt-0.5 italic leading-snug text-ink-2 [overflow-wrap:anywhere]">“{c.note}”</p> : null}
      </>
    );
  }
  return (
    <>
      {members.map((m, i) => {
        const v = c.views?.[m];
        return v ? (
          <div key={m} className="mt-0.5 leading-snug [overflow-wrap:anywhere]">
            <span className="text-[0.875rem] font-bold text-ink-2">{names[i]}: </span>
            <span className={`font-display font-semibold text-ink ${big ? 'text-[1.1875rem]' : size}`}>{v.text}</span>
            {v.note ? <span className="block italic text-ink-2">“{v.note}”</span> : null}
          </div>
        ) : null;
      })}
    </>
  );
}

export function ReefArea({ area, coral }: { area: string; coral?: string }): JSX.Element | null {
  const nav = useNav();
  const reef = useReef();
  const { me, members, partner } = usePair();
  const known = isArea(area);
  const row = coral ? reef.rows.find((r) => r.id === coral && r.c.area === area) : undefined;
  const hidden = coral ? reef.all.some((r) => r.id === coral && !r.c.removed && reef.unwatched.has(r.c.sessionId)) : false;
  const lost = !reef.loading && (!known || (coral !== undefined && !row && !hidden));
  useEffect(() => {
    if (!lost) return;
    toast('That coral went back to the sea.', { key: 'ky-lost' });
    nav.go('/reef', { replace: true });
  }, [lost, nav]);
  const [tab, setTab] = useState<'theirs' | 'mine' | null>(null);
  // A link to an answer about me opens on that side.
  const side = tab ?? (row && row.c.subject === me ? 'mine' : partner ? 'theirs' : 'mine');
  const id = known ? (area as AreaId) : 'us';
  const waiting = useMemo(() => hiddenSessions(reef.all, reef.unwatched, id), [reef.all, reef.unwatched, id]);
  const here = useMemo(() => reef.rows.filter((r) => r.c.area === id).sort((x, y) => y.c.at - x.c.at), [reef.rows, id]);
  if (!known) return null;
  if (reef.loading) return <Screen title={areaOf(id).title}><Skeleton height={200} /></Screen>;
  const info = areaOf(id);
  const list = id === 'us' ? here : here.filter((r) => (side === 'mine' ? r.c.subject === me : r.c.subject !== me));
  const close = () => nav.go(`/reef/${id}`, { replace: true });
  return (
    <Screen title={info.title} back={() => nav.go('/reef', { replace: true })}>
      <div className="flex flex-col gap-4">
        <div>
          <CoralPortrait area={id} pieces={here.length} colors={reef.colors} />
          <p className="mt-3 text-center leading-snug text-ink-2">{info.blurb} <span className="mt-0.5 block font-semibold text-ink">{`${here.length} ${here.length === 1 ? 'piece' : 'pieces'}, ${stageName(here.length)}.`}</span></p>
        </div>
        {id === 'us' ? null : (
          <SegmentedControl label="Whose answers" value={side} onChange={setTab} options={[{ value: 'theirs', label: `About ${partner?.name ?? 'your otter'}` }, { value: 'mine', label: 'About you' }]} />
        )}
        {waiting.map((sid) => (
          <Card key={sid} padded={false}><ListRow leading={<SealedBubble state="both" size="sm" />} title="A bubble is waiting to pop" onClick={() => nav.go(`/s/${sid}`)} /></Card>
        ))}
        {list.length === 0 ? <EmptyState icon="🪸" title="No coral here yet." body={`It grows from ${info.title} questions.`} /> : (
          <ul className="flex flex-col gap-3" data-coral-list="">
            {list.map((r) => (
              <li key={r.id}>
                <Card onClick={() => nav.go(`/reef/${id}/${r.id}`, { replace: true })} className="w-full text-left" data-coral={r.id}>
                  <p className="text-[0.875rem] font-bold leading-snug text-ink-2">{r.c.q}</p>
                  <div className="mt-1"><Tellings c={r.c} /></div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-2">
                    <Mark c={r.c} />{r.c.custom ? <Badge variant="outline">Bottle</Badge> : null}<span>{formatDay(r.c.at)}</span>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Detail row={row} members={members} onClose={close} />
    </Screen>
  );
}

function Detail({ row, members, onClose }: { row?: CoralRow; members: [string, string]; onClose: () => void }): JSX.Element {
  const { me, names } = usePair();
  const { add } = useStoryQueue();
  const [saved, setSaved] = useState<string | null>(null);
  const c = row?.c;
  const nameOf = (id: string): string => (id === me ? 'You' : names[members.indexOf(id)] ?? 'Your otter');
  const guesser = c && c.family === 'me' ? members.find((m) => m !== c.subject) : undefined;
  const later = () => {
    if (!c || !row) return;
    setSaved(row.id);
    const text = `The story behind “${coralText(c, members)}” (${c.q})`;
    quietly(add(Array.from(text).slice(0, 120).join(''), { moduleId: MODULE_ID, owedBy: c.subject === 'us' ? members.find((m) => m !== me) ?? me : c.subject }));
    toast('Saved for a story later.');
  };
  const remove = async () => {
    if (!c || !row) return;
    const ok = await confirmDialog({ title: 'Return this to the sea?', body: 'It leaves the reef and the shelf on both phones.', confirmLabel: 'Return it', cancelLabel: 'Keep it', danger: true });
    if (!ok) return;
    onClose();
    quietly(returnToSea(row.id));
    quietly(removeKeepsake(discoveryKeepsakeId(c, members[0])));
    toast('Back to the sea it goes.');
  };
  return (
    <Sheet open={Boolean(c)} onClose={onClose} title={c?.q ?? ''} description={c ? (c.family === 'us' ? 'About the two of you' : c.subject === me ? 'About you' : `About ${nameOf(c.subject)}`) : undefined}>
      {c && row ? (
        <div className="flex flex-col gap-3 pb-2" data-detail={row.id}>
          <div><Tellings c={c} big /></div>
          {c.guess && guesser ? <p className="leading-snug text-ink-2">{nameOf(guesser)} guessed: <strong className="text-ink">{c.guess.text}</strong></p> : null}
          <div className="flex flex-wrap items-center gap-2 text-[0.875rem] text-ink-2"><Mark c={c} />{c.custom ? <Badge variant="outline">Bottle</Badge> : null}<span>{formatDate(c.at)}</span></div>
          {c.prev ? <p className="text-[0.9375rem] leading-snug text-ink-2">{`Earlier: ${c.prev.text} · ${new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(c.prev.at)}`}</p> : null}
          <Button variant="secondary" block icon={Clock} disabled={saved === row.id} onClick={later}>{saved === row.id ? 'Saved for later' : 'Tell me later'}</Button>
          {c.subject === me || c.subject === 'us' ? <Button variant="ghost" block icon={Waves} onClick={() => { void remove(); }}>Return to the sea</Button> : null}
        </div>
      ) : null}
    </Sheet>
  );
}
