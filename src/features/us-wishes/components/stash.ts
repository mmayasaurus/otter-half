// Shared by the stash screens. A refused private write is reported by the platform; saying more here, even in the
// console, would be a clue (spec 4.5, point 5).
export const hush = (work: Promise<unknown>): void => {
  work.catch(() => undefined);
};
