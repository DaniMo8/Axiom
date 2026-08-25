import { readFile, writeFile } from "node:fs/promises";
import { buildRiggedHumanAsset } from "./rig-human-asset.ts";
const sourceBytes = await readFile("human.glb"),
source = sourceBytes.buffer.slice(sourceBytes.byteOffset, sourceBytes.byteOffset + sourceBytes.byteLength), output = buildRiggedHumanAsset(source);
await writeFile("human-rigged.glb", new Uint8Array(output));
console.log(`Generated human-rigged.glb: ${output.byteLength} bytes.`);
