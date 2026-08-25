# Acceptance template usability audit

Status: COMPLETE — FPS, RTS, RPG and bowling behavior-conformant  
Audit date: 2026-08-14  
Machine-readable authority: `Documentation/ACCEPTANCE_TEMPLATE_USABILITY_CONFORMANCE.json`

## Latest verdict

The public automation boundary is materially improved. AX-APP-329/330 now offers a callable, readiness-fenced Play request and a copied frozen receipt correlated to project revision, fork generation, serviced entry and entry receipt. FPS therefore has a two-activation human launch path (Create, Play), and an agent can launch it without DOM scraping.

The runtime-owner lifecycle correction is now present. A complete candidate owner is prepared, adopted, and only then replaces the prior owner. FPS publishes its live capabilities; RTS, RPG and bowling take the explicit `else` branch that restores `baseCapabilityDescriptors`; readiness refresh occurs after either branch. Therefore FPS→RTS, FPS→RPG and FPS→bowling no longer retain FPS camera/input/character claims.

Create automation parity has also landed. The facade publishes `busy`, disables template selection/Create/Play during materialization, owns a numbered pending operation, and exposes a frozen created/failed receipt through `awaitProjectTemplateOperation`. Template Create is now a pass for agents as well as humans.

That busy state is now coordinated across surfaces: `setProjectTemplateBusyPublisher` drives `ProjectUi.externalBusy`, so New, Open, Save and the file input are disabled throughout template materialization. The earlier risk of starting a project-file operation during Create is resolved.

Save, New and Open have agent operation parity. AX-APP-319..322 start ordinary operations and return exact frozen numbered receipts; owned-byte Open uses the same publication/rollback path. AX-APP-329/330 now extends that parity to Play.

FPS is now 11 / 11 at both registry and behavior levels. Production captures the door and awaited scene-transition owner receipts, and the public Play receipt carries `doorOpen` and `activeSceneId` behavior evidence alongside its document-entry correlation.

All four templates have matching complete registry and behavior counts. Bowling uses incremental scoring until a complete game exists and performs a ten-body contact pass while recording a replay trace. Its Play receipt correlates the rack prefab, pin instances, compound bodies, contacting pairs, replay identity and replay frame. Registry and behavior agree at 10 / 10.

AX-PLY-019 adds a recurring RTS tick, but its `latest` frame remains private and therefore adds no acceptance evidence. Repeated Play now destroys the prior tick owner before installing a replacement, resolving the interval leak.

AX-APP-315/316 resolves active debugger attachment, and AX-APP-323/324/325 expose callable breakpoint, seek and step operations with frozen receipts. Agents no longer need DOM scraping once a bound Play session exists.

The public `behavior` record is copied into the frozen Play receipt. A field is credited only when derived from the captured owner result and specific enough to demonstrate the claimed effect; one dispatch count cannot prove camera, input, selection and ownership, and fog visibility cannot also stand in for HUD or minimap.

| Template | Catalogue | Create | Edit | Save/reopen | Play | Template debug |
|---|---|---|---|---|---|---|
| First-Person Action | Pass | Pass | Pass | Pass | Pass: 11/11 behavior receipt | Pass |
| Real-Time Strategy | Pass | Pass | Pass | Pass | Pass: 14/14 behavior receipt | Pass |
| Role-Playing Adventure | Pass | Pass | Pass | Pass | Pass: 14/14 behavior receipt | Pass |
| Ten-Pin Bowling | Pass | Pass | Pass | Pass | Pass: 10/10 behavior receipt | Pass |

RTS resolves `navigation.terrain`; RPG resolves `project.workspace/data.checkpoint`; bowling resolves none.

## Navigation counts

Counts start after template selection. Create takes one activation. A minimal Event edit takes Create, select node and Apply: three activations, with typing excluded. Save takes Create then Save plus one native destination confirmation. Reopen takes Create, Save and Open plus save-destination and file-choice actions.

All four templates take Create then Play: two activations. A minimal debug step takes Create, Play and Step: three activations.

## Remaining generic blockers

1. **P1 — unified automation receipt:** catalogue/readiness snapshots and Create, edit, Save, Open, Play and debug receipts are public, but no single correlated round-trip receipt spans them.
2. **P1 — release gate:** the machine-readable execution plan is guarded, but it
   has not yet executed create, edit, portable save, reopen, launch and debug
   attachment for every catalogue entry in a browser session.

## Next smallest generic runtime seams

There are no remaining template-specific capability groups. Rich human and agent
template previews are now present. The remaining shared workflow improvement is a
unified round-trip runner/gate.

## Resolved since the prior audit

- RPG and bowling joined the shared generic catalogue.
- Create no longer waits for Play-only dependencies.
- Play now owns an isolated cross-document runtime candidate and uses the template flow entry instead of merely toggling editor mode.
- FPS owner teardown now restores baseline capability claims before RTS, RPG or bowling readiness is refreshed.
- Template Create now has a public busy fence and deterministic frozen completion receipt.
- All four demos reach complete behavior-correlated Play receipts. Bowling includes exact rack prefab, pin instance, compound body, contact-pair and replay identity/frame evidence.

All recommended work remains genre-neutral. No engine path should inspect a template ID, title or genre to choose behavior.
