// Table Four, Again. It is ten past four, and it has been for some time.
import { end, fork, page, split } from '../write';
import type { Tale } from '../../types';

export const TALE: Tale = {
  id: 'tale-0003',
  rev: 1,
  start: 'open',
  nodes: [
    page('open', 'count', [
      "It is ten past four in a small cafe, and the rain has just started. The waiter puts down two cups. At the next table somebody with a wet umbrella says, 'Typical.' A spoon falls.",
      "You look at each other. Neither of you has moved. But you both know, quite certainly, that the spoon was going to fall, and that this is the fifth time.",
    ], 'indoors'),
    fork('count', [
      "The clock above the cake stand goes from ten past four to ten past four. The rain has just started. The waiter puts down two cups. 'Typical,' says the umbrella.",
      "You have about four minutes, by your count, before it all begins again. {a} has a napkin. {b} has a pen. That seems like enough to be going on with.",
    ], [
      ['Order the same thing', 'ordered the same thing', 'usual'],
      ['Order what the other one always has', "ordered each other's usual", 'swap'],
    ]),
    page('usual', 'room', [
      "'The usual,' you both say, and the waiter, who has no way of knowing that you have a usual, writes it down. The cups come. You drink exactly what you drank before, at the same speed, looking hard at everything that is not the cup.",
      "And this time you see it. When the spoon hits the floor, the clock does not tick. It flinches.",
    ]),
    page('swap', 'room', [
      "It is a small change, but the room feels it. The waiter stops halfway back to the counter, turns round, and cannot think why. You try each other's cups. It explains a few things.",
      "Then the spoon falls, and this time it lands standing on its end, humming. It stays like that for one whole second, like somebody about to speak.",
    ]),
    split('room', 'lean', [
      "Again. Ten past four, rain, two cups, 'Typical.' This time you look properly. {a} takes the left half of the room, {b} takes the right, and nobody looks at the cake.",
    ], [
      "On the left, table two is different. The person with the crossword has one more word filled in than last time. You watch the pen. It is the only thing in here that goes forwards. The last empty row has seven letters, and the clue, upside down, says 'Not yet'. The person looks up at you and very slightly shakes their head.",
      'The crossword moves on when nothing else does.',
      'TABLE TWO IS WRITING THE AFTERNOON.',
    ], [
      "On the right, in the corner by the coats, someone is sitting with a letter. Last time it was in its envelope. Now it is out, and unfolded, and lying face down beside a cold cup. Each time the rain starts they put one hand on it, as if it might blow away. Each time the spoon falls they take the hand back.",
      'Someone in the corner has a letter they cannot turn over.',
      'A LETTER IS HOLDING THE CLOCK HOSTAGE.',
    ]),
    fork('lean', [
      "The spoon falls. You lean in over the table and swap what you saw, quickly, in whispers, while the light goes the colour of tea.",
      "Two people in this room are not quite as stuck as the rest. Neither of them looks easy to talk to. The waiter is coming with two cups. You have about three and a half minutes.",
    ], [
      ['Talk to the crossword', 'talked to the crossword', 'crossword'],
      ['Talk to the person with the letter', 'talked to the person with the letter', 'letter'],
    ], ['tables', 'So you each pull up a chair at a different table.']),
    page('crossword', 'edge', [
      "'Don't mind me,' says the person with the crossword. 'I'm only the one who keeps count.' In the margin there are pencil strokes, in fives. There are a great many fives.",
      "'It isn't me,' they add. 'I just do the words. If you want it to stop, find out what it is waiting for. Afternoons don't hang about for nothing.' The spoon falls. They add a stroke.",
    ]),
    page('letter', 'edge', [
      "They do not look up at first. 'It says yes or it says no,' they tell you. 'I have had it since lunch. As long as I don't turn it over, it's both.'",
      "You sit with them for a bit. You don't say anything wise, because you cannot think of anything. {b} slides over the biscuit that came with the coffee. It is a small biscuit. They eat half of it, and the clock coughs.",
    ]),
    page('tables', 'slide', [
      "{a} gets the crossword and {b} gets the letter, and for three minutes you hold a conversation with four people in it, right across the room. 'What is it waiting for?' calls {a}. 'Ask them what has seven letters!' calls {b}.",
      "The waiter, in the middle, turns round and round with two cups, and finally puts them down on a table that is not yours. It is the first new thing to happen here in weeks.",
    ]),
    fork('edge', [
      "Ten past four. This time you are ready. You each have a hand out, and you catch each other's eye across the cups.",
      "The spoon is on the edge of the saucer. By now you have seen it fall nine times. It has never once occurred to either of you that it does not have to.",
    ], [
      ['Catch the spoon', 'caught the spoon', 'catch'],
      ['Let it fall, and watch the door', 'let it fall and watched the door', 'bell'],
    ]),
    fork('slide', [
      "In the silence the person with the letter gets up and goes to sit at table two, as if they had been asked. Nobody has ever changed tables before. The light flickers like a page.",
      "The crossword has one row left. The letter has one side left. And on your own table, which has no one at it now, the spoon begins very slowly to slide.",
    ], [
      ['Run for the spoon', 'ran for the spoon', 'dive'],
      ['Stay and help with the last clue', 'stayed for the last clue', 'clue'],
    ]),
    page('catch', 'longer', [
      "{b} catches it. The room holds its breath. The rain stops halfway down the window and hangs there in beads. 'Typic,' says the umbrella, and gets no further.",
      "You could hear a cake settle. Very carefully, between you, you put the spoon back in the saucer. The rain thinks about it, and goes on. But the clock looks a little paler than it did.",
    ]),
    page('bell', 'longer', [
      "The spoon falls, and in the half second when everybody looks down, you two are looking at the door. It opens. It has always opened. Nobody has ever seen it.",
      "There is no one there, just a gust of wet air that smells of somewhere else, and the little bell not quite ringing. Then the door is shut, and the rain has just started.",
    ]),
    page('dive', 'longer', [
      "You get there together and you knock it together, and it goes up instead of down. It turns over twice in the air. In the bowl of it you can see the whole cafe, upside down and very small, with two tiny people reaching.",
      "It lands in the sugar. The clock makes a noise like somebody who has lost their place.",
    ]),
    page('clue', 'halves', [
      "Seven letters. Not yet. 'Nearly?' says {a}. That is six. 'Someday?' says {b}. It fits, but the pen will not write it.",
      "'It has to be true as well,' says the person with the crossword, a little apologetically. And all four of you look at the letter, lying on its face in the middle of the table, being both.",
    ]),
    page('longer', 'theory', [
      "After that the four minutes are longer. You notice it in small ways. The tea goes cold now. The umbrella has dripped a proper puddle. The waiter, passing, says, 'Have you two been here all afternoon?' and looks surprised at the question.",
      "You have filled a napkin with notes. At the bottom one of you has written: 'What if it likes us?' It is not clear whose handwriting it is.",
    ]),
    split('halves', 'coat', [
      "The lights dip. When they come up, the cafe has a second room that was not there before, and each of you can see into only half of it.",
    ], [
      "In your half it is a bright cold morning, long ago, and the cafe is just opening. Two people you have never met are choosing a table. They dither. They try one, then six. Then one of them puts a hand on the back of the chair at table four, and says, 'This one. I've got a feeling about this one.' It is your chair. You can feel the hand.",
      'Two strangers chose our table, one morning long ago.',
      'MY CHAIR HAS A PAST.',
    ], [
      "In your half it is evening, and the chairs are up. The waiter, much older, is wiping down the tables, and leaves one until last. There are two cups on it. The waiter does not clear them. 'Not those,' says the waiter, to somebody you cannot see. 'Those two are only in the middle of something.'",
      'Years from now the waiter still keeps our cups out.',
      'WE ARE HAUNTING THE PLACE, BUT NICELY.',
    ], 'dream'),
    fork('theory', [
      "So that is one theory. The other is on the back of the napkin, and has a diagram: the clock, the spoon, the door, and an arrow going round all three of them with a question mark on it.",
      "The clock above the cake stand says ten past four. There is a stool underneath it, if anybody felt like it.",
    ], [
      ['Climb up and talk to the clock', 'talked to the clock', 'stool'],
      ['Sit back and enjoy this one', 'sat back and enjoyed it', 'enjoy'],
    ], ['crumb', 'So one of you climbs, and one holds the stool and eats the cake.']),
    fork('coat', [
      "Then there is only one room again, and the rain has just started, and you are both talking at once.",
      "The person with the letter is watching you. They have put their coat on, and then not gone anywhere. 'I don't think it's your afternoon that is stuck,' they say slowly. 'I think it might be mine.'",
    ], [
      ['Offer to read the letter to them', 'offered to read the letter', 'offer'],
      ['Walk them to the door', 'walked them to the door', 'mat'],
      ['Ask them to sit with you', 'asked them to sit down', 'third-cup'],
    ], undefined, 'indoors'),
    page('stool', 'song', [
      "From up here the clock is bigger than it looked. {a} holds the stool while {b} reads the small print on the face. It is not the maker's name. It says: 'Are you sure?'",
      "'Sure of what?' you ask, both of you, out loud, to a clock, in public. The second hand trembles. You get the feeling it is a question it puts to everybody.",
    ]),
    page('enjoy', 'song', [
      "You put down the napkin. For once you do not count. You talk about something else altogether, and halfway through a sentence the spoon falls and neither of you looks.",
      "It is very good rain, once you listen to it. The cups are exactly warm enough. Somebody laughs at table two. When you next look up it is ten past four again, but it has taken its time.",
    ]),
    page('crumb', 'tuesday', [
      "{b} is on the stool with both hands on the clock. {a} is steadying the stool with one foot and eating the lemon cake. A crumb falls, and goes on falling, slower and slower, until it stops at about knee height.",
      "Everything has stopped, in fact, except for you two and the person in the corner with the letter, who is staring at you. 'Oh,' they say. 'Is it you as well?'",
    ]),
    page('offer', 'song', [
      "They think about it for one whole turn of the clock. Then they laugh, and fold it up, and put it away. 'No,' they say. 'Tomorrow. I'd like it to be both for one more night. But thank you. I'd forgotten I could put it down.'",
      "The clock ticks. Just once. It sounds startled. And everybody goes back to their own table.",
    ]),
    page('mat', 'tuesday', [
      "You get as far as the mat. The little bell shivers. Outside there is a street with no rain on it at all, and a bus pulling in with its lights on, and a different day written on the front.",
      "'I can't tell if I'd be leaving or arriving,' they say. They are holding on to a sleeve of each of you. Behind you, on your table, something begins to hum.",
    ]),
    page('third-cup', 'tuesday', [
      "So there are three of you at table four. The waiter brings a third cup without being asked, and stands there a moment, amazed at having done it.",
      "They tell you about the letter. It does not take long. You tell them about the spoon. That takes longer. By the end you are all leaning in, and when the spoon starts to slide, three hands go out for it at once.",
    ]),
    fork('song', [
      "Ten past four. The rain has just started. You know all of it now, the way you know a song: the cups, the umbrella, the light coming round the side of the coat stand.",
      "The clock has stopped pretending. It is looking at you. If you both got up now, and put your coats on, and went to the door, you are fairly sure that it would let you.",
    ], [
      ['Get up and go', 'got up to go', 'coats'],
      ['Stay for one more', 'stayed for one more', 'one-more'],
    ]),
    fork('tuesday', [
      "So all three of you end up at table four, and it comes down to this: one letter, one spoon, and a clock that will not choose.",
      "The letter is lying on its face. The spoon is on the very edge of the saucer, humming. The person beside you has shut their eyes. 'Somebody do something,' they say. 'Anything. I have had so much Tuesday.'",
    ], [
      ['Turn the letter over', 'turned the letter over', 'corner'],
      ['Take the spoon away', 'took the spoon away', 'spoon'],
    ]),
    page('coats', 'end-411', [
      "You put your coats on. 'Typical,' says the umbrella, but warmly. The waiter holds the door, and at the last moment presses something into your hands. It is the spoon, wrapped in a napkin with a diagram on it.",
      "Behind you the clock is making a small, effortful noise, like somebody trying to lift a piano. You both stop on the mat to listen.",
    ]),
    page('one-more', 'end-regulars', [
      "You stay for one more and, since nobody is counting, for one after that. You learn the waiter's name, which is Wren. You learn what the umbrella is so cross about. You get rather good at the crossword.",
      "The spoon falls each time, and each time, a little before it does, one of you says, 'Spoon,' and you both look at the window instead.",
    ]),
    page('corner', 'end-tuesday', [
      "They nod, with their eyes shut. So you do it together, a corner each, like turning a page in a very old book. Nobody reads it aloud. Nobody needs to.",
      "They read it twice. Then they breathe out, for what must be the first time since lunch, and the rain goes down the window at its usual speed. 'Well,' they say. 'So that's that. Oh, that's good.'",
    ]),
    page('spoon', 'end-spoon', [
      "{a} lifts the saucer. {b} takes the spoon. For a moment there is nothing at all. Then a picture slides down the wall. A cake leans, thinks about it, and lies down. The coat stand folds itself up, like somebody leaving a party.",
      "'Ah,' says the waiter, looking at the spoon in {b}'s hand. 'You'll want to put that back.' But by now nobody can find the table.",
    ]),
    end('end-411', [
      "It ticks.",
      "The rain has stopped, or at least it has stopped raining on you. The street has that rinsed look. You get as far as the corner before either of you checks the time, and then you both do. It is eleven minutes past four. You have never seen it before.",
    ], { id: 'four-eleven', title: '4:11', tone: 'quiet', glyph: '🕓', line: 'A perfectly ordinary minute. You kept it.',
      ask: 'Ask them: which ordinary minute would you happily live twice?' }, 'day'),
    end('end-regulars', [
      "There is a little card on table four now. It says RESERVED, in handwriting that might be anyone's. It is always ten past four there, and always just starting to rain.",
      "You go home at night, of course. You have worked out how. But most days, around tea time, you find that you have both put your coats on.",
    ], { id: 'regulars', title: 'The Regulars', tone: 'cozy', glyph: '☕', line: 'The usual, please. Whatever time it is.',
      ask: 'Ask them: where would you like us to be regulars?' }, 'dusk'),
    end('end-tuesday', [
      "Wednesday comes in through the door and shakes out its umbrella.",
      "They have gone, with a wave, and without finishing their cup. You never did find out what the letter said. But on the back of your bill, in pencil, somebody has filled in seven squares. It says 'anytime'.",
    ], { id: 'tuesday', title: "Somebody Else's Tuesday", tone: 'bittersweet', glyph: '💌', line: 'It was never your loop. You just held the door.',
      ask: 'Ask them: who once kept you company while you waited?' }, 'day'),
    end('end-spoon', [
      "It is a very well-made cafe, for something held up by a spoon. It comes down slowly, in order, and with good manners. The last thing to go is the clock, which says twelve minutes past four, and sounds delighted.",
      "You are standing in a sunny street with two cups, one spoon, and a number of new friends. One of them is reading a letter, and laughing.",
    ], { id: 'spoon', title: 'The Spoon Was Load-Bearing', tone: 'absurd', glyph: '🥄', line: 'Please return all cutlery to its original universe.',
      ask: 'Ask them: which small thing is secretly holding up your day?' }, 'day'),
  ],
};
