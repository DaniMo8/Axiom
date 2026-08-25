# Native Project-v2 BlobSetOwner experiment

Status: isolated and unregistered; no request, approval, publication, adoption, Open, Save, Play, Build, or standalone authority.

This experiment implements only the `BlobSetOwner` subordinate proposed by
`Research/NATIVE_PROJECT_V2_COMPOSITION_ROOT_CONTRACT_2026-08-25.md`. It owns copied exact blob bytes,
recomputes each SHA-256 in 64 KiB chunks, retains validated length/MIME/role/provenance, requires an exact reachable digest set,
and computes a second sorted descriptor-set digest. Authenticity, binding, consumption, replay, and destruction are module-private
WeakMap state. A failed bind or consume attempt changes no lifecycle state.

This is not yet a streaming storage implementation: input bytes and the complete private snapshot coexist during issuance, and the
aggregate experiment ceiling is 1 GiB. The chunk interface bounds digest updates but does not prevent a malicious injected hasher,
provide worker cancellation, prove near-1-GiB memory behavior, authenticate platform SHA-256, or persist bytes. It also does not
derive reachability from schema-owned DomainSnapshotOwners or compare PackagePublicationOwner section inventory; callers still provide
the expected set. Those authorities belong to later composition-root experiments.
