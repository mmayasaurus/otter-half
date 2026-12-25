// Devices (spec 4.5): kind detection, labels, and the "may this phone be removed" rule. Pure.
import type { DeviceKind } from '../types';

export function deviceKindFromUA(ua: string, maxTouchPoints: number): DeviceKind {
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return 'ipad';
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'android-phone' : 'android-tablet';
  return 'computer';
}

export const DEVICE_KIND_LABEL: Readonly<Record<DeviceKind, string>> = Object.freeze({
  iphone: 'iPhone',
  ipad: 'iPad',
  'android-phone': 'Android phone',
  'android-tablet': 'Android tablet',
  computer: 'Computer',
});

export const DEVICE_LABEL_MAX = 20;
export const MAX_DEVICES = 3 as const;

/** Trim, collapse inner whitespace and cut to 20 characters. null when nothing is left. */
export function normalizeDeviceLabel(input: string): string | null {
  const clean = input.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return Array.from(clean).slice(0, DEVICE_LABEL_MAX).join('');
}

/**
 * "Remove this phone" is allowed when there is another way back: a Raft key, another device of mine, or a partner
 * who may issue a boarding pass.
 */
export function canRemoveThisDevice(i: { hasRaftKey: boolean; otherDevices: number; partnerMayIssue: boolean }): boolean {
  return i.hasRaftKey || i.otherDevices > 0 || i.partnerMayIssue;
}

/** When a hold ends and the member has more than three devices, the one seen longest ago goes. */
export function deviceToDrop<T extends { id: string; lastSeenAt: number }>(devices: readonly T[], max = MAX_DEVICES): T | null {
  if (devices.length <= max) return null;
  return [...devices].sort((a, b) => a.lastSeenAt - b.lastSeenAt || a.id.localeCompare(b.id))[0];
}
