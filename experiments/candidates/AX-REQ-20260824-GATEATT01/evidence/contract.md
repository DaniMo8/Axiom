# Candidate contract

An attempt binds request, plan, publication, candidate, dependency, policy and invocation SHA-256 values. Attempts have sequence, content-derived ID, status, and sorted gate receipts. Append requires the expected next sequence. Completion requires all planned gates. Selection accepts an explicit reviewed ID or chooses the greatest complete, passing, fresh sequence. Tamper, stale inputs, mixed attempt IDs, duplicate gates, and bounds reject.
