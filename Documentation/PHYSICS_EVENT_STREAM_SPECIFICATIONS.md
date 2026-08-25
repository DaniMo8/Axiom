# Physics contact and settle event stream

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

## AX-PHY-074 `createPhysicsEventStream`

Creates a bounded owner for 1–16,384 contact pairs and 1–4,096 bodies. It owns
canonical previous-frame pair and sleep state and fixed-capacity event storage.

## AX-PHY-075 `updatePhysicsEventStream`

Consumes frozen dense contact pairs and body sleep observations for one strictly
increasing integer tick. IDs are 32 lowercase hexadecimal characters. Input may
be unordered; pairs are canonicalized by body ID. Emits contact-began,
contact-persisted, contact-ended, body-settled, and body-woke events in stable
kind/body order. Duplicate pairs/bodies, self-contact, excess capacity, skipped
or repeated ticks, and malformed input fail before publication.

## AX-PHY-076 `readPhysicsEvents`

Returns an independent immutable event list for the most recently published tick.

## AX-PHY-077 `readPhysicsEventStreamSnapshot`

Returns counts, tick, generation, and exact fixed typed-storage byte ownership.

## AX-PHY-078 `destroyPhysicsEventStream`

Idempotently clears maps and fixed event storage. Other operations reject closed
or foreign owners. No host APIs are used. Tests cover reorder determinism,
transitions, duplicate/malformed rejection, atomic failure, capacity, and teardown.

