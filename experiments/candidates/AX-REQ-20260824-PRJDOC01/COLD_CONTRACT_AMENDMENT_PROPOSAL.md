# PRJDOC01 proposed cold/warm amendment

Status: proposal only; V3 remains failed and non-production

The retained 25 ms cold gate measured a complete validation/clone/closure owner
as though it were an interactive projection. It must not be silently raised.
The recommended replacement is the workflow contract in
`Research/PRJDOC01_COLD_WARM_CONTRACT_AMENDMENT_RESEARCH_2026-08-24.md`:

- keep warm lookup at P95 <= 0.05 ms/op;
- create and consume an unforgeable revision-scoped validated Manifest owner so
  downstream composition never trusts a caller assertion and never duplicates
  upstream validation;
- run cold Open, Save/checkpoint, and Build preparation in a worker;
- acknowledge within 100 ms, permit no main-thread task above 50 ms, expose real
  bounded phase progress, and cancel only before publication;
- gate the complete workflow, not PRJDOC in isolation, at the existing calibrated
  1k/10k/100k Project-processing tiers; and
- require heterogeneous end-to-end corpora and reference/low-tier/platform
  evidence before accepting an amendment.

V3's 168.683 ms P95 and its 101.689 ms Manifest phase remain failed historical
evidence. The existing benchmark must continue to exit unsuccessfully. A new V4
experiment should first prove nominal-owner authenticity/expiry and exactly one
Manifest validation across real Open and Save/checkpoint paths, then benchmark
the full workflows with raw samples. No production or lifecycle file is changed
by this proposal.
