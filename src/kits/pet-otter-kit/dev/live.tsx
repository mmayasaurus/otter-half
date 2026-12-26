// A signed-in bench for the two-phone scenario: both real otters, both profiles as text, the creator, and the
// kit's public API on `window.otterKit` so the scenario can call it the way a feature would.
import { StrictMode, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { sfx } from '@/core/fx';
import { PREF, setPref } from '@/core/prefs';
import { useActivity } from '@/core/services';
import { db, useCollection, useSession } from '@/core/sdk';
import { Button } from '@/core/ui';
import * as kit from '../index';

declare global {
  interface Window { otterKit?: typeof kit & { db: typeof db; sfx: typeof sfx; setSound: (on: boolean) => void; setStill: (on: boolean) => void; feed: string[]; session: ReturnType<typeof useSession> } }
}

function Probe({ who, otter }: { who: string; otter: kit.OtterProfile | undefined }): ReactNode {
  return <pre data-testid={who} className="overflow-hidden whitespace-pre-wrap text-xs text-ink-2">{otter ? JSON.stringify(otter) : 'none'}</pre>;
}

/** What the app's shell does with the reduced-motion switch. */
function setStill(on: boolean): void {
  setPref(PREF.reducedMotion, on);
  document.documentElement.dataset.reducedMotion = String(on);
}

function Bench(): ReactNode {
  const session = useSession();
  const { me, partner, space } = session;
  const mine = kit.useMyOtter();
  const theirs = kit.usePartnerOtter();
  const title = kit.useDuoTitle();
  const { items } = useActivity(20);
  const nudges = useCollection('pet-otter-kit.nudges').docs.length;
  const [draft, setDraft] = useState<kit.OtterDraft | null>(null);
  window.otterKit = { ...kit, db, sfx, setSound: (on) => setPref(PREF.sound, on), setStill, feed: items.map((i) => i.text), session };
  if (!me) return <p>Signed out</p>;
  const value = draft ?? kit.defaultDraft(me.id);
  const check = kit.validateDraft(value);
  return (
    <main className="h-dvh overflow-y-auto overflow-x-hidden bg-bg p-3 text-ink">
      <div className="grid gap-4">
        <kit.FloatBackdrop timeOfDay="dusk" kelp={0.6}><kit.OtterPair scene="float" size={330} onTap={(id) => { document.title = `tapped ${id}`; }} /></kit.FloatBackdrop>
        <div className="flex items-center gap-3">
          {space?.members.map((m) => <kit.OtterAvatar key={m.id} memberId={m.id} size={56} ring />)}
          <p data-testid="title" className="font-bold">{title?.title ?? 'No title yet'}</p>
          <p data-testid="nudges">{nudges}</p>
        </div>
        <kit.OtterPair scene="kelp-solo" size={300} />
        <div data-testid="mine-art"><kit.Otter memberId={me.id} size={96} /></div>
        {partner && <div data-testid="theirs-art"><kit.Otter memberId={partner.id} size={96} /></div>}
        <kit.OtterCreator value={value} onChange={setDraft} />
        <Button disabled={!check.ok} onClick={() => { if (check.ok) void kit.createOtter(value); }}>Meet your otter</Button>
        <Probe who="mine" otter={mine} />
        <Probe who="theirs" otter={theirs} />
      </div>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><Bench /></StrictMode>);
