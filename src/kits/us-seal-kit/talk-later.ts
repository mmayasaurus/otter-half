import type { UsRef } from '@/kits/us-common-kit';
import type { TalkLaterItem, TalkWhere } from './types';
export function saveForLater(_target: UsRef, _text: string, _where: TalkWhere): Promise<void> { return Promise.resolve(); }
export function useTalkLater(_where?: TalkWhere, _o?: { includeDone?: boolean }): TalkLaterItem[] { return []; }
export function markTalked(_id: string, _done?: boolean): Promise<void> { return Promise.resolve(); }
export function moveTalkLater(_id: string, _where: TalkWhere): Promise<void> { return Promise.resolve(); }
export function removeTalkLater(_id: string): Promise<void> { return Promise.resolve(); }
