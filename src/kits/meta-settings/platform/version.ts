/** Kept equal to package.json by version.test.ts. */
export const APP_VERSION = '0.1.0';

/** The hash in the entry script's file name, which changes with every build; 'dev' on the dev server. */
export function buildHash(): string {
  const src = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.src ?? '';
  return /-([A-Za-z0-9_-]{6,})\.js$/.exec(src)?.[1] ?? 'dev';
}
