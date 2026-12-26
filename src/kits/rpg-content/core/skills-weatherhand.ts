import { fx } from '../define';
import { skillsOf } from './_skill';

const { hit, steady, mark, cash, status, cleanse, untie } = fx;

export const weatherhandSkills = skillsOf('weatherhand', [
  ['wh-passing-shower', 'Passing Shower', 1, 1, 'steady', 'foe', 'cloud', 'Brief, local, and entirely on purpose.', [hit(90), mark('soaked')]],
  ['wh-patch-of-sun', 'Patch of Sun', 1, 1, 'swift', 'foe', 'sunbreak', 'About the size of a rug. Very hard to stay cross in.', [hit(60), mark('warmed')]],
  ['wh-gust', 'Gust', 1, 1, 'steady', 'foe', 'gust', 'Finds the loose corner of anything.', [cash('dizzy'), cash('snagged'), hit(120)]],
  ['wh-sea-mist', 'Sea Mist', 3, 1, 'swift', 'party', 'mist', 'You are both still here. You are just harder to point at.', [status('misted', 2)]],
  ['wh-shake-loose', 'Shake Loose', 5, 2, 'slow', 'foe', 'gust', 'Shakes the branch until the kite comes down.', [cash('snagged', [untie(1)]), cash('dizzy', [untie(1)]), hit(190)]],
  ['wh-sun-shower', 'Sun Shower', 7, 2, 'steady', 'allFoes', 'drizzle', 'Both at once. The forecast declined to comment.', [hit(50), mark('soaked'), mark('warmed')]],
  ['wh-tailwind', 'Tailwind', 9, 1, 'swift', 'partner', 'gust', 'A small push, exactly where your partner was already going.', [status('tailwind', 2), cleanse('weather')]],
  ['wh-change-in-the-weather', 'Change in the Weather', 11, 3, 'slow', 'allFoes', 'cloud', 'Everyone looks up. Everyone puts down what they were holding.', [cash('dizzy'), cash('snagged'), hit(180)]],
  ['wh-lull', 'Lull', 10, 2, 'swift', 'allFoes', 'mist', 'The wind sits down. After a moment, so does everybody else.', [status('becalmed', 2)], 'fair-weather'],
  ['wh-halcyon-day', 'Halcyon Day', 20, 3, 'swift', 'party', 'sunbreak', 'The one good afternoon that everyone brings up for years.', [steady(130), status('misted', 2)], 'fair-weather'],
  ['wh-cloudburst', 'Cloudburst', 10, 2, 'slow', 'foe', 'drizzle', 'It had been saving that up since Tuesday.', [hit(170), mark('soaked', 3)], 'heavy-weather'],
  ['wh-thunderhead', 'Thunderhead', 20, 3, 'slow', 'allFoes', 'cloud', 'Mostly noise and a great deal of warm air.', [hit(180), mark('warmed')], 'heavy-weather'],
]);
