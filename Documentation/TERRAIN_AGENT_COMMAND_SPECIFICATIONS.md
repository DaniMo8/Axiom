# Terrain agent command specifications

AX-APP-432 applies the same bounded terrain authority used by the visible brush
surface. Its frozen receipt identifies the stroke kind, committed generation,
exact dirty chunks and sample count, and whether the owned 3D preview publisher
completed. The visible Apply stroke control delegates to this command boundary,
so human and automation edits cannot drift. An automation client never needs to
set form fields or click a button.

AX-APP-433 compiles and swaps complete terrain and biome graph candidates before
publishing them to the project owner. Invalid candidates leave the prior graphs
intact. The visible Apply graph documents control delegates to this same boundary.
The resolved receipt reports the authoring generation, compiled node and
layer counts, and whether project publication completed. A `false` publication
field is an explicit unattached test/editor state, not a claim that Save occurred.
