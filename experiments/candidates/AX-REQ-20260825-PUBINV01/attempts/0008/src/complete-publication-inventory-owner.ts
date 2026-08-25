/**
 * PUBINV01 attempt 0008 boundary laboratory.
 *
 * Attempt 0007 remains the semantic implementation. This append-only wrapper adds
 * a candidate-only observation point after bounded payload preflight and before
 * attempt 0007 can allocate or hash a private byte copy. It exists solely to
 * verify exact aggregate ceilings without claiming a resource-qualified 1 GiB
 * success run.
 */
import * as base from "../../0007/src/complete-publication-inventory-owner.ts";

export * from "../../0007/src/complete-publication-inventory-owner.ts";

export type ExperimentalFailpoint =
  | base.ExperimentalFailpoint
  | "acquisition-after-preflight";

const MAX_RELEASES = 256;
const MAX_ROWS = 4096;
const MAX_FILE_BYTES = 64 * 1024 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024;
const preflightStops = new WeakSet<object>();
const acquisitionFactories = new WeakMap<object, base.ExperimentalFactory>();

function own(record: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !("value" in descriptor)) throw new TypeError(`plain data required: ${key}`);
  return descriptor.value;
}

function checkedBoundaryAdd(total: number, increment: number, limit: number): number {
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(increment) || increment < 0
    || total > limit - increment) {
    throw new RangeError("checked payload overflow");
  }
  return total + increment;
}

function boundaryPreflight(raw: base.AcquisitionBundle): Readonly<{
  releases: number;
  rows: number;
  bytes: number;
}> {
  if (raw === null || typeof raw !== "object") throw new TypeError("plain bundle required");
  const manifest = own(raw, "manifest");
  if (!Array.isArray(manifest)) throw new TypeError("manifest array required");
  if (manifest.length < 1 || manifest.length > MAX_RELEASES) throw new RangeError("release count");
  let rows = 0;
  let bytes = 0;
  for (const release of manifest) {
    if (release === null || typeof release !== "object") throw new TypeError("release record required");
    const files = own(release, "files");
    if (!Array.isArray(files) || files.length < 1) throw new RangeError("file count");
    for (const file of files) {
      if (file === null || typeof file !== "object") throw new TypeError("file record required");
      const source = own(file, "bytes");
      if (!(source instanceof Uint8Array)
        || Object.getPrototypeOf(source) !== Uint8Array.prototype
        || Object.getPrototypeOf(source.buffer) !== ArrayBuffer.prototype
        || source.byteLength < 1 || source.byteLength > MAX_FILE_BYTES) {
        throw new RangeError("file bytes");
      }
      const buffer = source.buffer as ArrayBuffer & { resizable?: boolean };
      if (buffer.resizable === true) throw new RangeError("resizable bytes unsupported");
      rows = checkedBoundaryAdd(rows, 1, MAX_ROWS);
      bytes = checkedBoundaryAdd(bytes, source.byteLength, MAX_TOTAL_BYTES);
    }
  }
  return Object.freeze({ releases: manifest.length, rows, bytes });
}

export function setExperimentalFailpoint(
  factory: base.ExperimentalFactory,
  point: ExperimentalFailpoint | null,
): void {
  if (point === "acquisition-after-preflight") {
    preflightStops.add(factory as object);
    base.setExperimentalFailpoint(factory, null);
    return;
  }
  preflightStops.delete(factory as object);
  base.setExperimentalFailpoint(factory, point);
}

export function beginExperimentalAcquisition(
  factory: base.ExperimentalFactory,
  generation: number,
): base.AcquisitionOwner {
  const owner = base.beginExperimentalAcquisition(factory, generation);
  acquisitionFactories.set(owner as object, factory);
  return owner;
}

export function commitExperimentalAcquisition(
  owner: base.AcquisitionOwner,
  raw: base.AcquisitionBundle,
): ReturnType<typeof base.commitExperimentalAcquisition> {
  const factory = acquisitionFactories.get(owner as object);
  if (!factory) throw new TypeError("foreign acquisition wrapper");
  boundaryPreflight(raw);
  if (preflightStops.delete(factory as object)) {
    throw new Error("experimental failpoint: acquisition-after-preflight");
  }
  return base.commitExperimentalAcquisition(owner, raw);
}

export const inspectBoundaryPreflight = boundaryPreflight;
export const inspectCheckedBoundaryAdd = checkedBoundaryAdd;
