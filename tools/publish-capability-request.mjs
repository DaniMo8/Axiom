import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { publishCapabilityRequest, scaffoldCapabilityCandidate } from "./capability-request.mjs";
import { evaluateValidatedCapabilityCompositions, searchValidatedCapabilities } from "./capability-discovery.mjs";
const source = process.argv[2], timestamp = process.argv[3];
if (source === undefined || timestamp === undefined) {
    console.error("Usage: npm run capability:request -- <request.json> <UTC timestamp>");
    process.exitCode = 1;
}
else {
    try {
        const request = JSON.parse(await readFile(resolve(source), "utf8"));
        const searches = [];
        for (const query of request.catalogSearches)
            searches.push(await searchValidatedCapabilities(process.cwd(), query, request.domain, 10));
        const composition = evaluateValidatedCapabilityCompositions(request.requestId, searches, request.compositionAttempts);
        const discovery = Object.freeze({ format: "AXCAPDISC1", requestId: request.requestId,
            catalogHash: searches[0]?.catalogHash, searches: Object.freeze(searches), composition });
        const requestReceipt = await publishCapabilityRequest(process.cwd(), request, timestamp, discovery);
        const scaffoldReceipt = await scaffoldCapabilityCandidate(process.cwd(), request.requestId, timestamp);
        console.log(JSON.stringify({ requestReceipt, scaffoldReceipt }));
    }
    catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
    }
}
