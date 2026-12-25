// Tandem on the home screen: one line and one button, whichever fits this moment first.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import { nightKey, useRaftUp } from '@/kits/pet-cove-kit';
import { usePartnerOtter } from '@/kits/pet-otter-kit';
import { MODULE } from './constants';
import { BREATH_COPY } from './content/breath';
import { LANTERN_COPY } from './content/lantern';
import { HOME_COPY, RAFT_COPY } from './content/raft';
import { useEchoes } from './data/echoes';
import { useHeard, useNightRecord } from './data/prefs';
import { isLit, tonight } from './logic/lantern';

export default function Widget(): ReactNode {
  const nav = useNav();
  const raft = useRaftUp();
  const lit = isLit(tonight(useNightRecord(), nightKey(now())));
  const heard = useHeard();
  const fresh = useEchoes().theirs.find((e) => !heard.includes(e.id));
  const their = usePartnerOtter()?.name ?? '';
  const [line, label, path] = raft.inWindow && !raft.mine ? [RAFT_COPY.pitch, LANTERN_COPY.raftUp, '/raft']
    : lit ? [HOME_COPY.litBanner, HOME_COPY.backToIt, '/lantern']
    : fresh ? [HOME_COPY.echoHere(their), BREATH_COPY.breathe, `/breath/echo/${fresh.id}`]
    : [BREATH_COPY.pitch, BREATH_COPY.title, '/breath'];
  return (
    <div className="flex items-center gap-3">
      <p className="min-w-0 flex-1 text-ink-2">{line}</p>
      <Button size="sm" variant="secondary" onClick={() => nav.open(MODULE, path)}>{label}</Button>
    </div>
  );
}
