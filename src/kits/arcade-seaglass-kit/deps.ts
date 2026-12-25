// The only file of the pure engine that knows about arcade-board-kit: the grid type, the token ids and the
// packed-board codec. Everything else that kit offers is used by ui/.
export { packCells, unpackCells } from '@/kits/arcade-board-kit';
export type { GridSize, SeaTokenId } from '@/kits/arcade-board-kit';
