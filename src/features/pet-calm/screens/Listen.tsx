// Listen: rain on kelp or slow surf. A session runs while something is really playing, and waits when it is not.
import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { Card, IconButton, Screen } from '@/core/ui';
import { SOUNDSCAPES, SoundscapeBar, useSoundscape } from '@/kits/pet-calm-kit';
import type { SoundscapeId } from '@/kits/pet-calm-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { useQuery } from '../bridge';
import { COUNT_AFTER } from '../logic/care';
import { getEntry } from '../logic/menu';
import { RESUME, useRunClock, useRunner } from '../store';
import { FavouriteBanner } from '../ui/FavouriteBanner';
import { MoreMenu, useHandOffs } from '../ui/HandOffRows';
import { Pool } from '../ui/Pool';

const IDS = SOUNDSCAPES.map((s) => s.id);

export function Listen() {
  const query = useQuery();
  const me = useMe();
  const reduced = useReducedMotion();
  const runner = useRunner(query);
  const sound = useSoundscape();
  const { status, playing } = sound;
  const wanted = SOUNDSCAPES.find((s) => s.id === query.scape);
  const last = useRef<SoundscapeId>(wanted?.id ?? IDS[0]);
  const [rolls, setRolls] = useState(0);

  const clock = useRunClock({
    countAfterSec: COUNT_AFTER.listen,
    resumeKey: RESUME.sound,
    onFinish: (summary) => {
      const scape = last.current;
      const counted = runner.finish(
        { tool: 'listen', ref: scape, summary, extra: { scapeName: SOUNDSCAPES.find((s) => s.id === scape)?.name } },
        { variant: { scape }, stay: true },
      );
      if (counted) setRolls((n) => n + 1);
    },
  });
  const { state, elapsedSec, start, pause, resume, stop, autoPaused } = clock;

  useEffect(() => {
    if (playing) last.current = playing;
  }, [playing]);
  useEffect(() => {
    if (status === 'playing') {
      if (state === 'idle' || state === 'done') {
        runner.begin(RESUME.sound, { tool: 'listen', ref: last.current, variant: { scape: last.current } });
        start();
      } else if (state === 'paused' && !autoPaused) resume();
    } else if (status === 'starting' || status === 'blocked') {
      if (state === 'running') pause(); // a change of sound, or the phone took the audio away for a moment
    } else if (state === 'running' || state === 'paused') stop();
  }, [status, state, autoPaused, runner, start, pause, resume, stop]);

  const scape = SOUNDSCAPES.find((s) => s.id === (playing ?? last.current)) ?? SOUNDSCAPES[0];
  const handOffs = useHandOffs(getEntry('listen'), { scape: scape.id }, { scape: scape.name });
  const on = (id: SoundscapeId) => playing === id && (status === 'playing' || status === 'starting');

  return (
    <Screen title="Listen" actions={<MoreMenu handOffs={handOffs} />}>
      <div className="flex flex-col gap-4 pb-4" data-still={reduced ? 'true' : undefined} data-listening={state === 'running' ? 'true' : undefined}>
        <FavouriteBanner query={query} />
        <Pool>
          <div className="relative">
            <div key={rolls} className={rolls > 0 ? 'pcl-roll' : undefined}>
              <Otter memberId={me.id} pose="float" face="sleepy" size={148} animate />
            </div>
            {state === 'running' && elapsedSec >= COUNT_AFTER.listen && <span className="pcl-puff" aria-hidden="true" />}
          </div>
        </Pool>
        <ul className="flex flex-col gap-3">
          {SOUNDSCAPES.map((s) => (
            <li key={s.id} data-scape={s.id}>
              <Card className={wanted?.id === s.id || playing === s.id ? 'ring-2 ring-cove ring-inset' : undefined}>
                <div className="flex items-center gap-3">
                  <span className="text-3xl" aria-hidden="true">{s.icon}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg leading-tight text-ink">{s.name}</h2>
                    <p className="text-sm leading-snug text-ink-2">{s.blurb}</p>
                  </div>
                  <IconButton
                    label={on(s.id) ? `Stop listening to ${s.name}` : `Listen to ${s.name}`}
                    icon={on(s.id) ? <Square size={18} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}
                    variant="tone"
                    size="lg"
                    onClick={() => (on(s.id) ? sound.stop() : sound.play(s.id))}
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <SoundscapeBar only={IDS} defaultId={wanted?.id} />
      </div>
    </Screen>
  );
}
