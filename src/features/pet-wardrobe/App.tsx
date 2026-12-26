// The Looking Pool: routes, the frame the four tabs share, and the one check for a waiting ceremony (spec 3.1, 4.8).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookmarkPlus, Dices, PersonStanding, Ribbon, Settings, Undo2 } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, IconButton, PartnerGate, Screen, Sheet, Switch, Tabs, TabPanel, cx, toast } from '@/core/ui';
import { OtterAvatar, stageIndex, useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import type { OtterProfile, OtterStage } from '@/kits/pet-otter-kit';
import { isStage, pendingCeremony } from './about';
import { clearInvite, wearOutfit } from './actions';
import { ITEM_OF, POSES, markSeen, nameOf, useCovePresence, usePieces, usePrefs, useSeen } from './bridge';
import { Ceremony } from './Ceremony';
import { CoatFooter, CoatTab, CreatorAhead, useCoatDirty } from './CoatTab';
import { WORDS } from './content';
import { DressTab } from './DressTab';
import { draftTo, effective, isDirty, renormalise, tryOn } from './draft';
import { duoMatches } from './duo';
import { TAB_PATH, ceremonyPath, keepstonePath, namePath, slotPath } from './links';
import type { TabId } from './links';
import { LooksTab, SaveLook } from './LooksTab';
import { OtterPage } from './OtterPage';
import type { AboutFocus } from './OtterPage';
import { countPieces, isSlot } from './own';
import type { Pieces } from './own';
import { PartnerPage } from './PartnerPage';
import { PoolScene } from './PoolScene';
import { pool, usePool } from './store';
import { surpriseLook } from './surprise';
import './pool.css';

const TABS: { value: TabId; label: string }[] = [
  { value: 'dress', label: 'Dress' }, { value: 'coat', label: 'Coat' }, { value: 'looks', label: 'Looks' }, { value: 'about', label: 'About' },
];
const TAB_IDS = 'wd-tabs';
const SCENE: Record<Exclude<TabId, 'coat'>, { height: number; size: number }> = {
  dress: { height: 236, size: 200 }, looks: { height: 200, size: 160 }, about: { height: 180, size: 140 },
};

/** On a short screen the pool gives way to what is under it. */
function useShort(): boolean {
  const [short, setShort] = useState(() => window.matchMedia('(max-height: 700px)').matches);
  useEffect(() => {
    const q = window.matchMedia('(max-height: 700px)');
    const on = (): void => setShort(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return short;
}

let chimed = false;
/** The chip arrives with a sound the first time in a session, not on every visit. */
function useMatchChime(matching: boolean): void {
  useEffect(() => {
    if (!matching || chimed) return;
    chimed = true;
    sfx.play('match', { volume: 0.4 });
  }, [matching]);
}

const matchWords = (items: readonly string[], other: string): string | null =>
  items[0] ? `Matching with ${other}: ${nameOf(items[0])}${items.length > 1 ? ` +${items.length - 1}` : ''}` : null;

function Redirect({ to }: { to: string }): ReactNode {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}

function Frame({ tab, profile, partner, partnerOtter, pieces, ready, matching, glintSeed, ribbon, waiting }: {
  tab: TabId; profile: OtterProfile; partner: Member | null; partnerOtter: OtterProfile | undefined; pieces: Pieces; ready: boolean;
  matching: string | null; glintSeed: string; ribbon: boolean; waiting: OtterStage | null;
}): ReactNode {
  const nav = useNav();
  const { dress, slot: lastSlot, surprises, proud } = usePool();
  const [prefs, savePrefs] = usePrefs();
  const [saving, setSaving] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const short = useShort();
  const coatDirty = useCoatDirty(profile);
  const saved = profile.look.worn;
  const asked = nav.query.get('slot');
  const slot = isSlot(asked) ? asked : lastSlot;
  const wanted = tab === 'dress' ? nav.query.get('item') : null;
  const focus = nav.query.get('focus');

  // "Wear it now" from somewhere else: the piece is tried on, once, and the address goes back to plain.
  useEffect(() => {
    if (!wanted || !ready) return;
    const piece = Object.values(pieces).flat().find((p) => p.itemId === wanted);
    if (piece) {
      const draft = pool.get().dress;
      const on = effective(saved, draft)[piece.slot] === piece.wearableId;
      pool.set({ slot: piece.slot, dress: on ? draft : tryOn(saved, draft, piece.slot, piece.wearableId) });
      pool.say(`Trying the ${piece.name}. Not saved yet.`);
    }
    nav.go(piece ? slotPath(piece.slot) : TAB_PATH.dress, { replace: true });
  }, [wanted, ready, pieces, saved, nav]);

  const surprise = (): void => {
    const look = surpriseLook(pieces, effective(saved, dress), `${profile.memberId}:${day.today()}:${surprises}`, partnerOtter?.look.worn, ITEM_OF);
    pool.set({ dress: draftTo(saved, look), surprises: surprises + 1 });
    sfx.play('whoosh');
    toast(WORDS.surprise, { key: 'pet-wardrobe' });
    if (tab !== 'dress') nav.go(TAB_PATH.dress, { replace: true });
  };
  const onSurprise = countPieces(pieces) > 0 ? surprise : null;
  const nextPose = POSES[(POSES.indexOf(prefs.pose) + 1) % POSES.length] ?? 'sit';

  const box = tab === 'coat' ? null : short ? { height: Math.min(188, SCENE[tab].height), size: Math.min(150, SCENE[tab].size) } : SCENE[tab];
  const scene = box && (
    <PoolScene profile={profile} height={box.height} size={box.size} pose={prefs.pose} preview={dress} landCue={surprises} proudCue={proud}
      matching={matching} glintSeed={glintSeed}
      topLeft={<IconButton label="Change pose" icon={PersonStanding} variant="soft" onClick={() => savePrefs({ pose: nextPose })} />}
      topRight={onSurprise && <IconButton label="Surprise me" icon={Dices} variant="soft" onClick={onSurprise} />}
      bottomRight={<IconButton label="Save this as a look" icon={BookmarkPlus} variant="soft" onClick={() => setSaving(true)} />} />
  );
  const tabs = (
    <div className="py-2"><Tabs label="Looking Pool" tabs={TABS} value={tab} fit idPrefix={TAB_IDS} onChange={(t) => nav.go(TAB_PATH[t], { replace: true })} /></div>
  );
  const footer = tab === 'dress' && isDirty(dress) ? (
    <div className="wd-rise flex items-center gap-2">
      <IconButton label="Put it back" icon={Undo2} variant="soft" onClick={() => {
        pool.set({ dress: {} });
        pool.say('Back to what you had on.');
        sfx.play('pop');
      }} />
      <Button className="flex-1" onClick={() => void wearOutfit(effective(saved, dress), saved, pieces)}>Wear this</Button>
    </div>
  ) : tab === 'coat' && coatDirty ? <CoatFooter profile={profile} /> : undefined;

  return (
    <Screen title={profile.name} subtitle="Looking Pool" footer={footer} actions={(
      <>
        {tab === 'about' && <IconButton label="Pool settings" icon={Settings} onClick={() => setSettingsOpen(true)} />}
        {partner && (
          <button type="button" className="grid size-12 place-items-center rounded-pill" aria-label={`Visit ${partnerOtter?.name ?? partner.name}'s page${ribbon ? ', a moment to see' : ''}`} onClick={() => nav.go('/partner')}>
            <OtterAvatar memberId={partner.id} size={40} ring badge={ribbon ? <span className="grid size-5 place-items-center rounded-pill bg-together text-together-ink"><Ribbon size={13} strokeWidth={2.8} aria-hidden="true" /></span> : undefined} />
          </button>
        )}
      </>
    )}>
      <div className="pb-4">
        {profile.provisional && (
          <Card className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="m-0 text-ink">This otter is still choosing a name.</p>
            <Button size="sm" onClick={() => nav.go(namePath, { replace: true })}>Meet your otter</Button>
          </Card>
        )}
        {tab === 'about' && scene}
        <div className={cx('wd-top', tab === 'coat' && 'wd-top-free', tab === 'about' && 'wd-top-under')}>{tab !== 'about' && scene}{tabs}</div>
        <TabPanel idPrefix={TAB_IDS} value={tab}>
          {tab === 'dress' && <DressTab profile={profile} pieces={pieces} ready={ready} slot={slot} partner={partner} partnerOtter={partnerOtter} />}
          {tab === 'coat' && <CoatTab profile={profile} focusName={focus === 'name'} />}
          {tab === 'looks' && <LooksTab profile={profile} pieces={pieces} ready={ready} onSave={() => setSaving(true)} onSurprise={onSurprise} />}
          {tab === 'about' && (
            <OtterPage profile={profile} focus={(focus === 'keepstone' || focus === 'bib' ? focus : null) satisfies AboutFocus}
              onWatch={waiting ? () => nav.go(ceremonyPath(waiting)) : null} />
          )}
        </TabPanel>
      </div>
      {tab !== 'coat' && <CreatorAhead profile={profile} />}
      {saving && <SaveLook profile={profile} onClose={() => setSaving(false)} />}
      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Pool settings">
        <Switch label="Show growing-up moments when I open the pool" value={prefs.autoCeremony} onChange={(autoCeremony) => savePrefs({ autoCeremony })} />
      </Sheet>
    </Screen>
  );
}

/** The live region is always mounted, so the first thing it says is heard too. */
function Said(): ReactNode {
  const { words, said } = usePool();
  return <p role="status" aria-live="polite" className="sr-only"><span key={said}>{words}</span></p>;
}

export default function App(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const mine = useMyOtter();
  const theirs = usePartnerOtter();
  const { pieces, ready } = usePieces(me.id);
  const { seen, ready: marksReady } = useSeen(me.id);
  const [prefs] = usePrefs();
  const short = useShort();
  useCovePresence();

  useEffect(() => pool.claim(me.id), [me.id]);
  const saved = mine?.look.worn;
  useEffect(() => {
    if (!saved) return;
    const { dress } = pool.get();
    const next = renormalise(saved, dress);
    if (next !== dress) pool.set({ dress: next });
  }, [saved]);

  // ---- ceremonies ----
  const dueMine = useMemo(() => (marksReady && mine && !mine.provisional ? pendingCeremony(stageIndex(mine.stage), mine.stageAt?.[mine.stage], seen.mine, now()) : null), [marksReady, mine, seen.mine]);
  const dueTheirs = useMemo(() => (marksReady && theirs && !theirs.provisional ? pendingCeremony(stageIndex(theirs.stage), theirs.stageAt?.[theirs.stage], seen.theirs, now()) : null), [marksReady, theirs, seen.theirs]);
  const mark = (whose: 'mine' | 'theirs', idx: number): void => {
    markSeen(me.id, whose, idx).catch((error: unknown) => console.warn('[pet-wardrobe] ceremony mark not written:', error));
  };
  useEffect(() => {
    if (dueMine && !dueMine.show && dueMine.mark !== null) mark('mine', dueMine.mark);
    if (dueTheirs && !dueTheirs.show && dueTheirs.mark !== null) mark('theirs', dueTheirs.mark);
  });

  const at = nav.match('/ceremony/:stage');
  const who = nav.query.get('who') ?? me.id;
  const stage = at && isStage(at.stage ?? '') ? (at.stage as OtterStage) : null;
  const own = who === me.id;
  const star = own ? mine : who === partner?.id ? theirs : undefined;
  const reached = Boolean(stage && star && stageIndex(stage) <= stageIndex(star.stage));
  const live = Boolean(stage && (own ? dueMine : dueTheirs)?.show === stage);

  // However the ceremony is left (its buttons, Skip, or the phone's own back), a first showing counts as seen.
  const watching = useRef<{ own: boolean; stage: OtterStage; live: boolean; who: string } | null>(null);
  const inCeremony = Boolean(at);
  useEffect(() => {
    if (stage && reached) {
      const was = watching.current;
      const same = was && was.stage === stage && was.own === own;
      watching.current = { own, stage, who, live: live || Boolean(same && was.live) };
    } else if (!inCeremony && watching.current) {
      const was = watching.current;
      watching.current = null;
      if (was.live) mark(was.own ? 'mine' : 'theirs', stageIndex(was.stage));
      if (!was.own) clearInvite(was.who, was.stage);
    }
  });

  const opened = useRef(false);
  const due = dueMine?.show ?? null;
  useEffect(() => {
    if (!due || opened.current || inCeremony || !prefs.autoCeremony) return;
    opened.current = true;
    nav.go(ceremonyPath(due));
  }, [due, inCeremony, prefs.autoCeremony, nav]);
  useEffect(() => {
    if (inCeremony && own) opened.current = true;
  }, [inCeremony, own]);

  // ---- matching, from the two saved outfits, so both phones agree ----
  const matches = useMemo(() => (mine && theirs ? duoMatches(mine.look.worn, theirs.look.worn, ITEM_OF) : []), [mine, theirs]);
  useMatchChime(matches.length > 0);
  const glintSeed = [me.id, partner?.id ?? ''].sort().join('');

  if (!mine) return <Screen title="Looking Pool">{null}</Screen>;
  if (at) {
    const loading = own ? false : Boolean(partner && who === partner.id && !theirs);
    if (loading) return <Screen title="Looking Pool">{null}</Screen>;
    if (!stage || !star || !reached) return <Redirect to="/" />;
    return (
      <Ceremony key={`${who}:${stage}`} profile={star} stage={stage} mine={own} live={live} human={own ? me.name : partner?.name ?? ''} partner={partner}
        onDone={(next) => {
          if (next === 'keepstone') nav.go(keepstonePath, { replace: true });
          else nav.back();
        }} />
    );
  }
  if (nav.path === '/partner') {
    return partner && theirs ? (
      <PartnerPage me={me.id} partner={partner} profile={theirs} ceremony={dueTheirs?.show ?? null} matching={matchWords(matches.map((m) => m.itemB), mine.name)} glintSeed={glintSeed}
        height={short ? 188 : 236} size={short ? 150 : 200}
        onWatch={(s) => nav.go(ceremonyPath(s, partner.id))}
        onDismiss={(s) => {
          mark('theirs', stageIndex(s));
          clearInvite(partner.id, s);
        }} />
    ) : <Screen title="Your partner's otter"><PartnerGate>{null}</PartnerGate></Screen>;
  }
  const tab = (Object.keys(TAB_PATH) as TabId[]).find((t) => TAB_PATH[t] === nav.path);
  if (!tab) return <Redirect to="/" />;
  return (
    <>
      <Frame tab={tab} profile={mine} partner={partner} partnerOtter={partner ? theirs : undefined} pieces={pieces} ready={ready}
        matching={partner ? matchWords(matches.map((m) => m.itemA), theirs?.name ?? partner.name) : null} glintSeed={glintSeed}
        ribbon={Boolean(dueTheirs?.show)} waiting={prefs.autoCeremony ? null : due} />
      <Said />
    </>
  );
}
