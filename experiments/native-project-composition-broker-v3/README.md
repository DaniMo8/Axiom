# Native Project composition broker v3

Status: isolated semantic research; not a capability request, approval, publication, adoption, or production authority.

This successor addresses the preparation-atomicity failure preserved in
`experiments/rejected/native-project-composition-broker-v2-prepare-atomicity.json`.
It snapshots hostile request values, validates every source, allocates and
registers inactive authority, and executes all failpoints while sources remain
live. Reservation is a terminal sequence of five fixed assignments followed by
return.

The experiment proves only this state-transition ordering. It is deliberately a
semantic miniature: source owners contain no canonical document/blob bytes,
descriptors, authenticated digests, schema-owned resources or references,
reachability, ancestry, persistence, worker, cancellation, allocation, recovery,
Play, Build or standalone authority.

ECMAScript cannot identify a transparent Proxy without invoking some trap. The
contract therefore requires Proxy trap failure/reentrancy to occur before
reservation; it does not claim zero Proxy-trap execution. Descriptor-backed
ordinary getters and array species are never invoked. Fatal process termination,
out-of-memory failure, cross-worker publication and durable crash atomicity are
outside this in-memory experiment.

