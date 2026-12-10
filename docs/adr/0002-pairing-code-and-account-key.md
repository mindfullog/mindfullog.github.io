# A random account key, shared only through one-time pairing codes; no username or account passphrase

An account is identified only by a random 256-bit account key, created by its first node. The sync room ID and room password are derived from it with HKDF, per epoch. A new node gets the key only through pairing:

1. An existing, unlocked node shows an 80-bit Crockford base32 pairing code. It is single use, valid for 5 minutes, and destroyed after the first attempt that reaches the existing node. A wrong code leads to a different room, so that attempt never reaches it; the new node fails after 30 seconds and the code stays valid until it is used or expires.
2. The user types the code into the new node by hand.
3. Both nodes meet in a Trystero room derived from the code.
4. They confirm the code with HMACs bound to both DTLS fingerprints.
5. The existing node sends the account key, encrypted under a key derived from the code.

Each node also has its own required local passphrase. It only protects data at rest on that device and is never used for sync.

## Considered options

- **Username + long passphrase deriving the room, plus an OTP from an existing node** (the original idea). Rejected:
  - With transport that is only live, the username adds no security.
  - If the passphrase derived the data key, the OTP would only be theater.
  - Deriving the key from something the user remembers invites offline guessing against relay signaling.
- **6-digit OTP with a PAKE (SPAKE2/CPace)**. Rejected. Its only advantage is a shorter code to type. It needs PAKE crypto that WebCrypto does not provide, so it would mean custom or extra vendored code on the most security-critical path.
- **WebAuthn passkeys**. Rejected: support for the PRF extension is uneven, and passkeys are tied to a domain, which would break a future fork to another origin.

## Consequences

- No account recovery. If every node and every export is lost, the account is gone. Import export can create a new account from an export.
- Revocation needs key rotation at epoch + 1. Nodes that are offline during a rotation must pair again.
- Remote wipe is best effort: old-room listeners send a signed wipe to revoked nodes that reconnect.
- A forgotten local passphrase only costs that node a reset and a new pairing.
