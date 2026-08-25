# Workbench Authority Status Specifications

Status: approved implementation contract.

`replaceWorkbenchAuthorityStatuses` (AX-APP-327) accepts a frozen array of 0..64
independently frozen records `{domain,dirty,undoCount,redoCount,recovery}`. Domain is
a unique lowercase dotted identifier of 1..64 code units; counts are integers
0..4096; recovery is null or 1..128 text. The complete candidate is validated and
owned before atomic replacement. It updates the visible status immediately.

`copyWorkbenchAuthorityStatus` (AX-APP-328) returns a frozen aggregate containing
project/World dirty state, World history counts, autosave state, checkpoint
generation, and independent cross-authority records. It rejects closed/foreign UI.
The snapshot is machine-readable; consumers must not parse the visible prose.

`setWorkbenchCheckpointPublisher` (AX-APP-338) installs or removes the shared
checkpoint callback. `requestWorkbenchRecoveryCheckpoint` (AX-APP-339) invokes it
and returns a frozen complete/failed receipt without throwing callback failures.
`copyWorkbenchRecoveryHistory` (AX-APP-340) returns an independent bounded history.
Visible Undo/Redo call the persistent World session authority; the history retains
the most recent 16 receipts and button availability follows actual history counts.
