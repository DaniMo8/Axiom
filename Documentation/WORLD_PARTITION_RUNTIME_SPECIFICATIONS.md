# World partition runtime specifications

AX-APP-414 compiles the partition candidate, resolves its budgeted streaming
window, draws every cell with active-cell highlighting, and delegates that exact
window to AX-APP-456. The retained runtime consumer publishes a monotonically
increasing generation plus independently frozen acquired, released and active cell
IDs. Invalid or foreign cells publish nothing.

AX-APP-457 validates a portal through the canonical bidirectional adjacency owner,
draws the authored link between exact cell centers, and returns a frozen receipt
containing portal/cell identities, connected-cell and directed-edge counts, and the
runtime generation whose cell view is displayed. The visible Validate portal button
uses this callable boundary, so agents never need canvas inspection or DOM text.
