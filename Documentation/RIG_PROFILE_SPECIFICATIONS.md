# Rig profile specifications

AX-ADB-070 through AX-ADB-076 define an isolated rig-profile owner. Creation is
bounded by the source topology/rest hashes and joint count. Mapping, constraint
and retarget edits are candidate-validated before generation advances. Snapshots
are deeply frozen and sorted. AXRIG1 encoding is canonical UTF-8 JSON; decoding
rejects unknown fields, noncanonical bytes and incompatible identities. Source
meshes, skeletons and weights are never mutated.

AX-APP-420 injects a nullable asynchronous publication callback. Null preserves
ordinary file export. A live callback receives independent AXRIG1 bytes and a
bounded suggested name; failures do not replace or mutate the active profile.
