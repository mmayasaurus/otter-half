// Production extension map: every kit's (tiny) shell file bundled into one chunk (see shell.ts).
import type { ShellExtension } from './shell';

export const extensions = import.meta.glob<{ default: ShellExtension }>('/src/kits/*/shell.{ts,tsx}', { eager: true });
