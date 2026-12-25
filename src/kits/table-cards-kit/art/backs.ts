// Three original card backs. Each is built once as an SVG data URI and is the same after a half turn, so a
// back never says which way up a card is. No <pattern> ids that could collide.
import { BACK_PALETTE } from '../palette';
import { BACK_TEXT } from '../text';
import type { CardBack } from '../types';
import { PAW_PAD, PAW_TOES } from './suits';

export const CARD_BACKS: readonly CardBack[] = BACK_TEXT.map((b) => ({ ...b }));

/** A known id, or the house deck for anything else ('default' included). */
export function backId(id: string | undefined): string {
  return CARD_BACKS.some((b) => b.id === id) ? id! : CARD_BACKS[0]!.id;
}

const W = 250;
const H = 350;
const CX = W / 2;
const CY = H / 2;

/** The drawing plus the same drawing after a half turn. */
const twice = (part: string): string => `${part}<g transform="rotate(180 ${CX} ${CY})">${part}</g>`;

function sheet(ground: string, art: string, frame: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">` +
    `<rect width="${W}" height="${H}" fill="${ground}"/>${art}${frame}</svg>`
  );
}

function frame(paper: string, line: string): string {
  // A paper margin outside, then one fine line: the card edge stays visible in a stack.
  return (
    `<path d="M0 0H${W}V${H}H0ZM16 34V316Q16 334 34 334H216Q234 334 234 316V34Q234 16 216 16H34Q16 16 16 34Z" fill="${paper}" fill-rule="evenodd"/>` +
    `<rect x="25" y="25" width="200" height="300" rx="13" fill="none" stroke="${line}" stroke-width="4"/>`
  );
}

function kelpWeave(): string {
  const p = BACK_PALETTE.kelp;
  const step = 62;
  const reach = 420;
  const ribbon = (dir: 1 | -1, offset: number, colour: string, clip?: [number, number]): string => {
    // A kelp blade along the line through (CX + offset, CY): soft bulges on both sides, one vein.
    const len = clip ? clip[1] - clip[0] : reach;
    const from = clip ? clip[0] : -reach / 2;
    const waves = Math.round(len / 31);
    const seg = len / waves;
    let edge = `M${from} -12`;
    for (let i = 0; i < waves; i++) edge += `q${seg / 2} -7 ${seg} 0`;
    edge += `V12`;
    for (let i = 0; i < waves; i++) edge += `q${-seg / 2} 7 ${-seg} 0`;
    return (
      `<g transform="translate(${CX + offset} ${CY}) rotate(${dir * 52})"><path d="${edge}Z" fill="${colour}"/>` +
      `<path d="M${from} 0H${from + len}" stroke="${p.vein}" stroke-width="2.6" stroke-dasharray="9 6.5" stroke-dashoffset="${(((from % 15.5) + 15.5) % 15.5).toFixed(2)}" opacity=".75"/></g>`
    );
  };
  const count = 5;
  let art = '';
  for (let i = -count; i <= count; i++) art += ribbon(1, i * step, p.ribbonA);
  for (let i = -count; i <= count; i++) art += ribbon(-1, i * step, p.ribbonB);
  // Over and under: at every second crossing the first set comes back on top.
  const cos = Math.cos((52 * Math.PI) / 180);
  for (let i = -count; i <= count; i++) {
    for (let j = -count; j <= count; j++) {
      if ((i + j) % 2 !== 0) continue;
      const along = ((j - i) * step) / 2 / cos; // where ribbon j of the other set crosses ribbon i
      if (Math.abs(along) < reach / 2) art += ribbon(1, i * step, p.ribbonA, [along - 15.5, along + 15.5]);
    }
  }
  return sheet(p.ground, art, frame(p.border, p.border));
}

function scallopRow(): string {
  const p = BACK_PALETTE.scallop;
  const shell = (x: number, y: number): string => {
    const ribs = [-52, -26, 0, 26, 52]
      .map((a) => {
        const r = (a * Math.PI) / 180;
        return `M${x} ${y + 15}L${(x + 21 * Math.sin(r)).toFixed(1)} ${(y + 15 - 28 * Math.cos(r)).toFixed(1)}`;
      })
      .join('');
    return (
      `<path d="M${x - 5} ${y + 17}L${x - 23} ${y - 2}Q${x - 25} ${y - 11} ${x - 16} ${y - 11}Q${x - 14} ${y - 20} ${x - 6} ${y - 17}Q${x} ${y - 24} ${x + 6} ${y - 17}Q${x + 14} ${y - 20} ${x + 16} ${y - 11}Q${x + 25} ${y - 11} ${x + 23} ${y - 2}L${x + 5} ${y + 17}Z" fill="${p.shell}" stroke="${p.line}" stroke-width="3.6" stroke-linejoin="round"/>` +
      `<path d="${ribs}" stroke="${p.line}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`
    );
  };
  // Rows above the middle; the half turn draws the ones below, so shells face away from the centre line.
  let half = '';
  for (let row = 0; row < 3; row++) {
    const y = CY - 27 - row * 49;
    const shift = row % 2 === 0 ? 0 : 27;
    for (let k = -3; k <= 3; k++) half += shell(CX + k * 54 + shift, y);
  }
  const middle = `<path d="M30 ${CY}q11.9 -9 23.75 0t23.75 0t23.75 0t23.75 0t23.75 0t23.75 0t23.75 0t23.75 0" fill="none" stroke="${p.line}" stroke-width="3.6" stroke-linecap="round"/>`;
  return sheet(p.ground, twice(half) + middle, frame(p.shell, p.border));
}

function nightSwell(): string {
  const p = BACK_PALETTE.night;
  const crest = (y: number, colour: string, width: number, shift: number): string => {
    let d = `M${-40 + shift} ${y}`;
    for (let i = 0; i < 6; i++) d += 'c14 -20 30 -20 34 -6c3 10 -10 13 -13 5c5 8 22 9 31 1';
    return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  let half = '';
  for (let i = 0; i < 5; i++) {
    half += crest(62 + i * 24, i % 2 === 0 ? p.wave : p.faint, i % 2 === 0 ? 4 : 3, i % 2 === 0 ? 0 : -26);
  }
  // Two paws, one from each side, touching at the centre.
  const paw =
    `<g transform="translate(${CX} ${CY - 2}) rotate(-14) scale(1.12) translate(-24 -41)" fill="${p.wave}"><path d="${PAW_PAD}"/>` +
    PAW_TOES.map(([x, y, rx, ry, a]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})"/>`).join('') +
    '</g>';
  const art =
    twice(half) +
    `<circle cx="${CX}" cy="${CY}" r="66" fill="${p.deep}" stroke="${p.wave}" stroke-width="4"/>` +
    twice(paw);
  return sheet(p.ground, art, frame(p.ground, p.border));
}

const DRAW: Record<string, () => string> = { 'kelp-weave': kelpWeave, scallop: scallopRow, 'night-swell': nightSwell };

/** The raw SVG of a back (tests and tools). */
export function backSvg(id: string): string {
  return DRAW[backId(id)]!();
}

let css: string | null = null;

/** One rule per back; cards pick theirs with data-back. */
export function backsCss(): string {
  css ??= CARD_BACKS.map((b) => `.tck-back[data-back='${b.id}']{background-image:url("data:image/svg+xml,${encodeURIComponent(backSvg(b.id))}")}`).join('\n');
  return css;
}
