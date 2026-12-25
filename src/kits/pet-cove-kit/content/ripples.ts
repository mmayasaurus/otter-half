// Ripple templates: three tiny daily invitations (me / you / us). The mechanic ships later (spec 4.12); the
// generator and this pool are final so the contract does not move. Titles are invitations in the present tense.
import type { RippleTemplate } from '../types';

export const RIPPLE_TEMPLATES: RippleTemplate[] = [
  // ---- me (12) ----
  { id: 'me-slow-minute', lane: 'me', title: 'Take one slow minute', module: 'pet-calm', hint: '/f/pet-calm', trigger: { care: ['breath', 'grounding', 'release'] } },
  { id: 'me-name-weather', lane: 'me', title: "Name today's weather", module: 'pet-checkin', hint: '/f/pet-checkin', trigger: { care: ['checkin'] } },
  { id: 'me-tiny-thing', lane: 'me', title: 'Do the tiny version of anything', trigger: { care: ['tiny'] } },
  { id: 'me-one-goal', lane: 'me', title: 'Tend one thing on your list', module: 'pet-goals', hint: '/f/pet-goals', trigger: { care: ['goal'] } },
  { id: 'me-three-lines', lane: 'me', title: 'Write three lines, no more', module: 'pet-journal', hint: '/f/pet-journal', trigger: { care: ['reflection'] } },
  { id: 'me-good-tide', lane: 'me', title: 'Note one good tide from today', module: 'pet-journal', hint: '/f/pet-journal', trigger: { care: ['gratitude'] } },
  { id: 'me-flip-pebble', lane: 'me', title: 'Flip one pebble over', module: 'pet-journal', hint: '/f/pet-journal', trigger: { care: ['reframe'] } },
  { id: 'me-splash', lane: 'me', title: 'Move for a minute, any way you like', module: 'pet-loom', hint: '/f/pet-loom', trigger: { care: ['movement'] } },
  { id: 'me-listen', lane: 'me', title: 'Listen to the water for a while', module: 'pet-calm', hint: '/f/pet-calm?tool=sound', trigger: { care: ['sound'] } },
  { id: 'me-one-row', lane: 'me', title: 'Weave one row of focus', module: 'pet-loom', hint: '/f/pet-loom', trigger: { care: ['focus'] } },
  { id: 'me-early-lantern', lane: 'me', title: 'Dim one lantern early', module: 'pet-rituals', hint: '/f/pet-rituals', trigger: { care: ['winddown', 'rest'] } },
  { id: 'me-unknot', lane: 'me', title: 'Unknot your shoulders once', module: 'pet-calm', hint: '/f/pet-calm?tool=release', trigger: { care: ['release'] } },
  // ---- you (10) ----
  { id: 'you-chirp', lane: 'you', title: 'Send a chirp across the water', module: 'pet-pockets', hint: '/f/pet-pockets', trigger: { event: 'chirp-sent' } },
  { id: 'you-pocket', lane: 'you', title: 'Slip something into their pocket', module: 'pet-pockets', hint: '/f/pet-pockets', trigger: { event: 'pocket-gift' } },
  { id: 'you-cheer', lane: 'you', title: 'Leave a cheer on something they are growing', module: 'pet-holdfasts', hint: '/f/pet-holdfasts', trigger: { event: 'cheer-left' } },
  { id: 'you-note', lane: 'you', title: 'Leave them a line to find later', module: 'pet-pockets', hint: '/f/pet-pockets', trigger: { event: 'note-left' } },
  { id: 'you-kindness', lane: 'you', title: 'Do one small kindness, unannounced', trigger: { care: ['kindness'] } },
  { id: 'you-question', lane: 'you', title: 'Answer the question a voyage brought home', module: 'pet-voyages', hint: '/f/pet-voyages', trigger: { event: 'question-answered' } },
  { id: 'you-decor', lane: 'you', title: 'Put one thing where they will see it', module: 'pet-holt', hint: '/f/pet-holt', trigger: { event: 'decor-placed' } },
  { id: 'you-two-chirps', lane: 'you', title: 'Chirp hello, just because', module: 'pet-pockets', hint: '/f/pet-pockets', trigger: { event: 'chirp-sent' } },
  { id: 'you-wrap', lane: 'you', title: 'Wrap up a little find for them', module: 'pet-market', hint: '/f/pet-market', trigger: { event: 'pocket-gift' } },
  { id: 'you-kind-word', lane: 'you', title: 'Tuck a kind word in their pocket', module: 'pet-pockets', hint: '/f/pet-pockets', trigger: { event: 'note-left' } },
  // ---- us (8) ----
  { id: 'us-drop', lane: 'us', title: 'Add a drop to the Tide Pool', trigger: { care: ['any'] } },
  { id: 'us-paws', lane: 'us', title: 'Offer a paw tonight', trigger: { care: ['ritual'], refId: 'raft-up' } },
  { id: 'us-voyage', lane: 'us', title: 'Send the otters somewhere', module: 'pet-voyages', hint: '/f/pet-voyages', trigger: { event: 'voyage-launched' } },
  { id: 'us-ritual', lane: 'us', title: 'Do one ritual, live or in echo', module: 'pet-rituals', hint: '/f/pet-rituals', trigger: { care: ['ritual', 'winddown'] } },
  { id: 'us-holt', lane: 'us', title: 'Move one thing in the Holt', module: 'pet-holt', hint: '/f/pet-holt', trigger: { event: 'decor-placed' } },
  { id: 'us-breath', lane: 'us', title: 'Breathe three rounds for the two of you', module: 'pet-calm', hint: '/f/pet-calm', trigger: { care: ['breath'] } },
  { id: 'us-answer', lane: 'us', title: 'Add your answer to the shared question', module: 'pet-voyages', hint: '/f/pet-voyages', trigger: { event: 'question-answered' } },
  { id: 'us-garden', lane: 'us', title: 'Water something in the Holdfast Garden', module: 'pet-holdfasts', hint: '/f/pet-holdfasts', trigger: { care: ['goal', 'kindness'] } },
];
