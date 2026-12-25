import { expect, it } from 'vitest';

const files = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true });
const code = Object.entries(files).map(([path, text]) => [path, text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')] as const);
const using = (pattern: RegExp): string[] => code.filter(([, text]) => pattern.test(text)).map(([path]) => path);

it('sees the kit', () => expect(code.length).toBeGreaterThan(20));
it('has no clock and no dice', () => expect(using(/Math\.random|Date\.now|new Date|performance\.now/)).toEqual([]));
it('talks to the backend only on the bench', () => expect(using(/@\/core\/sdk/).filter((p) => !p.startsWith('./dev/'))).toEqual([]));
it('keeps colours in looks.ts', () => expect(using(/['"`(\s]#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/i)).toEqual(['./looks.ts']));
it('imports no feature', () => expect(using(/@\/features\//)).toEqual([]));
