// Dev-only extension map: each kit's shell file is its own dynamic import (see shell.ts).
import type { ShellExtension } from './shell';

export const extensions = import.meta.glob<{ default: ShellExtension }>('/src/kits/*/shell.{ts,tsx}');
