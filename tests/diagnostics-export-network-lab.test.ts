import assert from "node:assert/strict";
import test from "node:test";
import { measureDeterministicExportCache, measureGenerationalTelemetry,
measureHierarchicalStateHash, measureTransportIndependentCommands } from "../experiments/diagnostics-export-network-lab.ts";
test("M36 telemetry and hierarchical localization meet modeled gates", () => {
    const telemetry = measureGenerationalTelemetry();
    assert.ok(telemetry.sparseSpeedup >= 3);
    assert.ok(telemetry.fullActivityRatio <= 1.1);
    assert.equal(telemetry.wrapResetAtomic, true);
    assert.equal(telemetry.steadyAllocations, 0);
    const hashes = measureHierarchicalStateHash();
    assert.ok(hashes.localizationSpeedup >= 10);
    assert.equal(hashes.collisionByteChecked, true);
});
test("M36 export cache and transports reject invalid reuse and preserve state", () => {
    const cache = measureDeterministicExportCache();
    assert.ok(cache.speedup >= 5);
    assert.ok(cache.metadataRatio <= 0.05);
    assert.equal(cache.staleRejected && cache.tamperRejected && cache.collisionByteChecked, true);
    const transports = measureTransportIndependentCommands();
    assert.equal(transports.stateExact, true);
    assert.ok(transports.maximumQueuedMessages <= 4096);
});
test("M36 experiment inputs are bounded", () => {
    assert.throws(() => measureGenerationalTelemetry(0), RangeError);
    assert.throws(() => measureHierarchicalStateHash(1), RangeError);
    assert.throws(() => measureDeterministicExportCache(0), RangeError);
    assert.throws(() => measureTransportIndependentCommands(-1), RangeError);
});
