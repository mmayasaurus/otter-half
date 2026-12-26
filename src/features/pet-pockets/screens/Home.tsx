// Pockets home: what is waiting for me, the water between us, the ten calls (spec 3.1). It also stays mounted
// behind the opening of a parcel, so the scene is still there when the sheet closes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Archive, Settings as SettingsIcon } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { newId, now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, Card, Chip, IconButton, ListRow, PartnerGate, Screen, Sheet } from '@/core/ui';
import { useCoveSettings, useSheltering, useWarmth } from '@/kits/pet-cove-kit';
import { GiftSheet, usePocket, useRainyDayRelease } from '@/kits/pet-goods-kit';
import { usePartnerOtter } from '@/kits/pet-otter-kit';
import { useSendChirp } from '../act/chirp';
import { tidyUp } from '../act/keep';
import { S } from '../content/strings';
import { usePockets } from '../context';
import { FEATURE, mergeMe, useChirps, useMeDoc, useMeanings, useNowUntil, useOpened, useParcels, usePrefsOf } from '../data';
import { answerTo, canChirp, isQuiet, labelFor } from '../logic/chirps';
import { buildTray } from '../logic/parcels';
import type { OtterCall } from '../types';
import { ChooseSheet } from '../ui/ChooseSheet';
import { Palette } from '../ui/Palette';
import { Scene } from '../ui/Scene';
import type { Performance } from '../ui/Scene';
import { Tray } from '../ui/Tray';
import { useReel } from '../ui/useReel';
import { Opening } from './Open';

const SENT_MS = 2_000;
const RAINY_PREF = 'pet-pockets.rainy-shown';
const COME_IN = { chirp: 'chirp', pocket: 'pocket', jar: 'jar' } as const;

