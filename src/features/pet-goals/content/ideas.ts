// The ideas library: 120 small goals, fifteen for each area. Import it lazily (`loadIdeas` in ../hooks).
//
// Every tiny version takes two minutes or less, needs nothing special, and works sitting or lying down. No idea
// assumes a household, a job, a budget, a garden or a particular body. Nothing here is about weight, diet,
// performance or treatment.
import type { Schedule } from '@/kits/pet-cove-kit';
import type { AreaId } from './areas';

export interface GoalIdea {
  id: string;
  area: AreaId;
  /** starts with a verb, at most 40 characters */
  title: string;
  icon: string;
  /** at most 50 characters */
  tiny: string;
  schedule: Schedule;
  /** suggested cue, without its "After I" */
  anchorCue?: string;
  /** a key into the launch catalog */
  launchId?: string;
  /** 2 to 4 lower-case search words */
  tags: string[];
  lowEnergy?: boolean;
  /** offered on the empty Today screen: exactly three */
  starter?: boolean;
}

type Part = NonNullable<Schedule['part']>;
type Extra = Pick<GoalIdea, 'anchorCue' | 'launchId' | 'lowEnergy' | 'starter'>;

const daily = (part: Part = 'any'): Schedule => ({ kind: 'daily', part });
const weekly = (times: number, part: Part = 'any'): Schedule => ({ kind: 'times-per-week', times, part });
const every = (n: number, part: Part = 'any'): Schedule => ({ kind: 'every-n-days', n, part });
const on = (weekdays: number[], part: Part = 'any'): Schedule => ({ kind: 'weekdays', weekdays, part });
const whenever: Schedule = { kind: 'anytime', part: 'any' };
const MON_FRI = [1, 2, 3, 4, 5];

const low: Extra = { lowEnergy: true };

/** Rows of one area: [id without the area, icon, title, tiny version, schedule, tags, extras]. */
type Row = [string, string, string, string, Schedule, string, Extra?];
const area = (id: AreaId, rows: Row[]): GoalIdea[] =>
  rows.map(([key, icon, title, tiny, schedule, tags, extra]) => ({ id: `${id}-${key}`, area: id, title, icon, tiny, schedule, tags: tags.split(' '), ...extra }));

