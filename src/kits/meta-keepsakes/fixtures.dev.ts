// Development only, loaded with ?fixtures=1: one easy Keystone and a handle for scripts (spec 11.1).
import { bumpStat, defineKeystones, keepsakes, logbook } from './instance';

export function installFixtures(): void {
  defineKeystones([{
    id: 'meta-keepsakes.dev-skipping-stones', moduleId: 'meta-keepsakes', title: 'Skipping Stones', icon: '🪨',
    blurb: 'Stones the two of you have skipped across flat water.', scope: 'raft',
    source: { stat: 'meta-keepsakes.dev-skips' }, tiers: [1, 2, 3], pace: 1, unit: ['skip', 'skips'], link: '/logbook',
  }]);
  (window as unknown as Record<string, unknown>)['__otterKeepsakes'] = {
    bumpStat, collect: keepsakes.collect, saveCard: keepsakes.saveCard, pinCard: keepsakes.pinCard, world: () => logbook.core.world(),
  };
}
