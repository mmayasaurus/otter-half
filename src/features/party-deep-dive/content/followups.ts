// One nudge under a reveal. An invitation, never advice. A card's own follow-up wins over these.
export const FOLLOW_UPS = {
  light: [
    "Ask them: what's the story there?",
    'Ask them for the long version.',
    'Tell them which bit surprised you.',
    'Swap one more detail each.',
    'Ask them: who else would know this?',
    'Tell them what it reminded you of.',
    'Ask them what nearly made the cut.',
    "Guess what they'd have said a year ago.",
  ],
  deep: [
    'Ask them: what was that like?',
    'Tell them one thing you heard.',
    'A thank-you for telling me can be the whole reply.',
    "Ask them: is there more, or is that the size of it?",
    'Take a quiet minute first, if you like.',
    'Ask them: what would feel good to hear right now?',
    'Tell them which words will stay with you.',
    "Ask them how long they've known this.",
  ],
} as const;
