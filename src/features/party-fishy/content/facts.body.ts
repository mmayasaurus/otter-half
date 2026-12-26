// Fishy Facts: the human body (10), all tagged with the body topic. See card.ts for the row format.
import { toFacts } from './card';

export const cards = toFacts('body', [
  [181, 3, 'The smooth patch of skin between your eyebrows is called the ____.', 'glabella', ['frontella', 'nasion pad', 'scowlet'], 'The name comes from the Latin for smooth.'],
  [182, 2, 'The little groove between your nose and your upper lip is the ____.', 'philtrum', ['labellum', 'columella', 'nostrum'], 'The name comes from the Greek for a love charm.'],
  [183, 1, 'The smallest bones you own sit inside your ____.', 'ears', ['toes', 'nose', 'wrists'], 'They are named after what they look like: the hammer, the anvil and the stirrup.', { alts: ['ear', 'middle ear'] }],
  [184, 1, 'The funny bone is not a bone at all but a ____.', 'nerve', ['tendon', 'muscle', 'vein'], 'It runs past the elbow with hardly anything to cushion it.'],
  [185, 2, 'A typical adult skeleton has ____ bones.', '206', ['186', '248', '312'], 'Newborns start with many more; a good number of them grow together later.', { kind: 'number' }],
  [186, 3, 'The clear front of your eye has no blood; it gets its oxygen from the ____.', 'air', ['lens', 'skin', 'nose'], 'Blood vessels would only get in the way of the view.', { alts: ['tears', 'atmosphere', 'outside air'] }],
  [187, 2, 'The little thing that dangles at the back of your throat is the ____.', 'uvula', ['tonsil', 'larynx', 'pendula'], 'The name is Latin for a little grape.'],
  [188, 2, 'The pale half-moon at the base of a fingernail is called the ____.', 'lunula', ['cuticle', 'pearline', 'nacrella'], 'Exactly what you would hope: it means little moon.'],
  [189, 1, 'A hiccup begins with a sudden jerk of the ____.', 'diaphragm', ['stomach', 'windpipe', 'tongue'], 'The hic is the sound of your vocal cords snapping shut.', { alts: ['midriff'] }],
  [190, 2, 'The strongest muscles that bend your fingers are in your ____.', 'forearm', ['wrist', 'knuckles', 'shoulder'], 'Tap your fingers on the table and watch them work.', { alts: ['arm', 'lower arm', 'arms', 'forearms'] }],
], ['body']);
