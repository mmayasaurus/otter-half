// Fishy Facts: weather, light and the solar system (15). See card.ts for the row format.
import { toFacts } from './card';

export const cards = toFacts('sky', [
  [166, 2, 'On Venus, one full spin takes a little longer than one ____.', 'year', ['month', 'season', 'decade'], 'It also spins the other way round, so the Sun comes up in the west.', { alts: ['venus year'] }],
  [167, 2, 'On Mars, the sky around the setting Sun looks ____.', 'blue', ['green', 'purple', 'black'], 'Fine dust hangs in the thin air and lets the blue light through most directly.'],
  [168, 1, 'The rings of Saturn are made mostly of ____.', 'ice', ['gas', 'iron', 'lava'], 'They are enormously wide, yet in most places only about ten metres thick.', { alts: ['water ice', 'ice chunks', 'frozen water'] }],
  [169, 1, 'Footprints on the Moon last for ages because it has no ____.', 'wind', ['light', 'sound', 'dust'], 'Only a slow drizzle of tiny meteorites wears them away, over millions of years.', { alts: ['weather', 'rain', 'air', 'atmosphere', 'water'] }],
  [170, 1, 'Seen from high enough in the air, a rainbow is a complete ____.', 'circle', ['spiral', 'square', 'ribbon'], 'On the ground, the horizon gets in the way of the lower half.', { alts: ['ring', 'loop'] }],
  [171, 2, 'In a double rainbow, the outer bow shows its colours in ____ order.', 'reverse', ['random', 'the same', 'shuffled'], 'Inside each drop, its light has bounced twice, not once.', { alts: ['reversed', 'opposite', 'backwards', 'the opposite', 'inverted'] }],
  [172, 1, 'Thunder is the crack of ____ being heated in an instant.', 'air', ['rain', 'dust', 'hail'], 'The path of the lightning gets hotter than the face of the Sun.'],
  [173, 2, 'The sharp, clean smell that can come with a thunderstorm is ____.', 'ozone', ['sulphur', 'ammonia', 'neon'], 'Its name comes from the Greek for smelling.'],
  [174, 2, 'Big raindrops are not shaped like tears; they look more like ____.', 'burger buns', ['rugby balls', 'acorn cups', 'tiny bells'], 'Air pushing up from below flattens the underside.', { kind: 'phrase', alts: ['buns', 'hamburger buns', 'hamburgers', 'burgers', 'pancakes', 'domes', 'jellyfish', 'beans', 'parachutes'] }],
  [175, 1, 'Sunlight needs about ____ minutes to reach us.', '8', ['2', '4', '6'], 'Look at the sea at noon: the glitter on it left the Sun before you made your tea.', { kind: 'number', alts: ['eight'] }],
  [176, 2, 'The astronomer who found Uranus wanted to name it after King ____.', 'George', ['Charles', 'Edward', 'Louis'], 'Outside Britain, hardly anyone would hear of it.', { style: 'title', kind: 'name', alts: ['George III', 'George the Third'] }],
  [177, 2, 'Saint Elmo\'s fire is a blue glow that can appear on a ship\'s ____.', 'masts', ['sails', 'anchor', 'cabins'], 'It is a gentle electrical discharge, and it likes pointed things best.', { alts: ['mast', 'rigging', 'spars'] }],
  [178, 2, 'The bright patches that sometimes sit left and right of a low sun are sun ____.', 'dogs', ['twins', 'cats', 'ghosts'], 'The light bends through flat ice crystals that drift down like leaves.'],
  [179, 2, 'The green in the northern lights comes from ____.', 'oxygen', ['nitrogen', 'copper', 'chlorine'], 'Much higher up, the same gas glows red.'],
  [180, 3, 'Every year, the Moon drifts about ____ centimetres farther away from us.', '4', ['1', '7', '9'], 'That is roughly as fast as your fingernails grow.', { kind: 'number', alts: ['four'] }],
]);
