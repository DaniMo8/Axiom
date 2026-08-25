# Project dual-read specification

Status: APPROVED PARITY BOUNDARY

AX-PRJ-148 owns input bytes and reads either the current v1 project file/bundle or the canonical migrated v2 manifest package. V1 is validated through the production decoder and real migration planner; v2 is validated through the complete package decoder. Both produce the same frozen AXNORMALPROJECT1 authored projection while retaining source schema, exact input hash, and migration source hash as provenance.

AX-PRJ-149 hashes the normalized authored trace: project/revision, stable typed document identity, source section, name, kind, payload hash, extensions, and blob descriptors. Input format and packaging bytes are deliberately excluded, so trace equality is meaningful parity evidence rather than byte equality between different schemas.

The dual reader is additive and does not activate v2 writes. Blobful v2 projects still require the v2 outer-bundle format; the manifest package contains descriptors and authorities, not source blob bytes. Writer adoption remains blocked until the golden corpus and runtime projections prove parity.
