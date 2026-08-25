import { hash } from "node:crypto";

const enc = new TextEncoder();
const sha = (bytes: Uint8Array) => hash("sha256", bytes, "hex");

export function createPubInvBenchmarkFixture() {
  const releaseSetId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
  const releases = Object.freeze(Array.from({ length: 256 }, (_, releaseIndex) => {
    const contractId = `AX-AAA-${String(releaseIndex).padStart(3, "0")}`;
    const files = Object.freeze(Array.from({ length: 16 }, (_, fileIndex) => {
      const ordinal = releaseIndex * 16 + fileIndex;
      const path = `dist/${String(ordinal).padStart(4, "0")}`;
      const bytes = enc.encode(path);
      return Object.freeze({ path, sha256: sha(bytes), bytes });
    }));
    return Object.freeze({ contractId, releaseId: releaseSetId, files });
  }));
  return Object.freeze({ releaseSetId, releases });
}
