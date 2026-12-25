// Care currents: ten original ways care arrives. `feeling` completes the sentence "You …".
// Optional tags only — never a quiz, a profile or a score.
import type { CareCurrent } from '../types';

export const CARE_CURRENTS: Record<CareCurrent, { label: string; feeling: string; emoji: string }> = {
  noticed: { label: 'Noticed', feeling: 'saw something small about me', emoji: '👀' },
  told: { label: 'Told', feeling: 'said it out loud', emoji: '💬' },
  held: { label: 'Held', feeling: 'stayed close', emoji: '🤲' },
  carried: { label: 'Carried', feeling: 'took a load off me', emoji: '🧺' },
  chosen: { label: 'Chosen', feeling: 'made time that was just ours', emoji: '⏳' },
  surprised: { label: 'Surprised', feeling: "thought of me when I wasn't looking", emoji: '🎁' },
  cheered: { label: 'Cheered', feeling: 'were loudly on my side', emoji: '📣' },
  'played-with': { label: 'Played with', feeling: 'made it fun', emoji: '🪁' },
  steadied: { label: 'Steadied', feeling: "were calm when I wasn't", emoji: '⚓' },
  'given-room': { label: 'Given room', feeling: 'let me be me', emoji: '🌬️' },
};

export const CARE_CURRENT_IDS = Object.keys(CARE_CURRENTS) as CareCurrent[];
