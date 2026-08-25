# Project v2 descriptor authority research

Status: experimental design evidence  
Date: 2026-08-24

## Gap audit

The current Manifest-v2 foundation (`AX-PRJ-127–129`) owns typed root IDs and a
sorted blob-digest inventory. `AX-PRJ-142–147` retain migrated documents and
blob descriptors and prove that the package roots agree with the migration
plan. `AX-PRJ-140/141` prove typed reference direction and existence. None of
those boundaries returns a compact, typed, immutable lookup authority that:

1. resolves every Manifest root to exactly one descriptor without loading its
   payload;
2. rejects unlisted or multiply described documents; and
3. proves exact equality between Manifest blob IDs/total bytes and the complete
   descriptor set, including MIME and byte length.

Runtime input tracing (`AX-PRJ-153`) resolves entry Game/start Scene from loaded
payloads, while package validation compares roots and migration documents. It
does not provide the missing descriptor-only Project authority. Domain mutation
and v1 retirement are larger downstream problems and should not be combined
with this pure projection.

## Precedents and choice

Unreal's official Asset Registry documentation describes an unloaded-asset
catalog used to enumerate and query assets without loading their contents, and
its cooked form is pruned and serialized for runtime. This supports a small
descriptor index rather than eager payload ownership:
https://dev.epicgames.com/documentation/unreal-engine/asset-registry-in-unreal-engine

Axiom already has the stronger identity and integrity pieces: typed stable IDs,
canonical SHA-256 payload hashes, and content-addressed blob descriptors. The
candidate therefore composes those authorities. It does not introduce paths,
names as identity, lazy callbacks, mutable maps, or a fifth authoring domain.

Alternatives rejected:

- Repeated linear searches: simpler but O(roots × documents), and it does not
  naturally reject extra descriptors.
- Put full payloads in Manifest v2: duplicates package authority, increases
  Save churn, and defeats descriptor-only discovery.
- Resolve directly against mutable domain stores: crosses ownership boundaries
  and makes canonical Save depend on editor/runtime state.
- Combine this with command migration or v1 retirement: obscures the pure
  invariant and expands rollback/lifecycle scope before descriptor closure is
  independently proved.

## Experimental contract

`createProjectV2DescriptorAuthority(manifest, documents, blobs)` is pure and
O(d + b log b). It revalidates Manifest v2; accepts bounded frozen descriptor
arrays; owns only immutable metadata; returns descriptors sorted by typed ID and
partitioned by Game, Scene, Asset, and Data. Every Manifest root must resolve
exactly once, no unlisted document is admitted, document kind must match its
domain, payload hashes must be canonical SHA-256, and blob descriptors must be
unique canonical SHA-256 records whose sorted IDs and safe total exactly equal
Manifest authority. Failure allocates no published owner and mutates no input.

The candidate is cold Save/Open/Build preparation, not a hot path. Experimental
budget: 4,096 documents plus 4,096 blobs at P95 <= 25 ms after warm-up on the
current Node host. No production adoption, request transition, or evidence
publication is authorized by this experiment.

## V2 validate-once owner decision

The V1 failure did not justify removing validation. Profiling on the same fixed
4,096 + 4,096 corpus measured the complete V2 cold boundary at 148.547 ms P95,
of which standalone complete Manifest validation/cloning measured 63.739 ms
P95. The original V1 result was 145.680 ms P95. Therefore, indexed ownership
does not cure the cold failure and the 25 ms cold gate remains unchanged.

There is nevertheless an authentic authoring lifecycle distinction. Open,
Save preparation, and Build preparation create or replace descriptor authority
after complete closure validation. During the interval before the next
authority-replacing Project revision, the editor repeatedly resolves typed IDs
and enumerates already-owned domain descriptors. Epic's official Asset Registry
documentation describes querying cached metadata for unloaded assets, and
Unity's official Asset Database documentation separates retained source
metadata (including hashes and GUIDs) from derived artifacts. Unity's official
API also resolves assets by stable GUID. These are primary product precedents
for an owned metadata index, not precedents for skipping validation:

- https://dev.epicgames.com/documentation/unreal-engine/asset-registry-in-unreal-engine
- https://docs.unity3d.com/Manual/AssetDatabase.html
- https://docs.unity3d.com/ScriptReference/AssetDatabase.LoadAssetByGUID.html

V2 consequently introduces a nominal frozen owner backed by module-private
maps. Only its constructor validates and snapshots the full authority. Warm
access accepts only that exact live owner; foreign and destroyed objects are
rejected. A distinct warm experimental budget of P95 <= 0.05 ms per lookup or
projection is justified by interactive repeated editor selection and search.
The fixed corpus measured 0.003527 ms per operation P95 and passed.

This is not a contract amendment. Cold and warm evidence are reported
separately, and the benchmark continues to fail overall because cold creation
exceeds 25 ms. A future cold-budget amendment would require a separately
published capability request, representative device evidence, UX latency
research, independent review, and explicit approval. None is asserted here.
