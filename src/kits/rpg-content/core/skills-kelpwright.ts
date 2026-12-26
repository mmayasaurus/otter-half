import { fx } from '../define';
import { skillsOf } from './_skill';

const { hit, steady, mark, cash, status, cleanse } = fx;

export const kelpwrightSkills = skillsOf('kelpwright', [
  ['kw-kelp-wrap', 'Kelp Wrap', 1, 1, 'steady', 'foe', 'kelp-wrap', 'Firm, green, and good for the complexion.', [hit(90), mark('snagged')]],
  ['kw-hot-compress', 'Hot Compress', 1, 1, 'swift', 'foe', 'poultice', 'A warm cloth. It is surprising how few things survive a warm cloth.', [hit(60), mark('warmed')]],
  ['kw-good-advice', 'Good Advice', 1, 1, 'steady', 'foe', 'soothe', 'It was listening, so tell it something worth hearing.', [cash('listening'), cash('lit'), hit(100)]],
  ['kw-slow-brew', 'Slow Brew', 3, 1, 'swift', 'party', 'brew', 'Two mugs. Do not rush the mugs.', [status('sipping', 3)]],
  ['kw-bottle-the-light', 'Bottle the Light', 5, 2, 'steady', 'foe', 'brew', 'Corked, labeled, and kept for a gloomy Wednesday.', [cash('lit', [steady(80, 'self')]), cash('listening', [steady(80, 'self')]), hit(170)]],
  ['kw-mulled-kelp', 'Mulled Kelp', 7, 2, 'steady', 'allFoes', 'steam', 'Smells of cloves and low tide. Oddly hard to walk away from.', [hit(50), mark('snagged'), mark('warmed')]],
  ['kw-clear-tonic', 'Clear Tonic', 9, 1, 'swift', 'party', 'brew', 'Tastes of nothing, very strongly.', [cleanse('bother'), steady(60)]],
  ['kw-house-special', 'House Special', 11, 3, 'steady', 'foe', 'steam', 'The recipe is a secret. Mostly because nobody wrote it down.', [cash('listening', [status('sipping', 2, 'self')]), cash('lit', [status('sipping', 2, 'self')]), hit(230)]],
  ['kw-second-helping', 'Second Helping', 10, 2, 'swift', 'partner', 'poultice', 'Already on the plate before anyone can say no thank you.', [steady(220)], 'apothecary'],
  ['kw-long-simmer', 'Long Simmer', 20, 3, 'swift', 'party', 'steam', 'Put on this morning, for exactly this.', [status('long-simmer', 4), cleanse('bother')], 'apothecary'],
  ['kw-sharp-pickle', 'Sharp Pickle', 10, 2, 'steady', 'foe', 'kelp-wrap', 'Clears the head, and most of the room.', [hit(130), mark('snagged', 3), mark('warmed')], 'fermenter'],
  ['kw-vintage-batch', 'Vintage Batch', 20, 3, 'slow', 'foe', 'brew', 'Has been in the cellar since before the cellar.', [hit(290)], 'fermenter'],
]);
