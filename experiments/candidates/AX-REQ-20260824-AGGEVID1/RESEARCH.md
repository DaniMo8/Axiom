# Aggregate evidence loading research

AX-TOOL-CAP-015 validates individual evidence, while AX-TOOL-CAP-011/017 and AX-TOOL-CAP-029/AX-PRJ-190 govern adjacent adoption handoffs. None derives one aggregate identity from complete final-publication, reviewed-template, output-inventory and evidence chains. This capability is distinct from EVIDAUTH1: authentication decides who may review; this loader decides exactly what aggregate release and Project-lock identity exists.

The safe design accepts no direct evidence-hash shortcut. Every member must carry one release ID, P-final hash, P-template hash, canonical output inventory and claimed E. The loader recomputes E, rejects mixed or missing members, and derives one aggregate publication hash. Project adoption remains a separate revision-fenced handoff and no workspace is mutated.
