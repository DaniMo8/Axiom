# Texture baker specifications

## AX-ADB-062–064

`bakeTextureChannels` accepts zero to sixteen frozen equal-sized RGBA8 sources,
four exact source-channel or constant mappings with optional inversion, explicit
linear/sRGB ownership and a complete WebGL sampler descriptor. Dimensions are
1–8,192 and output is a private RGBA8 allocation. No source aliases are retained.
`copyBakedTexturePixels` returns an independent byte copy. `destroyBakedTexture`
is idempotent and releases the private allocation; foreign owners reject.

## AX-ADB-065 — `generateProceduralTexture`

Inputs are 1–8,192 dimensions (at most 16,777,216 pixels), uint32 seed, integer
scale 1–1,024, checker/noise/gradient kind and the same explicit color-space and
sampler contract. Output is an ordinary AX-ADB-062 owner. Integer hashing makes
noise deterministic; generation retains no scratch or caller aliases.

## AX-ADB-066/067 — baked texture artifact

Encoding returns AXTEXT1 bytes containing exact dimensions, linear/sRGB flag,
complete sampler enums, RGBA byte length and an owned pixel copy. Decoding copies
hostile input, checks magic, reserved bytes, exact length/dimensions and sampler
domains through AX-ADB-062, then returns an ordinary baked-texture owner. The
binary is bounded to 64 MiB plus its 24-byte header.
