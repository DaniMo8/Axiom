# Testing and approval policy

Status: Approved governance document  
Version: 1.0.0

## Required evidence

Before a function becomes APPROVED it must have:

1. Contract tests for every documented behavior.
2. Boundary tests for each numeric range and collection capacity.
3. Invalid-input tests for its stated failure policy.
4. Interaction tests for every approved dependency.
5. Aliasing tests when input and output buffers may overlap.
6. Determinism tests where determinism is promised.
7. Lifecycle tests for create/destroy or acquire/release pairs.
8. A compatibility review for every platform API it calls.
9. A benchmark when it executes per entity, per draw, or per frame.

Tests use the in-project harness. No external test library is allowed.

## Retired animation regression fixture

The user-supplied multi-animation asset is an immutable compatibility fixture. Its
manifest hash, scene profile, embedded 2048 x 2048 image ownership, 20 clip names
and durations, and finite pose sampling at the start, midpoint, and loop boundary
of every clip must pass before it may be used as browser or application evidence.
The fixture does not approve new production functions by itself.

Promotion to the default requires both HTTP and generated standalone builds to
load these exact bytes. Clip-transition testing must continue sampling after the
cross-fade endpoint so a player accidentally bound to a private graph cannot pass.
The canonical release check must also verify the root standalone HTML, digest, and
reproducibility witness without rewriting them. Browser automation runs the same
full runtime suite against both the modular root and generated standalone over HTTP.

## Numeric comparisons

Floating-point outputs use combined absolute and relative tolerance:

`abs(actual - expected) <= max(absTolerance, relTolerance * abs(expected))`

The contract selects tolerances. NaN and infinities never compare equal unless a
test explicitly targets their rejection.

## Hot-path rules

A hot-path function documents whether it allocates. “No allocation” means no
intentional arrays, objects, closures, strings, promises, or host resources are
created after warm-up. Browser or JIT internals outside program control are not
part of this guarantee.

## Approval record

The registry records status and test IDs. An approval is valid only when:

- the TypeScript compilation succeeds with strict checking;
- all tests pass;
- the registry validation succeeds;
- production orchestration imports no non-approved engine export.
