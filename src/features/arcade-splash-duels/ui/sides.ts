// The two sides of a duel as the cards draw them: me, my partner, or Pebble.
import type { Member, OtterLook } from '@/core/sdk';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { BOT_OTTER_COLORS } from '@/kits/arcade-board-kit';
import { COPY } from '../content/copy';

export interface Side { id: string; name: string; color: string; otter: OtterLook; comfort: ComfortLevel }

export const memberSide = (member: Member, comfort: ComfortLevel): Side => ({ id: member.id, name: member.name, color: member.color, otter: member.otter, comfort });

/** Grey-brown and unbothered. */
export const PEBBLE_LOOK = { fur: '#85796d', belly: '#ddd5ca', eyes: 'sleepy' } as const satisfies Partial<OtterLook>;
export const pebbleSide = (comfort: ComfortLevel): Side => ({ id: 'pebble', name: COPY.pebble, color: BOT_OTTER_COLORS.body, otter: PEBBLE_LOOK as OtterLook, comfort });

export const COMFORT_WORD: Readonly<Record<ComfortLevel, string>> = { calm: 'Calm', rolling: 'Rolling', choppy: 'Choppy' };
export const COMFORT_SIGN: Readonly<Record<ComfortLevel, string>> = { calm: '~', rolling: '≈', choppy: '≋' };
