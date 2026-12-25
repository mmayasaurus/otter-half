// Thirty open-when ideas in five groups of six. Ids are permanent: a reworded idea keeps its id.
import type { Idea } from './logic';

export interface IdeaGroup { id: string; title: string; note: string; ideas: Idea[] }

export const IDEA_GROUPS: IdeaGroup[] = [
  {
    id: 'rough', title: 'Rough days', note: 'Company for the hard ones.',
    ideas: [
      { id: 'b.sideways', text: "you've had a day that went sideways", starter: "First: you got through it. If I were on the sofa next to you right now, I'd say…" },
      { id: 'b.doubting', text: "you're doubting yourself", starter: 'Let me present the evidence against that. Exhibit one…' },
      { id: 'b.too-much', text: 'everything feels like too much', starter: 'One thing at a time. The only thing you need to do right now is…' },
      { id: 'b.let-down', text: 'someone let you down', starter: "That stings, and it's allowed to. Here is what I know about you that they missed…" },
      { id: 'b.good-cry', text: 'you need a good cry', starter: "Let it come. There's no hurry and nothing to explain. I'm right here on this page, and…" },
      { id: 'b.alone-in-it', text: "you feel alone in something", starter: "You've got me. Even when I'm quiet or far away, you've got me. I want you to remember…" },
    ],
  },
  {
    id: 'proud', title: 'Proud days', note: 'Confetti, in writing.',
    ideas: [
      { id: 'b.went-well', text: 'something went really well', starter: 'I knew it. Tell me everything later, but first let me say…' },
      { id: 'b.dreaded-thing', text: 'you did the thing you were dreading', starter: "Look at you. The bit I'm proudest of is…" },
      { id: 'b.tiny-victory', text: 'you win at something very small', starter: 'No victory is too small for a parade. Picture the brass band. Now picture me, saying…' },
      { id: 'b.finished', text: "you finish something that took ages", starter: 'You kept going long after the fun part ended. I noticed, especially when…' },
      { id: 'b.said-no', text: 'you stood up for yourself', starter: "Good. That took some nerve, and it suits you. I've always admired how you…" },
      { id: 'b.no-one-saw', text: "you did something good and nobody saw", starter: 'I see it. Consider this your official certificate, awarded for…' },
    ],
  },
  {
    id: 'nights', title: 'Nights', note: 'For the small hours.',
    ideas: [
      { id: 'b.cant-sleep', text: "you can't sleep", starter: "It's late where you are. Here's a slow, lovely, slightly boring story about us…" },
      { id: 'b.early-bird', text: 'you wake up before the alarm', starter: "Morning, early bird. Here's something nice to start with…" },
      { id: 'b.busy-mind', text: "your mind won't stop pacing", starter: 'Give me the pacing for a minute. While I hold it, look around the room and find…' },
      { id: 'b.odd-dream', text: 'a strange dream wakes you', starter: "You're awake, you're safe, and the giant spoon wasn't real. Here is what is real…" },
      { id: 'b.quiet-house', text: 'the night feels very quiet', starter: "Let's fill it a little. If I could put one sound in the room for you, it would be…" },
      { id: 'b.stars-out', text: 'the sky is worth going outside for', starter: "Go on, I'll wait. Look up for a bit. When I look at the same sky I think about…" },
    ],
  },
  {
    id: 'apart', title: 'Apart', note: 'For when there are miles in the way.',
    ideas: [
      { id: 'b.different-places', text: "we're in different places tonight", starter: "Right about now I'm probably… and I'm thinking about…" },
      { id: 'b.miss-me', text: 'you miss me', starter: "Same. Here's exactly what I miss about you, in no particular order…" },
      { id: 'b.just-said-bye', text: "we've just said goodbye", starter: "I've probably turned round twice already. Before the missing sets in, I want you to know…" },
      { id: 'b.halfway', text: "we're halfway to seeing each other", starter: "Top of the hill. It's all downhill to a hug from here. First thing I want to do is…" },
      { id: 'b.new-place', text: "you're somewhere new without me", starter: 'Be my eyes for a day. Find one thing I would love there, and in return I promise…' },
      { id: 'b.night-before', text: "it's the night before we meet again", starter: "I'm hopeless tonight, I can tell you that already. I keep picturing the moment when…" },
    ],
  },
  {
    id: 'because', title: 'Just because', note: 'No occasion needed.',
    ideas: [
      { id: 'b.need-a-laugh', text: 'you need a laugh', starter: 'Remember the time we…' },
      { id: 'b.bored', text: 'you are gloriously bored', starter: 'Your mission, should you be lying upside down on something already: find a pen and…' },
      { id: 'b.rainy', text: "it's raining and there's nowhere to be", starter: 'Perfect. Get a blanket. If I could plan the rest of this wet afternoon for us, it would go…' },
      { id: 'b.our-song', text: 'a song makes you think of us', starter: 'Turn it up. I bet I can guess which one. When I hear it, I go straight back to…' },
      { id: 'b.look-back', text: "you want to remember how we started", starter: "Here's my side of the story, including the part I've never quite admitted…" },
      { id: 'b.reminder', text: 'you want to hear that I love you', starter: "I do. Here are three reasons, and I'm leaving out the obvious ones…" },
    ],
  },
];
export const BUILT_IN_IDEAS: Idea[] = IDEA_GROUPS.flatMap((g) => g.ideas);
