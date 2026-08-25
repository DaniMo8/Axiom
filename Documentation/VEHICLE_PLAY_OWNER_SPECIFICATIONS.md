# Vehicle Play owner specifications

AX-PLY-036 owns one isolated rigid COM/rotational body. AX-PLY-037 validates normalized
throttle/steering, reconstructs an independent candidate from the complete public
snapshot, applies linear and yaw impulses, steps only the candidate, then atomically
publishes it while retaining the exact prior body. Its frozen receipt contains the
operation and complete before/after snapshots. AX-PLY-039 destroys the candidate and
restores the exact prior owner; AX-PLY-038 retires that prior owner. AX-PLY-040 releases
both versions idempotently. Visible controls publish the latest receipt, commit and
rollback without genre branches.
