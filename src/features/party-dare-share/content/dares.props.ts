// Dares that need one thing nearly every home has. Always together.
// Ids are stable for good: never renumber or reuse one. Retire a card with `retired: true` instead of deleting it.
import type { DareCard } from '../decks';

const cards: DareCard[] = [
  { id: 'dsd-0004', category: 'quest', mood: ['competitive'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Balance a spoon on your nose for ten seconds without breaking eye contact.', props: 'a spoon' },
  { id: 'dsd-0172', category: 'perform', mood: ['silly'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props', 'voice'], text: 'Interview your partner with a spoon as the microphone. Three questions, all about soup.', props: 'a spoon' },
  { id: 'dsd-0173', category: 'perform', mood: ['silly'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props', 'voice'], text: 'Let a sock puppet introduce itself and explain what happened to the other one.', props: 'a sock' },
  { id: 'dsd-0174', category: 'perform', mood: ['playful'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Present a cushion to your partner as a priceless museum piece.', props: 'a cushion' },
  { id: 'dsd-0175', category: 'make', mood: ['playful'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props', 'drawing'], text: "Draw your partner's portrait without looking at the paper.", props: 'a pen and paper' },
  { id: 'dsd-0176', category: 'make', mood: ['cozy'], setting: 'together', depth: 1, heat: 1, minutes: 3, needs: ['props'], text: 'Build the smallest blanket fort that fits both your heads.', props: 'a blanket' },
  { id: 'dsd-0177', category: 'quest', mood: ['competitive'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Crumple some paper into a ball and land it in a mug within three tries.', props: 'some paper and a mug' },
  { id: 'dsd-0178', category: 'words', mood: ['cozy'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props', 'voice'], text: 'Open a book anywhere and read one sentence to your partner as if it were wise advice.', props: 'a book' },
  { id: 'dsd-0179', category: 'words', mood: ['nostalgic'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Pick a word from a random page and tell your partner a memory it brings up.', props: 'a book' },
  { id: 'dsd-0180', category: 'perform', mood: ['silly'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props', 'voice'], text: 'Give a mug a heartfelt farewell. It is leaving on a long voyage.', props: 'a mug' },
  { id: 'dsd-0181', category: 'care', mood: ['romantic'], setting: 'together', depth: 1, heat: 1, minutes: 1, needs: ['props'], text: 'Wrap your partner in a blanket as if they were a very important parcel.', props: 'a blanket' },
  { id: 'dsd-0182', category: 'senses', mood: ['playful'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Study your reflection in a spoon and describe this new person to your partner.', props: 'a spoon' },
  { id: 'dsd-0183', category: 'make', mood: ['competitive'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Put a sock over one hand and sign your name with it. Best of three.', props: 'a sock, a pen and paper' },
  { id: 'dsd-0184', category: 'perform', mood: ['silly'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props', 'movement'], text: 'Carry a cushion across the room as if it were asleep and easily woken.', alt: 'Rock it in your lap and shush everyone.', props: 'a cushion' },
  { id: 'dsd-0185', category: 'words', mood: ['grateful'], setting: 'together', depth: 2, heat: 1, minutes: 3, needs: ['props'], text: 'Write one thing you admire about your partner, fold it up and let them open it.', props: 'a pen and paper' },
  { id: 'dsd-0186', category: 'make', mood: ['adventurous'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Fold a paper aeroplane, name it, and send it to your partner with a wish.', props: 'some paper' },
  { id: 'dsd-0187', category: 'quest', mood: ['competitive'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Hide something small under one of three mugs and shuffle. Your partner gets two guesses.', props: 'three mugs' },
  { id: 'dsd-0188', category: 'make', mood: ['cozy'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Make your partner a bookmark with one encouraging word on it.', props: 'a pen and paper' },
  { id: 'dsd-0189', category: 'quest', mood: ['silly'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Tell your partner about your day while balancing a book on your head.', props: 'a book' },
  { id: 'dsd-0190', category: 'quest', mood: ['competitive'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props', 'movement'], text: 'Roll up some socks and play catch. After every drop, the thrower gets a compliment.', alt: 'Roll them back and forth between you instead.', props: 'a pair of socks' },
  { id: 'dsd-0191', category: 'make', mood: ['dreamy'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Drape a blanket into a landscape and tell your partner who lives there.', props: 'a blanket' },
  { id: 'dsd-0192', category: 'perform', mood: ['playful'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Draw a moustache on some paper, hold it up, and be that person for thirty seconds.', props: 'a pen and paper' },
  { id: 'dsd-0193', category: 'make', mood: ['playful'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Teach your partner a secret code of spoon taps. Two messages will do.', props: 'a spoon' },
  { id: 'dsd-0194', category: 'senses', mood: ['nostalgic'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Hold a mug in both hands and tell your partner about a hot drink you still remember.', props: 'a mug' },
  { id: 'dsd-0195', category: 'make', mood: ['romantic'], setting: 'together', depth: 1, heat: 1, minutes: 3, needs: ['props'], text: "Write your partner's name in your fanciest lettering and hand it over like a diploma.", props: 'a pen and paper' },
  { id: 'dsd-0196', category: 'perform', mood: ['adventurous'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Turn a cushion into a steering wheel and drive your partner somewhere lovely.', props: 'a cushion' },
  { id: 'dsd-0197', category: 'make', mood: ['silly'], setting: 'together', depth: 1, heat: 0, minutes: 3, needs: ['props'], text: 'Dress up a chair with a sock and a scrap of paper. Introduce your new lodger.', props: 'a sock and paper' },
  { id: 'dsd-0198', category: 'words', mood: ['playful'], setting: 'together', depth: 1, heat: 0, minutes: 1, needs: ['props'], text: 'Read out a page number and let your partner invent what happens on that page.', props: 'a book' },
  { id: 'dsd-0199', category: 'make', mood: ['grateful'], setting: 'together', depth: 1, heat: 1, minutes: 3, needs: ['props'], text: 'Tear a medal out of paper and award it to your partner for something they did this week.', props: 'some paper' },
  { id: 'dsd-0200', category: 'quest', mood: ['playful'], setting: 'together', depth: 1, heat: 1, minutes: 1, needs: ['props'], text: 'Spin a pen between you. Whoever it points at gets something nice said about them.', props: 'a pen' },
];

export default cards;
