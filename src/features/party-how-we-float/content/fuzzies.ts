import type { FuzzyQuiz } from '../types';

export const quiz: FuzzyQuiz = {
  kind: 'fuzzies', id: 'float-0012', rev: 1, slug: 'fuzzies',
  blurb: 'Ten small gestures and how good each one feels to receive. Then guess what melts the other one most.',
  gestures: [
    { id: 'drink', text: 'A drink made just how I like it, without asking', tryText: 'Make one just right, unprompted. Apart? Order one to their door or cheer theirs on.', nudge: 'Who first got it exactly right?' },
    { id: 'ears', text: 'Someone remembering a small thing I said', tryText: 'Bring up something small they told you last week.', nudge: 'What small thing were you amazed someone remembered?' },
    { id: 'hands', text: 'A hand to hold, or a long hug', tryText: 'Hold on a few seconds longer. Apart? Send a squeeze.', nudge: 'When is a hug worth the most?' },
    { id: 'told', text: 'Being told exactly what someone likes about me', tryText: 'Say one specific thing out loud, with a reason.', nudge: 'Which kind words have you kept?' },
    { id: 'chore', text: 'A dull job quietly done for me', tryText: 'Take one small job off their list.', nudge: 'Which dull job would you gladly never do again?' },
    { id: 'phone', text: 'Phones away, just us talking', tryText: 'Twenty minutes, screens face down, or a call with nothing else open.', nudge: 'Where do you talk best?' },
    { id: 'silly', text: 'A joke that is only ours', tryText: 'Bring back an old one today.', nudge: 'Which joke would nobody else understand?' },
    { id: 'cheer', text: 'Someone being on my side about a goal', tryText: 'Ask how the thing they care about is going.', nudge: 'What are you quietly working towards?' },
    { id: 'room', text: 'Being given time to myself, happily', tryText: 'Offer a free hour, no reason needed.', nudge: 'What would you do with the hour?' },
    { id: 'note', text: 'A little surprise on an ordinary day', tryText: 'Leave a tiny note where it will be found.', nudge: 'What tiny surprise made your whole day?' },
  ],
};
