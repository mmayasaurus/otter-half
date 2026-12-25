// Ten shapes for ten calls: distinct in outline, so nothing relies on colour (spec 6.1, 8).
import type { ReactNode } from 'react';
import type { OtterCall } from '../types';

const HEART = 'M14 23 C2 15 4 5 10 6 Q13 6.6 14 9.4 Q15 6.6 18 6 C24 5 26 15 14 23Z';
const GLYPH: Record<OtterCall, ReactNode> = {
  chirp: <path d="M8 9 Q13 14 8 19 M15 6 Q23 14 15 22" />,
  chuckle: <path d="M6 9 L8.5 19 M12.5 7 L15 21 M19 9 L21.5 19" />,
  coo: <path d={`${HEART} M14 23 V11 M14 22 L8 11.6 M14 22 L20 11.6`} />,
  whistle: <><path d="M4 21 Q14 20 21 9" /><circle cx={22} cy={7} r={2.3} fill="currentColor" stroke="none" /></>,
  twitter: <path d="M14 3.5 V8.5 M24 11 L19.4 12.6 M20.2 22.5 L17.2 18.6 M7.8 22.5 L10.8 18.6 M4 11 L8.6 12.6" strokeWidth={3} />,
  buzz: <path d="M3 14 L7 8 L12 20 L17 8 L22 20 L25 14" />,
  hum: <path d="M3 14 Q6.7 7 10.3 14 T17.6 14 T25 14" />,
  squeak: <><path d="M14 4 V16" strokeWidth={3.4} /><circle cx={14} cy={22} r={2.2} fill="currentColor" stroke="none" /><path d="M6.5 6 L9 9.5 M21.5 6 L19 9.5" /></>,
  purr: <path d="M14 14 Q17.4 11.4 18 15.6 Q17 20.6 11.6 18.8 Q6.4 15.6 9.6 10 Q15 4.4 20.8 9 Q25 14.4 21.4 21" />,
  hah: <path d="M14 3 L16.8 9.6 L23.6 8 L19.4 14 L23.6 20 L16.8 18.4 L14 25 L11.2 18.4 L4.4 20 L8.6 14 L4.4 8 L11.2 9.6Z" />,
};

export function CallGlyph({ call, size = 28 }: { call: OtterCall; size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" focusable="false" className="shrink-0"
      fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      {GLYPH[call]}
    </svg>
  );
}
