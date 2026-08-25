const source = document.querySelector("#experiment-source")?.textContent;
if (typeof source !== "string") throw new Error("prefab residency experiment source is missing");
const absolute = source.replaceAll('"../dist/', `"${location.origin}/dist/`);
const url = URL.createObjectURL(new Blob([absolute], { type: "text/javascript" }));
try { await import(url); }
catch (error) {
    document.querySelector("#result").textContent = JSON.stringify({ pass: false,
        loaderError: String(error), stack: error instanceof Error ? error.stack : "" });
}
finally { URL.revokeObjectURL(url); }
