// Warm dares: words and small gestures, offered. Loaded only while both partners have Warm switched on.
// Ids are stable for good: never renumber or reuse one. Retire a card with `retired: true` instead of deleting it.
import type { DareCard } from '../decks';

const cards: DareCard[] = [
  { id: 'dswd-0001', category: 'words', mood: ['romantic'], setting: 'together', depth: 3, heat: 2, minutes: 1, topics: ['intimacy'], needs: ['voice'], text: "Whisper one thing you'd like tonight to include. One sentence, then ten seconds of quiet." },
  { id: 'dswd-0002', category: 'senses', mood: ['playful'], setting: 'together', depth: 1, heat: 2, minutes: 3, topics: ['intimacy'], text: "Trace a short word on your partner's back with one finger until they guess it." },
  { id: 'dswd-0003', category: 'words', mood: ['romantic'], setting: 'apart', depth: 1, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Send three lines meant to make your partner blush wherever they are. Words only.', apart: { via: 'text', check: { lines: [3, 3] } } },
  { id: 'dswd-0004', category: 'care', mood: ['romantic'], setting: 'together', depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Offer your partner one slow kiss on the neck or the shoulder. Their pick.' },
  { id: 'dswd-0005', category: 'care', mood: ['cozy'], setting: 'together', depth: 1, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Offer your partner a one-minute back rub. They steer.' },
  { id: 'dswd-0006', category: 'senses', mood: ['romantic'], setting: 'together', depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: "Hold your partner's gaze for fifteen seconds, then say the first warm thing you think." },
  { id: 'dswd-0007', category: 'words', mood: ['romantic'], setting: 'together', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Tell your partner, quietly, which thing they are wearing you like best, and why.' },
  { id: 'dswd-0008', category: 'care', mood: ['romantic'], setting: 'together', depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Ask your partner where they would like a kiss, and give exactly that one.' },
  { id: 'dswd-0009', category: 'care', mood: ['cozy'], setting: 'together', depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: "Rest your forehead against your partner's, if they like, and breathe together five times." },
  { id: 'dswd-0010', category: 'words', mood: ['grateful'], setting: 'together', depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Say one thing you find attractive about your partner that has nothing to do with looks.' },
  { id: 'dswd-0011', category: 'perform', mood: ['playful'], setting: 'together', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Flirt with your partner for thirty seconds as if you had just been introduced.' },
  { id: 'dswd-0012', category: 'senses', mood: ['romantic'], setting: 'together', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: "Offer to run your fingertips slowly along your partner's arm, wrist to elbow and back." },
  { id: 'dswd-0013', category: 'care', mood: ['cozy'], setting: 'together', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Invite your partner to sit closer. Stay there until the next card.' },
  { id: 'dswd-0014', category: 'care', mood: ['playful'], setting: 'together', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Let your partner choose one: a whisper, a kiss on the hand, or a very long hug.' },
  { id: 'dswd-0015', category: 'words', mood: ['romantic'], setting: 'together', depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Tell your partner about a moment when you wanted to kiss them and waited.' },
  { id: 'dswd-0016', category: 'words', mood: ['dreamy'], setting: 'apart', depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Write the message you would love to find from your partner tonight. Two lines.', apart: { via: 'text', check: { lines: [2, 2] } } },
  { id: 'dswd-0017', category: 'words', mood: ['romantic'], setting: 'apart', depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'In exactly nine words, tell your partner what you miss when you are apart.', apart: { via: 'text', check: { words: [9, 9] } } },
  { id: 'dswd-0018', category: 'words', mood: ['romantic'], setting: 'anywhere', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Describe your next kiss with your partner in exactly six words.', apart: { via: 'text', check: { words: [6, 6] } } },
  { id: 'dswd-0019', category: 'words', mood: ['dreamy'], setting: 'apart', depth: 2, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Send one line that begins: if you were here now…', apart: { via: 'text', check: { lines: [1, 1] } } },
  { id: 'dswd-0020', category: 'words', mood: ['playful'], setting: 'anywhere', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Flirt with your partner in emoji only. Two to five of them.', apart: { via: 'text', check: { emojiOnly: true, words: [2, 5] } } },
  { id: 'dswd-0021', category: 'quest', mood: ['romantic'], setting: 'apart', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Choose the moment when you will kiss your partner the next time you meet.', apart: { via: 'report', prompt: 'Which moment did you pick?' } },
  { id: 'dswd-0022', category: 'senses', mood: ['romantic'], setting: 'anywhere', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Think of the last time you were close, and keep the best second of it.', apart: { via: 'report', prompt: 'One word for it?' } },
  { id: 'dswd-0023', category: 'quest', mood: ['playful'], setting: 'apart', depth: 1, heat: 2, minutes: 1, topics: ['intimacy'], text: 'Pick what you would like your partner to wear the next time you see each other.', apart: { via: 'report', prompt: 'What did you choose?' } },
  { id: 'dswd-0024', category: 'words', mood: ['reflective'], setting: 'anywhere', depth: 2, heat: 2, minutes: 3, topics: ['intimacy'], text: 'Decide on one kind of closeness you would like more of, and put it kindly.', apart: { via: 'report', prompt: 'What would you like more of?' } },
];

export default cards;
