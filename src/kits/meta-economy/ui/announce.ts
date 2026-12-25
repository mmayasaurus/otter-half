// One polite live region for every receipt; what arrives within 600 ms is read as one sentence.
const GATHER_MS = 600;

let region: HTMLElement | null = null;
let words: string[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

export function announce(text: string): void {
  if (typeof document === 'undefined' || !text) return;
  if (!region?.isConnected) {
    region = document.createElement('div');
    region.className = 'oh-sr';
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  words.push(text);
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (region) region.textContent = words.join('. ');
    words = [];
  }, GATHER_MS);
}
