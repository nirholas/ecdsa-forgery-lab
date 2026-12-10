# Security policy

## Reporting a vulnerability

Please do not open a public issue for a vulnerability. Use GitHub's private reporting: https://github.com/nirholas/forge-satoshi-genesis-signature/security/advisories/new

## Scope

In scope: the site at https://forge-satoshi-genesis-signature.nirholas.workers.dev, its Worker (`worker/index.js`) and this repository. Everything else runs in the visitor's browser, and nothing typed into the page is sent anywhere.

<!-- pq-crypto:start -->
## Cryptography and post-quantum readiness

Reviewed 2026-12-10 against NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA), NIST IR 8547 and NSA CNSA 2.0.

| Area | What this repository uses | Quantum status |
|---|---|---|
| Transport | Static assets on Cloudflare Workers; the Worker in `worker/index.js` only chooses between the HTML page and its markdown twin. The page calls no API. | Cloudflare terminates TLS and offers the hybrid X25519MLKEM768 key exchange (X25519 plus ML-KEM-768, FIPS 203) to every browser that supports it. |
| ECDSA (secp256k1) | `@noble/curves` builds existential forgeries against the genesis block public key, verifies them with the unmodified `secp256k1.verify`, and signs synthetic sighashes with a throwaway key generated in the browser for the SIGHASH_SINGLE demo. No real key is used and nothing is broadcast. | Quantum-vulnerable. The forgery shown here needs no quantum computer and proves nothing about a key. A cryptographically relevant quantum computer would do far more: recover the private key itself from any exposed public key, which includes the genesis output, since pay-to-public-key outputs publish the key on chain. NIST IR 8547 disallows ECDSA after 2035. |
| Ed25519 | Runs the forger's move against Ed25519 and checks it with `ed25519.verify` in strict RFC 8032 mode, which rejects it because the verifier derives the challenge itself. | Resistant to this forgery, but just as quantum-vulnerable as ECDSA to key recovery by Shor's algorithm. |
| Hashing | Double SHA-256 for legacy sighashes, SHA-512 inside Ed25519. | SHA-256 and SHA-512 keep their preimage margin against Grover search. Pinning a forged signature to a real message would still need a SHA-256 preimage. |

Dates that apply: NIST IR 8547 (final, October 2026) deprecates quantum-vulnerable signatures and key establishment (RSA, ECDSA, EdDSA, ECDH) after 2030 and disallows them after 2035, and disallows 112-bit symmetric ciphers in 2030. CNSA 2.0 requires quantum-resistant algorithms in new US National Security System acquisitions from 2027-01-01. AES-256 and SHA-256 or stronger keep their security margin against quantum search.

Report a weakness in this section the same way as any other vulnerability.
<!-- pq-crypto:end -->
