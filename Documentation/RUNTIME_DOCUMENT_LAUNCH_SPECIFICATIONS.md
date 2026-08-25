# Runtime document launch specifications

Status: **APPROVED FOUNDATION; RUNTIME CONSUMER PENDING**  
Date: 2026-08-14

## AX-APP-300 `compileRuntimeDocumentLaunch`

- Input: frozen authored Event nodes, frozen Narrative nodes, frozen Data snapshot,
  and stable 32-hex Event entry ID.
- Output: authentic immutable launch owner binding one compiled Event program, one
  cross-reference-validated Narrative graph, an independently owned Data snapshot,
  entry identity and source counts.
- Behavior: all three documents and the entry are validated before publication.
  Narrative Event/Data references must resolve. The owner retains no mutable caller
  arrays or value records.
- Errors: malformed document, dangling reference or missing entry rejects and closes
  all candidates; no prior launch/runtime authority is changed.

## AX-APP-301 `copyRuntimeDocumentLaunchSnapshot`

- Input: live authentic launch owner.
- Output: independent frozen metadata/Data snapshot suitable for runtime owner
  construction and diagnostics.

## AX-APP-302 `destroyRuntimeDocumentLaunch`

- Input: authentic launch owner.
- Output: idempotent release of Event/Narrative compiled owners and retained Data.

`tests/runtime-document-launch.test.ts` proves cross-document validation, ownership,
entry rejection, failure containment and lifecycle. Production Play compiles and
atomically replaces this plan before starting; the gameplay coordinator consumer is
still required before template capabilities can truthfully be advertised.

## AX-APP-303–306 isolated Play consumption

AX-APP-303 recompiles independent Event and Narrative owners and copies Data into a
Play fork. AX-APP-304 stages the chosen entry at tick/sequence zero and returns its
Event type plus same-ID narrative text when present. It services the entry once.
AX-APP-305 copies isolated runtime Data for consumers/diagnostics. AX-APP-306 closes
both compiled owners and discards Data. Authoring owners may be replaced or closed
without changing an active fork.

AX-APP-315 copies launch Event nodes without compiled-owner aliasing. AX-APP-316
replaces the debugger's synthetic session with active authored nodes and seeks the
exact selected entry before Play.

## AX-APP-368–371 typed World and Asset fork boundary

AX-APP-368 binds immutable World scene and independently owned Asset metadata to an
authentic Play fork. AX-APP-369 replaces only that fork's live authority snapshots.
AX-APP-370 reports deterministic stable entity/asset record changes against the
authoring baseline. AX-APP-371 composes only sorted explicitly selected records into
a new World/Asset candidate; publication remains with the existing typed authorities.
Foreign, closed, unbound, aliased, unknown, or noncanonical selections reject before
either authority changes.
