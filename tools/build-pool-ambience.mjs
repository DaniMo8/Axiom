import { writeFile } from "node:fs/promises";
const rate = 22050, seconds = 8, count = rate * seconds, data = Buffer.alloc(count * 2), seed = 0x51a7;
let state = seed;
for (let index = 0; index < count; index += 1) {
    state = Math.imul(state ^ state >>> 15, 2246822519) >>> 0;
    const noise = (state / 0xffffffff * 2
        - 1) * .025, hum = Math.sin(index / rate * Math.PI * 2 * 92) * .012, ripple = Math.sin(index / rate * Math.PI * 2 * .37) * .008;
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, noise + hum + ripple)) * 32767), index * 2);
}
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVEfmt ", 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(data.length, 40);
await writeFile("assets/workbench/pool_ambience.wav", Buffer.concat([header, data]));
console.log(`POOL_AMBIENCE_READY samples=${count}`);
