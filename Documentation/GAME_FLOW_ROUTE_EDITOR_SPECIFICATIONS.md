# Game Flow route editor specifications

AX-APP-381 mounts a plain-text JSON editor for ordinary scene and ending routes.
Save compiles a complete candidate through AX-FLW-020, then AX-FLW-019 verifies
emitted-intent coverage, canonical project scene targets, and an ending route before
project-isolated publication. Invalid input retains the last live catalog and shows
plain status. AX-APP-382 releases its listener and DOM ownership exactly.

This editor owns presentation routes. Objective/checkpoint/save-profile effects
remain ordinary Event effect bindings and are not inferred from route labels.
