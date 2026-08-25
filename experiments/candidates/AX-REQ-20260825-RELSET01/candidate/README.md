# RELSET01 isolated candidate

This directory contains an experimental, non-approved implementation of the
RELSET01 contract. `createExperimentalRawTerminalAdapterFactory` and
`issueExperimentalRawTerminalAuthority` are explicitly raw test stand-ins. They
do not establish authentic editor or standalone authority and must not be used
by production or copied into a game.

The candidate tests nominal same-factory ownership, once-only indexed reads,
terminal settlement, generation fencing, canonical complete membership, and
editor/standalone projection parity without reading target bytes.
