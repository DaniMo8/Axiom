import { searchValidatedCapabilities } from "./capability-discovery.mjs";
const [domain = "all", ...queryParts] = process.argv.slice(2), query = queryParts.join(" ");
try {
    const result = await searchValidatedCapabilities(process.cwd(), query, domain, 20);
    console.log(JSON.stringify(result, null, 2));
}
catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
