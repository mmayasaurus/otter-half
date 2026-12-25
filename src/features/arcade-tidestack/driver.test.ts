import { describe, expect, it } from 'vitest';
import { simDriver } from './driver';
import { createEcho, createRecorder, replayEcho } from './record';
import { emptyPicture } from './render/well';
import { IN, SPRINT_STEPS } from './rules';
import { createSim, hashState } from './sim';

describe('simulation driver', () => {
  it('records a sprint that replays to the same state, and races it as an echo', () => {
    const sim = createSim({ mode: 'sprint', seed: 77, comfort: 'rolling' });
    const recorder = createRecorder(77, 'rolling');
    const d = simDriver(sim, { recorder });
    for (let i = 0; i < SPRINT_STEPS && sim.phase !== 'over'; i++) {
      const code = [IN.LEFT, IN.CW, IN.RIGHT, IN.DROP, IN.RIGHT, IN.RIGHT, IN.DROP, IN.POCKET][Math.floor(i / 11) % 8];
      d.tick(i % 11 === 5 ? [code] : []);
    }
    expect(sim.phase).toBe('over');
    const ghost = recorder.finish(sim.score)!;
    const again = replayEcho(ghost);
    expect(again && hashState(again)).toBe(hashState(sim));

    const racer = createSim({ mode: 'sprint', seed: 77, comfort: 'rolling' });
    const echo = createEcho(ghost)!;
    const race = simDriver(racer, { echo, echoLook: { label: 'ECHO', color: '#123456', format: String } });
    const pic = emptyPicture();
    for (let i = 0; i < 600; i++) race.tick([]);
    race.fill(pic);
    expect(pic.echo).toMatchObject({ label: 'ECHO', color: '#123456', score: String(echo.sim.score) });
    expect(echo.sim.step).toBe(racer.step);
  });
});