export const IDEAS: readonly GoalIdea[] = [
  ...area('body', [
    ['water', '💧', 'Drink a glass of water', 'Take three sips', daily('morning'), 'drink thirst kettle', { ...low, starter: true, anchorCue: 'put the kettle on' }],
    ['reach', '🦦', 'Stretch like a waking otter', 'One long reach, arms up or out', daily('morning'), 'stretch wake arms', low],
    ['shoulders', '🙆', 'Let my shoulders drop', 'Lift them once, then let go', daily('afternoon'), 'neck tension desk', low],
    ['breakfast', '🥣', 'Eat something in the morning', 'One bite of anything', daily('morning'), 'breakfast food eat', { anchorCue: 'get dressed' }],
    ['teeth', '🪥', 'Brush my teeth without rushing', 'Rinse with a mouthful of water', daily('evening'), 'teeth wash bedtime'],
    ['song', '🎶', 'Move for the length of one song', 'Tap along with your fingers', daily(), 'dance music move'],
    ['hands', '👐', 'Give my hands a rest', 'Open and close them five times', daily(), 'fingers wrists typing', low],
    ['sit', '🪑', 'Change how I am sitting', 'Wriggle once, then settle', on(MON_FRI, 'afternoon'), 'posture desk back', { anchorCue: 'finish lunch' }],
    ['outing', '🚶', 'Go once around the block', 'Get as far as the door', weekly(3, 'afternoon'), 'walk wheel fresh roll'],
    ['colour', '🥕', 'Eat something colourful', 'Name a colour you fancy eating', weekly(4), 'food fruit vegetables'],
    ['release', '🪢', 'Tense up, then let it all go', 'Squeeze your fists, then open them', weekly(3, 'evening'), 'muscles relax tension', { launchId: 'release' }],
    ['soak', '🛁', 'Take the long, warm wash', 'Run warm water over your hands', every(4, 'evening'), 'bath shower warm'],
    ['roll', '🌀', 'Loosen up from top to toe', 'Roll your ankles or your wrists', every(2), 'stretch joints mobility'],
    ['moisturise', '🧴', 'Look after my skin', 'Rub your hands together, slowly', daily('evening'), 'skin cream face'],
    ['favourite', '🕺', 'Move in a way I enjoy', 'Picture yourself doing it', whenever, 'swim dance sport move'],
  ]),
  ...area('rest', [
    ['screens', '🌙', 'Put screens down before bed', 'Phone face down for one minute', daily('evening'), 'phone sleep bedtime', { starter: true, anchorCue: 'plug my phone in' }],
    ['ten', '🛋️', 'Lie down for ten, no agenda', 'Close your eyes for five breaths', weekly(3, 'afternoon'), 'nap pause lie', low],
    ['breath', '🌊', 'Breathe slowly for a few minutes', 'One slow breath', daily(), 'breathing calm slow', { ...low, launchId: 'breath-even' }],
    ['lights', '🕯️', 'Dim the lights early', 'Turn one light off', daily('evening'), 'lamp evening sleep'],
    ['bedtime', '🛏️', 'Be in bed by my own bedtime', 'Say out loud when that is', daily('evening'), 'sleep night early'],
    ['between', '⏸️', 'Leave a gap between two things', 'Three breaths before the next one', daily(), 'pause break transition', low],
    ['stare', '🪟', 'Stare out of a window', 'Rest your eyes on something far off', daily('afternoon'), 'eyes daydream pause', low],
    ['lantern', '🏮', 'Wind down on purpose', 'Get under something soft', daily('evening'), 'bedtime calm night', { launchId: 'winddown' }],
    ['unhurry', '🐌', 'Start one morning slowly', 'Stay put for one more minute', on([6, 0], 'morning'), 'weekend slow lie-in'],
    ['sound', '🌧️', 'Listen to rain or waves', 'Listen to the room for a minute', weekly(3, 'evening'), 'soundscape noise calm', { ...low, launchId: 'sound' }],
    ['early', '🧦', 'Get comfy clothes on early', 'Take off one scratchy thing', weekly(3, 'evening'), 'pyjamas cosy clothes', { anchorCue: 'get home' }],
    ['cancel', '🍃', 'Take one thing off my list', 'Pick the thing. Leave it at that', weekly(1), 'less plans space'],
    ['bed', '🧺', 'Make my bed somewhere I want to be', 'Smooth out one pillow', every(7), 'sheets pillow fresh'],
    ['nothing', '🫥', 'Do nothing, on purpose', 'Two minutes of not much', whenever, 'idle pause lazy', low],
    ['warm-drink', '🍵', 'Finish a drink while it is warm', 'Hold something warm for a moment', daily(), 'tea coffee mug'],
  ]),
  ...area('mind', [
    ['name', '🫧', 'Name one feeling', 'Pick the nearest word', daily(), 'mood emotion checkin', { ...low, launchId: 'checkin' }],
    ['page', '📖', 'Write half a page', 'Write one line, any line', weekly(3, 'evening'), 'journal diary writing', { launchId: 'page' }],
    ['three', '🌼', 'Find three good bits of today', 'Find one', daily('evening'), 'gratitude thanks good', { launchId: 'gratitude' }],
    ['five', '🖐️', 'Notice five things I can see', 'Notice one, properly', daily(), 'grounding present senses', { ...low, launchId: 'grounding' }],
    ['worry', '🫙', 'Park a worry on paper', 'Say the worry in five words', every(2, 'evening'), 'anxious list thoughts'],
    ['kind', '💬', 'Say something kind to myself', 'Say "that was a lot"', daily(), 'self kindness voice', low],
    ['read', '📚', 'Read a few pages of something', 'Read one paragraph', daily('evening'), 'book reading quiet', { anchorCue: 'get into bed' }],
    ['quiet', '🤫', 'Sit in the quiet for a bit', 'Count four breaths', daily('morning'), 'meditate still silence', low],
    ['news', '📰', 'Choose when I read the news', 'Close one tab', daily(), 'headlines scrolling phone'],
    ['learn', '🧠', 'Learn one small odd fact', 'Wonder about something out loud', weekly(3), 'curious trivia study'],
    ['proud', '🏅', 'Write down a thing I handled', 'Think of it and nod', on([5], 'evening'), 'proud wins confidence'],
    ['question', '❓', 'Ask myself what I need today', 'Answer: food, rest, or company?', daily('morning'), 'needs check morning', { anchorCue: 'wake up' }],
    ['help', '🛟', 'Talk to someone who listens well', 'Think of who that would be', whenever, 'support talk listen'],
    ['tangle', '🧶', 'Untangle one thought in writing', 'Write the first messy sentence', weekly(1), 'think clarity journal'],
    ['notice', '🔎', 'Catch one harsh thought and soften it', 'Add "right now" to the end of it', every(3), 'reframe self-talk gentle'],
  ]),
  ...area('home', [
    ['surface', '🧽', 'Clear one surface', 'Put one thing back where it lives', every(2), 'tidy table clean', low],
    ['curtains', '🪟', 'Let the daylight in', 'Turn towards the light', daily('morning'), 'curtains blinds light', { ...low, anchorCue: 'wake up' }],
    ['dishes', '🍽️', 'Do the dishes in one go', 'Rinse one cup', daily('evening'), 'washing-up kitchen sink'],
    ['laundry', '👕', 'See one load of laundry through', 'Put one thing in the basket', weekly(1), 'washing clothes fold'],
    ['bin', '🗑️', 'Take the rubbish out', 'Drop one thing in the bin', every(3), 'trash recycling bags'],
    ['plant', '🪴', 'Water something green', 'Check how one leaf is doing', every(4, 'morning'), 'plant leaves water'],
    ['tomorrow', '🎒', 'Set out one thing for tomorrow', 'Decide what it is', daily('evening'), 'prepare bag clothes', { anchorCue: 'brush my teeth' }],
    ['floor', '🧹', 'Sweep the bit I walk on most', 'Pick one thing up, or point at it', every(4), 'vacuum broom floor'],
    ['fridge', '🧊', 'Check what is in the fridge', 'Think of one thing to use up', weekly(2, 'afternoon'), 'food kitchen leftovers'],
    ['corner', '🪺', 'Make one corner nicer', 'Straighten something within reach', weekly(1), 'cosy decorate corner'],
    ['post', '📬', 'Deal with the paper pile', 'Look at the top one only', weekly(1), 'letters mail paper'],
    ['cook', '🍲', 'Cook something simple', 'Decide what sounds good', weekly(3, 'evening'), 'dinner food meal'],
    ['reset', '✨', 'Reset one room for ten minutes', 'Plump one cushion', daily('evening'), 'tidy evening living-room'],
    ['fix', '🔧', 'Mend the small annoying thing', 'Name the annoying thing', whenever, 'repair fix broken'],
    ['air', '🍃', 'Swap the stale air for fresh', 'Take one deep breath by a window', daily('morning'), 'window fresh room', low],
  ]),
  ...area('connection', [
    ['hello', '✉️', 'Send one honest hello', 'Reply to a message you\'ve been sitting on', weekly(3), 'message text friend', { starter: true }],
    ['call', '📞', 'Ring someone I like', 'Pick who it would be', weekly(1, 'evening'), 'phone friend family'],
    ['thanks', '🙏', 'Thank someone and say what for', 'Think of the person and the thing', weekly(2), 'gratitude appreciate note'],
    ['ask', '👂', 'Ask a question and really listen', 'Ask "and how was that?"', daily(), 'listen curious talk'],
    ['neighbour', '👋', 'Greet someone nearby', 'A nod counts', daily(), 'neighbour stranger smile', low],
    ['memory', '📷', 'Send a friend an old photo', 'Find one that makes you smile', every(7), 'photo memory friend'],
    ['birthday', '🎂', 'Look up whose birthday is next', 'Name one birthday you know', every(14), 'birthday family date'],
    ['plan', '🗓️', 'Suggest a plan to a friend', 'Think of one easy thing to do', every(10), 'meet plan friend'],
    ['help-ask', '🪝', 'Ask for a hand with something', 'Name the thing you would hand over', weekly(1), 'help support share'],
    ['self', '🪞', 'Treat myself like a good friend', 'Ask "what would I tell them?"', daily(), 'self kind friend', low],
    ['family', '🧵', 'Check in with someone from way back', 'Send one emoji', weekly(1), 'family old-friend message', low],
    ['compliment', '🌟', 'Say the nice thing out loud', 'Think it on purpose first', daily(), 'compliment praise kind'],
    ['partner-hug', '🫂', 'Share one unhurried hug', 'Send a hug in words', daily(), 'partner hug close'],
    ['partner-ask', '🌅', 'Ask my partner about one thing today', 'Send "tell me one bit of today"', daily('evening'), 'partner talk day'],
    ['partner-phone', '📵', 'Eat one meal with no phones about', 'Phone away for the first bite', daily('evening'), 'partner meal dinner'],
  ]),
  ...area('play', [
    ['pointless', '🎈', 'Do something pointless and fun', 'Hum one chorus', weekly(2, 'evening'), 'silly fun joy'],
    ['doodle', '✏️', 'Doodle something badly', 'Draw one squiggle in the air', daily(), 'draw art sketch', low],
    ['tune', '🎧', 'Play one song I love, loudly enough', 'Hear the first line in your head', daily(), 'music listen favourite', low],
    ['make', '🧩', 'Spend a while on my hobby', 'Look at it fondly for a minute', weekly(2, 'evening'), 'craft hobby make'],
    ['laugh', '😹', 'Watch one thing that makes me laugh', 'Remember the last thing that did', daily('evening'), 'funny comedy video', low],
    ['sing', '🎤', 'Sing where nobody is grading me', 'One line, any volume', daily(), 'sing shower voice'],
    ['game', '🎲', 'Play a round of something', 'Think of a number. Guess it. Win', daily(), 'game puzzle cards'],
    ['new', '🗺️', 'Try one thing I have never tried', 'Choose what it could be', weekly(1), 'new explore try'],
    ['story', '🐙', 'Make up a story about a stranger', 'Give them a name and a secret', whenever, 'imagine story invent'],
    ['taste', '🍓', 'Eat the treat slowly', 'Describe a taste you love', weekly(2), 'treat taste savour'],
    ['collect', '🐚', 'Collect one nice small thing', 'Spot one from where you are', every(3), 'shell pebble find'],
    ['dress', '🧣', 'Wear the thing I am saving for best', 'Decide which thing it is', every(5, 'morning'), 'clothes colour dress', { anchorCue: 'get dressed' }],
    ['film', '🍿', 'Rewatch an old favourite', 'Quote one line from it', whenever, 'film series cosy'],
    ['face', '🤪', 'Pull a face in the mirror', 'Pull it anyway, no mirror', daily('morning'), 'silly mirror morning', { ...low, anchorCue: 'brush my teeth' }],
    ['build', '🏰', 'Build something that will fall down', 'Balance one thing on another', whenever, 'stack build blocks'],
  ]),
  ...area('work', [
    ['onething', '📌', 'Pick today\'s one thing', 'Write it on anything nearby', on(MON_FRI, 'morning'), 'priority focus plan', { anchorCue: 'sit down to start' }],
    ['focus', '🪡', 'Do one stretch of single focus', 'Close everything but one thing', on(MON_FRI, 'morning'), 'focus deep loom', { launchId: 'focus' }],
    ['stop', '🚪', 'Stop at a time I chose', 'Say when you will stop', on(MON_FRI, 'evening'), 'finish boundary evening', { anchorCue: 'close my laptop' }],
    ['break', '☕', 'Take a proper break', 'Look away for twenty seconds', daily('afternoon'), 'pause lunch rest', low],
    ['lunch', '🥪', 'Eat lunch away from the task', 'Turn away for the first bite', daily('afternoon'), 'lunch food break'],
    ['admin', '🗂️', 'Do one dull bit of admin', 'Open it and read the first line', on([2, 4]), 'forms bills paperwork'],
    ['inbox', '📥', 'Answer three messages', 'Answer one with one line', daily('morning'), 'email inbox reply'],
    ['done', '✅', 'List what got done', 'Name one thing that did', daily('evening'), 'review finished day', low],
    ['ugly', '🥔', 'Make a rough first version', 'Write the worst first sentence', weekly(3), 'draft start create'],
    ['ask', '🙋', 'Ask the question I am sitting on', 'Write the question down', weekly(1), 'question unstuck colleague'],
    ['desk', '🖊️', 'Leave a kind note for tomorrow me', 'Three words will do', daily('evening'), 'handover note tomorrow'],
    ['study', '🎓', 'Study for twenty minutes', 'Reread one line of your notes', weekly(4), 'learn course revise'],
    ['no', '🧱', 'Say no to one extra thing', 'Practise the sentence once', weekly(1), 'boundary decline less'],
    ['start', '🌱', 'Begin with the easiest bit', 'Find the easiest bit', daily('morning'), 'start momentum easy', low],
    ['care', '🫶', 'Count caring for others as work', 'Say "that was work, too"', daily(), 'caring family effort', low],
  ]),
  ...area('outside', [
    ['lookup', '🌤️', 'Step outside and look up', 'Open a window and breathe it in', daily('afternoon'), 'sky air fresh', low],
    ['daylight', '☀️', 'Get some daylight before noon', 'Face the nearest window', daily('morning'), 'sun light morning', low],
    ['tree', '🌳', 'Visit a tree I like', 'Picture it in this weather', weekly(1), 'tree park nature'],
    ['bird', '🐦', 'Listen out for one bird', 'Listen for ten seconds', daily('morning'), 'bird song nature', low],
    ['water', '🦆', 'Go and see some water', 'Remember the last sea you saw', every(10), 'river sea pond lake'],
    ['moon', '🌔', 'Find the moon', 'Guess what shape it is tonight', daily('evening'), 'moon night stars', low],
    ['bench', '🪑', 'Sit outside for five minutes', 'Feel the air on your hands', weekly(3, 'afternoon'), 'bench sun sit'],
    ['route', '🧭', 'Take a different way there', 'Look one way you usually don\'t', on([1, 3, 5]), 'route explore walk'],
    ['weather', '🌦️', 'Go out in whatever weather it is', 'Describe the weather in one word', daily(), 'rain wind weather'],
    ['green', '🌿', 'Notice something growing', 'Find one green thing in sight', daily(), 'plants weeds green', low],
    ['sunset', '🌇', 'Watch the light go', 'Watch the sky for one minute', weekly(2, 'evening'), 'sunset dusk evening'],
    ['litter', '🧤', 'Leave a place a little better', 'Think of a place worth it', every(14), 'litter clean kind'],
    ['breakfast', '🧇', 'Have a drink or a bite outdoors', 'Have one sip by the window', weekly(1, 'morning'), 'picnic coffee outdoors'],
    ['season', '🍂', 'Spot one sign of the season', 'Name what this month smells like', every(4), 'season autumn spring'],
    ['stars', '🌌', 'Look for stars before bed', 'Close your eyes and picture some', daily('evening'), 'stars night sky'],
  ]),
];

export function ideaById(id: string | null | undefined): GoalIdea | undefined {
  return IDEAS.find((i) => i.id === id);
}
