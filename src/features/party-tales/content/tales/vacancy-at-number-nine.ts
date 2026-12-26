// Vacancy at Number Nine. Cheap, sunny, and the landlord is always in.
import { end, fork, page, split } from '../write';
import type { Tale } from '../../types';

export const TALE: Tale = {
  id: 'tale-0004',
  rev: 1,
  start: 'open',
  nodes: [
    page('open', 'landlord', [
      "The flat at Number Nine is cheap, sunny and free at once, and nobody at the agency would look at you when they said so. The boxes are in. The kettle is out.",
      "At six o'clock the kettle moves four inches to the left.",
      "'That's where it goes,' says a voice from the wallpaper.",
    ], 'dusk'),
    fork('landlord', [
      "The voice turns out to belong to somebody tall, see-through and wearing an oven glove. 'Wick,' it says. 'Landlord. Deceased, but hands-on.' Wick passed away in this kitchen a hundred and six years ago, at ninety-one, after a very large lunch, and has never got round to leaving.",
      "'There are rules,' says Wick. 'There is also soup.'",
    ], [
      ['Hear the rules', 'heard the rules', 'rules'],
      ['Try the soup', 'tried the soup', 'soup'],
    ], ['notes', 'So one of you takes notes and the other one takes soup.'], 'indoors'),
    page('rules', 'midnight', [
      "The rules are on a scroll, and the scroll goes out of the door and down the stairs. No whistling in the pantry. No visitors on Thursdays. The good chair is Wick's. Hot water is from two until ten past. Anything dropped belongs to the floor.",
      "'And the rent?' asks {a}, because one of you has to. Wick looks troubled. 'I keep meaning to find out what it is,' says Wick.",
    ]),
    page('soup', 'midnight', [
      "It is grey. It is looking at you. There is a button in it, and Wick says that is the good luck button, and then, more quietly, that it is not the same button as last time.",
      "{b} gets a spoonful as far as the mouth and says, with great courage, 'I've never had anything like it.' Wick goes slightly more solid with happiness. 'There's a second pan,' says Wick.",
    ]),
    page('notes', 'midnight', [
      "{a} writes. 'No whistling in the,' dictates Wick, and stops to watch {b} eat. The soup has a button in it. {b} swallows. 'Pantry,' finishes Wick, beaming, and drifts a little nearer to the ceiling.",
      "By the end you have two pages of rules, an empty bowl, and a landlord who is telling the light fitting that these two are different.",
    ]),
    split('midnight', 'breakfast', [
      "At midnight the knocking starts. It is not Wick, who is asleep in the good chair, snoring like a draught. {a} puts an ear to the wall. {b} puts an ear to the pipes.",
    ], [
      "Behind the loose plaster there is an envelope, gone as soft as cloth. It is addressed to Wick, in brown ink, and has never been opened. On the back somebody has written: 'I came at seven, as you said. There was no answer. I expect you were cooking. I will try again next Thursday.' There is no name, only a small drawing of a fiddle.",
      'An unopened note. Someone came to dinner and got no answer.',
      'WICK STOOD SOMEBODY UP A HUNDRED YEARS AGO.',
    ], [
      "There is a tune in the pipes. It goes up, trips over something, and comes back down, again and again, like somebody practising outside a door. In between there is a cough, and a voice, quite faint, that says, 'Once more, and then I'll knock.' It never does. When you tap on the pipe the tune stops and, very slowly, taps back.",
      'Someone in the pipes is practising a tune and being shy.',
      'THE PLUMBING HAS A CRUSH.',
    ], 'night'),
    fork('breakfast', [
      "Breakfast is toast. The toast is also grey. You tell each other what you found, in low voices, behind a cereal box, while Wick hovers at the stove and something in the pan says a word.",
      "So somebody came to dinner, once, and never got in. And they are still here, somewhere about the plumbing.",
    ], [
      ['Ask Wick about Thursdays', 'asked about Thursdays', 'thursday'],
      ['Answer the tune in the pipes', 'answered the tune', 'answer'],
    ], undefined, 'indoors'),
    page('thursday', 'pim', [
      "Wick puts down the spatula. It goes straight through the counter, and for a moment all three of you look at where it was.",
      "'There was a person with a fiddle,' says Wick, to the window. 'Downstairs. I asked them to dinner, on a Thursday. It was a complicated sauce.' The kettle, all by itself, moves four inches to the right. 'It was a good sauce,' says Wick. 'Nobody had any of it.'",
    ]),
    page('answer', 'pim', [
      "You do it with two spoons on the radiator: up, trip, down. There is a silence. Then the whole building hums it back, radiator by radiator, from the cellar to the roof, with a little flourish on the end like a hat being raised.",
      "In the good chair Wick sits bolt upright. 'Who,' says Wick, turning pale, which takes some doing, 'taught you that?'",
    ]),
    fork('pim', [
      "The other ghost is called Pim. Pim lived on the ground floor, played the fiddle, and has been stuck in the pipes ever since, for want of a proper invitation.",
      "'I can't just go down there,' says Wick. 'Look at me. Look at this glove.' It is certainly quite a glove. There is a pause, in which the two of you are clearly being asked.",
    ], [
      ['Help Wick write an invitation', 'helped with the invitation', 'invitation'],
      ['Go down and fetch Pim yourselves', 'went down to fetch Pim', 'cellar'],
    ], ['relay', 'So one of you writes it, and one runs down with every word.']),
    page('invitation', 'menu', [
      "It takes all morning. 'Dear Pim' is fine. 'I am sorry about the' takes an hour. Wick wants to put in the whole recipe for the sauce. You talk Wick down to one line, and then to one word, and then back up to a sentence.",
      "In the end it says: 'Dear Pim, I have got the door this time.' Wick reads it through and has to go and stand in the wardrobe for a while.",
    ]),
    page('cellar', 'hall', [
      "The cellar is mostly pipes. You say hello to several of them. By the boiler something shimmers, and there is a small person made of steam, hugging a fiddle and trying to look as if they were just passing.",
      "'Is it Thursday?' asks Pim. It is Tuesday. You look at each other. 'It can be,' says {b}.",
    ]),
    page('relay', 'hall', [
      "'Dear,' shouts {a} down the stairwell. 'Dear,' says {b} to the boiler. There is a long wait, and the boiler says, 'Go on.'",
      "It takes nineteen trips. By the twelfth {b}'s legs have gone, and {a} is leaning over the banister with a saucepan lid for a megaphone, and the neighbours have all come out on to the stairs to hear what the next word is. It is 'sorry'. Everybody says, 'Aah.'",
    ]),
    page('menu', 'smoke', [
      "Dinner, then. Tonight, at seven. The flat goes wild with preparation. Cupboards open and close. The scroll of rules is turned over and used for a menu.",
      "You are handed an apron each. There are four dishes. Three of them have the word 'grey' in the name. The fourth just says 'Surprise', and has been underlined by somebody who does not sound certain.",
    ]),
    split('hall', 'skirting', [
      "Pim comes up by the pipes and you come up by the stairs, and on the way each of you runs into one of them alone.",
    ], [
      "Wick is in the wardrobe, practising. 'Good evening, Pim,' Wick is saying to your coats. 'You haven't aged.' Then Wick sees you. 'I have a confession,' says Wick. 'I heard the music, that night. I knew just who it was. I looked at the sauce, and I looked at the glove, and I lost my nerve. Kindly don't tell the whole building.'",
      'Wick did hear someone that night, and got cold feet.',
      'WICK HID FROM DINNER IN A WARDROBE.',
    ], [
      "Pim stops at the second-floor radiator to catch a breath that is no longer there. 'I ought to tell somebody,' says Pim. 'I never knocked. I stood outside with my hand up, and then I played the tune instead, so that I could say I had tried. A hundred and six years I've let poor Wick think it was the sauce.'",
      'Pim never actually knocked. They only played the tune.',
      'NOBODY KNOCKED. IT WAS ALL FIDDLE.',
    ]),
    fork('smoke', [
      "At five o'clock there is smoke coming out of the tap. Wick is in the middle of the kitchen with a ladle in each hand, reciting the sauce from memory and getting a different one every time.",
      "'It was perfect,' says Wick. 'That night. I have been trying to get back to it for a hundred years.' The pan burps.",
    ], [
      ['Take over the stove', 'took over the stove', 'yellow'],
      ['Let Wick cook, and lend a hand', 'lent Wick a hand', 'wait'],
    ], ['stories', 'So one of you cooks, and the other one keeps Wick talking.']),
    fork('skirting', [
      "So now you each know something. And Wick and Pim are standing at opposite ends of the hall, both admiring the same bit of skirting board.",
      "'Nice weather,' says Pim. 'Is it?' says Wick, who has been indoors since before there was a lift. A hundred and six years, and it could easily be a hundred and seven.",
    ], [
      ['Shut them in the kitchen together', 'shut them in the kitchen', 'lean'],
      ['Tell them both everything', 'told them both everything', 'tell'],
      ['Invite the whole building up', 'invited the whole building', 'party'],
    ]),
    page('yellow', 'candle', [
      "You are firm about it. Wick is given a stool and the job of tasting. It turns out that Wick cannot taste, has not been able to for a century, and has been going entirely by colour.",
      "'Grey is a cheerful colour,' says Wick. You make the sauce between you, with butter and an onion and a lemon. Wick puts one finger in it, and says, very quietly, 'Oh. It was yellow.'",
    ]),
    page('wait', 'candle', [
      "You hold the ladles and Wick holds forth. A pinch of this. No, the ghost of a pinch. No, the other this. There is a step in the recipe that is only the word 'wait', and Wick has never noticed it before.",
      "So the three of you wait. Nobody stirs. The kitchen ticks. And the sauce, for the first time in a hundred and six years, stops being in a hurry, turns yellow, and becomes sauce.",
    ]),
    page('stories', 'crush', [
      "{a} stirs. {b} asks Wick what the building used to be like, and that does it. Wick talks about the coal, and the cat, and the piano that came in through the window, and forgets the stove altogether.",
      "By the time the sauce is done, every ghost in the terrace has floated in to correct the story, and Pim has come up with them, by accident, blushing. There is one in the bread bin. 'Are we stopping for dinner?' it asks.",
    ]),
    page('lean', 'candle', [
      "You shut the kitchen door and lean on it, all four elbows. It is no use at all against people who can walk through walls, but clearly neither of them thinks of that.",
      "There is a silence. Then a cupboard. Then somebody laughs, and somebody else says, 'No, you stir, and I'll stand here.' When you look in, there is a yellow sauce, and they are both pretending that it was nothing.",
    ]),
    page('tell', 'crush', [
      "You say it all in one breath, both halves of it, from the middle of the hall. It goes very quiet. A picture straightens itself, so as to hear better.",
      "'You heard me,' says Pim. 'You never knocked,' says Wick. And then the two of them begin to laugh, and the lights go on and off, and all the way down the building doors begin to slam, in what you can only describe as applause.",
    ]),
    page('party', 'crush', [
      "They come, the living and the otherwise. The second floor brings a salad. The ghost from the coal hole brings coal. There is a very old party in the lift who will not give a name, but has brought cards.",
      "Wick is rushed off both feet, neither of which is touching the floor. 'We'll want more chairs,' says Wick, and eleven of them come sliding out of the walls.",
    ]),
    fork('candle', [
      "Dinner lasts until two in the morning. Pim plays. Wick goes and opens the front door eleven times, because Wick likes doing it now. The sauce is all gone, and nobody mentions the soup.",
      "Then the candle is low, and the wall behind Wick's chair has begun to glow a little, like a door with a light on behind it. 'Ah,' says Wick. 'I believe that's for me. Unless.' And looks at the two of you.",
    ], [
      ['Tell Wick it is all right to go', 'told Wick it was all right to go', 'go'],
      ['Ask what comes after "unless"', 'asked what came after "unless"', 'unless'],
    ], undefined, 'night'),
    fork('crush', [
      "By midnight the flat is so full, of the dead and the living, that you cannot see the rules, which is just as well, since every one of them is being broken. Somebody is whistling in the pantry.",
      "'This can't happen every night,' says {a}. 'It could, though,' says Wick, glowing. 'It only wants organising.' And Wick looks round for somebody organised.",
    ], [
      ['Draw up a proper timetable', 'drew up a timetable', 'colours'],
      ['Give Wick a much bigger job', 'gave Wick a bigger job', 'badge'],
    ], undefined, 'night'),
    page('go', 'end-dinner', [
      "'It's all right,' you say, and find that it is. Wick takes off the oven glove, and hangs it on the hook beside the stove. Pim tucks the fiddle under one arm, and offers Wick the other.",
      "They go through the wall quite slowly, still arguing about the salt. The light stays for a moment after them. Then it is only a wall, with a hook on it, and on the hook a glove.",
    ]),
    page('unless', 'end-rent', [
      "'Unless,' says Wick, hopefully, 'there's washing-up.' There is a great deal of washing-up. The light behind the chair waits politely for a while, and then goes out, like somebody who will pop back later.",
      "{a} washes, {b} dries, Pim plays, and Wick puts everything away in what turn out to be completely new places. It is nearly dawn. 'Now then,' says Wick, sitting down in the good chair. 'About the rent.'",
    ]),
    page('colours', 'end-schedule', [
      "You use the clean side of the scroll and three colours of pen. Blue for the living, red for the haunting, green for things that could go either way. Moaning: Mondays, until nine. Chains: by arrangement. Hot water: all day. It turns out that it was always all day.",
      "Wick asks for Thursdays. You write them in, in all three colours, and draw a box round them.",
    ]),
    page('badge', 'end-promoted', [
      "There is nobody better for it, once you have thought of it. A whole street of restless spirits, and not one of them has ever been properly shown round. You make a badge out of a jam jar lid. It says HEAD OF HAUNTING.",
      "Wick puts it on. It falls straight through to the floor. Wick picks it up and puts it on again, and again, eleven times, until it stays.",
    ]),
    end('end-dinner', [
      "It is very quiet at Number Nine. The kettle stays where you put it. You rather miss being told off about it.",
      "But on Thursdays, around seven, the flat smells of butter and lemon, and you lay two extra places. It seems only polite. And once, just once, somebody had eaten the crusts.",
    ], { id: 'dinner', title: 'One Last Dinner Party', tone: 'bittersweet', glyph: '🕯️', line: 'The guests went home. It took them a hundred and six years.',
      ask: 'Ask them: who would you save a chair for, at any dinner?' }, 'dusk'),
    end('end-rent', [
      "It comes to one dinner a month, an hour of fiddle, and somebody to say good morning to the wallpaper. Wick has it drawn up properly, and signs, and the pen falls through the paper.",
      "The agency rings now and then to ask if everything is all right. You tell them the truth. The landlord is always around.",
    ], { id: 'rent', title: 'Rent-Free', tone: 'cozy', glyph: '🔑', line: 'Paid in full, in soup.',
      ask: 'Ask them: what would you happily accept instead of rent?' }, 'day'),
    end('end-schedule', [
      "It is on the fridge, under a magnet in the shape of a slightly better fridge. People come from other buildings to copy it down.",
      "Some nights there is a chill on the stairs, and a long, low, terrible groan, and one of you looks up from the sofa and calls, 'That's not until eight.' There is a pause. And a small voice says, 'Sorry.'",
    ], { id: 'schedule', title: 'The Haunting Schedule', tone: 'absurd', glyph: '📅', line: 'Chains on the landing by prior arrangement only.',
      ask: 'Ask them: what goes on our timetable every single day?' }, 'indoors'),
    end('end-promoted', [
      "The office is in the attic. There is a desk, a bell and a very long queue. Wick teaches the new ones to rattle, to loom and, above all, to answer the door. Pim does the music.",
      "You have the flat to yourselves now, more or less. Sometimes the kettle moves four inches to the left. It is only Wick, keeping a hand in.",
    ], { id: 'promoted', title: 'Promoted to Poltergeist', tone: 'spooky-sweet', glyph: '👻', line: 'Deceased, but hands-on.',
      ask: 'Ask them: as a ghost, what would your speciality be?' }, 'dusk'),
  ],
};
