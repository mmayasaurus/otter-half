// /new/:deckKey — pick a length and light the lantern (spec section 3.2). Nothing else is required.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { day } from '@/core/services';
import { Button, ChipGroup, EmptyState, Screen, Section } from '@/core/ui';
import { DealNotice, DepthBadge, DepthDial, DivePact, listPacks, packAvailability, slotOf, useDepthDial, useDivePact } from '@/kits/us-prompt-kit';
import type { Depth } from '@/kits/us-prompt-kit';
import { COPY, MIXES, fill } from './copy';
import { Gone } from './SessionScreen';
import { nameFor } from './parts/FlameRow';
import { LanternScene } from './parts/Lantern';
import type { LanternMoment } from './parts/Lantern';
import { ConsentSheets } from './parts/sheets';
import type { Opened } from './parts/sheets';
import {
  CARD_COUNT, DEEP_END, DIVE_MINUTES, FEATURE, MIN_PLAYABLE, SURPRISE, deckMaxOf, deepEndOpen, diveOffered, isKnownDeck, lengthsFor, mintN,
  nextFirstUp, previewDepth, resolvePacks, settingFor, startMinutes,
} from './session';
import type { DeckKey, Minutes } from './session';
import { startSession, usePrefs, useSessions } from './store';
import { useCards } from './useCards';
import { capital, useCouple } from './useCouple';

const CATCH_MS = 420;

/** Title, emoji and blurb of a deck, whether it is the kit's or a mix of ours. */
export function deckFace(key: DeckKey): { title: string; emoji: string; blurb: string; depths?: [Depth, Depth] } | null {
  if (key === SURPRISE) return MIXES.surprise;
  if (key === DEEP_END) return MIXES[DEEP_END];
  return listPacks('deck').find((p) => p.id === key) ?? null;
}

export function Setup({ deckKey, apart }: { deckKey: string; apart: boolean }): ReactElement {
  const face = deckFace(deckKey);
  if (!face || !isKnownDeck(deckKey, listPacks('deck').map((p) => p.id))) return <Gone title={COPY.unknownDeck} body="It may have a new name. Everything there is sits on the shelf." />;
  return <SetupFor deckKey={deckKey} apart={apart} face={face} />;
}

function SetupFor({ deckKey, apart, face }: { deckKey: DeckKey; apart: boolean; face: NonNullable<ReturnType<typeof deckFace>> }): ReactElement {
  const nav = useNav();
  const couple = useCouple();
  const { me, partner } = couple;
  const still = useReducedMotion();
  const { sessions } = useSessions();
  const [prefs, setPrefs] = usePrefs();
  const [picked, setPicked] = useState<Minutes | null>(null);
  const [opened, setOpened] = useState<Opened>(null);
  const [moment, setMoment] = useState<LanternMoment | null>(null);
  // Minted once per visit: an agreed Dive belongs to exactly this evening.
  const [{ today, n }] = useState(() => ({ today: day.today(), n: mintN() }));
  const slot = slotOf({ scope: FEATURE, day: today, n });
  const pact = useDivePact(slot, 'one-phone');
  const { effective } = useDepthDial();

  const all = listPacks('deck');
  const setting = settingFor(deckKey, apart);
  const packs = useMemo(() => resolvePacks(deckKey, listPacks('deck').map((p) => p.id), setting), [deckKey, setting]);
  const minutes = picked ?? startMinutes(deckKey, prefs.minutes);
  const deckMax = deckMaxOf(packs, all);
  const dive = pact.agreed && minutes >= DIVE_MINUTES;
  const depth = previewDepth(effective, minutes, dive, deckMax);

  const { ready, missing } = useCards(packs);
  const playable = all.filter((p) => packs.includes(p.id)).reduce((sum, p) => sum + packAvailability(p).playable, 0);
  const closed = deckKey === DEEP_END && !deepEndOpen(effective, dive);
  // The count knows the everyday dial only: an agreed Dive opens more than it says, and the deal has the last word.
  const low = ready && !closed && !dive && playable < MIN_PLAYABLE;

  const choose = (m: Minutes): void => {
    setPicked(m);
    if (m < DIVE_MINUTES && pact.agreed) pact.clear();
  };
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  const light = (): void => {
    if (moment) return;
    const sid = startSession({
      day: today, n, me: me.id, partner: partner?.id ?? null, sessions, deck: { key: deckKey, title: face.title, emoji: face.emoji }, packs, minutes, dive, setting,
    });
    if (prefs.minutes !== minutes) setPrefs({ minutes });
    setMoment('catch');
    sfx.tone(520, 0.12);
    sfx.tone(660, 0.18, { delay: 0.12 });
    haptics.light();
    leaving.current = setTimeout(() => nav.go(`/session/${sid}`, { replace: true }), still ? 0 : CATCH_MS);
  };
  const first = nextFirstUp(sessions, me.id, partner?.id ?? null);

  return (
    <Screen
      title={<span><span aria-hidden="true">{face.emoji} </span>{face.title}</span>}
      footer={(
        <div className="flex flex-col gap-1">
          <Button size="lg" block loading={!ready && !missing} disabled={low || closed || missing || moment !== null} onClick={light}>Light the lantern</Button>
          <Button variant="ghost" block onClick={() => nav.go(`/one/${deckKey}`)}>Just one card from here</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-3 text-center">
        <LanternScene me={me} partner={partner} lit={moment !== null} {...(moment ? { moment } : {})} mood={moment ? 'excited' : 'happy'} />
        <p className="mx-auto max-w-sm text-base text-ink-2 text-pretty">{face.blurb}</p>
        {face.depths && (
          <p className="flex flex-wrap items-center justify-center gap-2 text-sm text-ink-2">
            <DepthBadge depth={face.depths[0]} size="sm" />
            {face.depths[1] !== face.depths[0] && <>to <DepthBadge depth={face.depths[1]} size="sm" /></>}
          </p>
        )}
      </div>
      {missing && <div className="mt-6"><DealNotice deal={{ status: 'loading', offline: true }} /></div>}
      {low && (
        <div className="mt-6">
          <EmptyState compact title={COPY.setupLow} action={(
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setOpened('topics')}>Open topics</Button>
              {deckKey !== SURPRISE && <Button variant="secondary" onClick={() => nav.go('/new/surprise', { replace: true })}>Try Surprise us</Button>}
            </div>
          )} />
        </div>
      )}
      <Section title="How long?">
        <ChipGroup label="How long?" hideLabel value={minutes} onChange={(m) => choose(m)}
          options={lengthsFor(deckKey).map((m) => ({ value: m, label: `${m} min · ${CARD_COUNT[m]} cards` }))} />
      </Section>
      <Section title="Tonight's depth">
        <p className="flex flex-wrap items-center gap-2 text-base text-ink-2" role="status"><DepthBadge depth={depth} />{COPY.arc}</p>
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-base text-ink-2">Our depth dial</span><DepthDial compact /></div>
        {closed && <p className="text-base text-ink-2">{COPY.deepClosed}</p>}
        {partner && diveOffered(minutes, deckMax) && <DivePact slot={slot} mode="one-phone" minutes={minutes} />}
      </Section>
      <p className="mt-6 text-center text-base text-ink-2">{capital(fill(COPY.holdsFirst, { name: nameFor(first, couple) }))}</p>
      <ConsentSheets open={opened} onClose={() => setOpened(null)} />
    </Screen>
  );
}
