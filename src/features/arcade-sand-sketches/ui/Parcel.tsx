// A sketch folded into a parcel, in the ribbon its author chose.
import type { RibbonId } from '../content/copy';

const LOOK: Readonly<Record<RibbonId, { paper: string; fold: string; tie: string; tieDark: string }>> = {
  kelp: { paper: '#F0DDB4', fold: '#E2C891', tie: '#5E8A2E', tieDark: '#436A1B' },
  shell: { paper: '#F9D9CF', fold: '#F0BFB1', tie: '#E06A5C', tieDark: '#B94A3F' },
  star: { paper: '#BFD9EC', fold: '#9FC3DE', tie: '#F5B72F', tieDark: '#C98A0C' },
  driftwood: { paper: '#C9A173', fold: '#AF8455', tie: '#F3E8D0', tieDark: '#D5C39F' },
};

export function Parcel({ ribbon, size = 160 }: { ribbon: RibbonId; size?: number }) {
  const c = LOOK[ribbon] ?? LOOK.kelp;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
      <ellipse cx="60" cy="108" rx="44" ry="6" fill="#000" opacity="0.12" />
      <rect x="18" y="28" width="84" height="78" rx="10" fill={c.paper} />
      {ribbon === 'driftwood'
        ? [46, 64, 82].map((y) => <path key={y} d={`M22 ${y} q20 -4 38 0 t38 0`} stroke={c.fold} strokeWidth="2.5" fill="none" />)
        : <path d="M18 38 L60 66 L102 38 V34 a6 6 0 0 0 -6 -6 H24 a6 6 0 0 0 -6 6Z" fill={c.fold} />}
      {ribbon === 'shell' && [[34, 88], [86, 90], [38, 60], [88, 62]].map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} ${y! + 5} q-8 -4 -4 -10 q4 -4 8 0 q4 6 -4 10Z`} fill="#FFF6EF" stroke={c.tie} strokeWidth="1" />
      ))}
      <rect x="54" y="28" width="12" height="78" fill={c.tie} />
      <rect x="18" y="66" width="84" height="11" fill={c.tie} />
      <rect x="54" y="66" width="12" height="11" fill={c.tieDark} />
      {ribbon === 'star' ? (
        <path d="M60 8 L65.5 20 L78.5 21.5 L69 30.5 L71.5 43.5 L60 37 L48.5 43.5 L51 30.5 L41.5 21.5 L54.5 20Z" fill={c.tie} stroke={c.tieDark} strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <>
          <path d="M60 28 C40 4 22 16 36 26 C42 31 52 30 60 28Z" fill={c.tie} stroke={c.tieDark} strokeWidth="1.5" />
          <path d="M60 28 C80 4 98 16 84 26 C78 31 68 30 60 28Z" fill={c.tie} stroke={c.tieDark} strokeWidth="1.5" />
          <circle cx="60" cy="27" r="6" fill={c.tieDark} />
        </>
      )}
    </svg>
  );
}

/** Two pieces of rope in one knot: we did this together. */
export function Knot({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="11.5" fill="#FFFDF5" />
      <path d="M3.5 9 C9 9 9 17 14 17 C18 17 18 11 14 11 C11 11 10 15 6 15" fill="none" stroke="#B9813F" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M20.5 8 C16 7 13 7 11 9" fill="none" stroke="#0C7D83" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
