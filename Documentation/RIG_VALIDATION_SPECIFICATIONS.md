# Rig validation specifications

## AX-ADB-068

`analyzeSceneRig` synchronously borrows one decoded glTF scene and a bounded skin
index, snapshots every inspected typed array, retains nothing, and returns only a
frozen scalar report. It accepts at most 65,535 nodes, 256 skins, 65,535 selected
joints, 65,535 meshes, 262,144 inspected primitives, 1,048,575 vertices per
primitive, and 4,194,304 inspected skinned vertices in aggregate.

The analyzer validates exact ordinary dense arrays containing only own data indices
and `length`, exact typed-array brands,
unique joint membership, finite affine rest transforms, exact inverse-bind matrix
cardinality, valid parent indices, and parent-chain acyclicity. Parent chains are
memoized and each reachable node is resolved once, keeping topology work linear.
Multiple roots are valid and reported. Only distinct meshes referenced by nodes
bound to the selected skin contribute vertex diagnostics; a bounded membership
bitmap and ascending mesh scan keep this deterministic and linear, and another
skin cannot contaminate the report.
Every four-lane influence has a selected-skin joint ordinal and a finite weight in
`[0,+∞)`; retaining finite lanes above one preserves the approved legacy contract.
A finite sum at or below `1e-6` is zero; a nonzero sum differs from normalized
when its fixed-order Number sum differs from one by more than `1e-4`.

An unbound selected skeleton, or one whose bound meshes contain no skin attributes,
is a valid skeleton-only report with zero vertex counts. Present zero-length skin
attributes retain legacy behavior and likewise contribute no vertices.

Accessors, sparse or decorated arrays, typed-array subclasses, shared buffers, invalid
capacities, cycles and malformed numeric data are rejected without mutation.
Structural ownership failures use `TypeError`; invalid values and capacities use
`RangeError`. The report is suitable for the Rig editor, automation and artifact
acceptance; inspection never performs repair.

## AX-ADB-069

`repairRigSkinWeights` accepts one ordinary own-data skin-attribute record, at
most 1,048,575 vertices, and an exact joint count in `[1,65535]`. Empty attribute
buffers are an explicitly supported legacy no-op. It copies both
input arrays before validation, never aliases or edits imported data, rejects
accessors, typed-array subclasses, shared buffers, invalid ordinals, negative or
nonfinite weights, and nonfinite totals.

Each fixed four-lane sum at or below `1e-6` becomes root ordinal zero with weight
one. A nonzero sum farther than `1e-6` from one is normalized with explicit
`Math.fround` writes; the greatest source-weight lane receives the deterministic
rounding residual, with lowest lane winning ties. Negative zero is canonicalized
to positive zero. The frozen result and attribute shells contain independently
owned mutable typed-array buffers—JavaScript cannot freeze non-empty typed-array
elements. Callers must transfer those buffers into an Asset authority or copy them
before sharing. The frozen receipt reports how many vertices required semantic
repair and is suitable for an explicit artifact/publication step.
