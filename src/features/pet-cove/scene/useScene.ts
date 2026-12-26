// Gathers what the scene needs from the kits and hands it to the pure model.
import { useMemo } from 'react';
import { useReducedMotion } from '@/core/fx';
import { formatTime } from '@/core/ui';
import { usePearlHalf, useRaftUp, useSky, useTides, useWhereabouts } from '@/kits/pet-cove-kit';
import type { RaftUpView, Whereabouts } from '@/kits/pet-cove-kit';
import { backdropTide, coveClock, timeOfDayForHour } from '@/kits/pet-world-kit';
import { pickCaption } from '../content';
import { NIGHT_END_HOUR } from '../night';
import { useCove } from '../state';
import { kelpHeight, sceneModel, weatherFor } from './sceneModel';
import type { SceneModel } from './sceneModel';
import type { Backdrop } from './Scene';

export interface LiveScene {
  model: SceneModel;
  backdrop: Backdrop;
  flavour: string;
  sky: Record<string, ReturnType<typeof useSky>>;
  mine: Whereabouts;
  theirs: Whereabouts;
  raft: RaftUpView;
}

const HOME: Whereabouts = { state: 'home' };

export function useScene(own: { pocketCount?: number; waving?: boolean; surfacing?: boolean } = {}): LiveScene {
  const { me, partner, space, myName, partnerName, trip, clock, settings, cheering } = useCove();
  const reducedMotion = useReducedMotion();
  const mine = useWhereabouts(me.id);
  const theirs = useWhereabouts(partner?.id ?? '');
  const mySky = useSky(me.id);
  const theirSky = useSky(partner?.id ?? '');
  const raft = useRaftUp();
  const { together } = useTides();
  const { waiting } = usePearlHalf();
  const { pocketCount = 0, waving = false, surfacing = false } = own;

  // Once I have held a paw, the water goes to its night colours, however light the evening still is.
  const turnedIn = raft.mine && mine.state === 'asleep' && (clock.hour >= 16 || clock.hour < NIGHT_END_HOUR);
  const backdrop = useMemo<Backdrop>(() => {
    const world = coveClock(clock.shown, settings.hemisphere);
    const timeOfDay = turnedIn ? 'night' : timeOfDayForHour(clock.hour);
    return {
      timeOfDay,
      tide: backdropTide(world.tide.level),
      weather: weatherFor(clock.day, space.id, world.season, timeOfDay, world.moon.name, settings.seasonsOn),
      kelp: kelpHeight(together),
    };
  }, [clock, settings.hemisphere, settings.seasonsOn, space.id, together, turnedIn]);

  const model = useMemo(() => sceneModel({
    me: { id: me.id, name: myName, where: mine },
    partner: partner ? { id: partner.id, name: partnerName, where: partner ? theirs : HOME } : null,
    nowMs: clock.at, hour: clock.hour, ...backdrop,
    dawnFirstHour: clock.hour === 5,
    raftState: raft.state,
    pocketCount, pearlWaiting: waiting,
    // The First Paddle is news at any hour. A real voyage lets a sleeping otter sleep: it is told in the morning.
    myReturnWaiting: trip === 'first-back' || (trip === 'back' && mine.state !== 'asleep'),
    reducedMotion, cheering, waving, surfacing,
    clock: formatTime,
  }), [me.id, myName, mine, partner, partnerName, theirs, clock, backdrop, raft.state, pocketCount, waiting, trip, reducedMotion, cheering, waving, surfacing]);

  const flavour = pickCaption(backdrop, clock.day, clock.hour);
  const sky = useMemo(() => ({ [me.id]: mySky, ...(partner ? { [partner.id]: theirSky } : {}) }), [me.id, mySky, partner, theirSky]);
  return { model, backdrop, flavour, sky, mine, theirs, raft };
}
