// Prints a fresh VAPID key pair in the two formats the Worker wants. Run once: node src/kits/meta-push/server/keygen.mjs
// The second value is a secret: it goes into the Worker's secrets and never into a file or a commit.
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
const { kty, crv, d, x, y } = await crypto.subtle.exportKey('jwk', pair.privateKey);
console.log(`VAPID_PUBLIC_KEY   ${Buffer.from(raw).toString('base64url')}`);
console.log(`VAPID_PRIVATE_JWK  ${JSON.stringify({ kty, crv, d, x, y })}`);
