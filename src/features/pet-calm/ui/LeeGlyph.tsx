/** The sheltered side of the rock: a craggy boulder with quiet water round its foot. */
export function LeeGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.6 14.6 6.9 8.4l3.6-3.6 3.9 1.1 2.2 4.1 2.8 4.6" />
      <path d="m10.5 4.8.5 4.3-2.3 2.6" />
      <path d="M2.5 15.2c1.6-1.1 3.1-1.1 4.7 0s3.2 1.1 4.8 0 3.2-1.1 4.8 0 3.1 1.1 4.7 0" />
      <path d="M6.5 19.6h11" />
    </svg>
  );
}
