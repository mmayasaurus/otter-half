// Every word of Chess (spec 6). Plain data and small line builders: no JSX, no engine.
import type { Outcome, Seat } from '@/kits/table-core-kit';
import type { Piece } from './engine';

export const PIECE_NAMES: Record<Piece, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const PROMO_LABELS = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' } as const;

/** The pages of "How to play"; def.ts adds the demo with the same index. */
export const RULES_TEXT: { title: string; body: string }[] = [
  {
    title: 'The point of it',
    body: "Trap the other king. When a king is attacked, that's **check**, and it must be answered at once. When there is no answer, that's **checkmate** and the match is over.\n\nLight moves first. Who plays light changes from match to match.",
  },
  {
    title: 'How they move',
    body: '• **Rook**: straight lines\n• **Bishop**: diagonals\n• **Queen**: both\n• **King**: one step any way\n• **Knight**: an L, and it can jump\n• **Pawn**: one step ahead (two from home), but it captures one step diagonally\n\nTap a piece to see its squares.',
  },
  {
    title: "The king's hiding place",
    body: "**Castling** tucks the king away. Move the king two squares towards a rook and the rook hops over.\n\nIt works if neither has moved, nothing stands between them, and the king isn't in check, passing through a watched square or landing on one.",
  },
  {
    title: 'Two pawn surprises',
    body: 'A pawn that reaches the far side becomes a **queen, rook, bishop or knight**. You choose.\n\n**In passing**: if a pawn jumps two squares and lands beside yours, you may capture it as if it had moved one. Only on your very next move.',
  },
  {
    title: "When it's a draw",
    body: '• No legal move, but not in check\n• Too few pieces left to mate\n• You both agree\n• The same position three times, or fifty quiet moves each: either of you **may** call it\n• Five times, or seventy-five: the table calls it',
  },
  {
    title: 'A long letter',
    body: "There's no clock. One move a day with a postcard is a lovely pace.\n\nMuch stronger? Give a **Head Start**: play without a knight, a rook or your queen.\n\nThe Tide suits beginners up to casual players. It sees only the board, and it slips on purpose. Its level card says how often.",
  },
];

// ---- why not (4.9) ---------------------------------------------------------------------------------------------

export const WHY = {
  inCheck: 'Your king is in check. That comes first.',
  kingWatched: "The king can't step onto a watched square.",
  pinned: 'That piece is shielding your king. It has to stay in line.',
  ownPiece: 'You already have a piece there.',
  blocked: 'Something is in the way.',
  stuck: 'No way out for that one yet.',
  notYours: "That one isn't yours to move.",
  choosePiece: 'Choose what the pawn becomes first.',
  noChoice: 'Only a pawn on the far side becomes something new.',
  noClaim: "There's no draw to call just now.",
  notNow: "That one's not on just now.",
  castleRights: "Castling needs a king and rook that haven't moved.",
  castleBlocked: 'The squares between king and rook have to be empty.',
  castleInCheck: 'No castling out of check.',
  castleWatched: "The king can't castle through a watched square.",
} as const;

export const belongsTo = (name: string): string => `That one belongs to ${name}.`;

export const SHAPES: Record<Piece, string> = {
  p: 'Pawns step forward and capture diagonally.',
  n: 'Knights move in an L: two and one.',
  b: 'Bishops keep to their diagonals.',
  r: 'Rooks go in straight lines.',
  q: 'Queens go straight or diagonally, any distance.',
  k: 'Kings go one step at a time.',
};

// ---- endings (6.3) ---------------------------------------------------------------------------------------------

export type DrawReason = 'stalemate' | 'material' | 'threefold' | 'fivefold' | 'fifty' | 'seventy-five';

export const DRAW_LINES: Record<DrawReason | 'agreed', string> = {
  stalemate: 'Stalemate. No legal move, no check, nobody wins.',
  material: 'Not enough pieces left to finish it. A draw.',
  threefold: 'The same position three times. Called a draw.',
  fivefold: 'The same position five times. The table calls it a draw.',
  fifty: 'Fifty quiet moves each. Called a draw.',
  'seventy-five': 'Seventy-five quiet moves each. The table calls it a draw.',
  agreed: 'You agreed on a draw.',
};

/** Why the match is over, in one line. `no` is the number of the last move. */
export function reasonLine(o: Outcome, no: number, names: [string, string]): string {
  if (o.kind === 'win') {
    if (o.reason === 'checkmate') return `Checkmate, move ${no}.`;
    const loser: Seat = o.winner === 0 ? 1 : 0;
    return `${names[loser]} called it. A good place to stop.`;
  }
  return DRAW_LINES[o.reason as DrawReason] ?? DRAW_LINES.agreed;
}

export const CALLED_OFF = 'Put away early. Nobody takes this one.';

// ---- calling a draw (4.6) --------------------------------------------------------------------------------------

export const CLAIM = {
  button: 'Call it a draw',
  offer: {
    threefold: 'This position has come up three times. Either of you can call it a draw.',
    fifty: 'Fifty quiet moves each. Either of you can call it a draw.',
  },
  proposed: 'Play will call it a draw.',
  log: { threefold: 'the same position three times.', fifty: 'fifty quiet moves each.' },
  dialog: { title: 'Call it a draw?', body: 'The match ends level.', confirmLabel: 'Call it a draw', cancelLabel: 'Play on' },
} as const;

// ---- coach (6.5), the Tide, feats ------------------------------------------------------------------------------

export const COACH = {
  start: 'Tap a piece to see where it can go.',
  check: "You're in check. Move the king, block, or take the attacker.",
  promote: 'That pawn can become a new piece.',
  repeat: 'This position has come up twice now.',
  capture: 'The rings are pieces you can take.',
} as const;

export const BOT_WORDS = {
  ripple: 'Looks one reply ahead and often misses what happens next.',
  swell: 'Looks one reply ahead and follows captures through.',
  surge: 'Looks about two moves ahead for each side and follows captures through.',
  suits: 'Suits beginners up to casual players. A strong player will find it easy.',
} as const;

export const FEATS = {
  checkmate: (no: number): string => `Checkmate on move ${no}`,
  oddsWin: (piece: string): string => `Won without a ${piece}`,
  underpromotion: (piece: string): string => `Chose a ${piece} over a queen`,
  pawnMate: 'Checkmate by a pawn',
  inPassing: 'Took one in passing',
  longLetter: (moves: number): string => `A letter of ${moves} moves`,
};

/** What the stronger partner starts without. The label follows "Head Start: Sam," on the match screen. */
export const HEAD_STARTS = [
  { id: 'knight', label: 'A knight' },
  { id: 'rook', label: 'A rook' },
  { id: 'queen', label: 'The queen' },
] as const;
