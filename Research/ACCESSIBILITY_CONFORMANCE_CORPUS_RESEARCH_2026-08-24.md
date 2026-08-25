# Accessibility conformance corpus research

Status: isolated research; no approval, publication, catalog, or Project authority

## Discovery

Axiom already has approved point capabilities for native keyboard controls, accessible
names and live status, 44 CSS pixel creator targets, reduced-motion preference,
semantic touch/gamepad input and remapping, localized captions, pseudo-localization,
RTL direction, and a callable browser audit. The current audit is one browser-surface
snapshot. It cannot prove that every creator workflow exercised every required
accessibility dimension, and the repository has no shared boundary that makes an
omitted dimension distinguishable from a pass.

No approved catalog entry or active accessibility capability request provides that
cross-workflow coverage projection. Existing certification is profile-specific and
explicitly leaves physical-device targets pending; it must not be broadened by this
experiment.

## Primary research

- WCAG 2.2 groups requirements across perceivable, operable, understandable, and
  robust behavior. Relevant criteria span contrast, resize/reflow, keyboard and focus,
  animation, pointer/drag alternatives, target size, language, name/role/value, and
  status messages: <https://www.w3.org/TR/WCAG22/>.
- WAI explains that all functionality must be keyboard available, while other input
  mechanisms remain valuable: <https://www.w3.org/WAI/WCAG22/Understanding/keyboard-accessible.html>.
- WAI requires text to reach 200 percent without loss of content or functionality:
  <https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html>.
- WAI requires a non-dragging single-pointer alternative for authored dragging
  interactions: <https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html>.
- W3C Internationalization guidance says document direction belongs in semantic
  `dir` markup and recommends logical start/end styling for localization:
  <https://www.w3.org/International/questions/qa-html-dir>.

These sources support an explicit multi-dimensional corpus. They do not support
automatically treating static evidence, synthetic input, or non-applicability as a
real assistive-technology or physical-device pass.

## Selected boundary

`compileAccessibilityConformanceCorpus` is a cold, pure evidence projection shared by
release tooling, agents, and the Problems UI. Each workflow must declare exactly one
case for each of ten Axiom dimensions: keyboard/focus, screen-reader semantics,
contrast, reduced motion, scaling/reflow, touch/pointer alternatives, captions/audio,
input remapping, RTL direction, and localization expansion.

The compiler preserves `pass`, `fail`, `not-run`, `blocked`, and justified
`not-applicable` as distinct states; never runs a test; never interprets a URL or file;
and never upgrades evidence. It returns deterministic per-workflow and aggregate gaps
with stable IDs suitable for Problems. A complete projection requires every applicable
case to pass and every non-applicable case to carry a bounded explanation.

## Rejected alternatives

- Extending AX-ACC-001 would mix DOM inspection with release evidence authority and
  still could not represent captions, localization expansion, remapping, or external
  device/assistive-technology runs.
- A boolean checklist could silently collapse blocked or unrun work into failure or
  pass and would not retain exact evidence references.
- Automatically deriving applicability from workflow names would invent policy.

## Adoption requirements

Before production use: create the governed request once recovery permits, bind the
dimension policy to an independently reviewed version, run browser plus physical and
assistive-technology matrices where applicable, obtain independent review and
approval, publish through the aggregate journal, and adopt through a Project lock.

