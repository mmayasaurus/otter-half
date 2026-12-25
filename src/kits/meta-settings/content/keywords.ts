// The Raft-key word list (spec 6.4): exactly 1,024 everyday words, so six of them carry 60 bits.
// The order is part of nothing (keys are hashed from the words themselves), but words must never be removed once
// people hold keys: suggestions and the "did you mean" check read this list. Rules: keywords.test.ts.
export const KEYWORDS: readonly string[] = Object.freeze(
  `
abacus abloom acre acrobat admire adorn aerial afloat aglow airmail airport aisle album alcove alder algae alley
alloy almanac almond aloft alpine alps amaze amphora ample amulet anchor anemone angle animal anthem antique
anvil apricot apron aqua arch arctic arena armful aroma artful artist aspen aster atlas atom atrium attic aubade
auburn audio author avenue avian avocado awning axis azure bacon badge bagel bagpipe bake balcony ball balsam
bamboo banana band bangle banjo banner barge barn barrel basket bassoon bath batter bay bazaar beach beagle beam
bean bedtime beehive belt beluga bench beret berry berth bib bike birch biscuit bison bistro blanket blimp blink
bliss bloom blossom blouse bluff blush board boat bobbin bobsled bodice bog bonfire bonnet bonsai bonus book
boot botany bottle boulder bouquet bowl box bracket braid bramble brand bread breeze brick bridge bright brisk
brocade bronze broom broth brunch brush bubble bucket bud buffet buggy bugle bulldog bulrush bumpy bundle bunny
bunting buoy bureau burrow bush butter buzz cabbage cabin cable caboose cactus cake calico call calm camera camp
canal candle canoe canvas canyon cape capsule caramel cargo carpet carrot carton cashew cave cedar ceiling
celery cello ceramic cereal chain chalk chamber chapter charm chat cheese chess chia chicory chime chirp chisel
chive chowder chunk cinema circle citrus city click cloak clock cloth cloud cluster coach coast cobalt cobbler
cobweb cocoa coffee collar column comb comfy compass concert cook corner cosmos cottage couch courier cove
coyote cradle crane crate crayon cream creek crew cricket crimson crisp crochet croquet crunch cube cuddle cuff
cup curl curry curtain curve cushion custard cymbal cypress dairy damson dance dapple dazzle deer depot dewdrop
diamond diary dill dinghy dinner dish dock dogwood doily dolphin dome domino doodle door dot dough dozen dragon
drama drawer dream dress drizzle drum duck duet dune dusk duvet dwell eagle earring earth easel east eave eclair
eddy egg elastic elderly elk elm ember emblem emerald emu engine eraser eyelet fabric falafel falcon fancy farm
fashion fawn feast fence fennel ferry festive fiddle fidget field fig film finch firefly fish fizz flame flannel
flare flax fleece flight flint flock floor flower flurry flute fly foam fog foil folder folk fork forum fossil
fox frame fresh fringe frisbee frog front frost fry fudge funnel gable gadget gala gallery garage garden garland
garnet gate gazebo gecko gelato gem gentle gerbil geyser gift giggle gingham giraffe glacier glass glaze gleam
glide glimmer glitter globe glossy glove glow glue goggles golf gondola gong gopher gosling gourd grain granite
graph grass gravel green griddle grin grocery groove grotto grouse grove guava guide guitar gull gumdrop gusto
gypsum haiku hail hall hammock hamper hamster handle hare harness harvest hat hatch haven hawk hay hearth hedge
helix helmet hen herb hexagon hickory hike hill history hobby hockey honey hoop horizon hornet horse hotel house
huddle hum hurdle hut hydrant ice icicle icing igloo iguana indigo inkwell inlet inn insect island ivory jacket
jam jar jazz jeans jelly jetty jigsaw jingle jolly journal jubilee jug juggle juice jumble kale karate kayak
kelp kennel kernel kestrel ketchup kettle kiln kilt kimono kiosk kitchen kite knit knoll knot koala label lace
ladder ladle lagoon lake lamb lamp landing lantern lark latte laundry lawn leaf leather ledge legend leisure
lemon lentil leopard letter lever library lichen lilac linen lingo lizard llama loaf lobby lobster locket lodge
loft logbook lotion lounge luggage lullaby lumber lunar lunch lute lyric magenta magnet magpie mallet mammoth
manatee mango mantle map maple marble market marmot maroon marsh mascot mast matinee mauve maze meadow meander
medal medley meerkat mellow melon memory menu mermaid mesa meteor mezzo middle milk mill mince mineral minnow
mint mirror mist mitten moat mocha mohair molten month moon moose morning mortar mosaic moss moth motor muesli
muffin mural museum music mustard mystery myth napkin narwhal navy nebula nectar needle nettle nimbus novel
nudge nursery nutmeg nuzzle oak oar oatmeal obelisk oboe ocean octagon octopus okra onion onyx orchard oregano
origami oriole ostrich otter oval oven owl oxygen oyster paddle page pail paint palace palette pancake panda
panel panther papaya paper papyrus parade parcel park parrot parsley pasta patch path patio pattern peanut
pebble pecan pedal peel pelican pencil pennant peony perch perfume pet phone photo piano pickle picnic picture
pie pier pigeon pile pillow pilot pine pink pint pioneer pipe pirate pizza plaid plank plaster plate plaza
pliers plover plum plush podium poem poet polar polish pollen poncho pond pony poodle pool popcorn poplar porch
postbox posy potato pottery pouch powder prairie pretzel print prism puddle pulley pumpkin puppet purple puzzle
pyramid quail quantum quartz quay quill quince quiz rabbit race radar radio raft rail rain raisin ranch ravioli
recipe red reef reflect rhino rhubarb rhyme rhythm ribbon rice riddle ridge ringlet ripple road roast robot rock
roller romance roof rookie rooster rope rowboat rug russet rustle saddle sail salad salmon salt sandal sapling
sardine sash satin saucer sauna sawdust scale scarf school scone scooter scribe scroll seal seam search seaweed
sepia series sesame shadow shampoo shanty shawl sheet shelter shine ship shirt shoe shore shovel shrimp shutter
siesta silk silver skate skylark slalom slate sleeve slice slide slipper slumber snack sneaker snorkel snow snug
soda sofa sonata soup spaniel sphere spice spider spinach spiral sponge spoon spray spring sprout spruce square
stable stair statue steam steel stencil stew stool stork stove straw stream string sugar sundial swallow swan
sweater sweet syrup table taco tapioca tasty taxi tea teak teapot tennis tent terrace thimble thistle thorn
thread thrush thunder thyme tiara ticket tiger tile tinsel tint tiptoe tissue toast toffee token tomato topaz
torch toucan tower toy train tray treacle tree trefoil trellis trifle trinket trolley tropic trout trowel truck
truffle trumpet tuba tugboat tulip tumble tundra tunic tunnel turnip turtle tuxedo tweed twig twine unicorn
valley valve vanilla varnish vase velvet verbena vest video villa vinegar vinyl violin volcano voyage waffle
wagon wallaby walnut walrus waltz warbler water wax weather weave wedge weekend wharf wheel whimsy whirl whisk
wick willow winter wisp wolf wombat wood wool yacht yak yam yarn yarrow yew yodel yolk yucca yurt zebra zenith
zigzag zinc zinnia zipper zoo
`
    .trim()
    .split(/\s+/),
);
