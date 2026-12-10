# Forge Satoshi's Genesis Block Signature (and Why It Proves Nothing)

> {{summary}}

Interactive version: {{url}}/

## The short answer

Anyone can make an ECDSA signature that verifies against Satoshi Nakamoto's genesis block public key without his private key, as long as the verifier accepts a bare hash instead of a message. That kind of signature proves nothing. Real proof is a signature over a full message that someone else chose, checked with standard tooling such as Bitcoin Core's `verifymessage`, or coins that move on chain.

## How the forgery works

ECDSA verification takes a hash `z`, not a message. The verifier computes `u1 = z/s` and `u2 = r/s`, then checks whether the x-coordinate of `u1·G + u2·P` equals `r`. A forger who may choose `z` works backwards from that equation. This is called existential forgery. Two constructions:

- **Two scalars:** pick `a` and `b`. `R = aG + bP`, `r = R.x`, `s = r/b`, `z = ra/b`.
- **One scalar** (after Adam Gibson): pick `a`. `R = aG + P`, `r = R.x`, `s = r`, `z = ra`.

The verifier then recomputes `u1 = a` and `u2 = b`, lands on the same point `R`, and accepts. The page checks every forgery twice: with the textbook verification shown step by step, and with the unmodified `secp256k1.verify` from `@noble/curves` (David Burkett's point: an ordinary library verifier accepts it).

The catch for the forger: `z` comes out of the arithmetic at the end. Pinning it to the hash of a real sentence or a real transaction would need a SHA-256 preimage, which nobody can compute. That is why the same signature is rejected the moment a real message is supplied.

## Three ways fake proof gets made

Each one is a signature that really does verify against the key it names, and proves nothing.

1. **Bare-hash forgery.** The construction above. It works against any public key, including the genesis block key, and comes with no message.
2. **Replay.** The block 170 transaction (12 January 2009, 10 BTC from the block 9 coinbase to Hal Finney) carries a genuine signature from the block 9 key. It is public, so anyone can copy it. It signs that payment and nothing else. The page re-serializes the raw transaction, recomputes the legacy sighash and verifies the signature to show this.
3. **The SIGHASH_SINGLE constant.** Bitcoin's original `SignatureHash` returns the constant 1 when an input signed with SIGHASH_SINGLE has no output at its index. One signature over that constant validates every transaction that triggers the case. The page demonstrates it with a throwaway key and synthetic prevouts, and shows that a SIGHASH_ALL signature on the same input does not carry over. Segwit inputs (BIP143) cannot hit this case.

## Check a claim yourself

The claim checker accepts a public key (`04…` uncompressed, or `02…`/`03…` compressed), a signature, and either the full message or only a hash. Signatures can be `r||s` hex, DER hex (with or without a trailing sighash byte), or Bitcoin Core's 65-byte base64 `signmessage` output. Each check returns one of five verdicts:

- **Genuine:** verifies over the message, in Bitcoin's signed-message format or over plain SHA-256.
- **Replayed:** the signature is already public on chain.
- **SIGHASH_SINGLE constant:** it verifies over the constant 1.
- **Proves nothing:** it verifies only over a bare hash with no message behind it.
- **Does not verify.**

## Why the trick fails on Solana

Solana addresses are Ed25519 public keys. An Ed25519 verifier never accepts a hash from outside: it takes the message and computes `k = SHA-512(R || A || M)` from the signature's own `R`. A forger can pick `s` and `k` and set `R = sB - kA`, but the verifier then hashes that `R` and gets a different `k`. In strict RFC 8032 mode the result is rejected. Two kinds of address are classified instead of attempted:

- off-curve program-derived addresses, which have no private key;
- small-order points such as the all-zero System Program id, which are not keys at all, and which a lenient ZIP-215 verifier would accept about one time in four.

## What real proof looks like

- **A message chosen by someone else.** A challenger picks fresh text, for example today's date and a newspaper headline. The key holder signs it with `signmessage` in Bitcoin Core and publishes the full text and the signature. Anyone checks it with `verifymessage`. No hash is handed over in place of the message.
- **Coins that move.** The block 1 coinbase has never been spent. Moving it in a transaction that also commits to a public statement would be undeniable, because the network itself checks that signature against a hash it computes.
- **Even then, only the key is proven.** A valid signature shows control of a private key today. It says nothing about who generated that key in 2009.

## Privacy

Everything runs in the browser. Chain data from blocks 0, 1, 9 and 170 is embedded in the page, and nothing you type leaves it.
