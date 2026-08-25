import type { CapabilityResolutionReport, EngineCapabilityRegistry } from "../gameplay/engine-capability-registry.ts";
import { composeProjectTemplateCandidate, type ProjectTemplateDescriptor } from "../project/project-template-composer.ts";
import { acceptanceProjectTemplates } from "../project/acceptance-project-templates.ts";
import type { RuntimeDocumentPlayReceipt } from "./runtime-document-launch.ts";
export interface ProjectTemplateUi {
    readonly selectedTemplateId: string;
    readonly busy: boolean;
    readonly closed: boolean;
}
export interface ProjectTemplateOperationReceipt {
    readonly operation: number;
    readonly templateId: string;
    readonly status: "created" | "failed";
    readonly message: string;
}
export interface ProjectTemplateCatalogueItem {
    readonly id: string;
    readonly name: string;
    readonly summary: string;
    readonly preview: Readonly<{
        readonly entityCount: number;
        readonly componentTypeCount: number;
        readonly inputActionCount: number;
        readonly providerCount: number;
        readonly flowNodeCount: number;
    }>;
}
export interface ProjectTemplateReadinessSnapshot {
    readonly templateId: string;
    readonly ready: boolean;
    readonly missingCapabilities: readonly string[];
}
interface Template {
    readonly id: string;
    readonly name: string;
    readonly descriptor: ProjectTemplateDescriptor;
}
const templates: readonly Template[] = Object.freeze(acceptanceProjectTemplates.map(descriptor => Object.freeze({
    id: descriptor.id, name: descriptor.title, descriptor,
})));
export type ProjectTemplateComposer = (template: ProjectTemplateDescriptor) => Promise<void>;
export type ProjectTemplatePlayStarter = (template: ProjectTemplateDescriptor) => Promise<RuntimeDocumentPlayReceipt>;
interface State {
    list: HTMLElement;
    create: HTMLButtonElement;
    start: HTMLButtonElement;
    onList: EventListener;
    onListKey: EventListener;
    registry: EngineCapabilityRegistry;
    composer: ProjectTemplateComposer;
    descriptor: () => ProjectTemplateDescriptor;
    status: HTMLOutputElement;
    title: HTMLInputElement;
    summary: HTMLTextAreaElement;
    onCreate: EventListener;
    customize: EventListener;
    play: EventListener;
    starter: ProjectTemplatePlayStarter;
    report: CapabilityResolutionReport;
    publisher: ProjectTemplateReadinessPublisher | null;
    publish: () => void;
    busy: boolean;
    operation: number;
    pending: Promise<ProjectTemplateOperationReceipt> | null;
    playReceipt: RuntimeDocumentPlayReceipt | null;
    busyPublisher: ProjectTemplateBusyPublisher | null;
    closed: boolean;
}
export type ProjectTemplateReadinessPublisher = (report: CapabilityResolutionReport, templateId: string) => void;
export type ProjectTemplateBusyPublisher = (busy: boolean) => void;
const states = new WeakMap<ProjectTemplateUi, State>();
/** AX-APP-378 */
export function composeCustomizedProjectTemplateDescriptor(source: ProjectTemplateDescriptor, title: string, summary: string): ProjectTemplateDescriptor {
    if (!Object.isFrozen(source) || typeof title !== "string" || title !== title.normalize("NFC")
        || title.trim() !== title || Array.from(title).length < 1 || Array.from(title).length > 96 || typeof summary !== "string"
        || summary !== summary.normalize("NFC") || summary.trim() !== summary || Array.from(summary).length < 1
        || Array.from(summary).length > 512 || /[\u0000-\u001f\u007f-\u009f]/u.test(title + summary))
        throw new RangeError("Template customization text is invalid");
    return Object.freeze({ ...source, title, summary });
}
/** AX-APP-173 */
export function initializeProjectTemplateUi(root:
Document, registry: EngineCapabilityRegistry, compose: ProjectTemplateComposer, play: ProjectTemplatePlayStarter): ProjectTemplateUi {
    const list = root.getElementById("project-template-list"), create = root.getElementById("project-template-create"),
    start = root.getElementById("project-template-play"), title = root.getElementById("project-template-title"),
    summary = root.getElementById("project-template-summary"), preview = root.getElementById("project-template-preview"),
    findings = root.getElementById("project-template-findings"), status = root.getElementById("project-template-status");
    if (!(list instanceof HTMLElement) || !(create instanceof HTMLButtonElement) || !(start instanceof HTMLButtonElement)
        || !(title instanceof HTMLInputElement) || !(summary instanceof HTMLTextAreaElement) || !(preview instanceof HTMLOutputElement)
        || !(findings instanceof HTMLElement) || !(status instanceof HTMLOutputElement))
        throw new Error("Project template ports are invalid");
    const descriptor = () => composeCustomizedProjectTemplateDescriptor(selected.descriptor, title.value, summary.value);
    let selected = templates[0]!;
    const publish = () => {
        list.replaceChildren();
        for (const template of templates) {
            const button = root.createElement("button");
            button.type = "button";
            button.textContent = template.name;
            button.dataset["templateId"] = template.id;
            button.disabled = state?.busy ?? false;
            button.setAttribute("role", "option");
            button.setAttribute("aria-selected", String(template === selected));
            list.append(button);
        }
        const candidate = composeProjectTemplateCandidate(registry, descriptor());
        preview.textContent = `${candidate.preview.entityCount} entities · ${candidate.preview.componentTypeCount} component types · `
            + `${candidate.preview.inputActionCount} input actions · ${candidate.preview.providerCount} providers · `
            + `${candidate.preview.flowNodeCount} flow nodes · ordinary editable content`;
        const report = candidate.capabilities;
        if (state !== null)
            state.report = report;
        state?.publisher?.(report, selected.id);
        findings.replaceChildren();
        for (const finding of report.findings) {
            const item = root.createElement("li"), link = root.createElement("button");
            link.type = "button";
            link.dataset["dependencyId"] = finding.capability;
            link.textContent = finding.message;
            item.append(link);
            findings.append(item);
        }
        create.disabled = !candidate.readiness.ready || (state?.busy ?? false);
        start.disabled = !report.ready || (state?.busy ?? false);
        status.textContent = report.ready ? "Template dependencies ready" : candidate.readiness.ready
            ? `Project can be created · ${report.findings.length} Play dependencies require attention`
            : "Template structure requires attention";
    };
    const onList = (event: Event) => {
        const target = event.target;
        if (target instanceof Element) {
            const id = target.closest<HTMLElement>("[data-template-id]")?.dataset["templateId"];
            const candidate = templates.find(value => value.id === id);
            if (candidate !== undefined) {
                selected = candidate;
                title.value = selected.descriptor.title;
                summary.value = selected.descriptor.summary;
                publish();
            }
        }
    };
    const onListKey = (event: Event) => {
        if (!(event instanceof KeyboardEvent) || state?.busy)
            return;
        const prior = templates.indexOf(selected), next = event.key === "Home" ? 0 : event.key === "End" ? templates.length - 1
            : event.key === "ArrowDown" || event.key === "ArrowRight" ? (prior + 1) % templates.length
                : event.key === "ArrowUp" || event.key === "ArrowLeft" ? (prior + templates.length - 1) % templates.length : -1;
        if (next >= 0) {
            event.preventDefault();
            selected = templates[next]!;
            title.value = selected.descriptor.title;
            summary.value = selected.descriptor.summary;
            publish();
            list.querySelector<HTMLElement>(`[data-template-id="${selected.id}"]`)?.focus();
        }
    };
    const customize = () => {
        try {
            publish();
        }
        catch (error) {
            create.disabled = true;
            start.disabled = true;
            status.textContent = `Customization rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    let facade: ProjectTemplateUi;
    const onCreate = () => { void requestProjectTemplateCreate(facade); };
    let state: State | null = null;
    const onPlay = async () => {
        if (state === null || state.busy)
            return;
        state.busy = true;
        state.busyPublisher?.(true);
        publish();
        try {
            state.playReceipt = await play(descriptor());
            status.textContent = "Play started";
        }
        catch (error) {
            status.textContent = `Play failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
        finally {
            if (state !== null && !state.closed) {
                state.busy = false;
                state.busyPublisher?.(false);
                publish();
            }
        }
    };
    title.value = selected.descriptor.title;
    summary.value = selected.descriptor.summary;
    list.addEventListener("click", onList);
    list.addEventListener("keydown", onListKey);
    create.addEventListener("click", onCreate);
    start.addEventListener("click", onPlay);
    title.addEventListener("input", customize);
    summary.addEventListener("input", customize);
    const initialReport = composeProjectTemplateCandidate(registry, descriptor()).capabilities;
    state = { list, create, start, title, summary, registry, composer: compose, descriptor, status,
        onList, onListKey, onCreate, customize, play: onPlay, starter: play,
        report: initialReport, publisher: null, publish,
        busy: false, operation: 0, pending: null, playReceipt: null, busyPublisher: null, closed: false };
    publish();
    facade = Object.freeze(Object.defineProperties({}, { selectedTemplateId: { enumerable: true, get: () => selected.id },
        busy: { enumerable: true, get: () => state.busy }, closed: { enumerable: true, get: () => state.closed } })) as ProjectTemplateUi;
    states.set(facade, state);
    return facade;
}
/** AX-APP-392 */
export async function requestProjectTemplateCreate(ui: ProjectTemplateUi): Promise<ProjectTemplateOperationReceipt> {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.busy)
        throw new Error("Template Create request is unavailable");
    const chosen = state.descriptor(), operation = ++state.operation;
    state.busy = true;
    state.busyPublisher?.(true);
    state.publish();
    state.status.textContent = "Creating project…";
    const pending = state.composer(chosen).then(() => Object.freeze({ operation, templateId: chosen.id, status: "created" as const,
        message: "Project composed from ordinary content" }), error => Object.freeze({ operation, templateId: chosen.id,
        status: "failed" as const, message: `Composition failed: ${error instanceof Error ? error.message : "unknown error"}` }))
        .then(receipt => {
        if (!state.closed && operation === state.operation) {
            state.busy = false;
            state.pending = null;
            state.busyPublisher?.(false);
            state.publish();
            state.status.textContent = receipt.message;
        }
        return receipt;
    });
    state.pending = pending;
    return await pending;
}
/** AX-APP-307 */
export async function awaitProjectTemplateOperation(ui: ProjectTemplateUi): Promise<ProjectTemplateOperationReceipt | null> {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Template UI is closed or foreign");
    return state.pending === null ? null : await state.pending;
}
/** AX-APP-314 */
export function setProjectTemplateBusyPublisher(ui: ProjectTemplateUi, publisher: ProjectTemplateBusyPublisher | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui)
        || publisher !== null && typeof publisher !== "function")
        throw new TypeError("Template busy publisher is invalid");
    state.busyPublisher = publisher;
    publisher?.(state.busy);
}
/** AX-APP-285 */
export function setProjectTemplateReadinessPublisher(ui: ProjectTemplateUi, publisher: ProjectTemplateReadinessPublisher | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui)
        || publisher !== null && typeof publisher !== "function")
        throw new TypeError("Template readiness publisher is invalid");
    state.publisher = publisher;
    if (publisher !== null)
        publisher(state.report, ui.selectedTemplateId);
}
/** AX-APP-294 */
export function refreshProjectTemplateUi(ui: ProjectTemplateUi): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Template UI is closed or foreign");
    state.publish();
}
/** AX-APP-329 */
export async function requestProjectTemplatePlay(ui: ProjectTemplateUi): Promise<RuntimeDocumentPlayReceipt> {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.busy || !state.report.ready)
        throw new Error("Template Play request is unavailable");
    state.busy = true;
    state.busyPublisher?.(true);
    state.publish();
    try {
        const receipt = await state.starter(templates.find(value => value.id === ui.selectedTemplateId)!.descriptor);
        state.playReceipt = receipt;
        return receipt;
    }
    finally {
        if (!state.closed) {
            state.busy = false;
            state.busyPublisher?.(false);
            state.publish();
        }
    }
}
/** AX-APP-330 */
export function copyProjectTemplatePlayReceipt(ui: ProjectTemplateUi): RuntimeDocumentPlayReceipt | null {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Template UI is closed or foreign");
    return state.playReceipt === null ? null : Object.freeze({ ...state.playReceipt, behavior: Object.freeze({ ...state.playReceipt.behavior }) });
}
/** AX-APP-348 */
export function copyProjectTemplateCatalogue(ui: ProjectTemplateUi): readonly ProjectTemplateCatalogueItem[] {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Template UI is closed or foreign");
    return Object.freeze(templates.map(template => {
        const candidate = composeProjectTemplateCandidate(state.registry, template.descriptor);
        return Object.freeze({ id: template.id, name: template.name,
            summary: template.descriptor.summary, preview: candidate.preview });
    }));
}
/** AX-APP-349 */
export function copyProjectTemplateReadiness(ui: ProjectTemplateUi): ProjectTemplateReadinessSnapshot {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Template UI is closed or foreign");
    return Object.freeze({ templateId: ui.selectedTemplateId, ready: state.report.ready,
        missingCapabilities: Object.freeze(state.report.findings.map(finding => finding.capability)) });
}
/** AX-APP-174 */
export function destroyProjectTemplateUi(ui: ProjectTemplateUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Project template UI is foreign");
    if (state.closed)
        return;
    state.list.removeEventListener("click", state.onList);
    state.list.removeEventListener("keydown", state.onListKey);
    state.create.removeEventListener("click", state.onCreate);
    state.start.removeEventListener("click", state.play);
    state.title.removeEventListener("input", state.customize);
    state.summary.removeEventListener("input", state.customize);
    state.closed = true;
}
