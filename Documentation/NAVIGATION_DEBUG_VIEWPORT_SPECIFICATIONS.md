# Navigation debug viewport specifications

Every successful AX-APP-430 candidate publication redraws the visible navigation
debug canvas from the exact validated traversal-cost array. Blocked, ordinary, and
high-cost cells use distinct colors; a rejected candidate leaves the prior mesh and
debug product intact. AX-APP-448 returns independent frozen rank, walkability and
cost records matching that canvas, so agents do not need pixels or DOM text.

AX-APP-450 applies a bounded unique dirty-cell set to a candidate cost product and
returns its exact changed count. Successful candidates publish into the retained
generation-fenced NavigationWorld; AX-APP-451 returns its frozen generation, node,
edge, tile and byte counts. Rejected candidates leave mesh, runtime and debug
products unchanged. The visible Rebuild dirty cells control delegates to the same
callable path used by agents.
