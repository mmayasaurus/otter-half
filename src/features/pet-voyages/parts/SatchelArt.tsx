// The satchel on its side: flap open, a little sand, and whatever is next on its way out.
import type { ReactNode } from 'react';
import './voyages.css';

export function SatchelArt({ width = 200, className }: { width?: number; className?: string }): ReactNode {
  return (
    <svg className={className} width={width} height={width * 0.52} viewBox="0 0 200 104" aria-hidden="true" focusable="false">
      <ellipse cx="104" cy="94" rx="88" ry="8" fill="#c9a86a" opacity=".45" />
      <path d="M40 24C12 6 6 60 34 78" fill="none" stroke="#7a5a30" strokeWidth="6" strokeLinecap="round" />
      <g stroke="#5b4220" strokeWidth="3" strokeLinejoin="round">
        <path d="M30 34C34 18 46 14 62 15L118 20C130 22 134 32 134 44V76C134 86 128 92 116 92H46C34 92 28 86 28 74Z" fill="#b98d54" />
        <path d="M118 20C138 24 146 40 146 56S140 90 118 92C108 86 104 72 104 56S108 24 118 20Z" fill="#4b3517" />
        <path d="M118 20C140 8 166 14 176 34 162 42 150 44 143 40 138 30 130 22 118 20Z" fill="#d3aa6c" />
      </g>
      <path d="M42 26C60 22 88 24 106 28M40 82C60 86 84 86 102 84" fill="none" stroke="#efd7a6" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 6" />
      <circle cx="160" cy="30" r="4" fill="#ffd27a" stroke="#5b4220" strokeWidth="1.800" />
      <path d="M62 44c7-9 21-6 21 5 0 8-10 13-14 17-6-4-12-9-12-15 0-3 2-6 5-7Z" fill="#e9cf9b" opacity=".75" />
      <path d="M124 90C140 84 162 86 184 94H112Z" fill="#ead6a4" />
      <g className="pvy-tumble">
        <path d="M150 88c0-9 6-15 13-15s13 6 13 15Z" fill="#f2a58c" stroke="#8c4a35" strokeWidth="2" strokeLinejoin="round" />
        <path d="M163 74v13M156 77l3 10M170 77l-3 10" stroke="#8c4a35" strokeWidth="1.600" strokeLinecap="round" />
      </g>
      <circle cx="186" cy="88" r="3" fill="#8fb7a8" /><circle cx="140" cy="91" r="2.200" fill="#8c7a5a" />
    </svg>
  );
}
