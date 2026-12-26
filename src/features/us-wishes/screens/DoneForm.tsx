// "We did it" (spec 3.5): no required field, and nothing typed is ever lost. Afterwards the star joins the others.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Screen, Skeleton, Stack, TextField, formatDate } from '@/core/ui';
import { markDone } from '@/kits/us-seal-kit';
import { Constellation } from '../components/Constellation';
import { DayField, Gone, LinkButton, PhotoField, type PhotoChoice } from '../components/common';
import { FloatingPair, SkyBox } from '../components/Sky';
import { LINE_MAX } from '../constants';
import { LINE_PROMPTS } from '../content/prompts';
import { COPY } from '../copy';
import { draftKey, useDrafted, useDreams, usePick, useWishesApp } from '../hooks';
import { isLive, type DreamRow } from '../logic/dreams';
import { dreamRef, routes } from '../refs';
import { background, stampDream, uploadPhoto } from '../store';
import { SideLines } from './DreamDetail';

export function DoneForm({ id }: { id: string }): ReactElement {
  const { all, loading } = useDreams();
  const row = all.find((r) => r.id === id);
  if (row && isLive(row)) return <Form row={row} />;
  if (loading) return <Screen title="We did it"><Skeleton height={320} /></Screen>;
  return <Gone to={routes.home} label="Back to Someday" />;
}

function Form({ row }: { row: DreamRow }): ReactElement {
  const { me, partner, name, today } = useWishesApp();
  const { go } = useNav();
  const done = row.data.done;
  const mySide = done?.sides?.[me.id];
  const editing = done?.marks[me.id] !== undefined;
  // `''` means "I left the day alone", so a day my partner sets meanwhile still counts.
  const form = useDrafted(draftKey('done', row.id), { day: '', line: mySide?.line ?? '' });
  const [photo, setPhoto] = useState<PhotoChoice>(mySide?.photo ? { kind: 'kept', id: mySide.photo } : { kind: 'none' });
  const [changeDay, setChangeDay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pair, setPair] = useState<boolean | null>(null);
  const prompt = usePick(LINE_PROMPTS);
  const theirDay = !editing && done !== undefined;
  const day = form.value.day || done?.day || today;

  const save = async (withPhoto = true): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    let blob: string | null | undefined;
    if (photo.kind === 'new' && withPhoto) {
      try {
        blob = await uploadPhoto(photo.file);
      } catch {
        // Nothing has been written yet; the form says so and keeps every word.
        setFailed(true);
        setBusy(false);
        return;
      }
    } else if (photo.kind === 'none' && mySide?.photo) blob = null;
    const result = await stampDream(me.id, partner?.id ?? null, me.name, row.id, { day, line: form.value.line, photo: blob });
    form.clear();
    if (result.first) setPair(result.pair);
    else go(routes.dream(row.id), { replace: true });
  };

  if (pair !== null) return <Celebration row={row} pair={pair} onClose={() => go(routes.dream(row.id), { replace: true })} />;
  return (
    <Screen
      title="We did it"
      footer={failed ? (
        <div className="flex flex-wrap gap-2">
          <Button className="flex-1" variant="secondary" onClick={() => void save(false)}>Save without it</Button>
          <Button className="flex-1" onClick={() => void save()}>Try again</Button>
        </div>
      ) : <Button block size="lg" loading={busy} onClick={() => void save()}>{editing ? 'Save' : 'Put it in the stars'}</Button>}
    >
      <Stack gap={5}>
        <header className="pt-2 text-center">
          <p className="font-display text-4xl font-semibold text-tone">You did it.</p>
          <h2 className="mt-2 text-xl font-bold text-balance break-words text-ink">{row.data.title}</h2>
        </header>
        {theirDay && !changeDay ? (
          <div className="flex flex-wrap items-center justify-between rounded-card bg-surface-2 py-1 pr-2 pl-4">
            <p className="nums font-bold text-ink">{formatDate(day)}, says {name}</p>
            <LinkButton onClick={() => setChangeDay(true)}>Change</LinkButton>
          </div>
        ) : <DayField label="When?" value={day} onChange={(d) => form.set({ day: d })} />}
        <TextField label="One line to remember it by" optional value={form.value.line} maxLength={LINE_MAX} placeholder={prompt} showCount={form.value.line.length > 100} onChange={(line) => form.set({ line })} />
        <PhotoField label="Add a photo" value={photo} onChange={(p) => { setPhoto(p); setFailed(false); }} error={failed ? COPY.photo.failed : undefined} />
      </Stack>
    </Screen>
  );
}

/** The star glows, a line draws from the one before it, the title is written underneath (spec 8.5). */
function Celebration({ row, pair, onClose }: { row: DreamRow; pair: boolean; onClose(): void }): ReactElement {
  const { me, partner } = useWishesApp();
  const { done } = useDreams();
  const last = done.slice(-6);
  const shown = last.some((r) => r.id === row.id) ? last : [...last.slice(1), ...done.filter((r) => r.id === row.id)];
  const { id } = row;
  const title = row.data.title;
  const opened = useRef(false);
  useEffect(() => {
    sfx.play('success');
    haptics.success();
    const timer = setTimeout(() => void celebrate(pair ? 'pearls' : 'stars'), 900);
    return () => {
      clearTimeout(timer);
      // Letters written to be opened "after this" may open now, however this screen is left.
      if (opened.current) return;
      opened.current = true;
      background(markDone(dreamRef(id, title)));
    };
  }, [pair, id, title]);
  return (
    <Screen title="Made real" back={onClose} night footer={<Button block size="lg" onClick={onClose}>Lovely</Button>}>
      <div className="flex min-h-full flex-col justify-center gap-6 py-4" data-celebration={pair ? 'pair' : 'one'}>
        <SkyBox height={Math.max(1, Math.ceil(shown.length / 5)) * 120 + 70} className="overflow-hidden rounded-card">
          <div className="absolute inset-x-0 top-2">
            <Constellation rowHeight={120} fresh={id} rows={shown.map((r) => ({ id: r.id, tints: [me, partner].flatMap((m) => (m && r.data.done.marks[m.id] !== undefined ? [m.color] : [])) }))} />
          </div>
          <div className="usw-water" />
          <FloatingPair mood={pair ? 'love' : 'excited'} clap={pair} />
        </SkyBox>
        <div className="usw-written text-center">
          <h2 className="font-display text-3xl font-semibold text-balance break-words text-ink">{title}</h2>
          <p className="mt-2 font-semibold text-ink-2">{pair ? 'You both say so. It is in the stars now.' : 'It is in the stars now.'}</p>
        </div>
        <SideLines row={row} />
      </div>
    </Screen>
  );
}
