// Thorny: real trade-offs between two good things. If one side has a weak "because", the card is cut.
import { toCards, type Row } from './card';

const ROWS: Row[] = [
  [166, 'time', 2, 'Work you love with awkward hours', 'Easy work with every evening free', { topics: ['work'] }],
  [167, 'people', 3, 'Always hear the honest version first', 'Always hear the kind version first', { ask: 'Ask them: when did you last wish for the other one?' }],
  [168, 'time', 2, 'Twice the free time', 'Twice the spending money', { topics: ['money'], ask: 'Ask them: what is the first thing you would do with it?' }],
  [169, 'time', 3, 'Remember every day in full detail', 'Remember the good days, softly'],
  [170, 'time', 2, 'Always know how long a thing will take', 'Never mind how long a thing takes'],
  [171, 'time', 3, 'A life with room for many hobbies', 'A life devoted to one great craft'],
  [172, 'time', 2, 'Finish slowly and be proud of it', 'Finish early and start the next thing'],
  [173, 'time', 2, 'A free year to learn something hard', 'A free year to wander without a plan', { ask: 'Ask them: what does the first Monday look like?' }],

  [174, 'people', 3, 'A few friends who know everything', 'Many friends who each know a part', { ask: 'Ask them: which kind have you had more of?' }],
  [175, 'people', 3, 'Be someone who is easy to read', 'Be someone who takes time to know', { ask: 'Ask them: which one do people say you are?' }],
  [176, 'people', 2, "Get good advice when you're upset", "Get quiet company when you're upset", { ask: 'Ask them: how would I know which one you need?' }],
  [177, 'people', 2, 'Hear about a slip right away', "Hear about it once you've slept", { ask: 'Ask them: what is the best way to hear it?' }],
  [178, 'people', 3, 'Be trusted with a hard secret', 'Be trusted with a hard decision'],
  [179, 'people', 3, 'Be remembered as the funny one', 'Be remembered as the steady one', { ask: 'Ask them: who in your life is the other one?' }],

  [180, 'home', 3, 'Settle in one place for good', 'Start again somewhere every five years'],
  [181, 'home', 3, 'Live near the people you grew up with', 'Live near the places you dream about', { ask: 'Ask them: which place is it?' }],
  [182, 'home', 2, 'A calm home where little ever changes', 'A lively home where the door is always open'],
  [183, 'home', 2, 'Keep everything that has a story', 'Keep only the things you use', { ask: 'Ask them: what would be hardest to let go of?' }],
  [184, 'home', 2, 'A city that never quite sleeps', 'A village where everyone waves'],
  [185, 'home', 2, 'Fix up an old place over ten years', 'Move into a finished place next week'],

  [186, 'food', 2, 'Eat one favourite dinner every night', 'Never eat the same dinner twice'],
  [187, 'food', 2, 'Cook for ten people you love', 'Be cooked for by ten people you love'],
  [188, 'food', 2, 'One unforgettable meal a year', 'A reliably lovely lunch every day', { ask: 'Ask them: what is the best meal you still think about?' }],
  [189, 'food', 2, 'Keep the old recipe exactly as it was', 'Improve the old recipe as you go'],
  [190, 'food', 2, 'Eat slowly and talk all evening', 'Eat quickly and walk all evening', { setting: 'together' }],

  [191, 'travel', 2, 'See fifty countries for a weekend each', 'Know one country better than most locals'],
  [192, 'travel', 2, 'A trip where everything goes to plan', 'A trip that makes the best story later', { ask: 'Ask them: what is your best story of a plan falling apart?' }],
  [193, 'travel', 2, 'Go very far away once in your life', 'Go somewhere close every month'],
  [194, 'travel', 3, 'Two years abroad on a dream project', 'Two years at home in a close community', { ask: 'Ask them: who would you ring on the first evening?' }],
  [195, 'travel', 2, 'See a wonder in a crowd at its best hour', 'See it with nobody there in the drizzle'],
  [196, 'travel', 2, 'Learn the language well before you go', 'Go first and learn it by mistake'],

  [197, 'play', 3, 'Be pretty good at twenty things', 'Be truly great at one thing', { ask: 'Ask them: name the one thing, quickly.' }],
  [198, 'play', 2, 'Play to win and keep it friendly', 'Play for fun and forget the result'],
  [199, 'play', 3, 'Make something only you will see', 'Make something strangers will love', { ask: 'Ask them: what would you make?' }],
  [200, 'play', 2, 'Start many projects with real joy', 'Finish one project with real care', { ask: 'Ask them: which half-finished thing do you still think about?' }],
  [201, 'play', 2, 'Perform once for a huge crowd', 'Perform every week for a tiny one'],

  [202, 'powers', 3, 'Always sense when something is untrue', 'Always be believed when it matters', { ask: 'Ask them: when would you have wanted it most?' }],
  [203, 'powers', 3, 'Courage whenever you need it', 'Calm whenever you need it'],
  [204, 'powers', 3, 'See yourself as others see you', 'See others as they see themselves'],
  [205, 'powers', 3, "Take back one sentence you've said", 'Say one sentence you left unsaid', { ask: "Ask them: no need to say which. Was it long ago?" }],
  [206, 'powers', 2, 'Never feel nervous again', 'Never feel bored again'],
  [207, 'powers', 3, 'Know the reason behind everything', 'Keep a sense of wonder at everything'],

  [208, 'us', 2, 'Talk it out the same evening', 'Sleep on it and talk at breakfast', { topics: ['conflict'], ask: 'Ask them: what makes it easier to start?' }],
  [209, 'us', 2, 'Big gestures now and then', 'Small gestures every day', { ask: 'Ask them: which small one has stuck with you?' }],
  [210, 'us', 3, 'Share every thought as it comes', 'Share the thoughts that last a day'],
  [211, 'us', 3, 'Plan the next ten years together', 'Let the next ten years surprise us', { ask: 'Ask them: what is one thing you hope is in there?' }],
  [212, 'us', 2, 'Share nearly every hobby', 'Bring back different stories to tell'],
  [213, 'us', 2, 'Split every chore down the middle', 'Each own the chores we mind least', { needs: ['cohabiting'], setting: 'together' }],
  [214, 'us', 3, 'Be the quicker one to say sorry', 'Be the quicker one to let it go', { topics: ['conflict'], ask: 'Ask them: which of the two is harder for you?' }],
  [215, 'us', 3, 'One shared pot for all our money', 'Two pots, and a third we share', { topics: ['money'] }],

  [216, 'nature', 2, 'Live where the winters are wild', 'Live where the summers never end'],
  [217, 'nature', 2, 'A garden you tend every single day', 'A wild patch that tends itself'],
  [218, 'nature', 2, 'Understand how the whole sky works', 'Simply lie back and enjoy the stars'],
  [219, 'nature', 2, 'Get up for every sunrise', 'Stay out for every sunset', { ask: 'Ask them: where was the best one you ever saw?' }],
  [220, 'nature', 3, 'Look after one small wild place for good', 'Discover one wild place nobody knows'],

  [221, 'odd', 3, 'Know exactly how you come across', 'Know exactly what you want'],
  [222, 'odd', 3, 'Be early to every new idea', 'Be right about ideas years later'],
  [223, 'odd', 2, 'Decide quickly and live with it', 'Decide slowly and feel certain'],
  [224, 'odd', 2, 'Be underestimated and surprise everyone', 'Be expected to shine and manage it'],
  [225, 'odd', 2, 'Have a good answer for everything', 'Have a good question for everything'],
];

export const cards = toCards(ROWS, ['reflective'], () => 3);