export function Home({ openKey }: { openKey: string | null }): ReactNode {
  const nav = useNav();
  const { query } = nav;
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const theirOtter = usePartnerOtter();
  const reduced = useReducedMotion();
  const [cove] = useCoveSettings();
  const meanings = useMeanings();
  const mine = useMeDoc();
  const chirps = useChirps();
  const { tuck, endTuck, afterSend } = usePockets();
  const [sheet, setSheet] = useState<'choose' | 'gift' | 'gate' | null>(null);
  const [pulse, setPulse] = useState(false);

  // ---- arriving with ?to=
  const to = query.get('to');
  useEffect(() => {
    if (to === null) return;
    if (to === COME_IN.jar) { nav.go('/jar', { replace: true }); return; }
    if (to === COME_IN.chirp) setPulse(true);
    if (to === COME_IN.pocket) setSheet('choose');
    nav.go('/', { replace: true });
  }, [to, nav]);
  useEffect(() => {
    tidyUp().catch((e: unknown) => console.warn('pet-pockets: tidying', e));
  }, []);

  // ---- the tray
  const gifts = usePocket();
  const parcels = useParcels();
  const opened = useOpened();
  const tray = useMemo(() => buildTray(gifts, parcels, opened, me.id, now()), [gifts, parcels, opened, me.id]);
  const openEntry = useCallback((key: string) => nav.go(`/open/${key}`), [nav]);

  // ---- a rainy-day parcel, once
  const rainyDay = useWarmth().gentleDay;
  const sheltering = useSheltering()?.on ?? false;
  const released = useRainyDayRelease(rainyDay || sheltering);
  const releasedId = released && released.state !== 'opened' ? released.id : null;
  useEffect(() => {
    if (!releasedId || openKey || getPref(RAINY_PREF, '') === releasedId) return;
    setPref(RAINY_PREF, releasedId);
    nav.go(`/open/g.${releasedId}`);
  }, [releasedId, openKey, nav]);

  // ---- calls
  const prefs = usePrefsOf(me.id);
  const time = useNowUntil(typeof prefs?.quietUntil === 'number' && prefs.quietUntil < Number.MAX_SAFE_INTEGER ? prefs.quietUntil : null);
  const reel = useReel({ meId: me.id, partnerId: partner?.id ?? null, quiet: isQuiet(prefs?.quietUntil, time), paused: openKey !== null || sheet !== null });
  const send = useSendChirp();
  const [mineNow, setMineNow] = useState<(Performance & { answering: boolean }) | null>(null);
  const [away, setAway] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [rings, setRings] = useState(0);
  const myAts = useMemo(() => chirps.filter((c) => c.data.from === me.id).map((c) => c.data.at), [chirps, me.id]);
  const breath = canChirp(myAts, now());
  const [, breathe] = useState(0);
  useEffect(() => {
    if (breath.ok) return;
    const t = setTimeout(() => breathe((n) => n + 1), breath.waitMs + 20);
    return () => clearTimeout(t);
  }, [breath.ok, breath.waitMs]);
  useEffect(() => {
    if (!sentAt) return;
    const t = setTimeout(() => setSentAt(0), SENT_MS);
    return () => clearTimeout(t);
  }, [sentAt]);
  useEffect(() => {
    if (!reel.cheering) return;
    setRings((n) => n + 1);
    sfx.play('splash', { volume: 0.4 });
  }, [reel.cheering]);

  const call = (id: OtterCall): void => {
    if (mineNow || (partner && !breath.ok)) return;
    const key = newId();
    haptics.light();
    if (!partner) { setMineNow({ key, call: id, answering: false }); return; }
    const re = answerTo(reel.heardLive(), now());
    if (!send(id, re)) return;
    setMineNow({ key, call: id, answering: re !== undefined });
    setAway(key);
    setSentAt(now());
  };
  const myCallDone = (): void => {
    if (mineNow?.answering) reel.cheer();
    setMineNow(null);
  };

  const caption = !partner ? S.palette.practice : sentAt ? (online ? S.palette.sent : `${S.palette.sent} ${S.offlineLine}`) : !breath.ok ? S.palette.resting : S.palette.idle;
  const shownCaptions = reduced ? reel.captions : reel.captions.slice(-1);
  const captions = shownCaptions.length > 0 && shownCaptions.map((c) => (
    <span key={c.id} data-testid="caption" className="pk-caption max-w-full rounded-card bg-surface px-3 py-1.5 text-base font-bold text-ink shadow-pop [overflow-wrap:anywhere]">
      {S.palette.caption(theirOtter?.name ?? S.anOtter, labelFor(c.call, meanings))}
    </span>
  ));
  const intro = partner && tray.length === 0 && !mine.loading && !mine.data?.seenIntro;

  return (
    <Screen title={S.title}
      actions={<>
        <IconButton label={S.home.kept} icon={Archive} onClick={() => nav.go('/kept')} />
        <IconButton label={S.home.settings} icon={SettingsIcon} onClick={() => nav.go('/settings')} />
      </>}
      footer={<Button block size="lg" onClick={() => setSheet(partner ? 'choose' : 'gate')}>{S.home.slip}</Button>}>
      <div className="flex flex-col gap-4">
        <Scene me={me} partner={partner} mine={mineNow} silent={cove.quietCalls} cheering={reel.cheering} ringKey={rings} awayKey={away}
          theirs={reel.playing && { key: reel.playing.id, call: reel.playing.call }} captions={captions} tray={tray} tuck={tuck}
          onMineDone={myCallDone} onTheirsDone={reel.onPlayed} onTuckDone={endTuck} onOpenPocket={() => { if (tray[0]) openEntry(tray[0].key); }} />
        <Tray entries={tray} partnerName={partner?.name ?? S.aPartner} onOpen={openEntry} />
        {intro && (
          <Card variant="outline" onClick={() => { mergeMe(me.id, { seenIntro: true }).catch((e: unknown) => console.warn('pet-pockets: intro', e)); }}>
            <p className="text-ink">{S.home.intro(partner.name)}</p>
            <p className="mt-1 font-bold text-tone">{S.home.introDismiss}</p>
          </Card>
        )}
        {reel.waiting && <div><Chip icon="🌊" onClick={reel.playWaiting}>{S.home.waiting}</Chip></div>}
        <Palette partnerName={partner?.name ?? null} meanings={meanings} disabled={mineNow !== null || (partner !== null && !breath.ok)} caption={caption} pulse={pulse}
          onCall={call} onMeanings={(id) => nav.go(id ? `/meanings?call=${id}` : '/meanings')} />
        <Card padded={false}>
          <ListRow leading="🫙" title={S.home.jarRow} subtitle={S.home.jarSub} onClick={() => nav.go('/jar')} />
        </Card>
      </div>
      <ChooseSheet open={sheet === 'choose' && partner !== null} onClose={() => setSheet(null)}
        onThing={() => setSheet('gift')} onPaper={(kind) => { setSheet(null); nav.go(`/slip?kind=${kind}`); }} />
      <Sheet open={sheet === 'gate' || (sheet === 'choose' && partner === null)} onClose={() => setSheet(null)} label={S.home.slip}>
        <PartnerGate body={S.slip.gate}>{() => <Button block onClick={() => setSheet('choose')}>{S.home.slip}</Button>}</PartnerGate>
      </Sheet>
      <GiftSheet open={sheet === 'gift'} onClose={() => setSheet(null)} ctx={{ feature: FEATURE, link: link(FEATURE, '/') }} onSent={() => afterSend('gift')} />
      {openKey !== null && <Opening key={openKey} openKey={openKey} />}
    </Screen>
  );
}
