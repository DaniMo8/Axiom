# Attempt 0003 implementation note

The lifecycle is `acquisition-reserved -> committed four-owner set ->
composition-reserved -> inventory-owner -> parent-reader-session -> settled`.
Every terminal cancellation, teardown, abandonment and session release returns a
frozen receipt. Generation advancement checks every subordinate kind, acquisition
and composition reservation, consumed subordinate, owner, session, lease and byte.

Raw manifest processing performs a complete exact-schema/count/path/length/aggregate
pass before any byte copy or hash. Membership hashing uses a fixed length-prefixed
emitter and cannot invoke inherited `toJSON`. Candidate failpoints precede terminal
no-throw commits so failures retain or restore the caller's nominal authority.

The parent session is the only read authority. Its child tokens are nominal labels,
not independently usable owners; indexed queries return bounded frozen scalars and
the Project-lock projection binds release set, generation, inventory, membership and
lock digest.
