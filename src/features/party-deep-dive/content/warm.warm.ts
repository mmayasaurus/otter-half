// Warm Water: attraction, closeness and wanting, in plain, non-graphic words. Loaded only while both Warm
// switches are on (deck-kit reads that from the pack's maxHeat). 40 cards, every one heat 2 and fenced by intimacy.
import type { Card } from '@/kits/party-deck-kit';
import { cardsFrom, type DiveCard, type Row } from './rows';

const T: Row[5] = { topics: ['intimacy'] };
const B: Row[5] = { topics: ['intimacy', 'body'] };

export const WARM: Card<DiveCard>[] = [
  ...cardsFrom(1, [
    [9001, 'us', 'us', ['romantic', 'playful'], 'What kind of kiss suits a Monday?', T],
    [9002, 'home', 'hypothetical', 'romantic', 'Which song would you pick for a slow dance in the kitchen with me?', T],
    [9003, 'us', 'me', ['romantic', 'playful'], 'What am I wearing when you find me hardest to ignore?', B],
    [9004, 'inner-weather', 'you', 'romantic', 'Morning, afternoon or midnight: when are you most in the mood to be close?', T],
    [9005, 'us', 'past', ['romantic', 'playful'], "What's the most flattering way I've ever interrupted you?", T],
    [9006, 'people', 'hypothetical', ['romantic', 'playful'], 'We need a secret signal for "come here". What is it?', T],
    [9007, 'rest-and-body', 'you', 'romantic', "Where do you like to be kissed when there's no hurry?", B],
    [9008, 'us', 'me', 'romantic', 'Which scent do you connect with being close to me?', T],
  ], 2),
  ...cardsFrom(2, [
    [9009, 'us', 'past', 'romantic', "What's a small moment between us that stayed with you longer than I'd guess?", T],
    [9010, 'rest-and-body', 'you', 'romantic', 'What helps you switch from a busy day into being close?', T],
    [9011, 'us', 'past', 'romantic', 'When did you first realise you wanted me?', T],
    [9012, 'us', 'past', 'romantic', 'Which kiss of ours do you think about most?', T],
    [9013, 'people', 'you', ['romantic', 'playful'], 'What does flirting look like when you do it on purpose?', T],
    [9014, 'us', 'me', 'romantic', "How do you like me to let you know I'm in the mood?", T],
    [9015, 'rest-and-body', 'you', 'romantic', 'What kind of touch calms you, and what kind does the opposite?', B],
    [9016, 'home', 'hypothetical', 'romantic', 'Describe an evening that ends with neither of us wanting to get up.', T],
    [9017, 'us', 'me', 'romantic', 'What do you like about the way I look at you?', T],
    [9018, 'rest-and-body', 'you', 'romantic', 'Which compliment about your body would you love to hear more often?', B],
    [9019, 'inner-weather', 'you', 'romantic', 'What sets the mood for you before anything has even happened?', T],
    [9020, 'away', 'past', ['romantic', 'playful'], 'Tell me about a time you wanted to leave somewhere early with me.', T],
  ], 2),
  ...cardsFrom(3, [
    [9021, 'us', 'me', 'romantic', 'When do you feel most wanted by me?', T],
    [9022, 'us', 'future', 'romantic', 'Which part of being close would you like more time for?', T],
    [9023, 'inner-weather', 'you', 'reflective', 'How can you tell wanting closeness from needing comfort?', T],
    [9024, 'us', 'us', 'reflective', 'What makes it easy to say "not tonight" and still feel loved?', T],
    [9025, 'inner-weather', 'you', 'romantic', 'Which part of being desired do you enjoy the most?', T],
    [9026, 'us', 'past', 'romantic', "What have we discovered together that you'd never have guessed you'd like?",
      { topics: ['intimacy'], needs: ['shared-history'] }],
    [9027, 'someday', 'future', ['romantic', 'adventurous'], 'What would you like to try with me, slowly?', T],
    [9028, 'rest-and-body', 'you', 'reflective', "How does your wanting change when you're tired, worried or far away?", T],
    [9029, 'rest-and-body', 'me', 'romantic', 'What do I do that helps you feel at ease in your own skin?', B],
    [9030, 'someday', 'you', ['romantic', 'dreamy'], 'Where does your mind drift when you daydream about the two of us?', T],
    [9031, 'us', 'me', 'romantic', "What could I ask you more often when we're close?", T],
    [9032, 'us', 'us', 'romantic', 'When has being close felt like a conversation?', T],
  ], 2),
  ...cardsFrom(4, [
    [9033, 'us', 'present', 'reflective', 'What kind of closeness have you been missing lately?', T],
    [9034, 'growing-up', 'past', 'reflective', "What did you learn about desire early on that you're still unlearning?", T],
    [9035, 'us', 'me', 'romantic', 'What are you shy to ask for, and how could I make it easier?', T],
    [9036, 'inner-weather', 'you', 'reflective', 'When is it hard to be fully there, and what brings you back?', T],
    [9037, 'someday', 'future', 'romantic', 'How would you like our closeness to grow as our bodies change?', B],
    [9038, 'us', 'me', 'romantic', 'What does feeling completely safe with me let you want?', T],
    [9039, 'us', 'us', 'romantic', 'Which wish about our intimacy have you never said out loud?', T],
    [9040, 'inner-weather', 'you', 'reflective', 'What makes closeness mean something to you, beyond the moment itself?', T],
  ], 2),
];
