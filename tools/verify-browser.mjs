import { spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
const delay = (milliseconds) => new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));
/** AX-TOOL-CDP-001 */
export async function findChromiumBrowser() {
    const candidates = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"];
    for (const candidate of candidates)
        try {
            await access(candidate);
            return candidate;
        }
        catch { }
    throw new Error("Chrome or Edge is required for browser verification");
}
/** AX-TOOL-CDP-002 */
export async function waitForDevToolsEndpoint(profile, timeoutMs) {
    if (typeof profile !== "string" || profile.length < 1 || !Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 30000)
        throw new RangeError("invalid DevTools endpoint wait");
    const deadline = Date.now() + timeoutMs, path = join(profile, "DevToolsActivePort");
    while (Date.now() < deadline) {
        try {
            const lines = (await readFile(path, "utf8")).trim().split(/\r?\n/u), port = Number(lines[0]);
            if (Number.isInteger(port) && port > 0 && port <= 65535 && lines[1]?.startsWith("/devtools/browser/"))
                return { port, webSocketPath: lines[1] };
        }
        catch { }
        await delay(25);
    }
    throw new Error("timed out waiting for Chromium DevTools endpoint");
}
/** AX-TOOL-CDP-003 */
export async function createCdpClient(endpoint) {
    if (typeof endpoint !== "string" || !endpoint.startsWith("ws://127.0.0.1:"))
        throw new RangeError("CDP endpoint must be loopback WebSocket");
    const socket = new WebSocket(endpoint), pending = new Map();
    let nextId = 1, closed = false;
    await new Promise((resolveOpen, rejectOpen) => {
        const timeout = setTimeout(() => rejectOpen(new Error("CDP socket open timed out")), 10000);
        socket.addEventListener("open", () => { clearTimeout(timeout); resolveOpen(); }, {
            once: true
        });
        socket.addEventListener("error", () => { clearTimeout(timeout); rejectOpen(new Error("CDP socket failed")); }, { once: true });
    });
    const rejectPending = (message) => {
        if (closed)
            return;
        closed = true;
        for (const request of pending.values()) {
            clearTimeout(request.timer);
            request.reject(new Error(message));
        }
        pending.clear();
    };
    socket.addEventListener("close", () => rejectPending("CDP socket closed"));
    socket.addEventListener("error", () => rejectPending("CDP socket failed"));
    socket.addEventListener("message", event => {
        let message;
        try {
            message = JSON.parse(String(event.data));
        }
        catch {
            return;
        }
        if (!Number.isInteger(message.id))
            return;
        const request = pending.get(message.id);
        if (request === undefined)
            return;
        pending.delete(message.id);
        clearTimeout(request.timer);
        if (message.error !== undefined)
            request.reject(new Error(`CDP ${request.method}: ${message.error.message ?? "protocol error"}`));
        else
            request.resolve(message.result ?? {});
    });
    return { socket, pending, get nextId() { return nextId; }, set nextId(value) { nextId = value; }, get closed() { return closed; }, close() {
            if (closed)
                return;
            rejectPending("CDP client closed");
            socket.close();
        } };
}
/** AX-TOOL-CDP-004 */
export function sendCdpCommand(client, method, params = {}, timeoutMs = 10000) {
    if (client.closed
        || typeof method !== "string" || method.length < 1 || method.length > 128 || !Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000)
        return Promise.reject(new RangeError("invalid CDP command"));
    const id = client.nextId;
    client.nextId = id + 1;
    return new Promise((resolveCommand, rejectCommand) => {
        const timer = setTimeout(() => { client.pending.delete(id); rejectCommand(new Error(`CDP ${method} timed out`)); }, timeoutMs);
        client.pending.set(id, { method, resolve: resolveCommand, reject: rejectCommand, timer });
        try {
            client.socket.send(JSON.stringify({ id, method, params }));
        }
        catch (error) {
            clearTimeout(timer);
            client.pending.delete(id);
            rejectCommand(error);
        }
    });
}
async function waitForPage(port, url) {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
        try {
            const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(), page = targets.find(target => target.type === "page" && target.url.startsWith(url));
            if (page?.webSocketDebuggerUrl)
                return page;
        }
        catch { }
        await delay(50);
    }
    throw new Error("Axiom page target did not appear");
}
async function evaluate(client, expression, awaitPromise = false) {
    const result = await sendCdpCommand(client, "Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
    if (result.exceptionDetails !== undefined)
        throw new Error(result.exceptionDetails.text ?? "browser evaluation failed");
    return result.result?.value;
}
async function waitFor(client, expression, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (await evaluate(client, expression))
            return;
        await delay(50);
    }
    throw new Error(`browser condition timed out: ${expression}`);
}
async function setInputFile(client, path) {
    const document = await sendCdpCommand(client, "DOM.getDocument", {
        depth: 2, pierce: true
    }), found = await sendCdpCommand(client, "DOM.querySelector", { nodeId: document.root.nodeId, selector: "#asset-import" });
    if (!found.nodeId)
        throw new Error("asset input was not found");
    await sendCdpCommand(client, "DOM.setFileInputFiles", { files: [path], nodeId: found.nodeId }, 30000);
    await evaluate(client, `(()=>{const input=document.querySelector('#asset-import');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));return input.files?.length===1;})()`);
}
async function collectAccessibilityEvidence(client) {
    const tree = await sendCdpCommand(client, "Accessibility.getFullAXTree",
    {}, 30000), nodes = Array.isArray(tree.nodes) ? tree.nodes : [], entries = nodes.filter(node => node.ignored !== true).map(node => ({ role: node
            .role?.value ?? "", name: node.name?.value ?? "" })).filter(entry => entry.role || entry.name), names = new Set(entries.map(entry => entry.name));
    for (const required of ["Axiom controls", "Scene editor", "Play mode", "Play", "Pause", "Stop", "Scene hierarchy", "Inspector",
        "X", "Y", "Z", "Snap", "Undo", "Redo",
        "Project files", "Project name", "New", "Open", "Save", "Open project file",
        "Play animation", "Pause animation", "Animation timeline", "Animation clip", "Playback speed", "Import GLB",
        "Asset library", "Assets", "Load", "Reimport", "Export animation artifact"])
        if (!names.has(required))
            throw new Error(`accessibility tree is missing ${required}`);
    if (!entries.some(entry => entry.role === "status"))
        throw new Error("accessibility tree is missing status role");
    return { nodeCount: entries.length, requiredNames: true, status: true };
}
async function collectViewportEvidence(client) { return evaluate(client, `(()=>{const canvas=document.querySelector('#engine-canvas'),panel=document.querySelector('.control-panel'),interactive=[...document.querySelectorAll('button,input,select,summary')],ids=[...document.querySelectorAll('[id]')].map(element=>element.id),duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index),unlabelled=interactive.filter(element=>{const id=element.id,label=id?document.querySelector('label[for="'+CSS.escape(id)+'"]'):null;return!(element.getAttribute('aria-label')||label?.textContent?.trim()||element.textContent?.trim());}).map(element=>element.id||element.tagName);return{pageViewport:[document.documentElement.clientWidth,document.documentElement.clientHeight],cssCanvas:[canvas.clientWidth,canvas.clientHeight],canvas:[canvas.width,canvas.height],panel:[panel.getBoundingClientRect().width,panel.getBoundingClientRect().height],dpr:devicePixelRatio,horizontalOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,duplicates,unlabelled};})()`); }
async function collectMaterialEvidence(client) { return evaluate(client, `new Promise(resolve=>requestAnimationFrame(()=>{const e=globalThis.axiomEngine,c=document.querySelector('#engine-canvas'),pixels=new Uint8Array(c.width*c.height*4),counts={red:0,green:0,blue:0,magenta:0,neutral:0};e.gl.readPixels(0,0,c.width,c.height,e.gl.RGBA,e.gl.UNSIGNED_BYTE,pixels);for(let offset=0;offset<pixels.length;offset+=4){const r=pixels[offset],g=pixels[offset+1],b=pixels[offset+2],minimum=Math.min(r,g,b),maximum=Math.max(r,g,b);if(r>20&&b>20&&g*2<Math.min(r,b))counts.magenta+=1;else if(r>20&&r>g*2&&r>b*1.3)counts.red+=1;else if(g>20&&g>r*2&&g>b*1.5)counts.green+=1;else if(b>20&&b>r*1.5&&b>g*1.5)counts.blue+=1;else if(minimum>20&&maximum<minimum*1.5)counts.neutral+=1;}resolve({...counts,sampledPixels:c.width*c.height,gpuError:e.gl.getError()});}))`, true); }
async function collectProjectEvidence(client) {
    const importedId = "017f22e2-79b0-7000-8000-000000000201";
    const beforeReload = await evaluate(client, `(async()=>{const name=document.querySelector('#project-name');name.value='Browser Project';
    document.querySelector('#new-project').click();const wait=expected=>new Promise((resolve,reject)=>{const deadline=performance.now()+10000;
    const poll=()=>{if(document.querySelector('#project-status').textContent.includes(expected))resolve();else if(performance.now()>deadline)
    reject(new Error('project UI timeout: '+expected));else setTimeout(poll,20);};poll();});await wait('New project created');
    const [documentModule]=await Promise.all([import('./dist/src/project/project-document.js')]);const project=documentModule.createNewProjectEnvelope(
    '${importedId}','017f22e2-79b0-7000-8000-000000000202','CDP Imported');const transfer=new DataTransfer();transfer.items.add(new File(
    [documentModule.encodeProjectFile(project)],'cdp-imported.axiom',{type:'application/json'}));const input=document.querySelector('#project-open-input');
    input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));await wait('Project opened');document.querySelector('#save-project')
    .click();await wait('Portable project saved');return{projectId:globalThis.axiomProjectUi.workspace.projectId,name:globalThis.axiomProjectUi.workspace
    .projectName,autosave:globalThis.axiomProjectUi.workspace.autosaveState,status:document.querySelector('#project-status').textContent};})()`, true);
    await sendCdpCommand(client, "Page.reload", { ignoreCache: true });
    await waitFor(client, `globalThis.axiomEngine?.running===true&&globalThis.axiomProjectUi?.workspace?.projectId==='${importedId}'`);
    const afterReload = await evaluate(client, `(()=>{const workspace=globalThis.axiomProjectUi.workspace;return{projectId:workspace.projectId,
    name:workspace.projectName,autosave:workspace.autosaveState,status:document.querySelector('#project-status').textContent};})()`);
    if (beforeReload.projectId !== importedId || beforeReload.name !== "CDP Imported" || beforeReload.autosave !== "saved"
        || afterReload.projectId !== importedId || afterReload.name !== "CDP Imported" || afterReload.autosave !== "saved")
        throw new Error(`project UI verification failed: ${JSON.stringify({ beforeReload, afterReload })}`);
    return { beforeReload, afterReload };
}
async function collectOverrideEvidence(client) {
    return evaluate(client, `(async()=>{const e=globalThis.axiomEngine,module=await import('./dist/src/app/scene-animation-override.js'),
    root=module.readSceneAnimationOverrideRootNode(e),offset=root*3,before=e.animationPlayer.translations[offset],details=document.querySelector('.asset-overrides');
    details.open=true;const translation=document.querySelector('#override-translation');translation.value='.125 0 0';
    document.querySelector('#override-apply-joint').click();const after=e.animationPlayer.translations[offset],select=document.querySelector('#animation-clip');
    for(const value of ['1','2','0']){select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));}
    await new Promise(resolve=>setTimeout(resolve,50));return{root,before,after,delta:after-before,joints:document.querySelector('#override-joint').options.length,
    clips:select.options.length,selected:select.value,status:document.querySelector('#override-status').textContent,
    exportEnabled:!document.querySelector('#override-export').disabled};})()`, true);
}
async function runTypedArrayTripwire(client, frameCount) {
    if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > 600)
        throw new RangeError("invalid allocation tripwire frame count");
    return evaluate(client, `new Promise((resolve,reject)=>{const names=['Float32Array','Float64Array','Uint8Array','Uint16Array','Uint32Array','Int32Array'],originals={},counts={};try{for(const name of names){const original=globalThis[name];originals[name]=original;counts[name]=0;globalThis[name]=new Proxy(original,{construct(target,args,newTarget){counts[name]+=1;return Reflect.construct(target,args,newTarget);}});}let frames=0;const step=()=>{if(++frames<${frameCount})requestAnimationFrame(step);else{for(const name of names)globalThis[name]=originals[name];resolve({frames,counts,total:Object.values(counts).reduce((sum,value)=>sum+value,0)});}};requestAnimationFrame(step);}catch(error){for(const name of names)if(originals[name])globalThis[name]=originals[name];reject(error);}})`, true);
}
async function dispatchKey(client, type, key, code) {
    if ((type !== "keyDown" && type !== "rawKeyDown" && type !== "keyUp") || typeof key !== "string" || typeof code !== "string")
        throw new RangeError("invalid keyboard event");
    const virtualKey = { Tab: 9, Enter: 13, " ": 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[key] ?? 0;
    await sendCdpCommand(client, "Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: virtualKey, nativeVirtualKeyCode: virtualKey });
}
/** AX-TOOL-CDP-005 */
export async function runAxiomBrowserVerification(workspace, browser, width = 1280, height = 720, deviceScale = 1, scope = "full") {
    const root = resolve(workspace);
    if (!Number.isInteger(width) || width < 320 || width > 4096 || !Number.isInteger(height) || height < 240 || height
        > 2160 || !Number.isFinite(deviceScale)
        || deviceScale < 1 || deviceScale > 4 || scope !== "full" && scope !== "standalone" && scope !== "viewport" && scope !== "clamp")
        throw new RangeError("invalid browser viewport");
    let server = null, chromium = null, client = null;
    const profile = await mkdtemp(join(tmpdir(), "axiom-cdp-")), url = scope === "standalone"
        ? "http://127.0.0.1:4173/axiom-standalone.html" : "http://127.0.0.1:4173/";
    try {
        try {
            const response = await fetch(url);
            if (!response.ok)
                throw new Error();
        }
        catch {
            server = spawn(process.execPath, ["tools/dev-server.mjs"], { cwd: root, stdio: "ignore", windowsHide: true });
            await waitForHttp(url);
        }
        chromium = spawn(browser, ["--headless=new", "--remote-debugging-port=0",
            `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-breakpad", "--disable-crash-reporter",
            `--window-size=${width},${height}`, `--force-device-scale-factor=${deviceScale}`, url], { stdio: "ignore", windowsHide: true });
        const endpoint = await waitForDevToolsEndpoint(profile, 15000), page = await waitForPage(endpoint.port, url);
        client = await createCdpClient(page.webSocketDebuggerUrl);
        await sendCdpCommand(client, "Page.bringToFront");
        await sendCdpCommand(client, "Runtime.enable");
        await sendCdpCommand(client, "DOM.enable");
        await sendCdpCommand(client, "Log.enable");
        await sendCdpCommand(client, "Accessibility.enable");
        const errors = [], logs = [];
        client.socket.addEventListener("message", event => {
            try {
                const message = JSON.parse(String(event.data));
                if (message.method === "Runtime.exceptionThrown")
                    errors.push(message.params?.exceptionDetails?.exception?.description ?? message.params?.exceptionDetails?.text ?? "exception");
                if (message.method === "Log.entryAdded" && message.params?.entry?.level !== "info")
                    logs.push(`${message.params.entry.level}: ${message.params.entry.text}`);
            }
            catch { }
        });
        await sendCdpCommand(client, "Emulation.setDeviceMetricsOverride",
        { width, height, deviceScaleFactor: deviceScale, mobile: width <= 600, screenWidth: width, screenHeight: height });
        await sendCdpCommand(client, "Page.reload", { ignoreCache: true });
        if (scope === "clamp") {
            await waitFor(client, "globalThis.axiomEngine?.running===true");
            await evaluate(client, "(()=>{const engine=globalThis.axiomEngine;engine.maxWidth=1024;engine.maxHeight=768;engine.resolutionController.scale=2;return true;})()");
        }
        await waitFor(client, "globalThis.axiomEngine?.running===true && globalThis.axiomEngine?.history?.count>=120 && document.querySelector('#diagnostics')?.textContent?.includes('visible')");
        const initial = await snapshot(client), detectedTier = await evaluate(client, "globalThis.axiomEngine.qualityTier"),
        viewportEvidence = await collectViewportEvidence(client), accessibility = await collectAccessibilityEvidence(client),
        browserVersion = (await (await fetch(`http://127.0.0.1:${endpoint.port}/json/version`)).json()).Browser;
        if (errors.length > 0 || logs.length
            > 0 || initial.gpuError !== 0 || initial.visiblePixels < 1 || viewportEvidence.pageViewport[0] !== width || viewportEvidence.pageViewport[1]
            !== height || viewportEvidence.horizontalOverflow || viewportEvidence.duplicates.length > 0 || viewportEvidence.unlabelled.length > 0)
            throw new Error(`browser viewport verification failed: ${JSON.stringify({ initial, viewportEvidence, accessibility, errors, logs })}`);
        if (scope === "clamp" && (initial.canvas[0] > 1024 || initial.canvas[1] > 768 || initial.canvas[0] !== 1024 && initial.canvas[1] !== 768))
            throw new Error(`browser clamp verification failed: ${JSON.stringify(initial.canvas)}`);
        if (scope !== "full" && scope !== "standalone")
            return { browser: browserVersion, protocol:
            "CDP", os: process.platform, scope, viewport: { width, height, deviceScale }, initial, viewportEvidence, accessibility, errors, logs };
        const project = await collectProjectEvidence(client);
        await evaluate(client, "globalThis.axiomEngine.qualityTier=0;globalThis.axiomEngine.diagnosticCountdown=1;true");
        await waitFor(client, "document.querySelector('#diagnostics')?.textContent?.includes('PBR tier 0')");
        const tier0 = await snapshot(client);
        await evaluate(client, "globalThis.axiomEngine.qualityTier=1;globalThis.axiomEngine.diagnosticCountdown=1;true");
        await waitFor(client, "document.querySelector('#diagnostics')?.textContent?.includes('PBR tier 1')");
        const tier1 = await snapshot(client);
        await evaluate(client, `globalThis.axiomEngine.qualityTier=${detectedTier};globalThis.axiomEngine.diagnosticCountdown=1;true`);
        if (tier0.visiblePixels < 1 || tier1.visiblePixels < 1 || tier0.gpuError !== 0 || tier1.gpuError !== 0)
            throw new Error(`fallback tier verification failed: ${JSON.stringify({ tier0, tier1 })}`);
        await setInputFile(client, join(root, "test.glb"));
        await waitFor(client, "(document.querySelector('#active-animation')?.textContent==='Static scene' && globalThis.axiomEngine?.history?.count>=120) || document.querySelector('#diagnostics')?.textContent?.startsWith('Import failed:')", 60000);
        const staticImport = await snapshot(client);
        if (staticImport.title !== "Static scene")
            throw new Error(`test.glb import failed: ${staticImport.diagnostics}`);
        await setInputFile(client, join(root, "material-fixture.glb"));
        await waitFor(client, "document.querySelector('#active-animation')?.textContent==='Static scene' && globalThis.axiomEngine?.asset?.primitiveCount===5 && globalThis.axiomEngine?.history?.count>=120", 60000);
        const materialImport = await snapshot(client), materialEvidence = await collectMaterialEvidence(client);
        if (materialImport.gpuError !== 0 || materialEvidence.gpuError !== 0 || materialEvidence
            .red < 32 || materialEvidence.blue < 32 || materialEvidence.magenta < 32 || materialEvidence.neutral < 32 || materialEvidence.green > 8)
            throw new Error(`material fixture verification failed: ${JSON.stringify({ materialImport, materialEvidence })}`);
        await setInputFile(client, join(root, "assets", "animation.glb"));
        await waitFor(client, "document.querySelector('#active-animation')?.textContent==='Bass_Beats' && globalThis.axiomEngine?.asset?.animations?.length===20 && globalThis.axiomEngine?.history?.count>=120", 60000);
        const animationCatalogue = await evaluate(client, "(()=>{const select=document.querySelector('#animation-clip');return{names:[...select.options].map(option=>option.textContent),count:select.options.length};})()");
        const expectedAnimationNames = ["Bass_Beats", "Boom_Dance", "Bubble_Dance", "Confident_Walk",
            "Dont_You_Dare", "Handbag_Walk", "Magic_Genie", "Phone_Call_Gesture", "Pod_Baby_Groove", "Pop_Dance_LSA2", "Quick_Walk", "Red_Carpet_Walk",
            "Running", "Shake_It_Off_Dance", "Skip_Forward", "Squat_Stance", "Superlove_Pop_Dance", "Sword_Judgment", "Walking_Woman", "Walking"];
        if (animationCatalogue.count !== 20 || JSON.stringify(animationCatalogue.names) !== JSON.stringify(expectedAnimationNames))
            throw new Error(`animation catalogue verification failed: ${JSON.stringify(animationCatalogue)}`);
        const overrideEvidence = await collectOverrideEvidence(client);
        if (overrideEvidence.root < 0 || overrideEvidence.joints !== 24 || overrideEvidence.clips !== 20 || overrideEvidence.selected !== "0"
            || Math.abs(overrideEvidence.delta - .125) > 1e-5 || !overrideEvidence.status.includes("generation 1") || !overrideEvidence.exportEnabled)
            throw new Error(`animation override verification failed: ${JSON.stringify(overrideEvidence)}`);
        await evaluate(client, "(()=>{document.querySelector('#editor-play').click();const select=document.querySelector('#animation-clip');select.value='12';select.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");
        await waitFor(client, "document.querySelector('#active-animation')?.textContent==='Running' && globalThis.axiomEngine?.activeAnimationClip===12");
        const multiAnimationImport = await snapshot(client), postBlendMatrixMotion = await evaluate(client, "new Promise(resolve=>{const e=globalThis.axiomEngine,before=Array.from(e.graph.localMatrices);setTimeout(()=>{let changed=false;for(let index=0;index<before.length;index+=1)if(Math.abs(before[index]-e.graph.localMatrices[index])>1e-6){changed=true;break;}resolve(changed);},100);})", true);
        await evaluate(client, "document.querySelector('#test-context').click()");
        await waitFor(client, "globalThis.axiomEngine.contextLost===true", 5000);
        await waitFor(client, "globalThis.axiomEngine.contextLost===false && globalThis.axiomEngine.running===true && document.querySelector('#active-animation')?.textContent==='Running'", 10000);
        const multiAnimationRecovered = await snapshot(client);
        if (multiAnimationImport.gpuError !== 0 || multiAnimationRecovered.gpuError
            !== 0 || multiAnimationImport.visiblePixels < 1 || !multiAnimationRecovered.diagnostics.includes("1/1 visible") || !postBlendMatrixMotion)
            throw new Error(`multi-animation verification failed: ${JSON.stringify({ multiAnimationImport, multiAnimationRecovered, postBlendMatrixMotion })}`);
        const preparationBenchmark = await evaluate(client, `(async()=>{document.querySelector('#pause-animation').click();document.querySelector('#stop-engine').click();const e=globalThis.axiomEngine,[app,sceneGraph,player,bounds,visibility,passes]=await Promise.all([import('./dist/src/app/scene-engine.js'),import('./dist/src/scene/scene-graph.js'),import('./dist/src/animation/player.js'),import('./dist/src/animation/bounds.js'),import('./dist/src/render/visibility-queue.js'),import('./dist/src/render/material-pass-queues.js')]);e.diagnosticCountdown=5;const timestamp=e.simulationClock.previousTimestampMs;app.prepareSceneFrame(e,timestamp);let flags=0,start=performance.now();for(let sample=0;sample<5000;sample+=1)flags|=app.prepareSceneFrame(e,timestamp);const skippedMs=performance.now()-start;start=performance.now();for(let sample=0;sample<5000;sample+=1){sceneGraph.updateSceneWorldTransforms(e.graph);for(const paletteOwner of e.jointPalettes)if(paletteOwner!==null)player.updateJointPalette(paletteOwner);for(let instance=0;instance<e.jointBounds.length;instance+=1){const bound=e.jointBounds[instance];if(bound!==null){const paletteOwner=e.jointPalettes[e.instanceNodes[instance]];e.radii[instance]=bounds.updateJointInfluenceBound(e.centerViews[instance],bound,paletteOwner.matrices);}const node=e.instanceNodes[instance],matrix=node*16,center=instance*3,x=e.centers[center],y=e.centers[center+1],z=e.centers[center+2];e.worldCenters[center]=e.graph.worldMatrices[matrix]*x+e.graph.worldMatrices[matrix+4]*y+e.graph.worldMatrices[matrix+8]*z+e.graph.worldMatrices[matrix+12];e.worldCenters[center+1]=e.graph.worldMatrices[matrix+1]*x+e.graph.worldMatrices[matrix+5]*y+e.graph.worldMatrices[matrix+9]*z+e.graph.worldMatrices[matrix+13];e.worldCenters[center+2]=e.graph.worldMatrices[matrix+2]*x+e.graph.worldMatrices[matrix+6]*y+e.graph.worldMatrices[matrix+10]*z+e.graph.worldMatrices[matrix+14];}visibility.buildVisibilityQueue(e.visibility,e.planes,e.centers,e.radii,e.graph.worldMatrices,e.instanceNodes,e.instanceNodes.length);passes.buildMaterialPassQueues(e.materialPasses,e.visibility,e.materialModes,e.worldCenters,e.cameraPosition);}const controlMs=performance.now()-start;start=performance.now();for(let sample=0;sample<10000;sample+=1)visibility.buildVisibilityQueue(e.visibility,e.planes,e.centers,e.radii,e.graph.worldMatrices,e.instanceNodes,e.instanceNodes.length);const legacyVisibilityMs=performance.now()-start;start=performance.now();for(let sample=0;sample<10000;sample+=1)visibility.buildWorldVisibilityQueue(e.visibility,e.planes,e.worldCenters,e.worldRadii,e.instanceNodes.length);const worldVisibilityMs=performance.now()-start;document.querySelector('#start-engine').click();return{iterations:5000,visibilityIterations:10000,flags,skippedMs,controlMs,speedup:controlMs/Math.max(skippedMs,.000001),legacyVisibilityMs,worldVisibilityMs,visibilitySpeedup:legacyVisibilityMs/Math.max(worldVisibilityMs,.000001),preparationBytes:e.preparationBytes};})()`, true);
        const scaledVisibilityBenchmark = await evaluate(client, `(async()=>{const visibility=await import('./dist/src/render/visibility-queue.js'),e=globalThis.axiomEngine,count=4096,centers=new Float32Array(count*3),radii=new Float32Array(count),matrices=new Float32Array(count*16),nodes=new Uint32Array(count),worldCenters=new Float32Array(count*3),worldRadii=new Float32Array(count),queue=visibility.createVisibilityQueue(count);for(let instance=0;instance<count;instance+=1){const center=instance*3,matrix=instance*16,x=(instance%64)/16-2,y=(Math.floor(instance/64)%64)/16-2,z=-(instance%7);centers[center]=x;centers[center+1]=y;centers[center+2]=z;worldCenters[center]=x;worldCenters[center+1]=y;worldCenters[center+2]=z;radii[instance]=.5;worldRadii[instance]=.5;matrices[matrix]=1;matrices[matrix+5]=1;matrices[matrix+10]=1;matrices[matrix+15]=1;nodes[instance]=instance;}let start=performance.now();for(let sample=0;sample<100;sample+=1)visibility.buildVisibilityQueue(queue,e.planes,centers,radii,matrices,nodes,count);const legacyMs=performance.now()-start;start=performance.now();for(let sample=0;sample<100;sample+=1)visibility.buildWorldVisibilityQueue(queue,e.planes,worldCenters,worldRadii,count);const worldMs=performance.now()-start;return{count,iterations:100,legacyMs,worldMs,speedup:legacyMs/Math.max(worldMs,.000001)};})()`, true);
        if (preparationBenchmark.flags !== 0 || !(preparationBenchmark.skippedMs < preparationBenchmark
            .controlMs) || !(scaledVisibilityBenchmark.worldMs < scaledVisibilityBenchmark.legacyMs) || !(preparationBenchmark.preparationBytes > 0))
            throw new Error(`preparation benchmark failed: ${JSON.stringify({ preparationBenchmark, scaledVisibilityBenchmark })}`);
        await setInputFile(client, join(root, "human-rigged.glb"));
        await waitFor(client, "document.querySelector('#active-animation')?.textContent==='Idle' && globalThis.axiomEngine?.animationPlayer!==null && globalThis.axiomEngine?.history?.count>=120", 60000);
        const animatedImport = await snapshot(client);
        await waitFor(client, "document.querySelector('#asset-status')?.textContent?.includes('imported and loaded')", 10000);
        const thumbnailEvidence = await evaluate(client, "(()=>{" +
            "const canvas=document.querySelector('#asset-thumbnail'),context=canvas.getContext('2d');" +
            "const data=context.getImageData(0,0,canvas.width,canvas.height).data;let opaque=0;" +
            "for(let offset=3;offset<data.length;offset+=4)if(data[offset]>0)opaque+=1;" +
            "return{width:canvas.width,height:canvas.height,opaque};})()");
        if (thumbnailEvidence.width < 1 || thumbnailEvidence.width > 128 || thumbnailEvidence.height < 1
            || thumbnailEvidence.height > 128 || thumbnailEvidence.opaque < 1)
            throw new Error(`asset thumbnail verification failed: ${JSON.stringify(thumbnailEvidence)}`);
        await evaluate(client, "document.activeElement?.blur();document.body.focus();true");
        const keyboard = { focusOrder: [], visibleFocus: true, paused: false, sought: false, speed: 0 };
        for (const expected of ["editor-play", "hierarchy-filter", "TREEITEM", "transform-snap", "SUMMARY", "project-name", "new-project", "open-project",
            "save-project", "play-animation", "pause-animation", "animation-timeline", "animation-clip", "animation-speed", "asset-import",
            "asset-library", "asset-load", "asset-reimport", "SUMMARY"]) {
            await dispatchKey(client, "keyDown", "Tab", "Tab");
            await dispatchKey(client, "keyUp", "Tab", "Tab");
            const focus = await evaluate(client, "(()=>{const element=document.activeElement,style=getComputedStyle(element);return{id:element.id||element.tagName,role:element.getAttribute('role')||'',outlineWidth:style.outlineWidth,outlineStyle:style.outlineStyle};})()");
            keyboard.focusOrder.push(focus.id);
            keyboard.visibleFocus &&= focus.outlineStyle !== "none" && focus.outlineWidth !== "0px";
            if (expected === "TREEITEM" ? focus.role !== "treeitem" : focus.id !== expected)
                throw new Error(`keyboard focus order expected ${expected} but found ${focus.id}`);
            if (expected === "pause-animation") {
                await dispatchKey(client, "keyDown", " ", "Space");
                await dispatchKey(client, "keyUp", " ", "Space");
                keyboard.paused = await evaluate(client, "globalThis.axiomEngine.animationPaused===true");
            }
            if (expected === "animation-timeline") {
                const beforeTime = await evaluate(client, "globalThis.axiomEngine.animationTime");
                await dispatchKey(client, "keyDown", "ArrowRight", "ArrowRight");
                await dispatchKey(client, "keyUp", "ArrowRight", "ArrowRight");
                keyboard.sought = await evaluate(client, `globalThis.axiomEngine.animationTime!==${beforeTime}`);
            }
            if (expected === "animation-speed") {
                await dispatchKey(client, "keyDown", "ArrowDown", "ArrowDown");
                await dispatchKey(client, "keyUp", "ArrowDown", "ArrowDown");
                keyboard.speed = await evaluate(client, "globalThis.axiomEngine.animationSpeed");
            }
        }
        if (!keyboard.visibleFocus || !keyboard.paused || !keyboard.sought || keyboard.speed !== 1.5)
            throw new Error(`keyboard verification failed: ${JSON.stringify(keyboard)}`);
        const editorModes = await evaluate(client, `(()=>{const click=id=>document.querySelector(id).click();click('#editor-play');const play={mode:globalThis.axiomEditorShell.mode,paused:globalThis.axiomEngine.animationPaused};click('#editor-pause');const pause={mode:globalThis.axiomEditorShell.mode,paused:globalThis.axiomEngine.animationPaused};click('#editor-stop');const stop={mode:globalThis.axiomEditorShell.mode,paused:globalThis.axiomEngine.animationPaused,status:document.querySelector('#editor-status').textContent};return{play,pause,stop};})()`);
        if (editorModes.play.mode !== "play" || editorModes.play.paused || editorModes.pause.mode !== "paused"
            || !editorModes.pause.paused || editorModes.stop.mode !== "edit" || !editorModes.stop.paused
            || !editorModes.stop.status.includes("discarded"))
            throw new Error(`editor mode verification failed: ${JSON.stringify(editorModes)}`);
        const editorTransform = await evaluate(client, `(()=>{const row=document.querySelector('[role=treeitem]');row.click();const shell=globalThis.axiomEditorShell,node=shell.selectedNode,e=globalThis.axiomEngine,offset=node*16+12,input=document.querySelector('#inspector-x'),before=e.graph.localMatrices[offset];input.value=String(before+1);input.dispatchEvent(new Event('change',{bubbles:true}));const edited=e.graph.localMatrices[offset];document.querySelector('#transform-undo').click();const undone=e.graph.localMatrices[offset];document.querySelector('#transform-redo').click();const redone=e.graph.localMatrices[offset];return{node,before,edited,undone,redone,input:Number(input.value)};})()`);
        if (editorTransform.node < 0 || editorTransform.edited !== Math.fround(editorTransform.before + 1)
            || editorTransform
                .undone !== editorTransform.before || editorTransform.redone !== editorTransform.edited || editorTransform.input !== editorTransform.edited)
            throw new Error(`editor transform verification failed: ${JSON.stringify(editorTransform)}`);
        const worldAuthoring = await evaluate(client, `(()=>{document.querySelector('.world-authoring').open=true;const change=(id,value)=>{const input=document.querySelector(id);input.value=String(value);input.dispatchEvent(new Event('change',{bubbles:true}));};change('#camera-fov',75);change('#camera-near',.1);change('#camera-far',500);change('#camera-distance',4);change('#light-direction-x',1);change('#light-direction-y',-2);change('#light-direction-z',.5);const e=globalThis.axiomEngine;return{fov:e.verticalFov*180/Math.PI,near:e.nearPlane,far:e.farPlane,distance:e.distance,light:Array.from(e.lightDirection),status:document.querySelector('#world-authoring-status').textContent};})()`);
        if (Math.abs(worldAuthoring.fov - 75) > 1e-10 || worldAuthoring.near !== .1 || worldAuthoring.far !== 500
            || worldAuthoring.distance !== 4 || Math.abs(Math.hypot(...worldAuthoring.light) - 1) > 1e-6 || !worldAuthoring.status.includes("updated"))
            throw new Error(`world authoring verification failed: ${JSON.stringify(worldAuthoring)}`);
        await evaluate(client, "document.querySelector('#play-animation').focus()");
        await dispatchKey(client, "keyDown", " ", "Space");
        await dispatchKey(client, "keyUp", " ", "Space");
        const before = await evaluate(client, "(()=>{const e=globalThis.axiomEngine;return[e.yaw,e.cameraTarget[0],e.cameraTarget[1],e.distance];})()");
        const point = await evaluate(client, "(()=>{const r=document.querySelector('#engine-canvas').getBoundingClientRect();return[Math.floor(r.left+r.width/2),Math.floor(r.top+r.height/2)];})()"), x = point[0], y = point[1];
        const viewportSelectionBefore = await evaluate(client, `(async()=>{document.querySelector('#transform-undo').click();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const [app,shellApi]=await Promise.all([import('./dist/src/app/scene-engine.js'),import('./dist/src/app/editor-shell.js')]),e=globalThis.axiomEngine,s=globalThis.axiomEditorShell,o=new Float32Array(3),d=new Float32Array(3),r=new Float64Array(2),expected=app.pickSceneNode(e,0,0,o,d,r);if(expected<0)throw new Error('center picking fixture missed');const alternate=(expected+1)%s.scene.nodes.length;shellApi.selectEditorShellSourceNode(s,alternate);return{expected,alternate,before:s.selectedNode,distance:r[0],instance:r[1]};})()`, true);
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
        const viewportSelection = { ...viewportSelectionBefore, after: await evaluate(client, "globalThis.axiomEditorShell.selectedNode") };
        if (viewportSelection.before !== viewportSelection.alternate || viewportSelection.after !== viewportSelection.expected)
            throw new Error(`viewport selection verification failed: ${JSON.stringify(viewportSelection)}`);
        await delay(40);
        const gizmoStart = await evaluate(client, `(()=>{const group=document.querySelector('#viewport-transform-gizmo'),button=group.querySelector('[data-axis="0"]'),g=group.getBoundingClientRect(),b=button.getBoundingClientRect(),node=globalThis.axiomEditorShell.selectedNode,e=globalThis.axiomEngine;return{hidden:group.hidden,node,before:e.graph.localMatrices[node*16+12],x:b.left+b.width/2,y:b.top+b.height/2,dx:b.left+b.width/2-g.left,dy:b.top+b.height/2-g.top};})()`), gizmoLength = Math.hypot(gizmoStart.dx, gizmoStart.dy), gizmoDx = gizmoStart.dx / gizmoLength * 40, gizmoDy = gizmoStart.dy / gizmoLength * 40;
        if (gizmoStart.hidden || gizmoLength < 10)
            throw new Error(`gizmo projection verification failed: ${JSON.stringify(gizmoStart)}`);
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseMoved", x: gizmoStart.x, y: gizmoStart.y, button: "none", buttons: 0 });
        await sendCdpCommand(client,
        "Input.dispatchMouseEvent", { type: "mousePressed", x: gizmoStart.x, y: gizmoStart.y, button: "left", buttons: 1, clickCount: 1 });
        await sendCdpCommand(client,
        "Input.dispatchMouseEvent", { type: "mouseMoved", x: gizmoStart.x + gizmoDx, y: gizmoStart.y + gizmoDy, button: "left", buttons: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent",
        { type: "mouseReleased", x: gizmoStart.x + gizmoDx, y: gizmoStart.y + gizmoDy, button: "left", buttons: 0, clickCount: 1 });
        const gizmo = await evaluate(client, `(()=>{const node=globalThis.axiomEditorShell.selectedNode,e=globalThis.axiomEngine,edited=e.graph.localMatrices[node*16+12];document.querySelector('#transform-undo').click();const undone=e.graph.localMatrices[node*16+12];document.querySelector('#transform-redo').click();const redone=e.graph.localMatrices[node*16+12];return{node,edited,undone,redone};})()`);
        if (gizmo.edited === gizmoStart.before || gizmo.undone !== gizmoStart.before || gizmo.redone !== gizmo.edited)
            throw new Error(`gizmo transaction verification failed: ${JSON.stringify({ gizmoStart, gizmo })}`);
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseMoved", x: x + 40, y: y + 20, button: "left", buttons: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseReleased", x: x + 40, y: y + 20, button: "left", buttons: 0, clickCount: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "middle", buttons: 4, clickCount: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseMoved", x: x + 36, y: y - 18, button: "middle", buttons: 4 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseReleased", x: x + 36, y: y - 18, button: "middle", buttons: 0, clickCount: 1 });
        await sendCdpCommand(client, "Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: 120 });
        await delay(50);
        const interaction = await evaluate(client, `(()=>{const e=globalThis.axiomEngine,b=${JSON
            .stringify(before)};document.querySelector('#pause-animation').click();const paused=e.animationPaused;document.querySelector('#play-animation')
        .click();document.querySelector('#animation-speed').value='0.5';document.querySelector('#animation-speed').dispatchEvent(new Event('change'));
        const timeline=document.querySelector('#animation-timeline');timeline.value='0.75';timeline.dispatchEvent(new Event('input'));
        const sought=Math.abs(e.animationTime/e.animationPlayer.duration-.75)<1e-6;document.querySelector('#stop-engine')
        .click();const stopped=!e.running;document.querySelector('#start-engine').click();return{orbit:e.yaw!==b[0],pan:e.cameraTarget[0]
        !==b[1]||e.cameraTarget[1]!==b[2],zoom:e.distance!==b[3],paused,speed:e.animationSpeed,sought,stopped,restarted:e.running};})()`);
        if (!interaction.orbit || !interaction.pan || !interaction
            .zoom || !interaction.paused || interaction.speed !== .5 || !interaction.sought || !interaction.stopped || !interaction.restarted)
            throw new Error(`browser interaction verification failed: ${JSON.stringify(interaction)}`);
        await evaluate(client, "document.querySelector('#test-context').click()");
        await waitFor(client, "globalThis.axiomEngine.contextLost===true", 5000);
        await waitFor(client, "globalThis.axiomEngine.contextLost===false && globalThis.axiomEngine.running===true", 10000);
        interaction.contextRecovered = true;
        const allocationTripwire = await runTypedArrayTripwire(client, 120);
        const evidence = { browser: browserVersion,
            protocol: "CDP", os: process.platform, scope, viewport: { width, height, deviceScale }, initial, tier0, tier1, viewportEvidence, accessibility,
            staticImport, materialImport,
            materialEvidence, animationCatalogue, overrideEvidence, multiAnimationImport, multiAnimationRecovered, postBlendMatrixMotion,
            preparationBenchmark, scaledVisibilityBenchmark, animatedImport, thumbnailEvidence, keyboard, editorModes, editorTransform, worldAuthoring,
            viewportSelection, gizmo,
            allocationTripwire, interaction, errors, logs };
        evidence.project = project;
        if (errors.length > 0 || logs.length > 0 || initial.gpuError !== 0 || staticImport.gpuError !== 0 || materialImport.gpuError !== 0
            || multiAnimationImport.gpuError !== 0 || multiAnimationRecovered.gpuError !== 0 || animatedImport.gpuError !== 0 || initial.visiblePixels
            < 1 || staticImport.visiblePixels < 1 || materialImport.visiblePixels < 1 || multiAnimationImport.visiblePixels < 1 || animatedImport
            .visiblePixels < 1 || initial.frameMs[1] > 16.67 || initial.gpuMs !== null && initial.gpuMs > 8 || allocationTripwire.total !== 0)
            throw new Error(`browser runtime errors: ${JSON.stringify(evidence)}`);
        return evidence;
    }
    finally {
        client?.close();
        await stopChild(chromium);
        await stopChild(server);
        await safeRemoveProfile(profile);
    }
}
async function waitForHttp(url) {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
        try {
            if ((await fetch(url)).ok)
                return;
        }
        catch { }
        await delay(50);
    }
    throw new Error("Axiom server did not start");
}
async function snapshot(client) { return evaluate(client, `new Promise(resolve=>requestAnimationFrame(()=>{const e=globalThis.axiomEngine,c=document.querySelector('#engine-canvas'),d=document.querySelector('#diagnostics')?.textContent??'',width=Math.min(64,c.width),height=Math.min(64,c.height),x=Math.max(0,Math.floor((c.width-width)/2)),y=Math.max(0,Math.floor((c.height-height)/2)),pixels=new Uint8Array(width*height*4);e.gl.readPixels(x,y,width,height,e.gl.RGBA,e.gl.UNSIGNED_BYTE,pixels);let visiblePixels=0;for(let offset=0;offset<pixels.length;offset+=4){if(pixels[offset]!==5||pixels[offset+1]!==7||pixels[offset+2]!==13)visiblePixels+=1;}resolve({title:document.querySelector('#active-animation')?.textContent??'',diagnostics:d,canvas:[c.width,c.height],webgl2:e?.gl instanceof WebGL2RenderingContext,running:e?.running===true,sampleCount:e?.history?.count??0,frameMs:Array.from(e?.statistics??[]),gpuMs:Number.isFinite(e?.lastGpuMs)?e.lastGpuMs:null,visiblePixels,sampledPixels:width*height,gpuError:e?.gl.getError()??-1});}))`, true); }
async function stopChild(child) {
    if (child === null || child.exitCode !== null)
        return;
    child.kill();
    await Promise.race([new Promise(resolveExit => child.once("exit", resolveExit)), delay(5000)]);
}
async function safeRemoveProfile(profile) {
    const base = resolve(tmpdir()) + sep, target = resolve(profile);
    if (!target.startsWith(base) || !target.includes(`${sep}axiom-cdp-`))
        throw new Error("refusing unsafe profile cleanup");
    let failure;
    for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
            await rm(target, { recursive: true, force: true, maxRetries: 2, retryDelay: 50 });
            return;
        }
        catch (error) {
            failure = error;
            await delay(100);
        }
    }
    throw failure;
}
if (import.meta.url === new URL(`file:///${process.argv[1]?.replaceAll("\\", "/")}`).href) {
    const browser = await findChromiumBrowser(), evidence = [];
    evidence.push(await runAxiomBrowserVerification(process.cwd(), browser, 1280, 720, 1, "full"));
    evidence.push(await runAxiomBrowserVerification(process.cwd(), browser, 320, 568, 1, "viewport"));
    evidence.push(await runAxiomBrowserVerification(process.cwd(), browser, 1280, 720, 2, "viewport"));
    evidence.push(await runAxiomBrowserVerification(process.cwd(), browser, 1920, 1080, 2, "clamp"));
    evidence.push(await runAxiomBrowserVerification(process.cwd(), browser, 1280, 720, 1, "standalone"));
    console.log(JSON.stringify(evidence, null, 2));
}
