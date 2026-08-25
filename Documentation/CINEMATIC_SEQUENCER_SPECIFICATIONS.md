# Cinematic sequencer specifications

AX-CIN-001 `compileCinematicSequence` accepts 1–4096 frozen canonical keys sorted by time then track identity. Duration is finite in (0,86400], key times are within duration, binding IDs are stable lowercase 32-hex values, track kinds are camera/animation/audio/event/subtitle, and payloads are bounded NFC strings. It returns immutable owned timeline authority.

AX-CIN-002 `sampleCinematicSequence` accepts finite time in [0,duration] and returns the latest key on every track at or before that time as a deeply frozen exact receipt. AX-CIN-003 destroys authority exactly once. AX-CIN-004 returns exact interpolation spans and normalized alpha. AX-CIN-005 returns canonical owned UTF-8 JSON bytes. Branch keys explicitly name authored routes. AX-APP-358/359 initialize and destroy the visible candidate-first sequencer editor.
## Property curves and graphical authoring

Each key may choose `cut`, `linear`, or `smooth`. Omitted camera/animation curves
default to linear; audio/event/subtitle/branch default to cut. AX-CIN-004 evaluates
cut as zero span contribution, linear as normalized span alpha, and smooth as
`a²(3−2a)`, preserving exact endpoints. The visible sequencer publishes a text-safe
timeline marker carrying its curve and a stable binding-ID outliner only after the
compiled sequence succeeds.
