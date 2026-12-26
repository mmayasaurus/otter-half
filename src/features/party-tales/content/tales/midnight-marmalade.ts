// The Midnight Marmalade. A guesthouse, a locked pantry, one missing jar.
import { end, fork, page, split } from '../write';
import type { Tale } from '../../types';

export const TALE: Tale = {
  id: 'tale-0001',
  rev: 1,
  start: 'open',
  nodes: [
    page('open', 'pantry', [
      "It is ten to midnight and the guesthouse is asleep, except for the stairs, which never are. Tomorrow is the fair. Tomorrow the two of you will carry one perfect jar of marmalade down the hill and finally beat Orla from the bakery.",
      "You go to look at it one last time. You have looked at it one last time four times tonight.",
      "The pantry is locked. The shelf is empty.",
    ], 'night'),
    fork('pantry', [
      "The key is still in {a}'s pocket. The window is the size of a loaf. Where the jar stood there is a ring of dust with a clean, round, insulting gap in the middle.",
      "From somewhere above you comes the small, distinct sound of a spoon being put down very carefully.",
    ], [
      ['Go up and follow the spoon', 'followed the spoon', 'stairs'],
      ['Search the pantry properly', 'searched the pantry', 'shelves'],
    ], ['flour', 'So one of you searches and one of you listens, loudly.']),
    page('stairs', 'landing', [
      "The stairs have eleven steps and nine opinions. You take them on the outside edges, holding on to each other for balance, or so you will both say later.",
      "On the seventh, {b} stops and points. One bead of orange, no bigger than a ladybird, is sitting on the polished wood. It is still wet. Whoever has your marmalade is a messy eater, and is one floor up.",
    ]),
    page('shelves', 'landing', [
      "You do it properly: every tin, every sack, the bread bin, the other bread bin. {a} reads the labels aloud in the voice of a detective. {b} finds a turnip from last spring that has clearly made plans.",
      "No marmalade. But there is a stool where no stool belongs, pulled up under the empty shelf, and on the seat are crumbs. Toast crumbs. Somebody brought their own toast.",
    ], 'indoors'),
    page('flour', 'landing', [
      "{a} is head first in the flour bin. {b} is on the third stair, which is the one that talks. This is how you both come to be found by a guest in a dressing gown, who looks at the flour, and at the two of you, and says, 'I can come back.'",
      "Then the guest points helpfully upwards. 'If it's about the spoon,' they whisper, 'it's on the landing. It has been at it for an hour.'",
    ], 'indoors'),
    split('landing', 'room-six', [
      "The landing is dark. You take one side each, because that is what people do in stories, and because the landing is narrow.",
    ], [
      "By the linen cupboard the dust has been disturbed. Bare feet, quite small, going in. You follow them with your finger. They stop at the wall. They do not turn round. On the skirting board, at about knee height, there is a single bright thread of orange peel.",
      'Small bare footprints that stop at a wall. And peel.',
      'SOMEBODY WALKED INTO THE WALL AND STAYED.',
    ], [
      "Behind the door of room six someone is talking, low and fond, the way you talk to a cake. 'Forty years,' says the voice. 'Forty years, and you still taste of the kitchen at home.' There is a pause. Then the unmistakable scrape of a spoon on glass.",
      'Room six is talking to something. It has a spoon.',
      'THE MARMALADE HAS A LOVER.',
    ], 'night'),
    fork('room-six', [
      "Room six opens before you can knock. 'Ah,' says Mr. Abelard Finch, eighty-one, marmalade on both cuffs. 'I can explain, or I can offer you some.'",
      "Behind Mr. Finch, on the bedside table, there is a plate, a candle and a great many crumbs. There is no jar. Mr. Finch sees you noticing that there is no jar.",
    ], [
      ['Hear the explanation', 'heard Mr. Finch out', 'explain'],
      ['Accept the toast', 'accepted the toast', 'toast'],
    ], undefined, 'indoors'),
    page('explain', 'drops', [
      "'I had one spoonful,' says Mr. Finch. 'At eleven, when the pantry was still open. The kitchen I grew up in smelled exactly like that shelf. So I sat on the stool and had one spoonful, on toast I had brought with me, and I put the jar back.'",
      "A pause. 'It was a large spoon.'",
      "You both look at the spoon. It is less a spoon than a ladle with ambitions.",
    ]),
    page('toast', 'drops', [
      "It is very good toast. It has been made over a candle, with a fork, by someone who has clearly been asked not to do that in other guesthouses.",
      "'One spoonful, at eleven,' says Mr. Finch, while your mouths are full and you cannot interrupt. 'Then I put it back. The little window was open. I remember thinking: that is a cold draught for a jar.'",
      "It is the best marmalade either of you has ever made. This does not help.",
    ]),
    fork('drops', [
      "Downstairs again, you look at the pantry window, which is the size of a loaf and, it turns out, off its latch. On the sill sits one orange drop with a little tail, pointing out into the garden. On the tiles below sits another, pointing into the house.",
      "You look from one drop to the other. As a witness, marmalade is hopeless.",
    ], [
      ['Follow the drop into the house', 'followed the drops through the house', 'passage'],
      ['Follow the drop into the garden', 'followed the drops into the garden', 'garden'],
    ], ['window', 'So one goes out, one stays in, and you talk through the window.']),
    page('passage', 'linen', [
      "The drops go along the passage at ankle height, which narrows it down. They pass the umbrella stand, the barometer and a portrait of somebody else's uncle. At the corner there is a smear, where the thief took the bend too fast.",
      "{a} kneels to look. 'Either small,' says {a}, 'or crawling.' Upstairs, eleven guests are asleep. You try to picture each of them crawling. It is surprisingly easy.",
    ], 'indoors'),
    page('garden', 'wall', [
      "The grass is wet and the moon has come out to watch. You follow the drops past the beans, past the bench nobody finished painting, past a gnome that a guest once left instead of paying. {b} is in slippers. One of the slippers is no longer in this story.",
      "The trail stops at the wall. On the other side of the wall is the lane, and on the other side of the lane is the bakery.",
    ], 'night'),
    page('window', 'wall', [
      "{a} is in the garden, reporting. {b} is in the pantry, reporting back. The window between you is the size of a loaf, so each of you only ever gets a mouth or an eye.",
      "'Drops going to the wall,' says the mouth. 'Crumbs going to the wall,' says the eye. You agree to meet at the wall. {b} comes round by the front door, which takes longer than it sounds, because of the stairs and what they have to say.",
    ], 'night'),
    page('linen', 'suspects', [
      "The trail ends at the linen cupboard, the warmest place in the house. On the second shelf, on the good towels, lies Ledger, the house cat, who is named for sleeping on the accounts. Ledger's whiskers are shining.",
      "But on the shelf above, behind the pillowcases, there is a spoon. It is silver, and engraved with a small finch.",
      "The cat looks at the spoon. The spoon looks like evidence.",
    ]),
    split('wall', 'lane', [
      "The wall is old and comes up to your chins. {a} climbs on a bucket to look over the top. {b} lies down to look through the gap where a brick fell out.",
    ], [
      "Over the wall the bakery is lit up like a ship. Orla is inside, in an apron, walking up and down in front of the ovens and making a speech to them. You catch pieces of it. 'It is about your jar,' says Orla to the left-hand oven. Then, shaking out both hands: 'No. Too sudden. Start with the weather.'",
      'Orla is rehearsing a speech about our jar. To an oven.',
      'THE OVENS KNOW EVERYTHING.',
    ], [
      "Through the gap you can see the bakery step. On it are a pair of floury boots, a basket, and something round and jar-sized under a tea towel. A note is pinned to the towel, with more crossed out than left in. 'Dear both,' it says. 'Dear neighbours. Dear rivals.' Then a blot.",
      'Something jar-shaped under a towel, with a note that gave up.',
      'SOMEONE HAS TUCKED OUR MARMALADE INTO BED.',
    ]),
    fork('suspects', [
      "So there are two suspects, and both are very good at looking comfortable. One has whiskers you could stick a stamp with. The other has a monogram.",
      "It is nearly three. Somewhere in this house is most of a jar of marmalade, and somebody in it is only pretending to be asleep.",
    ], [
      ['Have a word with the cat', 'had a word with the cat', 'cat'],
      ['Wake Mr. Finch again', 'woke Mr. Finch again', 'finch'],
    ], ['hearing', 'So you hold a hearing, with both of them in it.']),
    fork('lane', [
      "The town clock strikes half past two, which at this hour sounds like a remark. The bakery light is still on. You have one lantern, four wet feet and no plan.",
      "From inside comes the clink of glass on wood, and then of somebody shushing it.",
    ], [
      ['Knock, like decent neighbours', 'knocked at the bakery', 'knock'],
      ['Climb over for a closer look', 'climbed over the wall', 'climb'],
      ['Go home and cook a replacement', 'went home to cook a replacement', 'cook'],
    ]),
    page('cat', 'verdict', [
      "You sit down on the floor, so as to be at eye level. {b} puts the questions. {a} writes down the answers, which are all the same answer.",
      "Asked about the window, Ledger yawns. Asked about the jar, Ledger looks at a point just above your heads for a very long time. Then, with dignity, Ledger gets up, crosses the passage, and pauses between the stairs and the boiler room to see if you are coming.",
    ]),
    page('finch', 'verdict', [
      "Mr. Finch opens the door already holding the spoon's empty case. 'Ah,' says Mr. Finch. 'The spoon was lent.' To whom? 'To a friend,' says Mr. Finch, 'with no thumbs.'",
      "You consider this. Down in the dark the friend with no thumbs sits on {b}'s foot and begins to purr.",
      "'We had an arrangement,' says Mr. Finch sadly, 'and I believe that one of us has broken it.'",
    ]),
    page('hearing', 'clock', [
      "The hearing opens at three, in the parlour. Mr. Finch takes the armchair. The cat takes Mr. Finch. By ten past, two cyclists and a retired moth expert have come down to ask about the noise and stayed on as the jury.",
      "The jury finds everybody charming. Then it finds the biscuits. By the time you have them all back in bed you know a great deal about moths, and nothing whatever about marmalade.",
    ], 'indoors'),
    page('knock', 'verdict', [
      "Orla opens the door an inch. 'Lovely weather,' says Orla, at half past two, in the dark.",
      "'Our marmalade has gone,' you say, more or less together. Orla looks truly shocked, and lifts the tea towel. Underneath is Orla's own entry, a little cloudy, trembling slightly. 'I was coming over to ask how you get yours so clear,' says Orla. 'Also, an hour ago your cat went past my window, smiling. Something was clinking.'",
    ]),
    page('climb', 'clock', [
      "You go over the wall the way sacks go over walls. {a} lands in the mint. {b} lands on {a}. The clinking stops. The light goes out.",
      "When you finally look up, the step is empty: no boots, no basket, no towel. Only the note is left, and most of that is crossed out. What remains says 'sorry', and 'lid', and, underlined twice, 'cat'. You walk home smelling of mint.",
    ]),
    page('cook', 'clock', [
      "There are nine lemons, half a root of ginger, and the end of a jar of something that your last cook labelled 'NO'. You put all of it in the big pan and stir in turns.",
      "By half past three it has gone the colour of a school shoe and is making a noise. {a} tastes it, and sits down. {b} tastes it, and has to go and look at the moon for a bit.",
    ], 'indoors'),
    fork('verdict', [
      "Which leaves two places nobody has looked. One is under the bed in room six, where Mr. Finch keeps a suitcase that clinks. The other is the old basket behind the boiler, where the cat keeps what the cat keeps.",
      "It is four in the morning. You have legs for one more trip. You both stopped meaning to sleep some time ago, but it is good to have a plan.",
    ], [
      ['Open the suitcase', 'opened the suitcase', 'suitcase'],
      ['Look in the basket', 'looked in the basket', 'basket'],
    ], undefined, 'indoors'),
    fork('clock', [
      "Four in the morning. You sit on the kitchen floor with your backs against the warm oven. The shelf is still empty and the fair still opens at nine. On the table stands a row of everything in the house that has ever been put in a jar.",
      "And now, at the back door, very softly, somebody is knocking, and then apologising to the door for it.",
    ], [
      ['Never mind the door, pick a jar', 'picked a jar and hoped', 'label'],
      ['See who is at the door', 'opened the back door', 'door'],
    ], undefined, 'indoors'),
    page('suitcase', 'end-toast', [
      "Mr. Finch watches you undo the straps without a word. Inside, in a nest of socks, is your jar. It is a good deal emptier than it was. Beside it lies the spoon, wrapped in a napkin like a violin.",
      "'I only meant to have a taste,' says Mr. Finch. 'And then I was eight years old and it was raining, and somebody was calling me in. I am afraid I stayed for most of it.'",
    ]),
    page('basket', 'end-alibi', [
      "The basket holds, in order: one glove, the good scissors, a rolled-up sock, a chess bishop you have been missing since March, and your jar, lying on its side with the lid licked clean. The level is exactly one cat lower.",
      "Ledger arrives, takes in the scene, and sits down in the basket on top of all of it. No statement is offered. None, the posture suggests, was ever going to be.",
    ]),
    page('label', 'end-second', [
      "The knocking stops after a while, as knocking does. You line up the spoons. Pickled plums: too honest. Gooseberry, undated: moving. In the end you agree on the one at the back, which is brown, and which fizzes when spoken to.",
      "You write a label in your best handwriting. After some discussion the label says 'Preserve'. It is the only word about it that is certainly true.",
    ]),
    page('door', 'end-next-door', [
      "It is Orla, in floury boots, holding a basket as if it might go off. 'It was in my herb bed,' says Orla. 'At midnight. I have been trying to bring it back ever since, and every time I got to your wall I thought how it would look.'",
      "Under the tea towel is your jar. The lid has tooth marks. Somewhere behind your ankles the cat begins to wash one paw with enormous interest.",
    ]),
    end('end-toast', [
      "You do not win the fair. There is no jar left to win it with. There are, though, eleven people at breakfast who have never spoken before, passing one spoon.",
      "Mr. Finch makes the toast. Somebody opens the little window, on purpose this time, and the smell goes all the way down the hill.",
    ], { id: 'toast', title: 'Toast for Everyone', tone: 'cozy', glyph: '🍞', line: 'Eleven guests, one spoon, no survivors.',
      ask: 'Ask them: what taste takes you straight home?' }, 'day'),
    end('end-alibi', [
      "You go to the fair with three quarters of a jar and a cat who has followed you down the hill. The judges ask about the tooth marks. You tell them the truth, and one of them writes down 'finished by hand', and crosses out 'hand'.",
      "You win. The ribbon goes on the jar. By evening the ribbon is in the basket.",
    ], { id: 'alibi', title: 'A Sticky Alibi', tone: 'absurd', glyph: '🐈', line: 'The defendant slept through the verdict.',
      ask: 'Ask them: what is the best thing an animal ever stole from you?' }, 'day'),
    end('end-second', [
      "The judges are quiet for a long time. One of them asks for a glass of water and then, after a while, for the jar.",
      "Orla comes first, with a marmalade that is a little cloudy, and weeps into a tea towel. You two come second, with something nobody can name. The ribbon is red. It is already stuck to {a}.",
    ], { id: 'second', title: 'Second Place, Best Night', tone: 'triumphant', glyph: '🥈', line: 'The case remains open. So does the jar.',
      ask: 'Ask them: what is the best thing you ever made by accident?' }, 'day'),
    end('end-next-door', [
      "At the fair there is one table instead of two. One jar, yours. One loaf, Orla's. And a card between them that took the three of you until sunrise to word. It says: 'Please try these together.'",
      "The judges, who have brought a single ribbon, hold a short meeting about scissors.",
    ], { id: 'next-door', title: 'The Jar Next Door', tone: 'cozy', glyph: '🧺', line: 'Stolen by nobody, returned four times, shared once.',
      ask: 'Ask them: what have you been meaning to give back?' }, 'day'),
  ],
};
