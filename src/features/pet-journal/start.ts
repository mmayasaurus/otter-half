// A set of mine that is due opens on my next visit to the app, whichever screen that visit begins on (spec 4.5).
import { now } from '@/core/sdk';
import { settings } from '@/core/services';
import { settleRounds } from './settle';

const KEY = 'pet-journal.paidRound';
/** The marker may not be read yet this early. Then a round may be looked at once more, which its fixed key makes harmless. */
export const openDueSets = (): Promise<void> =>
  settleRounds({ now: now(), paidRound: settings.getMine(KEY, ''), setPaidRound: (round) => settings.setMine(KEY, round) });
