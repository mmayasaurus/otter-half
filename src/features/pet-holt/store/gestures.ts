// Small notes from whoever moved a piece to whoever draws it: how the next change of place should look.

const dropped = new Set<string>();
const hopping = new Set<string>();

/** I just let go of this piece myself: it lands where it is instead of gliding there from the old spot. */
export function landHere(id: string): void { dropped.add(id); }
/** This one was bumped: it gives a little hop before it slides aside. */
export function hopFirst(id: string): void { hopping.add(id); }

export function takeLanding(id: string): boolean { return dropped.delete(id); }
export function takeHop(id: string): boolean { return hopping.delete(id); }
