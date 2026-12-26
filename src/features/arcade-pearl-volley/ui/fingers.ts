// Whose thumb is it (spec 4.2). A pointer belongs to the seat whose half it started in until it lifts; per seat only
// the first one counts, and when it lifts the next takes over from where it is, so an otter never jumps.
import { COURT, PADDLE } from '../logic/tuning';
import type { Seat } from '../logic/types';

export class Fingers {
  /** 'two': each half has its own otter. A seat: the whole court moves that one. */
  private readonly owner: 'two' | Seat;
  private readonly held: [Array<{ id: number; x: number }>, Array<{ id: number; x: number }>] = [[], []];
  private readonly moved: [number, number] = [0, 0];

  constructor(owner: 'two' | Seat) {
    this.owner = owner;
  }

  /** Positions are the court's own coordinates, whichever way up the phone shows them. */
  down(id: number, x: number, y: number): void {
    this.up(id);
    const seat: Seat = this.owner !== 'two' ? this.owner : y >= COURT.mid ? 0 : 1;
    this.held[seat].push({ id, x });
  }
  move(id: number, x: number): void {
    for (const seat of [0, 1] as const) {
      const at = this.held[seat].findIndex((f) => f.id === id);
      if (at < 0) continue;
      const finger = this.held[seat][at];
      if (at === 0) this.moved[seat] += (x - finger.x) * PADDLE.drag;
      finger.x = x;
    }
  }
  up(id: number): void {
    for (const list of this.held) {
      const at = list.findIndex((f) => f.id === id);
      if (at >= 0) list.splice(at, 1);
    }
  }
  /** How far each otter has been asked to move since the last call. */
  take(): [number, number] {
    const out: [number, number] = [this.moved[0], this.moved[1]];
    this.moved[0] = 0;
    this.moved[1] = 0;
    return out;
  }
  clear(): void {
    this.held[0].length = 0;
    this.held[1].length = 0;
    this.take();
  }
}
