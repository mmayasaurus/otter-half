// Canvas Kit — the replay clock. Pure: DrawingReplay calls tick() with the real time that passed.
import { LIMITS } from './constants';

/**
 * Position on a replay timeline. The lead-in before the first point and the hold after the last are real time and do
 * not scale with speed; everything in between does.
 */
export class Player {
  /** timeline position, 0..total (ms) */
  at = 0;
  playing = false;
  /** playback has run to the end, hold included */
  finished = false;
  private lead: number = LIMITS.LEAD_IN;
  private hold = 0;

  constructor(readonly total: number) {}

  play(): void {
    if (this.finished || this.at >= this.total) this.restart();
    this.playing = true;
  }
  pause(): void {
    this.playing = false;
  }
  restart(): void {
    this.at = 0;
    this.lead = LIMITS.LEAD_IN;
    this.hold = 0;
    this.finished = false;
  }

  /** Move to a position without playing there. At the end it rests: nothing is reported as finished. */
  seek(at: number): void {
    this.at = Math.min(this.total, Math.max(0, at));
    this.lead = 0;
    this.hold = 0;
    this.finished = false;
    if (this.at >= this.total) this.playing = false;
  }

  /** Jump to the end as if playback had got there: the closing hold still runs. */
  skip(): void {
    this.at = this.total;
    this.lead = 0;
    this.hold = 0;
    this.finished = false;
    this.playing = true;
  }

  /** Real milliseconds until the replay is complete, closing hold included. */
  remaining(speed: number): number {
    return this.lead + (this.total - this.at) / speed + Math.max(0, LIMITS.END_HOLD - this.hold);
  }

  /** `elapsed` real milliseconds at `speed`. Returns true on the tick that completes the replay. */
  tick(elapsed: number, speed: number): boolean {
    if (!this.playing || this.finished) return false;
    let left = Math.max(0, elapsed);
    if (this.lead > 0) {
      const used = Math.min(this.lead, left);
      this.lead -= used;
      left -= used;
      if (this.lead > 0) return false;
    }
    if (this.at < this.total) {
      const need = (this.total - this.at) / speed;
      if (left < need) {
        this.at += left * speed;
        return false;
      }
      this.at = this.total;
      left -= need;
    }
    this.hold += left;
    if (this.hold < LIMITS.END_HOLD) return false;
    this.playing = false;
    this.finished = true;
    return true;
  }
}
