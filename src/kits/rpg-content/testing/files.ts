/// <reference types="node" />
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** `RPG_LOCK_WRITE=1` lets the lock and fingerprint tests rewrite their record instead of comparing with it. */
export const WRITE = process.env.RPG_LOCK_WRITE === '1';
/** `RPG_GATE_FULL=1` plays the long version of the three gates. */
export const FULL = process.env.RPG_GATE_FULL === '1';
const path = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url));
export const readRecord = <T>(name: string): T | undefined => (existsSync(path(name)) ? (JSON.parse(readFileSync(path(name), 'utf8')) as T) : undefined);
export const writeRecord = (name: string, value: unknown): void => writeFileSync(path(name), `${JSON.stringify(value, null, 1)}\n`);
