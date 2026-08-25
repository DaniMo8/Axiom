# WINHANDLE01 contract amendment: handle write-through

This append-only amendment requires the staged file handle to include `FILE_FLAG_WRITE_THROUGH`. The pre-rename `FlushFileBuffers` and the rename through that exact handle remain mandatory. Receipts bind this flag and classify the result only as `write-through-handle-observed-not-power-loss-proven` until independent destructive crash/restart evidence establishes a stronger claim on a named filesystem/device configuration. All other fences and refusal policies in the original contract remain unchanged.
