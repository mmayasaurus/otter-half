// A little raft with one otter aboard.
import type { Member } from '@/core/sdk';
import { OtterAvatar, cx, type OtterMood } from '@/core/ui';

export function BoatArt({ member, mood, lively, size = 28 }: { member: Member; mood: OtterMood; /** Bobs faster, with a small wake: they are in here right now. */ lively?: boolean; size?: number }) {
  const w = size * 1.7;
  return (
    <span className={cx('sgv-bob relative inline-flex flex-col items-center', lively && 'sgv-bob-lively')} style={{ width: w }}>
      <span key={mood === 'sleepy' ? 'asleep' : 'awake'} className={cx(mood !== 'sleepy' && 'sgv-wakeup')}><OtterAvatar look={member.otter} size={size} mood={mood} animated={false} /></span>
      <svg viewBox="0 0 48 16" width={w} height={w / 3} aria-hidden="true" className="-mt-1.5 overflow-visible">
        {lively && <ellipse cx="24" cy="12" rx="26" ry="4" className="sgv-wake fill-none stroke-primary" strokeWidth="2" />}
        <path d="M3 3h42l-5 9H8z" fill={member.color} stroke="#22405C" strokeWidth="2" strokeLinejoin="round" />
        <path d="M6 7.5h36" stroke="#22405C" strokeWidth="1.5" opacity="0.4" />
        <path d="M0 14c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0" fill="none" className="stroke-surface" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}
