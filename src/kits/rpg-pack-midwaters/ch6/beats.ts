import type { SceneDef } from '@/kits/rpg-engine';
import { banter, barnaby, choice, crossroads, give, goto, is, line, nameStar, opt, pick, pull, say, scene, set, spotlight, toast, unset } from '../shared/build';

const regionId = 'the-becalm';

export const inserts = [
  ...barnaby('short-oar', 'barnaby-oar', 'spare-line',
    'You appear to be one oar short. I am one oar long. Funny old sea.', 'No charge. I will put it on your tab. There is no tab.'),
  ...barnaby('short-jar', 'barnaby-jar', 'spare-line',
    'You had a jar. Now you have a lid. I have seen this before, and it was also you.', 'Have some line. You can tie it round the next one. They run, you know.'),
];

/** Said on the first day, and again on the second, to the letter. Nobody in the scene remarks on it (spec 8). */
const AGAIN = [
  line('ch6-gale', 'That is the news. It is good news. It is the same news.'),
  line('ch6-barley', 'Same loaf as yesterday. I got it right one spring and saw no reason to stop.'),
  line('ch6-breeze', 'Is it true about wind? You can tell me. I will not be cross.'),
  say('The water is so flat that the evening arrives twice, once from above and once from underneath.'),
];

export const beats: SceneDef[] = [
  scene('ch6-b1', 'Flat Calm', { regionId, kind: 'beat', est: 110,
    alt: 'A town of old ships moored hull to hull on water like glass.',
    yarn: 'We have come to the Becalm. I would describe the wind but there is not one.' }, {
    start: [
      say('The Ropewalk, early. For once it is not out of biscuits. There is a tin of them on the bench, still hot, quite gray.'),
      line('marigold-bilge', 'For the road. Do not thank me. Do not, on any account, dunk them. They sink, and they take the tea with them.'),
      line('marigold-bilge', 'Come back in one piece. Two pieces. You know what I mean. Off you go.'),
      banter('ch6-banter'),
      say('An hour out, the wind stops. It does not drop. It stops, like somebody who has just seen a nice bench.'),
      line('oona-tack', 'Captain Oona Tack goes no further! There is nothing to go further with! There are oars! Captain Oona Tack believes in you!'),
      spotlight('brawn', 3, '{hero} takes both oars. The boat goes round once, politely, before anybody says anything.'),
      say('A town is moored in the calm: forty ships, hull to hull, with washing between the masts and geraniums in the portholes.'),
      line('ch6-gale', 'Arrivals: two. First this decade. Departures: none.'),
      ...AGAIN,
      choice('tour', 'alternate', [opt('bread', 'Try the loaf', 'bread'), opt('view', 'Admire the view', 'view')]),
    ],
    bread: [say('It is the best bread either of you has had. There is no trick to it. You wait for the trick, and have another slice.'), goto('join')],
    view: [line('ch6-figurehead', 'To the west: sea. Flat. A fine example. I have watched it for forty years, and it has not once let me down.'), goto('join')],
    join: [
      line('hero-b', 'If you sit still here for a minute, you get up feeling as if you had slept.'),
      line('hero-a', 'Then let us sit still for a minute.'),
      line('fray', '(Fray goes for a short walk round the deck, and comes back from the other side.)'),
      give({ flags: { arrived: 1 } }),
    ],
  }),

  scene('ch6-b2', 'Same Again', { regionId, kind: 'beat', est: 120, together: true,
    alt: 'A cabin with a round window, two bedrolls, and a loaf on the sill.',
    yarn: 'Day 3 at the Becalm. Or day 2 again. The bread was excellent both times.' }, {
    start: [
      say('You wake in a berth with a round window. There is a warm loaf on the sill. Neither of you put it there.'),
      line('ch6-gale', 'Arrivals: none. Departures: none.'),
      ...AGAIN.slice(0, 2),
      banter('ch6-banter'),
      line('hero-a', 'Shall we go and look at the water?'),
      line('hero-b', 'We could. It will still be there.'),
      say('You go and look at the water. It is still there.'),
      ...AGAIN.slice(2),
      line('fray', '(Fray walks to the bow. A little later, Fray arrives from the stern.)'),
      say('There is a concert at dusk. The band knows three songs. Afterward Gale walks you back, slowly, which is the only way Gale walks.'),
      line('ch6-gale', 'The berth is yours for as long as you like.'),
      say('You could have one more day of this. Or you could go and see where the current goes, since it is going somewhere.'),
      crossroads('ch6-c1', [
        opt('a', 'One more day', 'stay', { way: 'a', set: [['stayed', 1]] }),
        opt('b', 'Follow the current', 'follow', { way: 'b', set: [['stayed', 2]] }),
        opt('heart', 'Learn the songs', 'songs', { way: 'a', needs: { trait: 'heart', atLeast: 2 }, set: [['stayed', 1]] }),
        opt('finesse', 'Float a cork on it', 'cork', { way: 'b', needs: { trait: 'finesse', atLeast: 2 }, set: [['stayed', 2]] }),
      ]),
    ],
    songs: [say('By midnight you have all three, and a harmony. The band asks, shyly, if it is allowed.'), goto('stay')],
    cork: [say('It sits for a moment. Then it sets off, unhurried, like somebody who knows the way. You note the direction.'), goto('follow')],
    stay: [line('ch6-gale', 'One more day. I will put it in the log. Under Good.'), goto('end')],
    follow: [line('ch6-gale', 'The current. Of course. It goes that way. Take the loaf.'), goto('end')],
    end: [line('ch6-breeze', 'If you see any wind, would you ask it if it is real? And write down exactly what it says?')],
  }),

  scene('ch6-v3', 'An Easy Walk', { regionId, kind: 'vignette', est: 20,
    alt: 'A ribbon of smooth current running along a line of moored hulls.',
    yarn: 'We followed the current. It is the easiest walk I have ever written down.' }, {
    start: [
      ...inserts,
      say('The current runs along the hulls, slow and sure, about the width of two people. You follow it from deck to deck.'),
      say('It is an easy walk. It is always slightly downhill, which is a strange thing for the sea to manage.'),
      line('fray', '(Fray keeps running on ahead, and keeps turning up again from the other direction, a little out of breath.)'),
      line('both', 'Not far now.'),
    ],
  }),

  scene('ch6-b3', 'The Long Way Round', { regionId, kind: 'beat', est: 115,
    alt: 'A cabin with a round window, two bedrolls, and a loaf on the sill.',
    yarn: 'We walked for a day and a half and arrived. I recognized the wallpaper.' }, {
    start: [
      ...inserts,
      say('A day and a half of easy walking. You come to a berth with two bedrolls in it.'),
      say('There is a round window. There is a loaf on the sill, still warm.'),
      line('hero-a', 'Somebody has the same socks as me.'),
      line('hero-b', 'Those are your socks.'),
      banter('ch6-banter'),
      say('The current has never stopped. It goes round. It is a circle, perfect and comfortable, and you have walked all of it.'),
      line('ch6-gale', 'Arrivals: two. Very good. I had you down for about now. You had that extra day.', is('stayed', 1)),
      line('ch6-gale', 'Arrivals: two. Very good. I had you down for about now. You had said you would look.', is('stayed', 2)),
      line('fray', '(Fray comes in by the door, and then, somehow, by the window.)'),
      spotlight('wits', 3, '{hero} draws the walk on the back of a biscuit. It is the only thing the biscuits have been good for.'),
      say('In the middle of the ring something is turning. You row out to it. It is made of ordinary things, going round and round.'),
      say('A morning with nothing in it. A joke that got better the ninth time. A walk to see the water. They are your days. All of them are good ones.'),
      line('ch6-barley', 'Yes, that is where they go. I have forty years in there. I would not take one of them out.'),
      line('hero-a', 'Nor would we.'),
      say('A Mooring runs out of the middle, toward the rest of the sea. This end of it goes round with the days. So the far end has gone slack.'),
      line('ch6-gale', 'Ah. That would be the line. I had wondered why the lamp was off.'),
      say('Two mugs come past, going round, quite slowly. A minute later they come past again.'),
    ],
  }),

  scene('ch6-b4', 'Round and On', { regionId, kind: 'tieup', est: 120, together: true,
    alt: 'A turtle at a desk on a deck, writing on a page that has always been blank.',
    yarn: 'Departures: two. Arrivals: expected. I have copied it out twice, because I liked it.' }, {
    start: [
      say('The Rut has let go of the mugs, but the water is still leaning round to the left.'),
      line('ch6-breeze', 'Something just touched my face. What was that?'),
      line('ch6-gale', 'I like it going round. It is only that it might go round, and then on.'),
      line('hero-a', 'I will take the inside.'),
      line('hero-b', 'Then I will be wherever it is not expecting me.'),
      pull('pull', 'ch6-pull'),
      say('The Mooring draws tight. The line from the Becalm lights, all the way out, and at the far end something lights back.'),
      say('The circle has become a spiral. The town is exactly where it was. A leaf goes round it once, and then sets off.'),
      banter('ch6-banter'),
      line('fray', '(Fray sets off for a short walk, and comes back the same way. Fray is astonished. Fray does it again.)'),
      give({ codex: [{ kind: 'legend', id: 'ch6-hh-6' }, { kind: 'legend', id: 'ch6-hh-7' }] }),
      say('Gale opens the log at a page that has only ever had one word on it, at the top. The word is Departures. Gale picks up the pen.'),
      line('ch6-gale', 'Departures: two. Arrivals: expected.'),
      line('ch6-gale', 'And for the log. You two. What is your pace?'),
      crossroads('ch6-c2', [
        opt('knot', 'A knot a day', 'knot', { set: [['pace', 1]] }),
        opt('weekends', 'Long weekends', 'weekends', { set: [['pace', 2]] }),
        opt('wind', 'As the wind says', 'wind', { set: [['pace', 3]] }),
      ]),
    ],
    knot: [say('Gale reads it back: "A knot a day." It sounds very well.'), goto('end')],
    weekends: [say('Gale reads it back: "Long weekends." It sounds very well.'), goto('end')],
    wind: [say('Gale reads it back: "As the wind says." It sounds very well.'), goto('end')],
    end: [
      line('ch6-gale', 'A knot a day. I will look for you at teatime.', is('pace', 1)),
      line('ch6-gale', 'Long weekends. I will air the berth on Fridays.', is('pace', 2)),
      line('ch6-gale', 'As the wind says. I had better find out what it says things in.', is('pace', 3)),
      line('ch6-gale', 'And if it changes, it changes. The log has an eraser. It is the most used thing on this desk.'),
    ],
  }),

  scene('ch6-fest', 'Tuesday, With Additions', { regionId, kind: 'festival', est: 100, together: true,
    alt: 'A band on a hatch cover under a string of lamps, and a very long table.',
    yarn: 'It was the usual concert. I have heard it four times now. I cried at the same place.' }, {
    start: [
      say('It is Tuesday. There is the usual concert, at the usual hour, on the usual hatch. Every chair is where it was.'),
      line('ch6-barley', 'Same loaf as yesterday. There are more of you, so there is more of it.'),
      say('Three songs. Then the band looks at each other, and plays a fourth. It is yours. They have put a drum in it.', set('fourth-song')),
      say('Three songs. Then the band looks at each other, and tries for a fourth. It is mostly the second one. It gets a very big hand.', unset('fourth-song')),
      line('oona-tack', 'Captain Oona Tack is here! There is a breeze! It is a small one! Captain Oona Tack came in on it sideways!'),
      line('ch6-breeze', 'I have been outside in it all day. It goes round you. It does not even mind that you are there.'),
      line('ch6-figurehead', 'To the west: sea. A ripple. I repeat, a ripple. I am quite all right. Somebody hold my lamp.'),
      line('fray', '(Fray dances with everybody, in order, and then with everybody, in the other order.)'),
      line('hero-a', 'We have danced to this one three times.'),
      line('hero-b', 'I was not counting. Four.'),
      line('sorrel-quay', 'We used to know this one. The second one. We were dreadful at it. I will just stay until it is over.'),
      toast('toast'),
      say('The water is still flat enough to hold the sky. There is one star in it more than there was on Monday, and nobody has called it anything yet.'),
      nameStar('star'),
      line('ch6-gale', 'Arrivals: one.'),
      say('Three of the party have a small bag with them. They each say it is nothing. They each ask how far it is to the Ropewalk.'),
      pick('lodger', 'ch6-bunk'),
      line('dabble', 'Marigold asked if anybody had eaten the biscuits. I said they had been extremely useful.'),
    ],
  }),
];
