# Component assembly agent specifications

AX-APP-400 and AX-APP-401 are the shared visible/agent Add and Remove boundaries.
Add resolves an exact registered schema, owns its defaults, commits through World,
and returns frozen operation/entity/kind/version/revision evidence. Remove commits
the exact entity/kind and returns the same receipt shape with a null version. Visible
buttons call these functions; invalid candidates preserve the prior World authority.
