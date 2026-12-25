// Sixty fact cards. Part of the lazy text pack. Every claim comes from docs/research/pet--otter-lore.md section 1:
// its [S] items may be 'solid', its [K] items are worded softly and are 'sometimes' at most, its [!] items are
// 'sometimes' or 'popular-but-overstated'. No number appears here that is not in that note.
import type { FactCard, FactTopic } from '../types';

type Hedge = FactCard['hedge'];
const SOLID: Hedge = 'solid';
const SOME: Hedge = 'sometimes';
const POPULAR: Hedge = 'popular-but-overstated';

const card = (topic: FactTopic, hedge: Hedge, id: string, title: string, body: string): FactCard => ({ id: `fact-${id}`, title, body, hedge, topic });

export const FACTS: FactCard[] = [
  // fur
  card('fur', SOLID, 'fur', 'The densest fur there is', 'Sea otters have the densest fur of any animal: somewhere between 600,000 and a million hairs per square inch, depending on who is counting.'),
  card('fur', SOLID, 'no-blubber', 'No blubber', 'Sea otters have no blubber. They stay warm with a layer of air held in the underfur, which is why grooming is not vanity. It is the heating.'),
  card('fur', SOLID, 'air-coat', 'A coat made of air', 'About 70% of the warmth in a sea otter coat comes from the air trapped in it. The fur is there to hold the air still.'),
  card('fur', SOLID, 'grooming-hours', 'Two good hours of grooming', 'In studies off California, sea otters spent about 8 to 10% of every day grooming: rubbing, rolling, combing and turning somersaults.'),
  card('fur', SOLID, 'dive-squeeze', 'Deep water squeezes the coat', 'Diving presses air out of the fur, so a sea otter has to put it back afterwards. A good deal of all that rolling and rubbing is refilling.'),
  card('fur', SOME, 'blow-air', 'Topping up the coat', 'Sea otters are often described as blowing air into their fur while they groom, as well as rubbing it in. Think of it as fluffing a pillow you are wearing.'),
  card('fur', POPULAR, 'vanity', 'Vain about their looks?', 'All that grooming is often told as vanity. It is upkeep: a coat that is clean and full of air is what keeps the cold out. Looking splendid is a side effect.'),
  card('fur', SOME, 'rinse-pool', 'A freshwater rinse', 'Eurasian otters that live by the sea are often said to need a freshwater pool nearby, to rinse the salt out of their fur.'),
  // paws
  card('paws', SOLID, 'paws-up', 'Why the paws are up', 'Fur is thin on the paws and feet, so a floating sea otter often holds all four out of the water. It saves heat and catches the sun.'),
  card('paws', SOME, 'mitten-paws', 'Mittens with grip', 'Sea otter front paws are a bit like mittens, with rough pads for holding slippery or spiny things. The claws are often described as retractable.'),
  card('paws', SOLID, 'touch', 'Reading with paws', 'In one experiment a sea otter told two surfaces apart by grooves that differed by about a quarter of a millimetre (a hundredth of an inch), using only a paw, in a fraction of a second.'),
  card('paws', SOME, 'paw-holding', 'Holding paws', 'Sea otters are sometimes seen resting paw in paw, mostly mothers with pups, and mostly in aquariums. It keeps them from drifting apart. In the wild, wrapping up in kelp is the more usual anchor.'),
  card('paws', POPULAR, 'all-night', '"All night, every night"', 'You may have read that otters hold paws all night, every night. A lovely picture, and mostly an exaggeration. They do it sometimes. They wrap in kelp far more often.'),
  card('paws', SOME, 'juggling', 'Pebble juggling', 'Some otters juggle pebbles, mostly small-clawed and smooth-coated otters in zoos. One study found they do it more when hungry. It did not make them better at puzzles.'),
  // food
  card('food', SOLID, 'specialists', 'Everybody has a speciality', 'Sea otters in the same bay can have quite different diets. Some dive deep, some work the middle water for clams, some stay in the shallows and pick off snails.'),
  card('food', SOLID, 'dive-depth', 'How deep they go', 'Most sea otter feeding dives are between 5 and 60 feet (1.5 to 18 m). They can go to 250 feet (76 m) or more when it is worth the trip.'),
  card('food', SOLID, 'quarter-weight', 'A serious appetite', 'A sea otter gets through about a quarter to a third of its own body weight in food every day. Staying warm without blubber takes fuel.'),
  card('food', SOLID, 'one-minute', 'About a minute', 'A typical sea otter feeding dive lasts about one minute. In Alaska, dives to 33 to 40 feet (10 to 12 m) averaged roughly that. Then up, float, snack, repeat.'),
  card('food', SOME, 'night-forage', 'Finding supper in the dark', 'Sea otters often forage at night or in murky water. They cannot sniff while holding their breath, so they find food by feel.'),
  card('food', SOME, 'chest-table', 'The built-in table', 'Sea otters are usually described as dining on their backs, with the chest for a table and a quick roll now and then to rinse off the crumbs.'),
  card('food', SOME, 'purple-teeth', 'Purple teeth', 'Sea otters that dine on a great many urchins are said to end up with teeth and bones stained purple. It is the pigment, and it does not wash out.'),
  card('food', SOLID, 'foraging-hours', 'The working day', 'In Alaska, sea otters spend 8 to 10.5 hours a day finding food, depending on the season. In Monterey, males were measured at about 28% of the day.'),
  // tools
  card('tools', SOME, 'favourite-stone', 'A favourite stone', 'Some sea otters keep a preferred stone and carry it in the loose skin under a foreleg between dives. Not every otter does. Tool habits vary a lot from one animal to the next.'),
  card('tools', POPULAR, 'left-pouch', 'The left pocket', 'It is often said that otters favour the left pouch for their stone. Perhaps. It is repeated more often than it is measured.'),
  card('tools', SOLID, 'anvil', 'The anvil on the chest', 'A sea otter may lay a flat rock on its chest and knock shellfish against it. Some use a fixed boulder on the shore instead. The dents are clear enough for archaeologists to read.'),
  card('tools', SOLID, 'hammer', 'The other way to use a rock', 'Sea otters use stones as hammers too, held in both paws under water to knock a stubborn meal loose from the reef.'),
  card('tools', SOLID, 'tool-teeth', 'Tools save teeth', 'A 2024 study followed 196 tagged sea otters. The ones who used tools often, many of them female, managed bigger and harder food and had less wear on their teeth.'),
  card('tools', POPULAR, 'rock-for-life', '"One rock for life"', 'The story goes that every otter picks one rock and keeps it for life. Some do hold on to a favourite for a long time. "Every" and "for life" are doing a lot of work there.'),
  // rest
  card('rest', SOLID, 'kelp-wrap', 'Anchored in kelp', 'Before a sleep, sea otters often roll themselves in kelp. The kelp is fixed to the sea floor, so the otter stays put while it dozes.'),
  card('rest', SOLID, 'rafts', 'A raft of otters', 'Sea otters rest together in groups called rafts. A raft can be a few animals or more than a hundred, and one on record held over 2,000.'),
  card('rest', POPULAR, 'never-ashore', '"They never touch land"', 'It is often said that sea otters never leave the water. They can eat, sleep and raise pups at sea, and may go a whole life without coming ashore. "Can" is not "always".'),
  card('rest', SOME, 'eyes-covered', 'Paws over eyes', 'Dozing sea otters are often photographed with their paws over their eyes. It looks like someone asking for five more minutes.'),
  card('rest', SOME, 'respect-nap', 'Respect the nap', 'Waking a resting otter is thought to cost it real energy, so wildlife groups ask paddlers to keep their distance. The kindest way to enjoy a nap is from far away.'),
  card('rest', SOLID, 'couch', 'Holts and couches', 'An otter den is called a holt. A resting bed above ground, often made of reeds, is called a couch. River otters often borrow their dens from beavers.'),
  // pups
  card('pups', SOLID, 'pups-float', 'Pups cannot sink', 'A newborn sea otter pup has a coat so full of air that it bobs like a cork and cannot dive. Diving starts at around two months, as the baby coat grows out.'),
  card('pups', SOLID, 'belly-ride', 'First class, on the belly', 'A sea otter mother floats on her back and carries her pup on her chest, where it feeds, naps and gets groomed. There is one pup at a time.'),
  card('pups', SOLID, 'kelp-cradle', 'Parked in kelp', 'When a sea otter mother dives for food, she may wrap her pup in kelp at the surface first. The pup bobs. The kelp holds. Everyone knows where everyone is.'),
  card('pups', SOLID, 'surrogate', 'Foster mothers', 'One aquarium pairs orphaned pups with adult females who raise them as their own. The first foster mother went on to raise 13. Three in four of the fostered pups in one count returned to the wild.'),
  card('pups', SOME, 'six-months', 'Half a year together', 'A sea otter pup is usually said to stay with its mother for about six months, being fed, fluffed and shown how things are done.'),
  card('pups', SOLID, 'ten-calls', 'Ten kinds of call', "Researchers sort sea otter sounds into about ten basic kinds of call. A mother and her pup can pick out each other's voices."),
  // kelp
  card('kelp', SOLID, 'kelp-growth', 'Fast kelp', 'Giant kelp typically grows 10 to 18 inches (25 to 45 cm) a day in good conditions, and at its best close to 2 feet (60 cm).'),
  card('kelp', SOLID, 'three-layers', 'Three floors of kelp', 'A kelp forest has three layers: a sunlit canopy at the top, sheltered water in the middle, and a rocky floor where the kelp holds on.'),
  card('kelp', SOLID, 'holdfasts', 'Holdfasts', 'Kelp has no roots. It grips the rock with a tangle called a holdfast, and the gaps in one are home to sea stars, snails, anemones and more.'),
  card('kelp', SOLID, 'keystone', 'Keystone', 'Sea otters eat urchins, and urchins eat kelp. Where otters live, kelp can grow tall. An animal with an effect that much bigger than its numbers is called a keystone species.'),
  card('kelp', POPULAR, 'not-alone', 'All by themselves?', 'It is often told as if otters keep the kelp standing all by themselves. They do a great deal. Sunflower sea stars, spiny lobsters and sheephead fish keep urchins in check too.'),
  card('kelp', SOLID, 'eelgrass', 'A chain of small favours', 'In one well-studied California estuary, otters thin out the crabs, which leaves more sea slugs to clean the eelgrass, and the eelgrass thrives.'),
  card('kelp', SOME, 'canopy-season', 'Kelp has seasons', 'Winter storms tear at the kelp canopy, and it tends to grow back through spring and summer. By late summer and fall it is usually at its thickest.'),
  // pools
  card('pools', SOLID, 'sculpin', 'The fish that goes home', 'The tidepool sculpin is a tiny fish that can find its way back to its own pool after being moved.'),
  card('pools', SOLID, 'tide-bands', 'The shore has storeys', 'Tide pools come in bands. Limpets and periwinkles live high in the splash zone, mussels and anemones in the middle, and the low zone only shows at the lowest tides.'),
  card('pools', SOLID, 'anemones-close', 'Closed for low tide', 'When the tide goes out, anemones fold in and mussels shut tight. It keeps the wet in until the water returns.'),
  card('pools', SOLID, 'lowest-tides', 'The moon opens the door', 'The lowest tides come around the new moon and the full moon. That is when the deepest pools show, with their urchins and sea slugs.'),
  card('pools', SOLID, 'pool-manners', 'Tide pool manners', 'Arrive about an hour before low tide, keep an eye on the returning water, and take nothing home. Everything in a pool lives there.'),
  card('pools', SOLID, 'borrowed-shells', 'Second-hand houses', 'Hermit crabs do not grow their own shells. They live in borrowed ones, left behind by snails.'),
  // cousins
  card('cousins', SOLID, 'thirteen', 'Thirteen kinds of otter', 'There are 13 species of otter in the world. One of the smallest juggles pebbles. The longest can reach 1.8 m (6 ft), and lives in a loud family.'),
  card('cousins', SOME, 'slides', 'Sliding, for reasons', 'River otters slide on mud, snow and ice. On hard snow it is a fast way to travel. One study of wild otters decided that some of it is simply play.'),
  card('cousins', SOLID, 'throat-patch', 'A name tag at the throat', 'Every giant otter in South America has a cream throat patch in a shape of its own, and the pattern works like a name tag.'),
  card('cousins', SOLID, 'family-chorus', 'A family tune', 'Giant otter families call out together, and each family has a sound of its own. A study of eight groups could tell them all apart.'),
  card('cousins', SOLID, 'river-sounds', 'Chuckles and a "hah!"', 'North American river otters whistle, buzz, twitter, chirp and chuckle. When something startles them they let out an explosive "hah!".'),
  // comeback
  card('comeback', SOLID, 'comeback', 'A comeback', 'Sea otters once became very rare. A little over a century ago only about 1,000 to 2,000 were left, in 13 small groups. They were protected, and 11 of those groups recovered and spread.'),
  card('comeback', SOLID, 'fifty', 'About fifty', 'All of the sea otters in California descend from a group of about 50, living quietly off one stretch of coast. Protected, they grew to around 3,000.'),
];
