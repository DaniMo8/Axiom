import { advanceSummitRush, createSummitRushState, formatSummitTime, sampleSummitTerrain, type SummitRushState, } from "../gameplay/summit-rush.ts";
export type SummitRushUi = Readonly<{
    close(): void;
    snapshot(): SummitRushState;
}>;
const accepted = new Set([
    "ArrowLeft", "ArrowRight", "KeyA", "KeyD", "KeyW", "KeyS", "KeyQ", "KeyE",
    "Space", "KeyR", "Escape",
]);
function makeButton(documentValue: Document, label: string): HTMLButtonElement {
    const button = documentValue.createElement("button");
    button.type = "button";
    button.textContent = label;
    return button;
}
/** HUD/input owner only. The Axiom SceneEngine exclusively renders the 3D world. */
/** AX-APP-471 */
export function initializeSummitRushUi(documentValue: Document, publishWorld: (state: SummitRushState) => void): SummitRushUi {
    const overlay = documentValue.createElement("section");
    overlay.className = "summit-rush";
    overlay.setAttribute("aria-label", "Summit Rush snowboarding game");
    const hud = documentValue.createElement("div");
    hud.className = "summit-rush-hud";
    const stats = documentValue.createElement("output");
    stats.setAttribute("aria-live", "polite");
    const help = documentValue.createElement("p");
    help.textContent = "A / D CARVE · S BRAKE · SPACE JUMP · R RESTART";
    const powder = documentValue.createElement("div");
    powder.className = "summit-rush-powder";
    for (let index = 0; index < 48; index++)
        powder.append(documentValue.createElement("i"));
    const exit = makeButton(documentValue, "Exit to Axiom");
    exit.className = "summit-rush-exit";
    hud.append(stats, help, exit, powder);
    const qaValue = new URLSearchParams(documentValue.defaultView?.location.search).get("qa") ?? "";
    const qaEnabled = /^summit/i.test(qaValue);
    const qaPanel = documentValue.createElement("aside");
    qaPanel.className = "summit-rush-qa";
    qaPanel.hidden = !qaEnabled;
    const qaLeft = makeButton(documentValue, "Preview Left Carve");
    const qaNeutral = makeButton(documentValue, "Neutral");
    const qaRight = makeButton(documentValue, "Preview Right Carve");
    const qaStatus = documentValue.createElement("output");
    qaPanel.append(qaLeft, qaNeutral, qaRight, qaStatus);
    hud.append(qaPanel);
    const message = documentValue.createElement("div");
    message.className = "summit-rush-message";
    const logo = documentValue.createElement("div");
    logo.className = "summit-rush-logo";
    logo.innerHTML = "<b>SUMMIT</b><strong>RUSH</strong><small>POWDER CIRCUIT</small>";
    const start = makeButton(documentValue, "DROP IN");
    start.className = "summit-rush-start";
    message.append(logo, start);
    overlay.append(hud, message);
    documentValue.body.append(overlay);
    let state = createSummitRushState();
    let frame = 0, previous = performance.now(), closed = false, jumpLatch = false, running = false;
    let qaSteer: -1 | 0 | 1 | null = null, qaBrake = false, qaStartX = 0, qaStartSpeed = 0;
    let qaFrozen = false, qaPinnedStatus = "";
    const keys = new Set<string>();
    const down = (event: KeyboardEvent) => {
        if (!accepted.has(event.code))
            return;
        event.preventDefault();
        if (event.code !== "Escape")
            running = true;
        if (event.code === "Escape")
            owner.close();
        else
            keys.add(event.code);
    };
    const up = (event: KeyboardEvent) => {
        keys.delete(event.code);
        if (event.code === "Space")
            jumpLatch = false;
    };
    const begin = () => {
        message.hidden = true;
        running = true;
    };
    const loop = (now: number) => {
        if (closed)
            return;
        const elapsed = documentValue.hidden && qaSteer === null ? 0
            : Math.min(1, Math.max(.001, (now - previous) / 1000));
        previous = now;
        if (message.hidden && running && !qaFrozen) {
            const keyboardSteer = Number(keys.has("ArrowRight") || keys.has("KeyD"))
                - Number(keys.has("ArrowLeft") || keys.has("KeyA"));
            const steer = qaSteer ?? keyboardSteer;
            const trick = keys.has("Space"), jump = trick && state.grounded && !jumpLatch;
            if (jump)
                jumpLatch = true;
            const restart = keys.has("KeyR"), steps = Math.max(1, Math.ceil(elapsed / .05));
            for (let step = 0; step < steps; step++) {
                state = advanceSummitRush(state, Object.freeze({
                    steer, tuck: keys.has("KeyW"), brake: qaBrake || keys.has("KeyS"),
                    jump: jump && step === 0, trick,
                    grab: keys.has("KeyQ") ? -1 : keys.has("KeyE") ? 1 : 0,
                    restart: restart && step === 0,
                }), elapsed / steps);
            }
            if (restart) {
                keys.delete("KeyR");
                jumpLatch = false;
            }
        }
        publishWorld(state);
        powder.dataset["carve"] = state.carve < -.1 ? "left"
            : state.carve > .1 ? "right" : "center";
        powder.style.setProperty("--drift", `${state.carve * -65}px`);
        powder.style.setProperty("--speed", String(Math.min(1, state.speed / 30)));
        qaStatus.textContent = qaFrozen ? qaPinnedStatus
            : `carve ${state.carve.toFixed(3)} · edge ${state.edgeAngle.toFixed(3)} rad · `
                + `COM ${state.comShift.toFixed(3)} m · path Δ ${(state.x - qaStartX).toFixed(2)} m · `
                + `brake ${state.brakeAmount.toFixed(3)} · yaw ${state.brakeYaw.toFixed(3)} · `
                + `speed ${qaStartSpeed.toFixed(2)}→${state.speed.toFixed(2)} Δ${(state.speed - qaStartSpeed).toFixed(2)}`;
        const progress = Math.min(100, state.z / 9);
        stats.innerHTML = `<b>${Math.round(state.speed * 3.6)}<small>KM/H</small></b>`
            + `<b>${String(state.score).padStart(6, "0")}<small>SCORE</small></b>`
            + `<b>×${state.multiplier}<small>COMBO ${state.combo}</small></b>`
            + `<b>${formatSummitTime(state.elapsed)}<small>TIME</small></b>`
            + `<em>${state.lastTrick}</em><span style="--progress:${progress}%"></span>`;
        if (state.phase === "finished") {
            message.hidden = false;
            logo.innerHTML = `<b>FINISH</b><strong>${formatSummitTime(state.elapsed)}</strong>`
                + `<small>${state.score} POINTS</small>`;
            start.textContent = "RACE AGAIN";
        }
        frame = requestAnimationFrame(loop);
    };
    documentValue.body.classList.add("summit-rush-active");
    const owner: SummitRushUi = Object.freeze({
        close: () => {
            if (closed)
                return;
            closed = true;
            cancelAnimationFrame(frame);
            removeEventListener("keydown", down);
            removeEventListener("keyup", up);
            documentValue.body.classList.remove("summit-rush-active");
            documentValue.querySelector<HTMLElement>("#axiom-hub")!.hidden = false;
            overlay.remove();
        },
        snapshot: () => state,
    });
    addEventListener("keydown", down, { passive: false });
    addEventListener("keyup", up);
    exit.addEventListener("click", owner.close);
    const preview = (steer: -1 | 0 | 1) => {
        qaFrozen = false;
        qaPinnedStatus = "";
        qaSteer = steer;
        qaBrake = false;
        qaStartX = state.x;
        qaStartSpeed = state.speed;
        message.hidden = true;
        running = true;
        for (let step = 0; step < 120; step++) {
            state = advanceSummitRush(state, Object.freeze({
                steer, tuck: false, brake: false, jump: false, trick: false, restart: false,
            }), 1 / 60);
        }
        publishWorld(state);
        qaStatus.textContent = `carve ${state.carve.toFixed(3)} · edge ${state.edgeAngle.toFixed(3)} rad · `
            + `COM ${state.comShift.toFixed(3)} m · path Δ ${(state.x - qaStartX).toFixed(2)} m`;
    };
    const previewBrake = () => {
        qaFrozen = false;
        qaPinnedStatus = "";
        qaSteer = 0;
        qaBrake = false;
        message.hidden = true;
        running = true;
        for (let step = 0; step < 120; step++)
            state = advanceSummitRush(state, Object.freeze({
                steer: 0, tuck: false, brake: false, jump: false, trick: false, restart: false,
            }), 1 / 60);
        qaStartSpeed = state.speed;
        qaStartX = state.x;
        qaBrake = true;
        for (let step = 0; step < 120; step++)
            state = advanceSummitRush(state, Object.freeze({
                steer: 0, tuck: false, brake: true, jump: false, trick: false, restart: false,
            }), 1 / 60);
        publishWorld(state);
        qaStatus.textContent = `brake ${state.brakeAmount.toFixed(3)} · yaw ${state.brakeYaw.toFixed(3)} rad · `
            + `speed ${qaStartSpeed.toFixed(2)}→${state.speed.toFixed(2)} m/s · `
            + `Δ ${(state.speed - qaStartSpeed).toFixed(2)} m/s`;
    };
    const previewBrakeRecovery = () => {
        qaSteer = 0;
        qaBrake = false;
        message.hidden = true;
        running = true;
        const step = (brake: boolean) => advanceSummitRush(state, Object.freeze({
            steer: 0, tuck: false, brake, jump: false, trick: false, restart: false,
        }), 1 / 60);
        for (let tick = 0; tick < 120; tick++)
            state = step(false);
        const startSpeed = state.speed;
        qaBrake = true;
        for (let tick = 0; tick < 120; tick++)
            state = step(true);
        const minimumSpeed = state.speed;
        qaBrake = false;
        for (let tick = 0; tick < 120; tick++)
            state = step(false);
        publishWorld(state);
        qaFrozen = true;
        qaPinnedStatus = `released brake ${state.brakeAmount.toFixed(3)} · yaw ${state.brakeYaw.toFixed(3)} · `
            + `speed start ${startSpeed.toFixed(2)} · min ${minimumSpeed.toFixed(2)} · `
            + `recovered ${state.speed.toFixed(2)} m/s`;
        qaStatus.textContent = qaPinnedStatus;
    };
    const previewJump = (target: "anticipation" | "takeoff" | "apex" | "landing" | "recovered" | "failed") => {
        state = createSummitRushState();
        qaSteer = 0;
        qaBrake = false;
        message.hidden = true;
        running = true;
        const failed = target === "failed";
        let touchedDown = false;
        for (let tick = 0; tick < 600; tick++) {
            const steer = failed ? 1 : 0;
            state = advanceSummitRush(state, Object.freeze({
                steer, tuck: false, brake: false, jump: tick === 0, trick: false, restart: false,
            }), 1 / 60);
            if (target === "anticipation" && state.jumpPhase === "anticipation")
                break;
            if (target === "takeoff" && state.jumpPhase === "takeoff")
                break;
            if (target === "apex" && state.jumpPhase === "air" && state.verticalSpeed <= 0)
                break;
            if (target === "landing" && state.jumpPhase === "landing")
                break;
            if (target === "failed" && state.jumpPhase === "failed")
                break;
            if (state.jumpPhase === "landing")
                touchedDown = true;
            if (target === "recovered" && touchedDown && state.jumpPhase === "neutral")
                break;
        }
        publishWorld(state);
        qaFrozen = true;
        const boardGap = state.height - 1.05 - sampleSummitTerrain(state.x, state.z);
        qaPinnedStatus = `jump ${state.jumpPhase} · grounded ${state.grounded} · `
            + `vertical ${state.verticalSpeed.toFixed(3)} m/s · rotation ${state.trickRotation.toFixed(1)}° · `
            + `gap ${boardGap.toFixed(3)} m · compression ${state.landingCompression.toFixed(3)} · `
            + `result ${target === "recovered" ? "recovered" : state.jumpPhase === "landing" ? "success"
                : state.jumpPhase === "failed" ? "failure" : "pending"}`;
        qaStatus.textContent = qaPinnedStatus;
    };
    qaLeft.addEventListener("click", () => preview(-1));
    qaNeutral.addEventListener("click", () => { qaBrake = false; preview(0); });
    qaRight.addEventListener("click", () => preview(1));
    start.addEventListener("click", () => {
        if (state.phase === "finished")
            state = createSummitRushState();
        begin();
    });
    if (qaValue === "summit-left")
        preview(-1);
    else if (qaValue === "summit-right")
        preview(1);
    else if (qaValue === "summit-neutral")
        preview(0);
    else if (qaValue === "summit-brake")
        previewBrake();
    else if (qaValue === "summit-brake-recover")
        previewBrakeRecovery();
    else if (qaValue === "summit-jump-takeoff")
        previewJump("takeoff");
    else if (qaValue === "summit-jump-anticipation")
        previewJump("anticipation");
    else if (qaValue === "summit-jump-apex")
        previewJump("apex");
    else if (qaValue === "summit-jump-landing")
        previewJump("landing");
    else if (qaValue === "summit-jump-recovered")
        previewJump("recovered");
    else if (qaValue === "summit-jump-failed")
        previewJump("failed");
    frame = requestAnimationFrame(loop);
    return owner;
}
