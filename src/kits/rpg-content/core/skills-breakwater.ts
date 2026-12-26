import { fx } from '../define';
import { skillsOf } from './_skill';

const { hit, steady, cover, mark, cash, status, cleanse, untie, redirect, delay } = fx;

export const breakwaterSkills = skillsOf('breakwater', [
  ['bw-slosh', 'Slosh', 1, 1, 'steady', 'foe', 'wave', 'A bucket, applied with conviction.', [hit(90), mark('soaked')]],
  ['bw-hear-me-out', 'Hear Me Out', 1, 1, 'swift', 'foe', 'listen', 'Says its name gently. Works more often than it ought to.', [hit(60), mark('listening')]],
  ['bw-shoulder-the-swell', 'Shoulder the Swell', 1, 1, 'steady', 'foe', 'current', 'Leans in at the right moment and lets the water do the rest.', [cash('dizzy'), cash('warmed'), hit(100)]],
  ['bw-stand-between', 'Stand Between', 3, 1, 'swift', 'partner', 'step-in', 'One step to the side. It happens to be the right side.', [redirect(), cover(60, 1, 'self')]],
  ['bw-warm-welcome', 'Warm Welcome', 5, 2, 'slow', 'foe', 'coax', 'Come in, sit down, stop doing that.', [cash('warmed', [steady(60, 'self')]), cash('dizzy', [steady(60, 'self')]), hit(190)]],
  ['bw-ebb', 'Ebb', 7, 2, 'steady', 'allFoes', 'current', 'Takes the whole beach out with it, politely.', [hit(80), mark('soaked')]],
  ['bw-harbor-wall', 'Harbor Wall', 9, 2, 'swift', 'party', 'shield-plank', 'Built in 1 minute. Rated for considerably more.', [cover(110, 2)]],
  ['bw-spring-tide', 'Spring Tide', 11, 3, 'slow', 'foe', 'wave', 'Twice a month the sea makes a point. This is the point.', [cash('dizzy', [untie(1)]), cash('warmed', [untie(1)]), hit(250)]],
  ['bw-hold-the-line', 'Hold the Line', 10, 1, 'swift', 'self', 'belay', 'Feet apart, rope round the back, no further comment.', [redirect(), status('braced', 2)], 'bulwark'],
  ['bw-safe-harbor', 'Safe Harbor', 20, 3, 'swift', 'party', 'shield-plank', 'Everyone in. Boots off. The weather can wait outside.', [cover(200, 2), cleanse('bother')], 'bulwark'],
  ['bw-undertow', 'Undertow', 10, 2, 'steady', 'foe', 'tug', 'A quiet pull at ankle height. Plans are reconsidered.', [hit(120), delay()], 'undertow'],
  ['bw-rising-water', 'Rising Water', 20, 3, 'steady', 'allFoes', 'wave', 'Slow, thorough, and impossible to talk over.', [hit(130), mark('soaked', 3), mark('listening')], 'undertow'],
]);
