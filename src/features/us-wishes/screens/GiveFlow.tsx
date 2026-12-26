// "I gave it" (spec 3.10). The only door out of the stash, and it opens in two deliberate taps.
import { useRef, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Dialog, OtterAvatar, Screen, Skeleton, toast } from '@/core/ui';
import { useKeyDates } from '@/kits/us-common-kit';
import { DayField, Gone, LinkButton, type PhotoChoice } from '../components/common';
import { GiftForm } from '../components/GiftForm';
import { Parcel } from '../components/Parcel';
import { hush } from '../components/stash';
import { COPY } from '../copy';
import { draftKey, useDrafted, useWishesApp } from '../hooks';
import { givenDayFor, resolveOcc, type StashRow } from '../logic/occasions';
import { giveQuietly, useStash } from '../private/store';
import { routes } from '../refs';
import { showGift, uploadPhoto } from '../store';

export function GiveFlow({ id }: { id: string }): ReactElement {
  const { items, loading } = useStash();
  const row = items.find((r) => r.id === id);
  if (row) return <Give row={row} />;
  if (loading) return <Screen title="You gave it"><Skeleton height={320} /></Screen>;
  return <Gone to={routes.stash} label="Back to the chest" />;
}

function Give({ row }: { row: StashRow }): ReactElement {
  const { me, partner, name, today } = useWishesApp();
  const { go } = useNav();
  const dates = useKeyDates();
  const item = row.data;
  const occ = item.occ && resolveOcc(item.occ, dates, today);
  const form = useDrafted(draftKey('give', row.id), {
    day: item.givenDay ?? givenDayFor(occ, today), title: item.title, thought: item.thought ?? '', withOcc: occ !== undefined,
    step: item.status === 'given' ? 2 : 1,
  });
  const { value } = form;
  const [photo, setPhoto] = useState<PhotoChoice>({ kind: 'none' });
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const occasion = occ ? { title: occ.title, ...(occ.emoji ? { emoji: occ.emoji } : {}) } : null;

  const keepQuiet = (): void => {
    hush(giveQuietly(row.id, value.day));
    form.clear();
    toast('Kept in the chest');
    go(routes.stash, { replace: true });
  };
  const next = (): void => {
    if (!partner) hush(giveQuietly(row.id, value.day));
    form.set({ step: 2 });
  };
  const show = async (withPhoto = true): Promise<void> => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    let blob: string | null = null;
    if (photo.kind === 'new' && withPhoto) {
      try {
        blob = await uploadPhoto(photo.file);
      } catch {
        // Nothing has been written; the card stays open with every word.
        setFailed(true);
        setAsking(false);
        setBusy(false);
        running.current = false;
        return;
      }
    }
    try {
      await showGift(me.id, me.name, row.id, { title: value.title.trim() || item.title, day: value.day, thought: value.thought, occasion: value.withOcc ? occasion : null, photo: blob });
      form.clear();
      go(routes.gift(row.id), { replace: true });
    } finally {
      setBusy(false);
      running.current = false;
    }
  };

  if (value.step === 1) {
    return (
      <Screen title="You gave it" footer={<Button block onClick={next}>Next</Button>}>
        <div className="flex flex-col gap-6 pt-4">
          <div className="flex justify-center"><Parcel status="given" size={128} /></div>
          <h2 className="text-center font-display text-3xl font-semibold text-balance break-words text-ink">You gave it.</h2>
          <DayField label="When?" value={value.day} onChange={(day) => form.set({ day })} />
        </div>
      </Screen>
    );
  }
  if (!partner) {
    return (
      <Screen title="You gave it" footer={<Button block onClick={() => { form.clear(); go(routes.stash, { replace: true }); }}>Back to the chest</Button>}>
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
          <OtterAvatar look={me.otter} mood="happy" size={112} />
          <p className="max-w-80 font-display text-xl font-semibold text-balance text-ink">{COPY.give.solo}</p>
        </div>
      </Screen>
    );
  }
  return (
    <Screen
      title="The story behind it"
      footer={failed ? (
        <div className="flex flex-wrap gap-2">
          <Button className="flex-1" variant="secondary" loading={busy} onClick={() => void show(false)}>Show it without the photo</Button>
          <Button className="flex-1" loading={busy} onClick={() => void show()}>Try again</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button block onClick={() => setAsking(true)}>Show {name} the story</Button>
          <Button block variant="ghost" onClick={keepQuiet}>Keep it between me and the chest</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-4 pb-4">
        <h2 className="font-display text-2xl leading-tight font-semibold text-balance text-ink">Want {name} to have the story behind it?</h2>
        <GiftForm value={value} onChange={form.set} occasion={occasion} day={value.day} photo={photo} onPhoto={(p) => { setPhoto(p); setFailed(false); }} failed={failed} />
        <p className="text-center text-sm font-bold text-ink-2">{COPY.give.only}</p>
        <LinkButton className="self-center" onClick={() => form.set({ step: 1 })}>Change the day</LinkButton>
      </div>
      <Dialog
        open={asking} onClose={() => setAsking(false)} title={`Has ${name} unwrapped it?`} icon="🎁"
        actions={<><Button variant="secondary" onClick={keepQuiet}>Not yet</Button><Button loading={busy} onClick={() => void show()}>Yes, show them</Button></>}
      />
    </Screen>
  );
}
