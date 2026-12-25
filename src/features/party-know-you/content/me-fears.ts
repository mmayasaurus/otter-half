// Brave Spots: 22 cards (5 Splash, 10 Wade, 7 Swim). Everyday to moderate; nothing asks anyone to revisit harm.
import { meCards } from './make';

export const FEARS = meCards('fears', [
  [191, 1, 'A spider is in the bath. What happens next?', ['Glass, card, kind words', 'I shower elsewhere', 'I name it', 'Shouting, then shouting'], 'Spider in the bath', 'silly'],
  [192, 1, 'Which fairground ride is yours?', ['The biggest drop', 'Something that spins gently', 'Dodgems, no mercy', 'Holding the coats'], 'Fairground ride of choice', 'playful'],
  [193, 1, 'Scary film night. Where are you?', ['Eating popcorn, delighted', 'Behind a cushion', 'Explaining how it was done', 'In another room'], 'Scary film position', 'playful'],
  [194, 1, 'An unknown number is ringing. What do you do?', ['Answer, all business', 'Watch it ring out', 'Search the number', 'Answer in a silly voice'], 'When an unknown number rings', 'silly'],
  [195, 2, 'Which would you most like to dodge?', ['Speaking to a full room', 'Phoning a stranger', 'Deep water', 'Being late for something big'], 'The thing to dodge', 'reflective'],
  [196, 1, 'Pick the creature you would rather not meet.', ['Anything with too many legs', 'Anything with no legs', 'A goose', 'A moth, near my face'], 'Creature best avoided', 'silly'],
  [197, 2, 'What takes more nerve than people think?', ['Eating alone in public', 'Returning something', 'Dancing first', 'Asking for help'], 'Takes more nerve than it looks', 'reflective'],
  [198, 2, 'Before something scary, how do you get ready?', ["Prepare until it's dull", 'Do not think, just go', 'Tell someone, then go', 'Loud song, deep breath'], 'Getting ready for scary things', 'reflective'],
  [199, 2, 'Which kind of dark bothers you?', ['A dark wood', 'A dark sea', 'The dark end of a street', 'None, I like the dark'], 'Dark that bothers', 'reflective'],
  [200, 2, 'What were you once scared of and now do easily?', ['Talking to new people', 'Travelling on my own', 'Making a phone call', 'Being bad at something'], 'Old fear, now easy', 'grateful', { ask: 'What changed it?' }],
  [201, 2, 'How are you with heights?', ['Leaning over the edge', 'Fine, if I hold the rail', 'Not past the third rung', 'Fine until I look down'], 'How heights feel', 'playful'],
  [202, 2, 'Which mistake makes you wince for years?', ['A wrong name', 'A message to the wrong chat', 'A joke that fell flat', 'A wave at a stranger'], 'Mistake that still makes one wince', 'silly'],
  [203, 2, 'Meeting a room full of strangers: how do you get through it?', ['Find one kind face', 'Make myself useful', 'Work the whole room', 'Leave early, content'], 'Getting through a full room', 'reflective'],
  [204, 2, 'When has being scared turned out well?', ['Moving somewhere new', 'Saying how I felt', 'Trying out for something', 'Jumping off something'], 'Good outcome of being scared', 'adventurous', { ask: 'Tell me the moment just before.' }],
  [205, 2, 'Something frightens you. What helps first?', ['A hand', 'Facts', 'A joke', 'A minute'], 'Needed when frightened', 'reflective'],
  [206, 3, 'Which would be hardest for you to say out loud?', ['"I need you"', '"I was wrong"', '"I\'m proud of myself"', '"I\'d rather not"'], 'Hardest sentence to say', 'reflective', { ask: 'Which is hardest to hear?' }],
  [207, 3, 'What do you worry about at three in the morning?', ['Something I said', 'People I love', 'Things left undone', 'I sleep like a stone'], 'Three-in-the-morning worry', 'reflective', { topics: ['health'], ask: 'What would help at that hour?' }],
  [208, 3, 'What kind of being misunderstood bothers you most?', ['Being thought cold', 'Being thought careless', 'Being thought too much', 'Being thought fine'], 'Worst way to be misunderstood', 'reflective'],
  [209, 3, 'Which change is hardest for you?', ['A goodbye', 'A new beginning', 'Not knowing yet', 'Everything staying put'], 'Hardest kind of change', 'reflective'],
  [210, 3, 'Where are you braver than you look?', ['When someone needs me', "When it's my own idea", "When I'm angry", 'When nobody is watching'], 'Braver than it looks', 'grateful'],
  [211, 3, 'What are you a little afraid of being?', ['Ordinary', 'A bother', 'In the way of change', 'Too late'], 'A little afraid of being', 'reflective', { ask: 'What would you say to a friend who said that?' }],
  [212, 3, 'What makes it easier to tell someone something hard?', ['Walking side by side', 'Writing it down first', 'The dark', 'Them going first'], 'What makes hard things sayable', 'reflective'],
]);
