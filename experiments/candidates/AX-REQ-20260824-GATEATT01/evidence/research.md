# Gate-attempt authority research

Fixed gate receipt paths conflate a gate identity with one execution. Retry requires a separate append-only attempt identity that binds all inputs and owns immutable per-gate results. Selection must use canonical sequence and freshness, never filesystem timestamps. Failed and interrupted attempts remain evidence.

The smallest safe design is a pure canonical attempt ledger plus a filesystem adapter implemented later. Legacy fixed receipts are readable as sequence zero but never rewritten. Review binds an explicit attempt ID.
