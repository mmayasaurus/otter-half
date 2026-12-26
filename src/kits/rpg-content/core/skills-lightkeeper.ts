import { fx } from '../define';
import { skillsOf } from './_skill';

const { hit, steady, cover, mark, cash, status, focus, tether, untie } = fx;

export const lightkeeperSkills = skillsOf('lightkeeper', [
  ['lk-shine-a-light', 'Shine a Light', 1, 1, 'steady', 'foe', 'beam', 'Most things are smaller once you can see all of them.', [hit(90), mark('lit')]],
  ['lk-dazzle', 'Dazzle', 1, 1, 'swift', 'foe', 'dazzle', 'A quick flash, then an apology.', [hit(60), mark('dizzy')]],
  ['lk-dry-spell', 'Dry Spell', 1, 1, 'steady', 'foe', 'beam', 'A steady lamp and a little patience will dry anything.', [cash('soaked'), cash('snagged'), hit(100)]],
  ['lk-steadying-song', 'Steadying Song', 3, 2, 'steady', 'party', 'song', 'Two verses, no chorus, exactly long enough.', [steady(110), tether(1)]],
  ['lk-unhook', 'Unhook', 5, 2, 'steady', 'foe', 'tug', 'Hold the lamp there. No, there. Got it.', [cash('snagged', [untie(1)]), cash('soaked', [untie(1)]), hit(170)]],
  ['lk-lighthouse-sweep', 'Lighthouse Sweep', 7, 2, 'slow', 'allFoes', 'beam', 'Once round, unhurried. Nothing is left out.', [hit(100), mark('lit')]],
  ['lk-keep-the-lamp', 'Keep the Lamp', 9, 1, 'swift', 'partner', 'soothe', 'Somebody left a light on for you. That is the whole move.', [cover(80, 2), status('heartened', 2)]],
  ['lk-first-light', 'First Light', 11, 3, 'steady', 'allFoes', 'sunbreak', 'The part of the morning when it all looks manageable.', [cash('soaked', [tether(1)]), cash('snagged', [tether(1)]), hit(150)]],
  ['lk-call-and-response', 'Call and Response', 10, 1, 'swift', 'partner', 'song', 'You sing half of it. The other half knows what to do.', [focus(2)], 'choirmaster'],
  ['lk-full-chorus', 'Full Chorus', 20, 3, 'swift', 'party', 'song', 'Everyone knows this one. Even the gulls come in on time.', [steady(170), tether(2)], 'choirmaster'],
  ['lk-signal-flare', 'Signal Flare', 10, 2, 'swift', 'allFoes', 'flare', 'Up, bang, and a very well lit silence.', [mark('lit', 3), mark('dizzy')], 'beacon'],
  ['lk-noon', 'Noon', 20, 3, 'slow', 'foe', 'dazzle', 'No shadows, no corners, nothing left to be coy about.', [cash('soaked'), cash('snagged'), hit(250)], 'beacon'],
]);
