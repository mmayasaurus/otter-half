// Everyday words that are a letter or two away from a word in the packs: horse for house, racket for rocket, talking
// for walking. Typed as a guess they are another word, not a slip of the thumb (see isHit in match.ts). Spelling
// variants and other forms of the same idea (humour, negotiation) are left out on purpose: those stay forgiven.
const WORDS = `
acting actor actress admiral alley analogy antelope aster babble baboon back bad badger baker ball ballot ballroom
balm ban band bank bare bark base basket battle beak beaker beam beard bearing beast beat beaver bedding beech beer
beetle bell belly below belt bench bend berry bike billion biology bite bitter black blank blast blazing blend blink
blister blob block bloom blooming blowing blubber blush boar boast boasting boat bold bolt bond bonny boom boost
boot bored born bottle boulder bouncing bow bowl bowling brace bracket brain brake bran brand bravo bray bread
breaking bream brewer brewery bride bristle brook buck buckle bug bulk bull bullion bumble bumpkin bundle bunk bunt
burn burner bush butter buttery button cafe cage cake calf calling calm cameo campfire camping candle cane cannon
canny canoe canter cap cape car carat card care career carrot carton cartoon carve carving cashier cast caster catch
cater cattle cautious cave ceiling cell chamber chance change chap chapel chapter chard charge charming chart chasm
chatter cherry chief child chimp chip chipper chive choir chopping chow chowder citation clack clan clap clash clasp
clear clearing cleat clef clever click climber cling clipper cloak cloister clone closer clove clown cluster coach
coal coastal coat codfish coin cold collage collar colt compost conch contain cookie cooking cool cop copier copper
cord core cork cornea cornet cot cottage cough could counter counting courier course court cove cover coverage
cracking crane crate crater creature cress crib crook croon crop crouch crown cruising crumpet crust cub cuddly cup
curtain cutting cycle dagger dairy daisy dancer dare daring dart data daybreak deal deck den die digging dime dine
diner ditch dive diver diverse diving dock dollar donkey doodle dot drain drawing dreaming dress dressing driven
driver driving dropping drought drug duchy ducking duckling dumpling dusk dusky earache eating ecology elapse
elegant ending ensure envoy even evening exceed fact factor fade fairway fairy fall falling fame farce farming
fasting father feast feat feature feed feel feeling ferry fest fight file fill filling fine finery finishing fire
firm firmly fishing fitness five flamenco flannel flatter fleet flight fling flipper flood flour flower flutter
flying foal fold folding folk foot for forage form fort foster fountain freely freight fried friend frieze frigate
fright fritter frond frost frosted frosting fuel full galleon gallon garlic gather genus geology getting ghost gild
ginger glide glider glimmer glisten gloat globe glove glowing goal going golf good grain granite grape grapes gravy
greet grinning grove grow growing guise gutter hail hair hall hallway ham hammer hammock hamper handle happy haste
hat hatch hatter head heading heap hearing heart heat heater heating height helping hem hen herd herring hike hiking
hitting hive hoarse hockey holding hole holster home honey honeydew hood hope hopper hopping horde horse hose house
howling hug hugging hunger hunter icicle import improve infant inkling inland instinct ironic ironing jelly jet
jockey jogging jug jumping keel keen keeping kelp kettle killer kitten knitter knitting knot knowing knuckle lace
lacing ladder lake lamb lance landing lane larder laser last lasting latch late latter leader leading lean leaning
leap learner least left leisure letter lick lift lifting lights like lilt limber lime limp line lineman linger
lining link lioness list literary litter live living loaf loan lobe lobster loch lock loft logging lone long look
loot lore losing lost love lover lower luck lumber lump lung lute machine maid main maintain maize make making mall
mane mango map maple marble marine marshal master mat match mate maze measure medal memorial metal mild mile mill
mink mint missing mission mist mister moat molasses money monkey monster moose mop mopping morning moss mounted
muddle mug muse mutter mutton napping nation neat neck needle nestle net nettle next nice noodle notation nourish
number nut optimal optional orator orchid outer outing oven owl oyster pace pack packing padding paddle paddling
paint painting pair palace pamper paper parable parent parity parrot parry parson part parting passport past pasty
patch patience patient patrol patty paving payment peace peak peat pedal pen pepper perk petal pickle pickling pike
pile pill pillar pilot pin pink pint pipe piper pirate pitch place plain plane planet plank plant plaster plate
platter please pleasure plop plotter plug plumber plumbing plume plummet plush poet polo poodle poppy pore pork
porpoise port portal pose posh post postal poster postmark posy pot pour pout pouting power presence present print
printing privacy pudding puddle pulling purist puzzling racer racing rack racket rail raking ram ranger rank rat
rattle reading real recycle red reed reel relaxing remove reserve reverse ribbon riding rind ring road roam roast
roasted robe robin robot rocker rocking role roller rolling roof rooster root rose roster rotation routine rowing
rubble rudder rug rustle sac sack saddle sage sail sailing sandal sapling satin satiny saunter scan science scope
score seashore seating section seed self serious setting settle shack shake share sharks sharp sheen sheep sheer
sheet shelf shell shin shining ship shirt shoe shoot shooting shop shopping shore short shorts shot shout show
shower showing shush shut sickle side silent singer sister sitting size skate skill skillet skip skipper skipping
skirt skyline skyscape slack slate sleek sleep sleepily sleeping sleet slide slider slim sling slip slop slot slow
slug slumber smack smart smell smitten smock snack snare snip snore snow snowcap snowfall snug soak soar sock soda
soft sole some sonar soon soot sore sought southern spade spare spark speaker spell spelling spending spice spike
spine spinning splat splice splint split spoof spool sport sporting spot spout spring squire stack stag stair stake
stall stamp stand stare stark starling starting state static stave steep step stepping still stilt sting stingy
stint stir stitch stock stocking stoke stomp stone stoop stop store stork storm stove stow strange strap stray
string strong stunning stylish stylus suite sunfish surprise swab swap swat swatch sweater sweep sweeper sweeping
swell swig swing swish switch tack tackle tact take taking tale talking tall tame tango tank tape task teacher teal
telling temper temple test testing thick thing thistle thump ticket tide tie tier tiger tilde tiling timber time
timeout tint toaster toothache topper touch tough touring tourism towboat tower tracer track traction trail train
trait treasure trek trick trickle tricycle trimming trough truce true trunk trust tuck turkey twin twine udder umber
uptake vaccine valley various vaulted vending visible volley wade wafer wage wager waiter waiting waitress waive
wake walking walkway wall wand warm warrior wash washer washing wasp watch watching water waters watery waver
weather weave weaver weaving wedding whine whirling whisker whistle whistler white whittle whole wild will willing
wily wind winding wing wink winning winter wise wish wishing wistful witch within wool word work working wren
wrestle wring wristlet write writing yarn yearning zealous zipping zoology
`;

export const LOOKALIKES: ReadonlySet<string> = new Set(WORDS.trim().split(/\s+/));
