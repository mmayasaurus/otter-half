// Warm shares: loaded only while both partners have Warm switched on.
// Ids are stable for good: never renumber or reuse one. Retire a card with `retired: true` instead of deleting it.
import type { ShareCard } from '../decks';

const cards: ShareCard[] = [
  { id: 'dsws-0001', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: "What do I do that gets your attention in that way, even when I'm not trying?" },
  { id: 'dsws-0002', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'When did you last want to be closer to me and keep it to yourself?', followUps: ['Ask them: what would have made it easy to say?'] },
  { id: 'dsws-0003', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'What part of an ordinary evening most often makes you want to be close?' },
  { id: 'dsws-0004', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'What is a signal of yours you wish I picked up on sooner?', followUps: ['Ask them: how would you like it answered?'] },
  { id: 'dsws-0005', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'What kind of kiss hello do you like best from me?' },
  { id: 'dsws-0006', category: 'closer', mood: ['playful'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Which of my ordinary outfits do you have completely unreasonable feelings about?' },
  { id: 'dsws-0007', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'How do you like to be asked, when I want to be close?', followUps: ['Ask them: which words work best?'] },
  { id: 'dsws-0008', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'When have I looked at you in a way you still think about?' },
  { id: 'dsws-0009', category: 'closer', mood: ['playful'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Which is your least subtle way of getting my attention?', followUps: ['Ask them: does it work?'] },
  { id: 'dsws-0010', category: 'closer', mood: ['cozy'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Which is better before sleep: talking in the dark, or not talking at all?' },
  { id: 'dsws-0011', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'What helps you switch from a busy day to being close?', followUps: ['Ask them: what gets in the way of it?'] },
  { id: 'dsws-0012', category: 'closer', mood: ['dreamy'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Describe an evening when neither of us has to be anywhere until noon.' },
  { id: 'dsws-0013', category: 'closer', mood: ['reflective'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Is there something you like that you have never found the moment to tell me?' },
  { id: 'dsws-0014', category: 'closer', mood: ['cozy'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'What do you love about the way we fit together on a sofa?' },
  { id: 'dsws-0015', category: 'closer', mood: ['playful'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Which of my looks means trouble, in the best way?' },
  { id: 'dsws-0016', category: 'closer', mood: ['cozy'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Your perfect unhurried morning with me: what does it include?', followUps: ['Ask them: what is the first thing you would say?'] },
  { id: 'dsws-0017', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'When do you feel most wanted by me?', followUps: ['Ask them: what does it do to the rest of your day?'] },
  { id: 'dsws-0018', category: 'closer', mood: ['silly'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], needs: ['shared-history'], text: 'What is the funniest thing that has happened to us while trying to be romantic?' },
  { id: 'dsws-0019', category: 'closer', mood: ['reflective'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'How can I tell when you need space, and when you would like me to come closer?' },
  { id: 'dsws-0020', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: "Which compliment from me makes you blush, even when you pretend it doesn't?" },
  { id: 'dsws-0021', category: 'closer', mood: ['dreamy'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'If I planned a whole evening around what you enjoy, what should I get right first?' },
  { id: 'dsws-0022', category: 'closer', mood: ['playful'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'How would you like me to make the first move tonight?' },
  { id: 'dsws-0023', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Which music puts you in the mood to be close?' },
  { id: 'dsws-0024', category: 'closer', mood: ['cozy'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Which kind of touch calms you, and which kind does the opposite, nicely?' },
  { id: 'dsws-0025', category: 'closer', mood: ['adventurous'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Where, outside our usual four walls, would you like a proper kiss?' },
  { id: 'dsws-0026', category: 'closer', mood: ['reflective'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'What makes it easy for you to say "not tonight", and to hear it kindly?', followUps: ['Ask them: what is a good way to say it to you?'] },
  { id: 'dsws-0027', category: 'closer', mood: ['romantic'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Tell me about a time you could not stop smiling at me.' },
  { id: 'dsws-0028', category: 'closer', mood: ['playful'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'You leave a note for me to find in a pocket. What does it say?' },
  { id: 'dsws-0029', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Which wish of yours about closeness should I keep in mind?' },
  { id: 'dsws-0030', category: 'closer', mood: ['nostalgic'], depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], needs: ['shared-history'], text: 'Which early evening of ours can still give you butterflies?', followUps: ['Ask them: what were you hoping would happen?'] },
  { id: 'dsws-0031', category: 'closer', mood: ['cozy'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'How do you most like to fall asleep beside me?' },
  { id: 'dsws-0032', category: 'closer', mood: ['competitive'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Set the two of us one challenge for tonight that we would both enjoy.' },
  { id: 'dsws-0033', category: 'closer', mood: ['romantic'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy', 'body'], text: "On a day when you don't expect it, what makes you feel attractive?" },
  { id: 'dsws-0034', category: 'closer', mood: ['playful'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Which word or nickname from me works on you a little too well?' },
  { id: 'dsws-0035', category: 'closer', mood: ['dreamy'], depth: 3, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Say there were no clocks and no phones tonight. Where would the evening go?' },
  { id: 'dsws-0036', category: 'closer', mood: ['silly'], depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Name the most romantic thing either of us has ever done by accident.' },
];

export default cards;
