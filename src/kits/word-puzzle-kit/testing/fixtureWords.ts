// A small, frozen dictionary for golden and invariant tests, so they never move when word-kit edits its lists.
// Editing these words changes the golden values in golden.test.ts. Test-only: nothing that ships imports it.
const split = (text: string): string[] => text.trim().split(/\s+/).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** Words the app may choose, 4 to 8 letters. */
export const FIXTURE_COMMON: readonly string[] = split(`
  machine organic delicate volcanic house mouse river ocean beach light night sweet dream cloud spoon stone
  green brown smile music toast honey towel tiger otter pilot photo round torch lunch bench couch shell sheep
  fruit grape peach plum pine corn rice soup salt sugar silver golden bridge circle friend summer spring sand
  band bend bead beam tide ride rode rope kelp help held hold gold wave cave cove code moon moan loan lean leaf
  boat bolt bold cold cord core coat goat road toad load loaf goal foal foam roam room roof root boot book look
  cook hook took tool pool poor door moor rain ruin main mail tail tale pale pile mile mine line lane land hand
  wand wind wine vine vane cane cape tape tame name game gate late lake cake bake bike hike like life wife wide
  side site bite kite kits note tone bone cone lone mane male mole pole hole home dome done dune tune tube cube
  cure pure pare care dare date dark bark barn born horn torn town tower down dawn lawn lamp damp dump jump
  lump limp lime time dime dine fine fire wire wise rise rose nose hose host post past fast last list mist mint
  hint tint tent rent rest nest west best belt melt felt fell bell ball call hall tall wall walk talk tank bank
  bunk junk rink pink sink silk milk mild wild will hill pill pull full fuel duel dual deal seal meal real read
  lead dead deed seed need feed feet meet beet beer deer deep keep peep weep week weed star stir step stem
  steam team tear bear beat heat seat neat near dear year pear peak beak leak weak work word ward warm farm
  harm hard card cart part park pack back sack sock rock lock lick kick sick pick shore share shale whale while
  white write least slate stale steal tales plate place plane plant plank blank black block clock click brick
  trick track train brain grain groan bread break cream creak creek cheek chess chest heart earth water later
  paper maple apple table cable store story storm sport short shirt skirt stair chair chain china lemon melon
  canoe dance ounce tulip piano radio ratio robin cabin raven haven eaten eagle early pearl petal metal medal
  pedal panel quiet quilt quick queen sound mound pound found bound ground proud anchor breeze candle garden
  pebble ripple sunset violet walnut window orange rocket pocket button cotton carpet basket market marble
  planet parent pirate pillow yellow winter hunter dinner ribbon reason season tomato potato banana cinema
  camera carrot parrot castle cattle kettle little bottle butter better letter painter blanket thunder holiday
  picture country kitchen dolphin lantern morning rainbow whisper journey thimble compact charity diploma
  edition payment planted mention outline problem portion quality replica retinal routine sleight tractor
  trading trouble turnip victory weather welcome chapter capture fortune bicycle balance baloney cabinet
  central chimney climate cluster complain courtly umbrella daughter notebook moonbeam campfire elephant
  treasure sunshine envelope lemonade daydream painting birthday mountain neighbor pleasant relation romantic
  triangle
`);

