// us-prompt-kit — the deck of cards behind every question Otter Half asks a couple.
// This file is the kit's ONLY public entry (spec section 3). Re-exports only; see README.md.

export type {
  MemberId, LocalDay, PromptWho, Depth, DialDepth, AnswerForm, TopicTag, PackKind, Setting, Prompt, Pack,
  AnswerValue, DealOptions, SessionOptions, EchoSource, DealRef, DealtCard, Deal, CustomPrompt,
} from './types';

// 3.1 constants
export { DEPTHS, FORMS_V1, renderText } from './text';
export { TOPICS, suggestTopics } from './topics';

// 3.2 content
export { listPacks, prepare, getPrompt, loadPrompt, packAvailability, useReady } from './_pending';
export { isHeavy } from './consent';

// 3.3 consent
export { useDepthDial, useTopicSwitches, useDivePact, allowedForMe } from './_pending';

// 3.4 dealing
export { slotOf } from './deals';
export { useDeal, dealOne, dealSession, swap, markSeen, retire, unretire, useRetired } from './_pending';

// 3.5 couple-written prompts and echoes
export { useCustomPrompts, pickEcho } from './_pending';

// 3.6 answers
export { emptyAnswer, isComplete, summarize, compareGuess } from './answers';

// 3.7 components
export {
  PromptCard, AnswerInput, AnswerView, AnswerPairView, DepthBadge, DepthDial, TopicSwitches, DivePact,
  PromptComposer, PromptSettings,
} from './_pending';
