// Last Exit for Pancakes. A borrowed van, a stained map, and a sign two hundred miles from the truth.
import { end, fork, page, split } from '../write';
import type { Tale } from '../../types';

export const TALE: Tale = {
  id: 'tale-0006',
  rev: 1,
  start: 'open',
  nodes: [
    page('open', 'sign', [
      "The van is borrowed, and its name is Bernard. It came with a paper map, a coffee stain the size of a county, and one piece of advice, which was 'Don't'. Nobody finished the sentence.",
      "You are due home by dark. You have half a bag of mints, and the good kind of sky, and a road that goes on behaving itself right up until the sign.",
    ], 'day'),
    fork('sign', [
      "It is a big sign, hand-painted, on two old doors. THE BEST PANCAKES IN THE WORLD, it says, and under that is an arrow, and under the arrow: 200 MILES. The arrow points back the way you came.",
      "In smaller letters somebody has added 'honestly'. {a} turns off the engine to think. Bernard goes on for a bit without it.",
    ], [
      ['Turn round at once', 'turned round at once', 'rewind'],
      ['Ask at the petrol pump first', 'asked at the petrol pump', 'pump'],
    ]),
    page('rewind', 'visor', [
      "It is a ten-point turn, and a lorry driver gets out to applaud. Then you are going the other way, with the sun on the other side of your faces, and everything you passed this morning comes past again in the opposite order, as if you were winding back the day.",
      "'Two hundred miles,' says {b}. 'For a pancake.' There is a silence. 'Pancakes,' says {a}.",
    ]),
    page('pump', 'visor', [
      "The person at the pump has never been. Their cousin has. Their cousin came back, sold a perfectly good house, and took up the accordion. 'I'm not saying it was the pancakes,' they say, wiping their hands. 'I'm just saying when it was.'",
      "They fill the tank, and will not take anything extra for the advice. When you pull out you are pointing the other way. Neither of you remembers deciding.",
    ]),
    split('visor', 'gate', [
      "At the first big bump a postcard drops out from behind the sun visor. {a} catches it, and is looking at the front. That leaves {b} with the back.",
    ], [
      "On the front there is a lake, very blue, with a wooden diner on stilts at the edge of it, and a sign on the roof: DOT'S. Two people are waving from the jetty. They are too small to make out, but the van behind them is the same green as Bernard, with the same dent. Out on the water somebody has drawn an X.",
      'A diner by a lake, with this very van parked outside.',
      'BERNARD HAS BEEN HERE BEFORE AND SAID NOTHING.',
    ], [
      "On the back it says: 'We found it in the end. The map is no help with the important bit. Go left where it tells you not to. The pancakes are all right. That is not why you go.' There is a stamp, but no postmark, and no name. It was never sent. It was left here for whoever had the van next.",
      'Go left where it tells you not to. The pancakes are all right.',
      'THE PANCAKES ARE ONLY A COVER STORY.',
    ]),
    fork('gate', [
      "By four o'clock you have reached the part of the map with the coffee on it. The road goes in at one side of the stain and comes out at the other, and there is no telling what it does in between.",
      "There is a junction. To the right is a wide grey road with a number. To the left is a gate, standing open, and a notice: NOT THIS WAY.",
    ], [
      ['Go left, past the notice', 'went left, past the notice', 'hedges'],
      ['Take the road with a number', 'took the road with a number', 'number'],
    ], ['kettle', 'So you do neither, and put the kettle on right there.']),
    page('hedges', 'eggs', [
      "The track goes down between hedges so high that it is like driving along the bottom of a green river. Grass brushes Bernard underneath. Something with long ears looks up, and decides that you are somebody else's business.",
      "After a mile there is a second notice, by the same hand. It says: ALL RIGHT, BUT SLOWLY.",
    ]),
    page('number', 'eggs', [
      "The road with a number is very good. It has lay-bys. It goes past a warehouse, and another warehouse, and a field of brown cows who all look up in order, like a wave. For twenty miles nothing happens, beautifully.",
      "Then the number on the signs begins to go down. Forty. Thirty-one. Six. At zero there is a gate, standing open, and a notice: OH, GO ON THEN.",
    ]),
    page('kettle', 'painter', [
      "You have a little stove, two tin mugs, and a junction to yourselves. The kettle is just beginning to sing when a person climbs up out of the ditch, with a paintbrush behind one ear and an old door under one arm.",
      "'You've stopped,' says the sign-painter, very moved. 'Nobody ever stops. They see a sign and they pick.' They look at the mugs. 'Is there a third?'",
    ]),
    fork('eggs', [
      "The light is going gold. Round the next bend somebody is standing on the verge beside a wheelbarrow, with one thumb out. In the wheelbarrow are a great many eggs.",
      "'Going as far as Dot's?' they call. 'Only I'm late, and these are today's.' Bernard has two seats, a mattress and a sink.",
    ], [
      ['Make room for the eggs', 'made room for the eggs', 'perry'],
      ['Ask the way, and drive on ahead', 'asked the way and drove on', 'silly'],
    ]),
    fork('painter', [
      "The sign-painter has been putting up that sign for twenty-two years. It has moved about a good deal. 'It's always two hundred miles,' they say, blowing on their tea. 'Wherever I put it. Any nearer and people don't bother.'",
      "They have the next one with them. It is blank, so far. They look at the brush, and then at you.",
    ], [
      ['Paint the next sign for them', 'painted the next sign', 'paint'],
      ['Ask them to come along', 'asked the sign-painter along', 'laps'],
    ]),
    page('perry', 'pink', [
      "It takes a while to load forty dozen eggs into a van by hand. The egg person is called Perry, and sits in the back with both arms round the top layer, breathing in at every corner. {a} drives as if the road were asleep. {b} calls out the potholes.",
      "'Nobody has ever done it without a casualty,' says Perry. There is a small crack. You all agree not to have heard it.",
    ]),
    page('silly', 'water', [
      "'Straight on until you feel silly,' says the egg person. 'Then left.' So you go straight on. You feel silly at the swan made out of tyres. You feel sillier at the roundabout with only one road.",
      "'Now?' says {b}. 'Not yet,' says {a}. Then the trees open, and you both say 'Now' at exactly the same moment, and there on the left is a lane that is not on the map.",
    ]),
    page('paint', 'pink', [
      "You paint a word each, turn and turn about. Somewhere around the fifth word you stop agreeing on what it says. It ends up as THE BEST PANCAKES IN THE WORLD ARE UP HERE PROBABLY, with the last word going round the corner of the door.",
      "The sign-painter looks at it for a long time. 'That'll do it,' they say, and point you up a lane that you had both taken for a hedge.",
    ]),
    page('laps', 'water', [
      "The sign-painter sits in the middle, with the door across all three of your laps. It turns out that they have never been. 'Twenty-two years I've been sending people,' they say. 'I always thought, what if it's only nice?'",
      "Nobody says anything for a while. Bernard hums along in third. Then the sign-painter winds down the window, and puts one hand out into the wind.",
    ]),
    page('pink', 'stools', [
      "And there it is. There is a lake, lying very flat and pink, exactly where the coffee is on the map. There is a diner on stilts with yellow windows. There is a sign on the roof that says DOT'S, and a smaller one on the door.",
      "You read the smaller one out loud, a line each. 'Back soon.' 'Help yourselves.'",
    ], 'dusk'),
    split('water', 'bonnet', [
      "The lane ends at water. It is wide and still, with the whole evening lying on it. {a} walks along the shore. {b} goes the other way, out along a jetty.",
    ], [
      "Round the point there is a rowing boat, pulled up on the stones, and in the boat is a box of maps. They are all the same map as yours. Every one has a brown stain in the same place, and on every one it is a slightly different shape. Some of them have dates. Somebody has been keeping track of this lake, in coffee, for fifty years.",
      'The stain on the map is the lake. Someone draws it in coffee.',
      'THE LAKE MOVES. IT TAKES MILK.',
    ], [
      "At the end of the jetty a very small person in an enormous apron is sitting with both feet in the water. 'Dot,' says Dot. 'We're shut. I'm having a think.' Behind you the windows of the diner are dark. 'Fifty years of pancakes,' says Dot. 'I'd love to know what's up that road you all come down.'",
      "Dot's is shut tonight. Dot would like to see the world.",
      'DOT IS PLANNING AN ESCAPE.',
    ], 'dusk'),
    fork('stools', [
      "Inside, the griddle is warm. There is a bowl of batter under a cloth, a jug of syrup, and a wall of postcards from other places. There is no Dot. There are, though, eleven people on stools, all holding forks, all looking at you with terrible hope.",
      "'Are you the new ones?' says somebody.",
    ], [
      ['Put on the aprons', 'put on the aprons', 'boots'],
      ['Sit down and pick up a fork', 'sat down with everybody else', 'forks'],
    ], ['ladle', 'So one of you cooks, and the other one sits down and complains.'], 'indoors'),
    fork('bonnet', [
      "You meet back at Bernard and tell each other all of it, leaning on the warm part of the bonnet. In the diner one light has come on, low down, by the griddle.",
      "The first stars are out. Every one of them is also in the lake.",
    ], [
      ['Go in and light the griddle', 'went in and lit the griddle', 'salt'],
      ['Take out the rowing boat', 'took out the rowing boat', 'row'],
      ['Offer Dot a lift', 'offered Dot a lift', 'suitcase'],
    ], undefined, 'night'),
    page('boots', 'plate', [
      "You have never cooked for eleven. You have certainly never cooked for eleven on a griddle with a slope. The first pancake is the shape of a boot. The second is a better boot. {a} pours, {b} flips, and somewhere around the ninth there is a rhythm to it, and the rhythm turns out to be round.",
      "'They used to be worse,' says an old trucker, chewing. It is clearly high praise.",
    ]),
    page('forks', 'plate', [
      "You take the last two stools. For a while nobody speaks. Then, one after another, people begin to say how far they have come. Two hundred miles. Two hundred. Two hundred, by bicycle.",
      "Somebody gets up and sees to the griddle. Somebody else finds the lemons. By the time the first plate comes along the counter nobody is sure who is cooking, or whether it matters.",
    ]),
    page('ladle', 'jetty', [
      "{a} cooks. {b} sits at the counter and says, 'I have been waiting for twenty minutes,' in exactly the voice of somebody who has been waiting for twenty minutes. The whole row joins in. It is the happiest complaining you have ever heard.",
      "Then the door bangs, and in comes a very small person in an enormous apron. 'Who,' says Dot, 'moved my ladle?' And, after looking you both over: 'Oh, good. You'll do.'",
    ]),
    page('salt', 'plate', [
      "Dot watches from the door, arms folded, while you find the matches, the flour and the big spoon. Dot says nothing at all about how you are holding the big spoon. You can hear it not being said.",
      "Then people start coming in out of the dark, in ones and twos, with the dust of two hundred miles on them, and sit down along the counter. And Dot sighs, and passes you the salt.",
    ]),
    page('row', 'jetty', [
      "It is a small boat and you both row, which means that you go round. After a while you stop minding. From the middle of the lake you can see the diner, and the van, and the road you came by, lying over the hill like something somebody has put down.",
      "{a} unfolds the map. The stain is exactly the shape of the shore. You are sitting in the middle of it. On the jetty, Dot waves a tea towel: supper.",
    ]),
    page('suitcase', 'jetty', [
      "'Me?' says Dot. 'Now?' And goes inside, and comes straight back out with a suitcase that has clearly been packed for some time. It already has labels on it, for places Dot has only read about on the wall.",
      "Then Dot looks back at the diner, and out comes a great ring of keys, and Dot stands there, holding it in the air between the two of you, not quite giving it to anyone.",
    ]),
    fork('plate', [
      "It is late when the last plate comes, and it is for you. Two pancakes. One lemon. The whole counter has gone quiet, so as not to look as if it is watching.",
      "You take a bite at the same time. Outside, Bernard ticks as the engine cools. It is two hundred miles home, and dark, and somebody is bound to ask you what they were like.",
    ], [
      ['Announce that they are the best', 'announced that they were the best', 'best'],
      ['Ask for two more, to take home', 'asked for two more to take home', 'wrap'],
    ], undefined, 'indoors'),
    fork('jetty', [
      "Later the three of you sit out on the jetty, with one plate going back and forth. The keys to the diner are lying on the boards. So is the map.",
      "'I'd be gone a month,' says Dot. 'Or I won't go. It depends, doesn't it, on who's about.' The lake makes a small sound, like somebody turning over in their sleep.",
    ], [
      ['Pick up the map', 'picked up the map', 'cup'],
      ['Pick up the keys', 'picked up the keys', 'keys'],
    ], undefined, 'night'),
    page('best', 'end-best', [
      "'Best in the world,' says {a}, to the whole counter. 'Easily,' says {b}. There is a roar. Forks are banged. An old trucker cries on to a napkin, and somebody starts up on an accordion.",
      "It is not strictly true. They are all right. But you have come two hundred miles, and the windows are yellow, and both your plates are empty, and by the time you have said it twice you can no longer tell.",
    ]),
    page('wrap', 'end-long', [
      "Dot wraps them in a piece of the map, the piece with the coffee on it, since you won't be needing that bit again. They go on the dashboard, where it is warm.",
      "You take turns. One of you sleeps, and one of you talks to Bernard. You do not take the road with a number. You take the one after it, and then one that only {b} believes in, and the windows go slowly from black to blue.",
    ], 'night'),
    page('cup', 'end-lake', [
      "You hold it up to the light from the window, a corner each, and you both see it at once. It was never a stain. Fifty years ago somebody put a cup down here, on a blank bit of paper, and got up to look at the view. And when they looked back, there it was, the exact shape of the thing in front of them.",
      "'That was me,' says Dot. 'I always meant to draw it properly.'",
    ]),
    page('keys', 'end-here', [
      "The big key takes two of you to turn. Dot shows you the griddle, the slope, and the bit of floor that tells on you. Then Dot climbs up into a passing bread van with a suitcase, and waves until the trees close.",
      "You look at the stools. You look at the batter. You have, between you, one recipe, and all it says is 'More'.",
    ], 'day'),
    end('end-best', [
      "There is a wall at Dot's where people write a line about the pancakes. You write yours last thing, a word each, and lean back to see how it looks.",
      "Then you read the others. They all say it. Every single one, in fifty years of different pens: 'Best in the world.' And under each of them, very small, so as not to upset anybody: 'Allegedly.'",
    ], { id: 'best', title: 'Best in the World, Allegedly', tone: 'cozy', glyph: '🥞', line: 'Two hundred miles. Two pancakes. One lemon.',
      ask: 'Ask them: how far have you gone for something to eat?' }, 'night'),
    end('end-lake', [
      "You leave Dot a new map. It takes you until morning. It has the lane on it, and the gate, and the two old doors. It has the place where you sat, marked with an X, and nothing written beside it.",
      "In the middle, very carefully, you put down a cup, and you both lift it together. It is a good stain. It is the shape of the lake and also, if you tilt it a little, of a pancake.",
    ], { id: 'lake', title: 'The Coffee Stain Was a Lake', tone: 'quiet', glyph: '🗺️', line: 'Not to scale. Slightly sweet.',
      ask: 'Ask them: which place feels like only we know about it?' }, 'day'),
    end('end-long', [
      "It takes three days. There is a town with two clocks that are not speaking. There is a hill you go up twice, for the view. The pancakes are eaten cold, on a wall, in the rain, and are better than the hot ones.",
      "When you hand Bernard back you are asked if you had any trouble. 'None,' you say. 'Third gear is lovely.' There is a new postcard behind the visor.",
    ], { id: 'long', title: 'Home by the Long Way', tone: 'bittersweet', glyph: '🚐', line: 'Due back by dark. Nobody said which dark.',
      ask: 'Ask them: where would we go if nobody expected us back?' }, 'dusk'),
    end('end-here', [
      "It was going to be a month. There has been a postcard from Dot, from every place on the wall. You have a bell now, and a bad chair that everybody wants, and opinions about lemons. Tomatoes are growing in Bernard.",
      "Some evenings a van slows down at the top of the lane, and you hear it stop, and think. You light the griddle. It is always two hundred miles.",
    ], { id: 'here', title: 'We Live Here Now', tone: 'triumphant', glyph: '🏡', line: 'Back soon. Help yourselves.',
      ask: 'Ask them: what would our place serve, if it served one thing?' }, 'dusk'),
  ],
};
