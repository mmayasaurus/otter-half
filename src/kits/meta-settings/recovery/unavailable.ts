/** Raft keys, boarding passes and the device list need the Raft's server, which has none of them yet (spec section 0). */
export class NotAvailableError extends Error {
  constructor(what: string) {
    super(`meta-settings: ${what} is not available yet`);
    this.name = 'NotAvailableError';
  }
}
