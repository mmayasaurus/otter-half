// Gesture recognition, separated from the DOM so it can be unit-tested with synthetic pointer
// sequences. `createInput` (./input) feeds real pointer events into this.
//
// Each pointer is recognised on its own (two thumbs can tap, drag or swipe independently); two
// pointers moving together additionally produce `pinch`. Distance thresholds are measured in CSS
// pixels (`clientX/Y`, how far the finger really moved), while the coordinates reported to the game
// are the local ones (`x/y`, usually logical canvas units).

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

/** One pointer reading. `x/y` are local (game) coordinates, `clientX/Y` CSS pixels, `time` ms. */
export interface PointerSample {
  id: number;
  x: number;
  y: number;
  /** Defaults to `x` / `y` when omitted. */
  clientX?: number;
  clientY?: number;
  /** Timestamp in milliseconds (e.g. `event.timeStamp`). */
  time: number;
  /** 'touch' | 'mouse' | 'pen'. Default 'touch'. */
  pointerType?: string;
}

export interface PointerGesture {
  /** Pointer id — stable from down to up, distinct per finger. */
  id: number;
  x: number;
  y: number;
  /** Where this pointer went down. */
  startX: number;
  startY: number;
  /** Timestamp of this event, ms. */
  time: number;
  /** Milliseconds since this pointer went down. */
  duration: number;
  pointerType: string;
}

export interface TapGesture extends PointerGesture {
  /** 1 for a single tap, 2 for the second tap of a double tap, 3 … */
  count: number;
}

export interface DragGesture extends PointerGesture {
  /** Movement since the previous drag event. */
  dx: number;
  dy: number;
  /** Movement since the pointer went down. */
  totalX: number;
  totalY: number;
  /**
   * Current velocity in local units per second, measured over the last ~100 ms. Zero when the finger
   * rested before letting go, so a careful placement is never mistaken for a flick.
   */
  vx: number;
  vy: number;
  /** Only on `dragend`: true when the system cancelled the touch — do not commit the move. */
  cancelled: boolean;
}

export interface SwipeGesture extends PointerGesture {
  dir: SwipeDirection;
  /** Total movement in local units. */
  dx: number;
  dy: number;
  distance: number;
  /** Direction of travel in radians (0 = right, π/2 = down). */
  angle: number;
  /** Release speed in local units per second, and its components. */
  velocity: number;
  vx: number;
  vy: number;
}

export interface PinchGesture {
  /** Current finger distance ÷ distance when the second finger landed (1 = unchanged). */
  scale: number;
  /** Change of `scale` since the previous pinch event. */
  deltaScale: number;
  /** Twist in radians since the pinch started (clockwise positive). */
  rotation: number;
  /** Midpoint between the two fingers, local coordinates. */
  centerX: number;
  centerY: number;
  /** Midpoint movement since the previous pinch event (two-finger pan). */
  dx: number;
  dy: number;
  time: number;
}

export interface GestureEvents {
  /** A pointer touched down / moved while down / lifted. Fired before the gesture events. */
  down: PointerGesture;
  move: PointerGesture;
  up: PointerGesture;
  /** The system took the touch away (palm, notification shade). Treat as "release without commit". */
  cancel: PointerGesture;
  /** Released without moving past the drag threshold and before a long press fired. Immediate. */
  tap: TapGesture;
  /** The second of two quick taps in the same place (fired after that tap's own `tap`). */
  doubletap: TapGesture;
  /** Held still for `longPressMs`. No tap follows on release. */
  longpress: PointerGesture;
  /** Moved past the drag threshold; then every move; then on release. */
  dragstart: DragGesture;
  drag: DragGesture;
  dragend: DragGesture;
  /** A quick directional stroke (see `swipeMinDistance`, `swipeMaxMs`, `swipeOnMove`). */
  swipe: SwipeGesture;
  /** Two pointers down and moving. */
  pinch: PinchGesture;
  pinchend: PinchGesture;
}

