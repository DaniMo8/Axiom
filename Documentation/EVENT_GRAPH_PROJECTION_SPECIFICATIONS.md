# Event graph projection specifications

AX-EVT-046 `projectAuthoredEventGraph` accepts a frozen canonical authored-node array of 1–65,536 nodes. It validates the source through AX-EVT-001, then returns a deeply frozen, independently owned topological projection. Each row contains stable node identity, type, zero-based longest-path depth, exact successor IDs, and a bounded plain-language summary. Cycles, dangling edges, unreachable nodes, mutable input, malformed IDs and invalid types reject before output publication. Complexity is O(nodes + edges); output memory is O(nodes + edges).

