# project.task-cancellation-coordinator candidate

Request: AX-REQ-20260825-TASKCAN01

Candidate code is not production-importable.

Implemented candidate boundaries:

- engine-private nominal adapter broker;
- scalar Project/task cancellation preview;
- consume-before-call single dispatch;
- immutable normalized receipts;
- read-only reconciliation;
- bounded replay and receipt ledgers;
- explicit prohibition of AX-APP-335 as rollback proof.

Six focused adversarial tests and one 1,000-operation provisional benchmark pass. This evidence does not constitute verification, independent approval, publication or Project adoption.
