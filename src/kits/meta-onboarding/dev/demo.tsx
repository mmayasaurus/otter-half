// Launch Day without a server: every screen, both phones, both themes.
// Dev only: http://127.0.0.1:5173/src/kits/meta-onboarding/dev/demo.html?s=<scene>&theme=dark&bare=1
import { useEffect, useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { FlaskConical } from 'lucide-react';
import { Chip, IconButton, Sheet, UiRoot } from '@/core/ui';
import { otterSlots } from '../live/otter';
import { EnvProvider } from '../ports';
import { registerOnboardingSlots } from '../slots';
import { onDemoPaw } from '../testing/parts';
import { App } from './App';
import { DEEDS, SCENES, isScene, stage, type SceneId, type Stage } from './scenes';

const query = new URLSearchParams(window.location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const bare = query.has('bare');
// The real otters, as in the app; ?otters=plain shows the three ready-made ones used without the pet kit.
if (query.get('otters') !== 'plain') registerOnboardingSlots(otterSlots);

function Demo(): ReactElement | null {
  const [id, setId] = useState<SceneId>(() => { const s = query.get('s') ?? ''; return isScene(s) ? s : 'hello'; });
  const [round, setRound] = useState(0);
  const [now, setNow] = useState<{ key: string; s: Stage } | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    void stage(id).then((s) => {
      if (!alive) return;
      onDemoPaw(() => s.server.holdPaw(s[s.shown].raft()?.id ?? '', s[s.shown].me() ?? ''));
      setNow({ key: `${id}.${round}`, s });
    });
    return () => { alive = false; };
  }, [id, round]);
  if (!now) return null;
  const { s } = now;
  const swap = () => setNow({ key: `${now.key}.${s.shown}`, s: { ...s, shown: s.shown === 'wren' ? 'juno' : 'wren' } });
  const groups = [...new Set(Object.values(SCENES).map((x) => x.group))];
  return (
    <div className="mx-auto h-full max-w-[430px] overflow-hidden" data-scene={id}>
      <EnvProvider key={now.key} value={s[s.shown].env}><App /></EnvProvider>
      {!bare && (
        <>
          <div className="fixed right-2 top-2 z-[var(--oh-z-float)] rounded-pill bg-select"><IconButton icon={FlaskConical} label="Demo scenes" onClick={() => setOpen(true)} /></div>
          <Sheet open={open} onClose={() => setOpen(false)} title="Demo scenes" size="full">
            <div className="flex flex-col gap-5 pb-8">
              <div>
                <p className="mb-2 font-bold text-ink">You are {s.shown === 'wren' ? 'Wren' : 'Juno'}</p>
                <div className="flex flex-wrap gap-2">
                  <Chip onClick={swap}>Swap phones</Chip>
                  {DEEDS.map((d) => <Chip key={d.label} onClick={() => { void d.run(s); setOpen(false); }}>{d.label}</Chip>)}
                </div>
              </div>
              {groups.map((g) => (
                <div key={g}>
                  <p className="mb-2 font-bold text-ink">{g}</p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(SCENES) as SceneId[]).filter((k) => SCENES[k].group === g).map((k) => (
                      <Chip key={k} selected={k === id} onClick={() => { setId(k); setRound((n) => n + 1); setOpen(false); }}>{SCENES[k].title}</Chip>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Sheet>
        </>
      )}
    </div>
  );
}

// A hot reload runs this file again: keep the one root instead of drawing a second page under the first.
const holder = document.getElementById('root') as HTMLElement & { oh?: Root };
holder.oh ??= createRoot(holder);
holder.oh.render(<><Demo /><UiRoot /></>);