export interface GestureOptions {
  /** CSS px a pointer may wander and still count as a tap / long press. Default 10. */
  dragThreshold?: number;
  /** Hold time for a long press, ms. 0 disables long press. Default 450. */
  longPressMs?: number;
  /** Maximum gap between two taps of a double tap, ms. Default 300. */
  doubleTapMs?: number;
  /** Maximum CSS px between two taps of a double tap. Default 32. */
  doubleTapDistance?: number;
  /** Minimum CSS px travelled for a swipe. Default 30. */
  swipeMinDistance?: number;
  /** Longest press-to-release time that still counts as a swipe, ms. Default 500. */
  swipeMaxMs?: number;
  /**
   * Fire `swipe` as soon as the finger has travelled `swipeMinDistance` instead of waiting for
   * release (snappier for slide puzzles). At most one swipe per press. Default false.
   */
  swipeOnMove?: boolean;
}

export interface GestureRecognizer {
  down(sample: PointerSample): void;
  move(sample: PointerSample): void;
  up(sample: PointerSample): void;
  cancel(sample: PointerSample): void;
  /** Forget all pointers without emitting anything except `cancel` / cancelled `dragend`. */
  reset(time?: number): void;
  /** Pointers currently down. */
  readonly pointers: ReadonlyMap<number, ActivePointer>;
}

export interface ActivePointer {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  startTime: number;
  dragging: boolean;
  pointerType: string;
}

interface Tracked extends ActivePointer {
  clientX: number;
  clientY: number;
  startClientX: number;
  startClientY: number;
  lastX: number; // last position reported through a drag event
  lastY: number;
  time: number;
  longPressed: boolean;
  swiped: boolean;
  timer: unknown;
  // Ring of recent samples for velocity.
  hx: number[];
  hy: number[];
  ht: number[];
}

