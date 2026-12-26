// Stands in for the built-in module 'cloudflare:workers' in tests that load the Worker's routes in Node.
export class DurableObject<E = unknown> {
  constructor(readonly ctx: unknown, readonly env: E) {}
}
