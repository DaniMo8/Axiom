import { parentPort } from "node:worker_threads";
import { activateAggregateReleaseOwnerV7, inspectAggregateReleaseOwnerV7,
  issueVerifiedReleaseBatchOwnerV7 } from "../0007/aggregate-evidence-release-owner-v7.ts";

const freeze = value => {
  if (value === null || typeof value !== "object" || value instanceof Uint8Array)
    return value;
  if (Array.isArray(value)) {
    for (const item of value) freeze(item);
    return Object.freeze(value);
  }
  for (const item of Object.values(value)) freeze(item);
  return Object.freeze(value);
};
const safeError = error => error instanceof TypeError ? "type" :
  error instanceof RangeError ? "range" : "verification";
parentPort.on("message", message => {
  if (!message || typeof message !== "object" || message.kind !== "verify" ||
      !Number.isSafeInteger(message.operation) ||
      !Number.isSafeInteger(message.generation) ||
      !Number.isSafeInteger(message.partition)) return;
  const started = performance.now();
  try {
    const input = freeze(message.input);
    const batch = issueVerifiedReleaseBatchOwnerV7(input);
    const owner = activateAggregateReleaseOwnerV7(batch);
    const projection = inspectAggregateReleaseOwnerV7(owner);
    const response = { kind: "success", operation: message.operation,
      generation: message.generation, partition: message.partition,
      rows: projection.rows, verifyMs: performance.now() - started,
      retainedSourceBytes: projection.retainedSourceBytes };
    const send = () => parentPort.postMessage(response);
    if (message.delayMs > 0) setTimeout(send, message.delayMs); else send();
  } catch (error) {
    parentPort.postMessage({ kind: "failed", operation: message.operation,
      generation: message.generation, partition: message.partition,
      code: safeError(error), verifyMs: performance.now() - started });
  }
});
parentPort.postMessage({ kind: "ready" });
