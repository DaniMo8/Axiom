# HUD layout specifications

AX-UI-004 `compileHudLayout` accepts a frozen dense array of 1–4096 exact widget records. Stable widget IDs and localization keys are unique. Normalized anchors and sizes are finite in [0,1], width/height are positive, focus orders are unique integers in [0,65535], and localized labels are 1–256 NFC code units. It returns immutable owned responsive/focus/localization authority.

AX-UI-005 `copyHudLayout` returns a deeply frozen independent widget snapshot. AX-UI-006 `destroyHudLayout` releases records exactly once. AX-APP-357 `applyHudLayoutDraft` candidate-compiles one visible layout draft before replacing prior HUD layout authority and returns a frozen exact receipt.
## AX-UI-007 directional focus and accessible roles

Widgets may declare `status|menu|inventory|prompt`; omitted roles canonicalize to
`status`. AX-UI-007 accepts a live layout, current stable widget ID and one cardinal
direction. It considers only widgets in that half-plane, then orders by primary-axis
distance, cross-axis distance, authored focus order and stable ID. It returns the
next ID or null without mutation. The visible normalized canvas uses text-safe native
buttons, authored labels and machine-readable widget roles.
