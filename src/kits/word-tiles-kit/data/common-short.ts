// Short words the app itself may choose (bot levels 1 and 2). Word-kit's answer lists start at four letters, so
// these two lists cover the rest. Friendly, everyday, spoken words only: nothing grim, rude, or known only to
// people who play word games.

export const COMMON_TWOS: readonly string[] = Object.freeze(
  'ad ah am an as at ax be by do eh ex go ha he hi if in is it ma me my no of oh on or ow ox pa so to uh um up us we yo'
    .split(' '),
);

export const COMMON_THREES: readonly string[] = Object.freeze(
  [
    'ace act add age ago aid aim air all and ant any ape apt arc are arm art ash ask ate awe axe',
    'bag ban bar bat bay bed bee beg bet bid big bin bit bow box boy bud bug bun bus but buy bye',
    'cab can cap car cat cod cog cot cow cry cub cue cup cut',
    'dab dad day den dew did dig dim dip dog dot dry due dug duo dye',
    'ear eat ebb eel egg ego elf elk elm end era eve eye',
    'fab fan far fed fee few fig fin fir fit fix flu fly foe fog for fox fry fun fur',
    'gap gas gel gem get got gum guy gym',
    'had ham has hat hay hen her hey hid him hip his hit hop hot how hub hue hug hum hut',
    'ice icy ill ink inn ion its ivy',
    'jab jam jar jaw jet jig job jog joy jug',
    'key kid kin kit',
    'lab lap law lay led leg let lid lie lip lit log lot low',
    'mad man map mat may men met mix mob mom mop mud mug mum',
    'nap net new nib nod nor not now nut',
    'oak oar oat odd off oil old one opt orb our out owe owl own',
    'pad pal pan paw pay pea peg pen pep pet pie pig pin pit ply pod pop pot pro pub pug pup put',
    'rag ram ran rat raw ray red rib rid rim row rub rug run rut rye',
    'sad sat saw say sea see set sew she shy sip sir sit six ski sky sly son soy spa spy sub sue sum sun',
    'tab tag tan tap tar tax tea ten the tie tin tip toe ton too top tow toy try tub tug two',
    'use',
    'van vat vet via vow',
    'wag was wax way web wed wet who why wig win wit wok won woo wow',
    'yak yam yap yep yes yet you yum',
    'zap zip zoo',
  ]
    .join(' ')
    .split(' '),
);
