# Event authoring command specifications

AX-APP-352 `applyEventAuthoringEdges` accepts a live Event authoring owner, an existing stable node ID, and a frozen dense array of 0–256 canonical successor IDs. It validates the complete candidate through AX-EVT-001 before publication, so dangling edges, duplicate/noncanonical ordering, cycles, unreachable nodes, and foreign IDs preserve the prior graph. Success returns a frozen numbered receipt containing the edited node and exact owned successor IDs.

The visible Event list publishes an outgoing-edge count per node. `Alt+ArrowDown` requests a connection from the selected node to the following canonical row through AX-APP-352. Invalid, cyclic, duplicate, or unavailable connections remain non-mutating and publish a readable status.

The reusable-subgraph debugger exposes an explicit Number, Boolean, or Text parameter type. Number input must be finite; Boolean input accepts only `true` or `false`; Text remains literal. Invalid typed values preserve the existing debug session and publish a readable rejection.
