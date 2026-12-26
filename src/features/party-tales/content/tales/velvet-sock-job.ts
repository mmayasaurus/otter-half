// The Velvet Sock Job. Two otters, one museum, Grandmother's left sock.
import { end, fork, page, split } from '../write';
import type { Tale } from '../../types';

export const TALE: Tale = {
  id: 'tale-0005',
  rev: 1,
  start: 'open',
  nodes: [
    page('open', 'crew', [
      "You two are otters. This matters, because the Museum of Small Things has excellent locks, and a drain.",
      "In the East Wing, behind glass, on a velvet cushion, there is one striped sock. The card beside it says 'Sock, origin unknown'. The origin is not unknown. It is Grandmother's favourite, it belongs on the left foot, and tonight it is coming home.",
    ], 'night'),
    fork('crew', [
      "You have a plan. {a} drew it. You also have a pigeon called Lionel, who knows a better way in and would like to be paid in seeds. And you have each other, two torches, and a bag marked NOT A SOCK.",
      "It is five to midnight. The drain is dripping. Lionel is tapping one foot.",
    ], [
      ['Trust the pigeon', 'trusted the pigeon', 'pigeon'],
      ['Trust the plan', 'trusted the plan', 'pipes'],
      ['Trust each other, improvise', 'made it up as you went along', 'rope'],
    ]),
    page('pigeon', 'minute', [
      "Lionel's better way in is the front door, which is open, because of a wedding. Nobody looks twice at two otters at a wedding. You are given a small sandwich each, and asked which side you are on.",
      "'Sock,' says {b}, before anything can be done about it. You slip away behind a marble bust during the speeches. Lionel stays. Lionel has been asked to say a few words.",
    ], 'indoors'),
    page('pipes', 'minute', [
      "The plan goes like clockwork for eleven seconds. Down the drain, left at the rat, up the pipe with the good echo. Then {a} turns the map round, and the pipe, as it were, turns with it.",
      "You come out in the fountain in the main hall, between two stone dolphins, holding very still. A night cleaner goes past, drops a coin in you, and makes a wish.",
    ], 'indoors'),
    page('rope', 'minute', [
      "You don't discuss it. You just go, and it is rather beautiful: a window, a rope that was a curtain a moment ago, a long slide down a banister. {b} does something with a coat stand that you will both describe differently later.",
      "You land in the main hall, back to back, torches out. The only thing out of place is a vase. {a} is wearing it.",
    ], 'indoors'),
    split('minute', 'painting', [
      "Before anybody touches anything you need to know two things: where the guard goes, and where the walls go. You split up for exactly one minute.",
    ], [
      "The guard is a heron called Stanhope, who walks the East Wing every ten minutes, to the second. Except that at each corner there is a small skip. And at the third case from the end Stanhope stops, looks both ways, takes off one shoe, and stands there for a while on one leg, gazing at the sock.",
      'The guard comes by every ten minutes, and loves our sock.',
      "THE HERON IS IN LOVE WITH GRANDMOTHER'S SOCK.",
    ], [
      "The floor plan is printed on the back of the cafe menu. It shows the East Wing, the gift shop, and between them a long thin room with no name and no door. Somebody has drawn on it in green ink: a little arrow, and the words 'otters, probably'. The date beside it is the day the sock went on show.",
      'A hidden room, and somebody was expecting otters.',
      'WE ARE ON THE MENU.',
    ]),
    fork('painting', [
      "You compare notes underneath a very large painting of a very small boat. The East Wing is just round the corner. So is the sound of somebody doing a little skip.",
      "You have about nine minutes. It is amazing how short a minute gets when you have nine of them.",
    ], [
      ['Distract the guard', 'distracted the guard', 'phones'],
      ['Look for the room with no door', 'looked for the room with no door', 'cupboard'],
    ], ['dance', 'So one of you distracts, and one knocks on walls, in rhythm.']),
    page('phones', 'glass', [
      "{b} does the voice of a telephone. {a} does the voice of a second telephone. Stanhope hurries off to answer them both, and can be heard in the distance having two quite long conversations.",
      "You tiptoe past the thimbles, the buttons and the Smallest Known Trumpet. And there it is, third from the end, with a light on it: one sock, left, striped, with a hole at the toe exactly where you remember.",
    ]),
    page('cupboard', 'glass', [
      "You tap along the wall until a piece of it says 'come in'. It is only a cupboard, really: a chair, a kettle, and a peephole that looks straight out at the sock. Somebody has been sitting in here, night after night, watching the case.",
      "There is a second cup. It is clean. Beside it, under a napkin, is a plate of fish biscuits. They are fresh.",
    ]),
    page('dance', 'biscuits', [
      "{a} tap-dances down the East Wing. It was not planned. It is simply what comes out. Stanhope, astonished, joins in. {b} goes along the wall knocking on the beat, and at the big finish a panel swings open.",
      "All three of you look into the little room behind it. There are two chairs, a kettle, and a plate of fish biscuits. 'I was told that was a boiler,' says Stanhope.",
    ]),
    fork('glass', [
      "So here is the case, and here is the sock, and between it and you there is one pane of glass with a small brass lock. The lock has a small brass label. The label says, 'Please don't.'",
      "It is quite a persuasive label. Nine minutes have become six.",
    ], [
      ['Pick the lock', 'picked the lock', 'lock'],
      ['Take the whole case', 'took the whole case', 'trolley'],
    ]),
    fork('biscuits', [
      "Stanhope works it out first. 'Somebody is expecting company.' Then Stanhope looks at you properly: the torches, the bag, the wet footprints. 'Oh,' says Stanhope. 'It's you. You've got the ears.'",
      "There is an awkward silence. It would be a good moment for a sentence.",
    ], [
      ['Say you are here about the lights', 'said you were there about the lights', 'ladder'],
      ['Tell Stanhope the truth', 'told Stanhope the truth', 'truth'],
    ]),
    page('lock', 'alarm', [
      "{a} picks, and {b} sings very softly, because the lock seems to like it. It is an old one with a good ear. At the second verse it sighs, and falls open.",
      "The sock smells of river, and lavender, and the inside of a particular drawer. Neither of you says anything for a second. Then, far off, the skipping starts again.",
    ]),
    page('trolley', 'alarm', [
      "It is heavier than it looks, and it looks like a piano. You get it as far as the thimbles. You get it past the trumpet. At the corner {b} says, 'Down a bit,' and {a} says, 'Down where?' and the whole thing settles on to a trolley that happened to be passing.",
      "One wheel squeaks. It squeaks in waltz time. The sock sways along inside, like somebody being driven through a town.",
    ]),
    page('ladder', 'alarm', [
      "'Lighting,' you say, both together, and shine a torch each at the ceiling, to show how it is done. Stanhope nods slowly. 'It has been a bit dark over the sock,' says Stanhope, and very kindly holds the ladder.",
      "You take rather a long time over it. When you come down again the case is open, the sock is in the bag, and somehow you have also fixed the light.",
    ]),
    page('truth', 'office', [
      "So you tell it: the river, the drawer, the winter Grandmother knitted the pair of them, one for each foot, and how the left one went missing at a regatta. Stanhope sits down on the second chair.",
      "'It says origin unknown,' says Stanhope. 'I have always hated that card.' And then, in a whisper: 'There's somebody you had better see.'",
    ]),
    page('alarm', 'ways', [
      "You have the sock. That was the easy half. The other half is getting out, and it begins with the alarm. It is not a bell. It is a recording of somebody saying, 'Oh dear. Oh dear. Oh dear,' on every floor at once.",
      "Lights are coming on. Somewhere below, Stanhope is skipping a good deal faster.",
    ]),
    split('office', 'rug', [
      "Stanhope takes you up a back stair to an office with a light under the door, and asks you to go in one at a time, because of the rug.",
    ], [
      "Behind the desk is a mole in a cardigan, with green ink on both paws: Dr. Tansy, the curator. 'Origin unknown,' says Dr. Tansy, before you can speak. 'I wrote that card to annoy one particular otter into coming here to complain. It has taken eleven years. I must say I wasn't expecting a break-in.'",
      'The curator wrote that card on purpose, to get a visit.',
      'IT WAS BAIT. WE ARE THE FISH.',
    ], [
      "While you wait on the landing, Stanhope opens a cabinet. Inside, on a cushion of its own, is another sock: striped, for the right foot, with a darn at the heel in Grandmother's exact green. 'Came in the post, the week we opened,' says Stanhope. 'No name. Just a note. Look after this one too, would you?'",
      'Grandmother posted them the other sock, years ago.',
      'GRANDMOTHER IS IN ON IT.',
    ]),
    fork('ways', [
      "There are two ways to go. Up is the roof, the moon, and a drainpipe with a reputation. Down is the gift shop, which is dark, and full of tea towels, and has a door to the street.",
      "'Oh dear,' says the building.",
    ], [
      ['Up, and over the roof', 'went up and over the roof', 'roof'],
      ['Down, through the gift shop', 'went down through the gift shop', 'fudge'],
    ], ['plaster', 'So one of you pulls up, one pulls down, and the wall gives way.']),
    fork('rug', [
      "'So,' says Dr. Tansy, when you are both standing on the rug and have both said all of it out loud. 'You have come to steal it. I've had that case on the latch since March. What kept you?'",
      "There is tea. There is a form. On the wall is a photograph of a younger mole at a regatta, holding up one end of a banner. The other end is being held up by an otter you know.",
    ], [
      ['Steal it anyway, on principle', 'stole it anyway, on principle', 'twenty'],
      ['Ask about the photograph', 'asked about the photograph', 'photograph'],
      ['Read the form', 'read the form', 'form'],
    ]),
    page('roof', 'shop', [
      "The roof is all slopes and moonlight. You run along the top of it with the bag between you, a handle each, like people bringing home the shopping. Down in the square a wedding is just letting out, and somebody has thrown Lionel the bouquet.",
      "The drainpipe has a reputation for holding one otter. You have never been any good at taking turns. It lets go quite gently, and posts you in through a window.",
    ], 'night'),
    page('fudge', 'shop', [
      "It is a lovely gift shop. That is the trouble. There are pencils with little socks on the end. There is a snow globe of the East Wing, and if you shake it a tiny heron looks worried.",
      "'We are in the middle of a robbery,' says {a}, holding a tea towel. 'I know,' says {b}, holding three. Footsteps go by overhead. You both get down behind the fudge.",
    ]),
    page('plaster', 'tray', [
      "There is a groan and a puff of plaster, and the two of you fall through the wall into a small room with a peephole. In the chair sits a mole in a cardigan, with green ink on both paws, pouring out the tea.",
      "'There you are,' says Dr. Tansy, the curator. 'I had you down for last Thursday. Biscuit?'",
    ]),
    page('twenty', 'shop', [
      "It is a matter of pride. You bow, you thank everybody for the tea, and you run. Dr. Tansy counts to twenty and then, with real enjoyment, presses the alarm.",
      "'Oh dear,' says every speaker in the building. Stanhope chases you twice round the thimbles, at a speed that lets you stay just ahead. 'Left!' calls Stanhope. 'Left, for the exit!'",
    ]),
    page('photograph', 'tray', [
      "'Your grandmother and I,' says Dr. Tansy, 'rowed against each other for thirty summers and never spoke. I won the last race. When I got out of the boat there was a sock in it.' A sip of tea.",
      "'I've had it valued. It is worth nothing at all. I have spent more on that light bulb than on my own roof.' Nobody says anything. You all look into your cups.",
    ]),
    page('form', 'tray', [
      "It is a very short form. 'I, blank, lend the Museum of Small Things one sock, for as long as I feel like it.' Underneath is a space for the story of the object, and it has been left quite large.",
      "'Nobody ever fills that in,' says Dr. Tansy. 'They all say, it's only a button. It's only a thimble.' The pen is green. It is pointing at you.",
    ]),
    fork('shop', [
      "Every way out of this museum, it turns out, goes through the gift shop. The street door is right ahead, with the moon in it. The bag is bumping between you.",
      "And on the left, lit by one small lamp, is the till. On the till there is a bowl of coins and a card that says, 'Pay what it is worth.' Behind you, and nearer, somebody is skipping.",
    ], [
      ['Straight out of the door', 'ran straight for the door', 'cork'],
      ['Stop and pay for it', 'stopped to pay for it', 'ribbons'],
    ], undefined, 'indoors'),
    fork('tray', [
      "The sock is out on the tea tray, between the cups, looking smaller than it did behind glass. Dr. Tansy pushes the tray a little way towards you.",
      "'It's yours,' says Dr. Tansy. 'It always was. I would only like to know what happens to it.' At the door, Stanhope is looking very hard at the ceiling.",
    ], [
      ['Take Dr. Tansy home with you', 'took Dr. Tansy home with you', 'hats'],
      ['Leave it here, with a better card', 'left it there with a better card', 'cards'],
    ]),
    page('cork', 'end-clean', [
      "You go through the door like a cork. There is the square, and there is the bridge, and under the bridge there is the lovely black river, which never asks questions. You hit it together. There is one splash.",
      "Behind you somebody has come out on to the museum steps and is waving a handkerchief. You could swear that it is waving goodbye.",
    ], 'night'),
    page('ribbons', 'end-shop', [
      "It seems only fair. {a} puts in a button, and {b} puts in half a biscuit. Then there is a very nice tea towel, so you put in a coin for that. Then there is the matter of wrapping. Then somebody has to choose the ribbon.",
      "'Take your time,' says Stanhope, who has sat down on a pile of guidebooks. The clock strikes two. You are still on ribbons.",
    ]),
    page('hats', 'end-curator', [
      "It takes some doing to get a mole into a rowing boat. There is a hat, and then a different hat. Stanhope rows. Dr. Tansy sits up at the front with the sock in both paws, rehearsing an opening remark the whole way, and never gets past 'Well'.",
      "There is a light on in Grandmother's kitchen. There are already five cups out.",
    ], 'night'),
    page('cards', 'end-donated', [
      "You write it together, a line each, passing the green pen back and forth. It takes four cards. The first is too long, the second is too truthful, and the third has jam on it.",
      "Stanhope reads the fourth one aloud to the empty East Wing, to see how it sounds. It sounds fine. It sounds so fine that Stanhope has to go and check on the thimbles for a minute.",
    ]),
    end('end-clean', [
      "Grandmother puts the sock on there and then, and has only one question. 'Did Stanhope do the skip?'",
      "You look at each other. There is a framed drawing on the kitchen wall that you had always taken for a river. It is a floor plan. It has little arrows on it, in the same ink as your birthday cards.",
    ], { id: 'clean', title: 'Clean Getaway', tone: 'triumphant', glyph: '🧦', line: 'Sock recovered. Grandmother suspiciously well informed.',
      ask: 'Ask them: what would you steal back, if you could?' }, 'indoors'),
    end('end-shop', [
      "The sun is coming up when you leave, with four bags, a poster, a pencil each, and a membership that is good for a year. Stanhope holds the door.",
      "You are halfway home, on the bridge, when {b} stops, and looks in all four bags, and looks at {a}. The sock is still on the counter. You will have to go back. It is fine. You are members now.",
    ], { id: 'shop', title: 'Gift Shop', tone: 'absurd', glyph: '🛍️', line: 'You exited through it. It took five hours.',
      ask: 'Ask them: what can you never walk past in a gift shop?' }, 'day'),
    end('end-curator', [
      "'You cheated at the last bend,' says Dr. Tansy, in the doorway. 'I did,' says Grandmother, and moves up on the bench.",
      "After that nobody else can get a word in. You two do the washing-up. By midnight they have agreed to race again, and you have been told to bring the boat, and the sandwiches, and to mind your own business.",
    ], { id: 'curator', title: 'The Curator Knew', tone: 'cozy', glyph: '🚣', line: 'Thirty summers, one sock, two very stubborn rowers.',
      ask: 'Ask them: who would you love a rematch with?' }, 'indoors'),
    end('end-donated', [
      "The card says: 'Sock, left. Knitted by our grandmother in the winter of the big freeze. It has been to one regatta. It is warmer than it looks.'",
      "There is a queue on Sundays. Nobody looks at the trumpet any more. And on the bench opposite, in a good hat, there is often an elderly otter telling strangers that it isn't even the better one.",
    ], { id: 'donated', title: 'Donated by the Family', tone: 'quiet', glyph: '🏛️', line: 'On loan, for as long as we feel like it.',
      ask: 'Ask them: which small thing of yours belongs in a museum?' }, 'day'),
  ],
};