/** Playable, but never chosen. */
export const FIXTURE_OTHER: readonly string[] = split(`
  ace act add age ago aid aim air ale all and ant any ape arc are arm art ash ate awe axe bad bag ban bar bat
  bay bed bee beg bet bid big bin bit boa bow box boy bud bug bun bus but buy cab can cap car cat cop cot cow
  cry cub cup cut dab dad day den dew did die dig dim din dip doe dog don dot dry due dug ear eat eel egg elf
  elk elm end era eve ewe eye fan far fat fed fee few fig fin fir fit fix fly foe fog for fox fun fur gap gas
  gel gem get gin got gum gun gut guy had ham has hat hay hem hen her hid him hip his hit hob hop hot how hub
  hue hug hum hut ice icy ill imp ink inn ion its ivy jam jar jaw jay jet job jog joy jug keg key kid kin kit
  lab lad lag lap law lay led leg let lid lie lip lit log lot low mad man map mat may men met mid mix mob mop
  mud mug nap net new nil nip nod nor not now nun nut oak oar oat odd off oil old one opt orb ore our out owe
  owl own pad pal pan par pat paw pay pea peg pen pep per pet pie pig pin pit ply pod pot pro pry pub pun pup
  put rag ram ran rap rat raw ray red rib rid rig rim rip rob rod roe rot row rub rue rug rum run rut rye sad
  sag sap sat saw say sea see set sew she shy sip sir sit six ski sky sly sob sod son sow soy spa spy sty sub
  sue sum sun tab tag tan tap tar tax tea ten the tie tin tip toe ton too top tow toy try tub tug two urn use
  van vat vet vow wag war was wax way web wed wet who why wig win wit won yak yam yap yes yet you zip zoo acre
  aged ails airy alto amen anew ante anti aria arid atop aunt aura avid axle bade bail bait bale bane bard bare
  base bate bawl bean been bide bile bind bird blot blow blue boar bode boil boom bore both brad bran brat bred
  brew brim bulk bull burn cafe calf calm came camp cede cell chap char chat chef chin chip chop cite clad clam
  clan clap claw clay clip clod clog clot club clue coal coil coin colt comb come cope copy cost cote coup crab
  cram crew crib crop crow cued curb curd curl cyan czar dale dame darn dart daze dean debt deck deem deft demo
  dent dial dice died diet dint dire dirt disc dive dock dole dolt doom dote dour dove draw drew drip drop drum
  duck duct dude duet duke dull duly dumb dupe dusk dust duty each earl earn ease east eats echo edge edit else
  emit envy epic even ever evil exam exit face fact fade fail fair fake fame fang fare fate faun fawn fear feat
  fend fern feud file film find firm fish five flag flan flap flat flaw flea fled flew flip flit flow flue foil
  fold folk fond food fool foot fore fork form fort four fowl free fret frog from fume fuse gain gait gala gale
  gape gave gaze gear gene gent gift gild gilt give glad glen glow glue gnat gone good gown grab gram gray grew
  grid grim grin grip grit grow gulp gust hail hair half halt hang hare hate haul have hawk haze head heal heap
  hear heed heir hemp herb herd here hero hide high hive hoax hoop hope hour howl huge hull hurt iced icon idea
  idle idol inch into iris iron item jade jail joke jolt just keel keen kept kind king knee knew knit knot know
  lace lack lady laid lain lair lama lamb lame lark lash lass laud lava lazy leap left lend lens lent less liar
  lift lilt lily limb link lint lion live loft long loom loop loot lord lore lose loss lost loud lout love luck
  lull lung lure lurk lush lute made maid make mama many mare mart mask mast mate math maze mead mean meat meek
  meld memo mend menu mere mesh mice mind mink mire miss moat mode mood more morn moss most moth move much mule
  muse musk mute myth nail nape navy neck neon news next nice nine none noon norm noun nude null numb oath obey
  oboe odor ogre okay omen omit once only onto ooze opal open oral oven over pace page paid pail pain pair palm
  pane pant pave peal pelt perk pert pier pint pipe plan play plea plot plow ploy plug plus poem poet poke pond
  pony pore pork port pose pour prey prim prod prop prow prune pump punt pupa quit quiz race raft rage raid
  rail rake ramp rang rank rant rare rate rave ream reap rear reed reef reel rein rely rend rich rift ring riot
  ripe risk rite roar robe role roll romp rout rude ruse rush rust safe sage said sail sake sale same sane sang
  save scan scar seam sear seek seem seen self sell semi send sent shed ship shoe shop shot show shut sigh sign
  size skin skip slam sled slim slip slot slow slug smog snap snow soak soap soar soda sofa soft soil sole solo
  some song soon sore sort soul sour span spin spot stay stew stop stow such suit sung sure swan swap swim tack
  taco take tarn tart task taxi teal tend tern term test text than that them then they thin this thus tick tidy
  tied tier tile till toil told toll tomb tore toss tote tour tray tree trek trim trio trip trot true tuna turf
  turn twig twin type unit upon urge used vain vale vary vase vast veal veil vein vent verb very vest veto view
  visa void volt vote wade wage wait wake want wart wary wash wasp wear welt went were what when whom wick wing
  wink wipe wolf womb wood wool wore worn wrap wren writ yard yarn yawn yell yoga yolk your zeal zero zinc zone
  zoom alone angel angle ankle antic arena arise aside attic baker baron basil beard began being blade blame
  bland blend blind blown board boast brand brave brawl brine bring broad brute build built cadet candy caper
  carol carve cause cedar chalk charm chart chase cheap cheat clean clear cleat climb close cloth coast coral
  could count court crane crate crown crude dairy decal delta denim depot diner ditto diver doubt draft drain
  drawn drift drink drive drone eager elate elder enter equal extra faint fable fiber field final flame float
  flora flour flute forge frame fresh front giant glade glide globe glory grace grade grand grant graph grasp
  great greet grind group grown guard guide habit handy haste hazel heard hedge hotel human ideal image inlet
  irate irony islet joint judge juice knead kneel knelt label ladle lance large latch leapt learn lease ledge
  legal level liken linen liner liter liver local lodge logic loose lunar mango manor march meant medic merit
  merry meter might miner model money month moral motel motor mount mouth nerve niece noble noise north novel
  nurse oaken older olive onion onset opera orbit order other outer paint pasta paste patio pause penal phone
  pinch pitch pivot plain plaid point polar porch pouch pouty power price pride prime print prize prong quack
  quail quart quest quota quote raise ranch range rapid react ready realm rebel renal renew reply retro rhyme
  rider ridge rifle right rigid ripen risen roast rouge rough route rover royal rural salon sauce scale scare
  scarf scone score scout sedan serve seven shade shake shape sharp sheet shelf shine shone shown slant sleep
  slice slide slope small smart smell smoke snail snake snore solar solid solve south space spare spark speak
  spear spell spend spice spine spoke spray staff stage stain stake stalk stall stamp stand stare start state
  steel steep stern stick still sting stole stool stoop stork stove straw strip stuff style suite sunny swamp
  sweat sweep swept swift swing sword taper teach teals tease tempo tenor thank their theme there thick thing
  think thorn three throw thumb tight timer titan today token topaz total touch tough trace trade trail trait
  trawl tread treat trend trial tribe troop trout truce truck trunk truth twine twirl uncle under union unite
  until upper urban usage usual utter valet valid value vapor vault verse video villa viola viral visit vital
  vocal voice wager wagon waist waste watch weary weave wedge wheat wheel where which whirl whole woman world
  worth wound wrist wrote yacht yeast yield young youth action animal antler artist barren battle beaten beauty
  bright bronze candid canine canoes canopy caring carpel cavern cellar cement center charge church cinder
  clever closet coarse coined collar copper corner county course cradle crater credit custom damage dancer
  danger daring decent denial detail detain direct divine dragon earned enamel entail entire errand estate
  exotic fabric father figure flower follow forest formal frozen gentle gutter hammer handle harbor health
  honest hourly ignore impact incite indoor inland insert intact iodine island itself jacket jungle ladder
  lament latent launch leader legend linear listen loaned lodger manner manual margin marine mellow member
  memory mental mentor mirror modern modest mother motion muscle nation native nature normal notice number
  object oblong option oriole outing oyster paddle palace pantry pastel patent patrol pencil people pepper
  person phrase pickle planer platen pliant plenty polite prince prison public puzzle racket radial random
  ransom rather recipe record regain remain rental repair retail retain return ritual saddle sailor salmon
  sample school second secret select senior simple singer sister slower spider square stable statue stream
  street string stripe strong studio supper switch tailor talent target temple tender thread throat ticket
  timber tinder tinker tinsel tongue travel treaty tribal triple tunnel turtle unread untied unveil urchin
  valley vanity velvet vendor vision volume voyage wander warden warmth wealth weight wonder writer antlers
  certain clarity diagram element evening feather foreign general grounded hundred include instant journal
  leading license natural network optical package partner perfect platinum plunder process protein pumpkin
  quarter reality respect saltine scholar serpent silence station student teacher unicorn unladen upright
  version village virtual warrior written absolute alphabet attorney boundary calendar caretake children
  complete daylight dialogue exchange fragment graphite handmade hesitate identity keyboard language material
  medicine midnight moderate ordinary particle platform position practice question reaction sandwich shoulder
  signaled standard stranger strength surprise together tomorrow tropical universe vacation wardrobe yearling
`);

/** Harmless stand-ins, denied in this fixture only, so that no real slur ever appears in a test file. */
export const FIXTURE_DENIED: readonly string[] = split('yuck blah nope drat phooey argh');
