// Where to go once onboarding has signed this phone in. The built-in flows set it just before they create,
// join or link; the gate reads it when the session turns ready. Kit-owned onboarding never sets it and does
// its own navigation.
let target: string | null = null;

export function setLanding(path: string | null): void {
  target = path;
}

export function getLanding(): string | null {
  return target;
}
