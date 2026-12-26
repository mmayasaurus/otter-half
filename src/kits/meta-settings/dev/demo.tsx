// The Locker's pieces without a session: the row primitives feature sections are built from, and the parts of its own
// screens that need no Raft. The screens themselves live in the app at /settings and /aboard.
// http://127.0.0.1:5173/src/kits/meta-settings/dev/demo.html   ?theme=dark  ?part=rows|keys|map|recovery|data  ?text=200 (percent)
import { StrictMode, useState } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Screen, UiRoot, toast } from '@/core/ui';
import { RolledChart, TidePool } from '../data/art';
import { TOPICS } from '../privacy/levels';
import { MutualSwitchRow, SHARE_ORDER, ShareLevelPicker, listMutualSwitches } from '../index';
import { topicLine } from '../privacy/map-lines';
import { WhatTheySeeMap } from '../privacy/WhatTheySeeMap';
import { Qr } from '../recovery/Qr';
import { WordInputs } from '../recovery/WordInputs';
import { linkAddress, showLinkCode } from '../recovery/linkCode';
import {
  ActionRow, ChoiceRow, HoldButton, InfoNote, LinkRow, SegmentRow, SettingsGroup, SwitchRow, TimeRow,
} from '../sections/rows';

const query = new URLSearchParams(location.search);
document.documentElement.dataset.theme = query.get('theme') ?? 'light';
document.documentElement.style.fontSize = `${Number(query.get('text') ?? 100)}%`;
const part = query.get('part');

function Rows(): ReactElement {
  const [hints, setHints] = useState(true);
  const [size, setSize] = useState<'small' | 'large'>('small');
  const [speed, setSpeed] = useState<'calm' | 'usual' | 'brisk'>('usual');
  const [at, setAt] = useState<string | null>('18:00');
  return (
    <>
      <SettingsGroup title="A feature's section" note="A quiet note under the group.">
        <SwitchRow label="Show hints" hint="A small nudge after a while" value={hints} onChange={setHints} />
        <SwitchRow label="Unavailable here" value={false} onChange={() => {}} disabled disabledWhy="Says why it rests" />
        <SwitchRow label="A save that fails" value={false} onChange={() => { throw new Error('demo'); }} />
        <SegmentRow label="Speed" value={speed} onChange={setSpeed} options={[{ value: 'calm', label: 'Calm' }, { value: 'usual', label: 'Usual' }, { value: 'brisk', label: 'Brisk' }]} />
        <ChoiceRow label="Board" value={size} onChange={setSize} options={[{ value: 'small', label: 'Small', hint: 'Five by five' }, { value: 'large', label: 'Large', hint: 'Seven by seven' }]} />
        <TimeRow label="Remind me at" value={at} onChange={setAt} clearable />
        <LinkRow label="Somewhere else" value="Its value" link="/demo" icon="🧭" />
        <ActionRow label="Do a thing" hint="Happens at once" onPress={() => void toast('Done')} />
        <ActionRow label="A careful thing" tone="calm-danger" onPress={() => {}} />
      </SettingsGroup>
      <InfoNote>A plain note.</InfoNote>
      <InfoNote tone="calm">A calm note, for anything about data or leaving.</InfoNote>
      <div className="mt-6 grid gap-3">
        <HoldButton label="Hold to confirm" onConfirm={() => void toast('Held')} />
        <HoldButton label="Hold, carefully" tone="calm-danger" onConfirm={() => void toast('Held')} />
      </div>
    </>
  );
}

/** Nobody is signed in here, so these rest; the layout is the real one. */
function Keys(): ReactElement {
  return (
    <>
      <SettingsGroup title="Levels">{TOPICS.slice(0, 2).map((t) => <ShareLevelPicker key={t} topic={t} />)}</SettingsGroup>
      <SettingsGroup title="Two keys">
        {listMutualSwitches().map((s) => <MutualSwitchRow key={s.id} id={s.id} title={s.title} blurb={s.blurb} />)}
      </SettingsGroup>
    </>
  );
}

function Recovery(): ReactElement {
  const code = 'K7QM2XWD';
  const [words, setWords] = useState<readonly string[]>(['pebble', 'pe', '', '', '', '']);
  return (
    <div className="flex flex-col gap-4 text-center">
      <p className="nums font-display text-3xl">{showLinkCode(code)}</p>
      <Qr value={linkAddress(location.origin, code)} label="Demo code" />
      <div className="text-left"><WordInputs value={words} onChange={setWords} /></div>
    </div>
  );
}

function Data(): ReactElement {
  const [synced, setSynced] = useState(0);
  return (
    <>
      <div className="overflow-hidden rounded-card border border-line bg-surface"><TidePool synced={synced} /></div>
      <SettingsGroup><ActionRow label="Ripple" onPress={() => setSynced(synced + 1)} /></SettingsGroup>
      <div className="my-6 flex justify-center"><RolledChart /></div>
      {TOPICS.map((t) => (
        <SettingsGroup key={t} title={t}>
          {SHARE_ORDER.map((l) => <p key={l} className="px-4 py-2 text-sm"><b>{l}</b> {topicLine(t, l, 'Kit')}</p>)}
        </SettingsGroup>
      ))}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ height: '100dvh' }}>
      <Screen title="The Locker, in pieces" back={false}>
        <div className="flex flex-col gap-10">
          {(!part || part === 'rows') && <Rows />}
          {(!part || part === 'keys') && <Keys />}
          {(!part || part === 'map') && <WhatTheySeeMap />}
          {(!part || part === 'recovery') && <Recovery />}
          {(!part || part === 'data') && <Data />}
        </div>
      </Screen>
    </div>
    <UiRoot />
  </StrictMode>,
);
