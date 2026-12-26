// Connects the ports to the neighbours. Imported by the runtime only, so that asking the Almanac for a season does
// not load the reward, notice and Logbook kits.
import { localDay, shouldHoldAppNotice } from '@/core/days';
import { feed } from '@/core/feed';
import { bumpStat, keepsakes } from '@/core/keepsakes';
import { notify } from '@/core/notify';
import { rewards } from '@/core/rewards';
import { wirePorts } from './ports';
import { t } from './strings';

const MODULE = 'meta-seasons';
const NOTICE_TITLE_MAX = 60;

wirePorts({
  localDay,
  grant: (req) => rewards.grant({ ...req, moduleId: MODULE }),
  preview: (key) => rewards.preview(key),
  notify: (n) => notify.send({ ...n, title: n.title.slice(0, NOTICE_TITLE_MAX) }),
  hold: shouldHoldAppNotice,
  resolve: (tag, whose = 'me') => notify.resolve(tag, { for: whose }),
  async post(p) {
    await feed.post(p);
  },
  bump: (stat, by) => bumpStat(stat, by, { for: 'raft' }),
  saveCard: ({ line, data, ...card }) =>
    keepsakes.saveCard({
      ...card, data, day: String(data.day), lines: [line, ...(data.headline ? [t('card.finished', { item: String(data.headline) })] : [])],
      art: String(data.icon), moduleId: MODULE, by: 'raft', link: `/almanac/paths/${card.id}`,
    }),
});