export interface GestureHost {
  emit<K extends keyof GestureEvents>(type: K, event: GestureEvents[K]): void;
  /** Timer functions (injectable for tests). Default setTimeout / clearTimeout. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

const HISTORY = 6;
const VELOCITY_WINDOW_MS = 100;
/** No movement for this long before the release = the finger had stopped. */
const REST_MS = 80;

export function swipeDirection(dx: number, dy: number): SwipeDirection {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

export function createGestures(host: GestureHost, options: GestureOptions = {}): GestureRecognizer {
  const dragThreshold = options.dragThreshold ?? 10;
  const longPressMs = options.longPressMs ?? 450;
  const doubleTapMs = options.doubleTapMs ?? 300;
  const doubleTapDistance = options.doubleTapDistance ?? 32;
  const swipeMinDistance = options.swipeMinDistance ?? 30;
  const swipeMaxMs = options.swipeMaxMs ?? 500;
  const swipeOnMove = options.swipeOnMove ?? false;
  const setTimer = host.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = host.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  const pointers = new Map<number, Tracked>();
  let lastTapTime = -Infinity;
  let lastTapClientX = 0;
  let lastTapClientY = 0;
  let tapCount = 0;

  // Pinch state (valid while exactly two pointers are down).
  let pinchIds: [number, number] | null = null;
  let pinchStartDist = 0;
  let pinchStartAngle = 0;
  let pinchLastScale = 1;
  let pinchLastCx = 0;
  let pinchLastCy = 0;
  let pinchMoved = false;
  let pinchRotation = 0;

  function base(p: Tracked, time: number): PointerGesture {
    return {
      id: p.id,
      x: p.x,
      y: p.y,
      startX: p.startX,
      startY: p.startY,
      time,
      duration: Math.max(0, time - p.startTime),
      pointerType: p.pointerType,
    };
  }

  function velocity(p: Tracked, time: number): { vx: number; vy: number } {
    const n = p.ht.length;
    if (n < 2) return { vx: 0, vy: 0 };
    const lastT = p.ht[n - 1]!;
    // Browsers send no move events while a finger rests, so an old last sample means "standing still".
    if (time - lastT > REST_MS) return { vx: 0, vy: 0 };
    let first = n - 1;
    while (first > 0 && lastT - p.ht[first - 1]! <= VELOCITY_WINDOW_MS) first--;
    const dt = lastT - p.ht[first]!;
    if (dt <= 0) return { vx: 0, vy: 0 };
    return {
      vx: ((p.hx[n - 1]! - p.hx[first]!) / dt) * 1000,
      vy: ((p.hy[n - 1]! - p.hy[first]!) / dt) * 1000,
    };
  }

  function record(p: Tracked, time: number): void {
    p.hx.push(p.x);
    p.hy.push(p.y);
    p.ht.push(time);
    if (p.ht.length > HISTORY) {
      p.hx.shift();
      p.hy.shift();
      p.ht.shift();
    }
  }

  function dragEvent(p: Tracked, time: number, cancelled: boolean): DragGesture {
    const v = velocity(p, time);
    const e: DragGesture = {
      ...base(p, time),
      dx: p.x - p.lastX,
      dy: p.y - p.lastY,
      totalX: p.x - p.startX,
      totalY: p.y - p.startY,
      vx: v.vx,
      vy: v.vy,
      cancelled,
    };
    p.lastX = p.x;
    p.lastY = p.y;
    return e;
  }

  function swipeEvent(p: Tracked, time: number): SwipeGesture {
    const dx = p.x - p.startX;
    const dy = p.y - p.startY;
    const v = velocity(p, time);
    // Direction follows what the finger did on screen, so it is right even if local axes are scaled.
    const dir = swipeDirection(p.clientX - p.startClientX, p.clientY - p.startClientY);
    return {
      ...base(p, time),
      dir,
      dx,
      dy,
      distance: Math.sqrt(dx * dx + dy * dy),
      angle: Math.atan2(dy, dx),
      velocity: Math.sqrt(v.vx * v.vx + v.vy * v.vy),
      vx: v.vx,
      vy: v.vy,
    };
  }

  function stopTimer(p: Tracked): void {
    if (p.timer !== null) {
      clearTimer(p.timer);
      p.timer = null;
    }
  }

  function clientDistance(p: Tracked): number {
    const dx = p.clientX - p.startClientX;
    const dy = p.clientY - p.startClientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function pinchGeometry(): { dist: number; angle: number; cx: number; cy: number } | null {
    if (!pinchIds) return null;
    const a = pointers.get(pinchIds[0]);
    const b = pointers.get(pinchIds[1]);
    if (!a || !b) return null;
    const dx = b.clientX - a.clientX;
    const dy = b.clientY - a.clientY;
    return {
      dist: Math.sqrt(dx * dx + dy * dy),
      angle: Math.atan2(dy, dx),
      cx: (a.x + b.x) / 2,
      cy: (a.y + b.y) / 2,
    };
  }

  function beginPinch(): void {
    const ids = [...pointers.keys()];
    if (ids.length !== 2) return;
    pinchIds = [ids[0]!, ids[1]!];
    const g = pinchGeometry();
    if (!g) {
      pinchIds = null;
      return;
    }
    pinchStartDist = Math.max(1, g.dist);
    pinchStartAngle = g.angle;
    pinchLastScale = 1;
    pinchLastCx = g.cx;
    pinchLastCy = g.cy;
    pinchMoved = false;
    pinchRotation = 0;
  }

  function pinchEvent(time: number): PinchGesture | null {
    const g = pinchGeometry();
    if (!g) return null;
    const scale = g.dist / pinchStartDist;
    let rotation = g.angle - pinchStartAngle;
    // Keep the twist continuous across the ±π seam.
    while (rotation - pinchRotation > Math.PI) rotation -= 2 * Math.PI;
    while (rotation - pinchRotation < -Math.PI) rotation += 2 * Math.PI;
    const e: PinchGesture = {
      scale,
      deltaScale: scale - pinchLastScale,
      rotation,
      centerX: g.cx,
      centerY: g.cy,
      dx: g.cx - pinchLastCx,
      dy: g.cy - pinchLastCy,
      time,
    };
    pinchRotation = rotation;
    pinchLastScale = scale;
    pinchLastCx = g.cx;
    pinchLastCy = g.cy;
    return e;
  }

  function endPinch(time: number): void {
    if (!pinchIds) return;
    const moved = pinchMoved;
    const e = moved ? pinchEvent(time) : null;
    pinchIds = null;
    if (e) host.emit('pinchend', e);
  }

  function update(p: Tracked, s: PointerSample): void {
    p.x = s.x;
    p.y = s.y;
    p.clientX = s.clientX ?? s.x;
    p.clientY = s.clientY ?? s.y;
    p.time = s.time;
    record(p, s.time);
  }

  function finish(p: Tracked, time: number, cancelled: boolean): void {
    stopTimer(p);
    if (pinchIds && (pinchIds[0] === p.id || pinchIds[1] === p.id)) endPinch(time);
    pointers.delete(p.id);
    host.emit(cancelled ? 'cancel' : 'up', base(p, time));
    if (p.dragging) {
      // Build the swipe first: dragEvent() moves the "last reported" position.
      const duration = time - p.startTime;
      const swipe =
        !cancelled && !p.swiped && duration <= swipeMaxMs && clientDistance(p) >= swipeMinDistance
          ? swipeEvent(p, time)
          : null;
      host.emit('dragend', dragEvent(p, time, cancelled));
      if (swipe) host.emit('swipe', swipe);
      return;
    }
    if (cancelled || p.longPressed) return;
    const near =
      Math.abs(p.clientX - lastTapClientX) <= doubleTapDistance && Math.abs(p.clientY - lastTapClientY) <= doubleTapDistance;
    tapCount = time - lastTapTime <= doubleTapMs && near ? tapCount + 1 : 1;
    lastTapTime = time;
    lastTapClientX = p.clientX;
    lastTapClientY = p.clientY;
    const tap: TapGesture = { ...base(p, time), count: tapCount };
    host.emit('tap', tap);
    if (tapCount % 2 === 0) host.emit('doubletap', tap);
  }

  return {
    down(s) {
      const existing = pointers.get(s.id);
      if (existing) finish(existing, s.time, true); // a down without an up: the old press is void
      const cx = s.clientX ?? s.x;
      const cy = s.clientY ?? s.y;
      const p: Tracked = {
        id: s.id,
        x: s.x,
        y: s.y,
        startX: s.x,
        startY: s.y,
        startTime: s.time,
        dragging: false,
        pointerType: s.pointerType ?? 'touch',
        clientX: cx,
        clientY: cy,
        startClientX: cx,
        startClientY: cy,
        lastX: s.x,
        lastY: s.y,
        time: s.time,
        longPressed: false,
        swiped: false,
        timer: null,
        hx: [s.x],
        hy: [s.y],
        ht: [s.time],
      };
      if (pinchIds) endPinch(s.time); // a third finger ends the two-finger pinch
      pointers.set(s.id, p);
      host.emit('down', base(p, s.time));
      if (longPressMs > 0) {
        p.timer = setTimer(() => {
          p.timer = null;
          if (pointers.get(p.id) !== p || p.dragging) return;
          p.longPressed = true;
          host.emit('longpress', base(p, p.startTime + longPressMs));
        }, longPressMs);
      }
      if (pointers.size === 2) beginPinch();
    },
    move(s) {
      const p = pointers.get(s.id);
      if (!p) return;
      const px = p.x;
      const py = p.y;
      update(p, s);
      if (p.x === px && p.y === py && p.dragging) return; // duplicate sample
      host.emit('move', base(p, s.time));
      if (!p.dragging && clientDistance(p) > dragThreshold) {
        p.dragging = true;
        stopTimer(p);
        // The first drag event carries the whole movement since the press, so nothing is lost.
        host.emit('dragstart', { ...dragEvent(p, s.time, false) });
      } else if (p.dragging) {
        host.emit('drag', dragEvent(p, s.time, false));
      }
      if (
        swipeOnMove &&
        p.dragging &&
        !p.swiped &&
        s.time - p.startTime <= swipeMaxMs &&
        clientDistance(p) >= swipeMinDistance
      ) {
        p.swiped = true;
        host.emit('swipe', swipeEvent(p, s.time));
      }
      if (pinchIds && (pinchIds[0] === p.id || pinchIds[1] === p.id)) {
        const e = pinchEvent(s.time);
        if (e) {
          pinchMoved = true;
          host.emit('pinch', e);
        }
      }
    },
    up(s) {
      const p = pointers.get(s.id);
      if (!p) return;
      if (s.x !== p.x || s.y !== p.y) {
        update(p, s);
        // The release itself carried the movement (no move event in between): still a drag.
        if (!p.dragging && clientDistance(p) > dragThreshold) {
          p.dragging = true;
          stopTimer(p);
          host.emit('dragstart', dragEvent(p, s.time, false));
        }
      } else {
        p.time = s.time;
      }
      finish(p, s.time, false);
    },
    cancel(s) {
      const p = pointers.get(s.id);
      if (!p) return;
      finish(p, s.time, true);
    },
    reset(time) {
      for (const p of [...pointers.values()]) finish(p, time ?? p.time, true);
      pinchIds = null;
    },
    pointers,
  };
}
