// Fishy Facts: oceans, rivers, ice and tides (20). See card.ts for the row format.
import { toFacts } from './card';

export const cards = toFacts('water', [
  [8, 2, 'The deepest known point in the ocean is called the ____ Deep.', 'Challenger', ['Mariner', 'Endeavour', 'Meridian'], 'The name comes from a survey ship that sounded the trench in the 1870s.', { style: 'title', kind: 'name' }],
  [108, 1, 'The part of an iceberg that hides under water is about ____ of it.', 'nine tenths', ['two thirds', 'one half', 'one quarter'], 'The word comes from the Dutch for an ice mountain.', { kind: 'phrase', alts: ['90 percent', 'ninety percent', '90', 'nine out of ten', '9/10'] }],
  [109, 1, 'The tides are pulled along mostly by the ____.', 'moon', ['sun', 'wind', 'poles'], 'The Sun helps: when the two line up, high tide is higher.', { alts: ['moon\'s gravity'] }],
  [110, 3, 'When the Sun and Moon pull at right angles, we get weak tides called ____ tides.', 'neap', ['lull', 'wane', 'hush'], 'The big ones are spring tides, and they turn up in every season.'],
  [111, 1, 'An oxbow lake began life as a bend in a ____.', 'river', ['glacier', 'canal', 'coast'], 'The water cuts straight through the narrow neck and leaves the loop behind.', { alts: ['stream'] }],
  [112, 2, 'The sea needs more cold than a puddle: it freezes at about minus ____ degrees Celsius.', '2', ['5', '7', '9'], 'The ice pushes most of the salt out, so old sea ice can be melted for drinking water.', { kind: 'number', alts: ['two'] }],
  [113, 2, 'Old glacier ice looks blue because it soaks up ____ light.', 'red', ['blue', 'pink', 'grey'], 'Fresh snow is full of air, which bounces every colour back, so it looks white.'],
  [114, 3, 'When a whole lake sloshes slowly back and forth, it is called a ____.', 'seiche', ['swill', 'lurch', 'rollick'], 'A strong wind or a jump in air pressure sets it off, and it can go on for hours.'],
  [115, 2, 'The spot in the ocean that is farthest from any land is named after Captain ____.', 'Nemo', ['Cook', 'Hook', 'Ahab'], 'Nemo is Latin for nobody, which fits.', { style: 'title', kind: 'name' }],
  [116, 1, 'When waves glow blue at night, the light comes from ____.', 'plankton', ['phosphorus', 'moonlight', 'crystals'], 'They flash when something stirs the water, a wave or a passing dolphin.', { alts: ['algae', 'dinoflagellates', 'microbes', 'tiny plankton', 'bacteria'] }],
  [117, 2, 'The Sargasso Sea is unusual among seas because it has no ____.', 'coast', ['tides', 'storms', 'floor'], 'Ocean currents mark its edges, and floating seaweed gave it its name.', { alts: ['coastline', 'shore', 'shores', 'shoreline', 'land', 'beach', 'beaches'] }],
  [118, 2, 'Most of the salt in the sea was washed out of ____.', 'rocks', ['clouds', 'plants', 'icebergs'], 'Rain is slightly acid, and rivers have been carrying the dissolved minerals down for ages.', { alts: ['rock', 'stone', 'stones', 'the land', 'land', 'mountains'] }],
  [119, 2, 'Fresh water is at its heaviest at ____ degrees Celsius.', '4', ['1', '7', '9'], 'Colder water floats on top, so ponds freeze from above and the fish get by below.', { kind: 'number', alts: ['four'] }],
  [120, 1, 'Round plates of sea ice with turned-up edges are called ____ ice.', 'pancake', ['saucer', 'button', 'lily pad'], 'The rims build up as the plates keep bumping into one another.', { alts: ['pan cake'] }],
  [121, 2, 'The Japanese word tsunami means ____ wave.', 'harbour', ['thunder', 'giant', 'silent'], 'Out in deep water it can pass under a ship without anyone noticing.', { alts: ['harbor', 'port'] }],
  [122, 2, 'A fathom, the old measure of depth, began as the width of a sailor\'s ____.', 'outstretched arms', ['longest stride', 'shadow at noon', 'folded blanket'], 'The word comes from the Old English for an embrace.', { kind: 'phrase', alts: ['arms', 'arm span', 'open arms', 'armspan', 'hug', 'embrace'] }],
  [123, 1, 'Ship speed is counted in knots because sailors once counted knots in a ____.', 'rope', ['sail', 'net', 'beard'], 'A wooden board on the end stayed put in the water while a sandglass timed the line.', { alts: ['line', 'cord'] }],
  [124, 3, 'Long before the Andes were so tall, the rivers of the Amazon basin ran ____.', 'the other way', ['in a circle', 'under the ice', 'only in winter'], 'As the mountains rose in the west, the water had to find a new way out.', { kind: 'phrase', alts: ['west', 'westward', 'westwards', 'backwards', 'to the west', 'in reverse', 'the opposite way'] }],
  [125, 2, 'Sound travels about ____ times as fast in water as it does in air.', '4', ['2', '7', '9'], 'That is why, under water, it is so hard to tell where a noise comes from.', { kind: 'number', alts: ['four'] }],
  [126, 2, 'The endless fall of crumbs that feeds the deep sea is called marine ____.', 'snow', ['dust', 'rain', 'bread'], 'A single flake can take weeks to reach the bottom.'],
]);
