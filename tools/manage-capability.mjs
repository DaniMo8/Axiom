import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { approveCapabilityCandidate, publishCapabilityTransition } from "./capability-request.mjs";
import { adoptPublishedCapability, adoptPublishedCapabilityV2,
prepareCapabilityPublication, publishApprovedCapability, recoverCapabilityPublication } from "./capability-publication.mjs";
const [operation, requestId, argument, projectIdOrActor, revisionOrTimestamp, actor, timestamp] = process.argv.slice(2);
try {
    let result;
    if (operation === "transition" && requestId !== undefined && argument !== undefined) {
        const decision = JSON.parse(await readFile(resolve(argument), "utf8"));
        result = await publishCapabilityTransition(process.cwd(), requestId, decision);
    }
    else if (operation === "approve" && requestId !== undefined && argument !== undefined) {
        const decision = JSON.parse(await readFile(resolve(argument), "utf8"));
        result = await approveCapabilityCandidate(process.cwd(), requestId, decision);
    }
    else if (operation === "prepare" && requestId !== undefined) {
        result = await prepareCapabilityPublication(process.cwd(), requestId);
    }
    else if (operation === "publish" && requestId !== undefined) {
        result = await publishApprovedCapability(process.cwd(), requestId);
    }
    else if (operation === "recover" && requestId !== undefined) {
        result = await recoverCapabilityPublication(process.cwd(), requestId);
    }
    else if (operation === "adopt" && requestId !== undefined && argument !== undefined && projectIdOrActor !== undefined
        && revisionOrTimestamp !== undefined && actor !== undefined && timestamp !== undefined) {
        result = await adoptPublishedCapabilityV2(process.cwd(), requestId, argument, projectIdOrActor, Number(revisionOrTimestamp), actor, timestamp);
    }
    else if (operation === "adopt-v1" && requestId !== undefined && argument !== undefined
        && projectIdOrActor !== undefined && revisionOrTimestamp !== undefined) {
        result = await adoptPublishedCapability(process.cwd(), requestId, argument, projectIdOrActor, revisionOrTimestamp);
    }
    else {
        throw new Error("Usage: <transition ID decision.json | prepare ID | approve ID decision.json | publish ID | recover ID | "
            + "adopt ID games/slug project-uuid-v7 expected-revision actor timestamp>");
    }
    console.log(JSON.stringify(result));
}
catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
