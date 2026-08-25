# Application session ownership

AX-SES-001 authenticates exactly three top-level session boundaries: Asset Viewer,
Hub and Project Session. AX-SES-002 closes them in reverse dependency order,
attempts every close after individual failures, and is idempotent. The existing
AX-APP-140 page lifecycle preserves the group on persisted `pagehide` (bfcache) and
invokes application teardown only for a real unload.

AX-SES-003–005 move each top-level construction behind its session factory. The
composition root receives concrete owners only after their own validation succeeds;
failed asynchronous Project Session creation publishes no group. Teardown is no
longer an interleaved list of unrelated owners.
