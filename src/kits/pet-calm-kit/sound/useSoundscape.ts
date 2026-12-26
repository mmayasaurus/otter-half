// React face of the sound engine. Every caller sees the same state; mounting the hook keeps the engine alive.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { SoundscapeHandle } from '../types';
import * as engine from './engine';

export function useSoundscape(): SoundscapeHandle {
  const state = useSyncExternalStore(engine.subscribe, engine.getState, engine.getState);
  useEffect(() => engine.retain(), []);
  return useMemo<SoundscapeHandle>(
    () => ({
      status: state.status,
      playing: state.playing,
      volume: state.volume,
      stopAfterSec: state.stopAfterSec,
      stopAt: state.stopAt,
      remainingSec: state.remainingSec,
      layers: state.layers,
      play: engine.play,
      setVolume: engine.setVolume,
      setLayer: engine.setLayer,
      setStopAfter: engine.setStopAfter,
      stop: engine.stop,
    }),
    [state],
  );
}
