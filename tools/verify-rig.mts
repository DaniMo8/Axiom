import { readFile } from "node:fs/promises";
import { buildRiggedHumanAsset } from "./rig-human-asset.ts";
const sourceBytes = await readFile("human.glb");
const expectedBytes = await readFile("human-rigged.glb");
const source = sourceBytes.buffer.slice(sourceBytes.byteOffset, sourceBytes.byteOffset + sourceBytes.byteLength);
const generated = new Uint8Array(buildRiggedHumanAsset(source));
if (generated.byteLength !== expectedBytes.byteLength) {
    throw new Error(`rig output length differs: generated ${generated.byteLength}, expected ${expectedBytes.byteLength}`);
}
for (let index = 0; index < generated.length; index += 1) {
    if (generated[index] !== expectedBytes[index])
        throw new Error(`rig output differs at byte ${index}`);
}
console.log(`Rig reproducibility verified: ${generated.byteLength} byte-identical bytes.`);
