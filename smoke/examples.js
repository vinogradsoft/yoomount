const frame = document.querySelector("iframe");
const report = {ok: false, checks: []};
const element = selector => frame.contentDocument.querySelector(selector);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function until(check, message) {
    for (let i = 0; i < 150; i++) {
        if (check()) return;
        await wait(25);
    }
    throw new Error(message);
}

async function open(path, selector) {
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.src = path;
    await loaded;
    await until(() => element(selector), "Missing " + selector + " on " + path);
    report.checks.push(path);
}

async function run() {
    await open("/examples/", "a.cover");
    await open("/examples/basic-editor/", '[data-ym-context-id="draft"][data-ym-state-selected]');
    element('[data-ym-context-id="notes"] [data-ym-role="tab-title"]').click();
    await until(() => element('[data-ym-context-id="notes"][data-ym-state-selected]'), "select tab");
    element('[data-ym-context-id="notes"] [data-ym-role="tab-close-trigger"]').click();
    await until(() => !element('[data-ym-context-id="notes"]'), "close tab");

    await open("/examples/embedded/", "#sea .controls button:enabled");
    const other = element("#mountains [data-ym-editor]");
    const selected = '#sea [data-ym-context-id="route"][data-ym-state-selected]';
    element('#sea [data-ym-context-id="route"] [data-ym-role="tab-title"]').click();
    await until(() => element(selected), "open a route");
    element("#sea .controls button").click();
    await until(() => !element("#sea [data-ym-editor]"), "close the notebook");
    element("#sea .controls button").click();
    await until(() => element(selected), "restore a route");
    if (!other?.isConnected || frame.contentWindow.__YM_DEBUG_BUS__) throw new Error("editor isolation");

    await open("/examples/devtools/", "#toggle:enabled");
    element("#receive").click();
    await until(() => element(".receive output").textContent.includes("сигнал 1"), "receive a signal");
    const tabs = [...frame.contentDocument.querySelectorAll('#tools [role="tab"]')];
    tabs.find(tab => tab.textContent === "Timeline").click();
    await until(() => element(".ymdt-list").textContent.includes("RECEIVE_SIGNAL"), "inspect the signal");
    element("#toggle").click();
    await until(() => !element("#tools [data-ym-editor]"), "disconnect DevTools");

    await open("/examples/layout/", '[data-ym-selected-node-id="headline"]');
    const poster = () => element("iframe").contentDocument;
    await until(() => poster().querySelector(".planet"), "poster frame");
    poster().querySelector(".planet").click();
    await until(() => element('input[data-ym-attribute-name="data-tone"]')?.value === "coral", "select planet");
    element('input[data-ym-attribute-name="data-tone"]').value = "mint";
    element('[data-ym-role="html-selection-inspector-apply"]').click();
    await until(() => poster().querySelector('.planet[data-tone="mint"]'), "update planet");

    await open("/examples/custom-plugin/", ".notes textarea");
    const field = element("textarea");
    field.value = "one two three";
    field.dispatchEvent(new Event("input"));
    await until(() => element("output").textContent.endsWith(" 3"), "count words");
    await checkLazyPlugin();
    await checkRooms();

    await open("/examples/custom-component/", 'input[type="range"]');
    const range = element("input");
    range.value = "150";
    range.dispatchEvent(new Event("input"));
    await until(() => element("output").textContent === "150", "change zoom");
    element("button").click();
    await until(() => range.value === "100", "reset zoom");

    await open("/examples/custom-theme/", '.meter[aria-valuenow="40"]');
    element("button").click();
    await until(() => element('.meter[aria-valuenow="60"]'), "advance progress");
    await checkThemeLayout();

    await open("/examples/drag-and-drop/", 'input[type="file"]');
    const files = new DataTransfer();
    files.items.add(new File(["test"], "draft.md", {type: "text/markdown"}));
    element("input").files = files.files;
    element("input").dispatchEvent(new Event("change", {bubbles: true}));
    await until(() => element('[data-ym-role="file-drop-zone-files"]').textContent.includes("draft.md"), "file selection");

    await checkSlides();
    await checkConversion();
    await checkCharts();
    for (const queue of ["local", "worker"]) await checkReplay(queue);
}

async function checkLazyPlugin() {
    await open("/examples/lazy-plugin/", "#series:enabled");
    const {Yoomount, __YM_BOOTSTRAP_DEBUG__} = frame.contentWindow;
    const bus = __YM_BOOTSTRAP_DEBUG__.runtime.getBus();
    const target = {pluginId: "RoutePlanner", instanceId: "trail"};
    const runtime = bus.getDeferredPluginRuntime();
    const resolve = () => bus.getPluginInstanceResolver().resolve(target);
    const scripts = () => frame.contentDocument.querySelectorAll('script[src$="/route.js"]').length;
    const commands = [];
    const facts = [];
    const queue = bus.getQueueTransport();
    if (!(queue instanceof Yoomount.bus.WorkerQueueTransport) ||
        !(resolve() instanceof Yoomount.bus.DeferredPluginEndpoint) || scripts() || frame.contentWindow.RoutePlanner) {
        throw new Error("expected a deferred endpoint and an unloaded route plugin");
    }
    queue.addEventListener("message", ({data}) => {
        if (data.name === "ADD_WAYPOINT") commands.push(data.meta.messageId);
        if (data.name === "WAYPOINT_ADDED") facts.push(data.meta.points.at(-1).id);
    });

    element("#series").click();
    await until(() => element("#buffer").textContent === "4" && !element("#skip").hidden, "buffer four points");
    const buffer = runtime.getBufferedMessages(target);
    if (scripts() || buffer.map(entry => entry.meta.point.id).join() !== "camp,spring,pass,peak" ||
        runtime.getByInstanceId("trail").activationTrigger !== "ADD_WAYPOINT" ||
        element("#line").getAttribute("points") || facts.length) throw new Error("the surrogate ran plugin code");

    element("#skip").click();
    await until(() => facts.length === 4, "deliver buffered commands to the loaded plugin");
    const plugin = resolve();
    const ids = buffer.map(entry => entry.meta.messageId);
    if (!plugin || plugin.isDeferredEndpoint?.() || new Set(ids).size !== 4 ||
        commands.join() !== ids.concat(ids).join() || facts.join() !== "camp,spring,pass,peak" ||
        runtime.getBufferedMessages(target).length || element("#buffer").textContent !== "0" ||
        element("#length").textContent !== "4,96 км" || element("#done").textContent !== "4") {
        throw new Error("handoff must preserve command ids, order and distance");
    }

    element('[data-point="forest"]').click();
    await until(() => facts.length === 5, "deliver a point directly after activation");
    if (resolve() !== plugin || scripts() !== 1 || commands.length !== 9 || facts[4] !== "forest" ||
        element("#forest").cells[1].textContent !== "1" || element("#camp").cells[1].textContent !== "2" ||
        bus.getDispatchErrorLog().length) throw new Error("the active plugin must receive one command per click");
}

async function checkRooms() {
    await open("/examples/rooms/", '[data-station="port"]');
    const bus = frame.contentWindow.__YM_BOOTSTRAP_DEBUG__.runtime.getBus();
    const resolver = bus.getPluginInstanceResolver();
    for (const [id, type] of [["panel", "visible"], ["port", "hidden"], ["north", "system"]]) {
        if (resolver.resolveByInstanceId(id)?.getType() !== type) throw new Error("unexpected plugin type for " + id);
    }
    const deliveries = [];
    bus.getQueueTransport().addEventListener("message", ({data}) => {
        if (data.room?.startsWith("weather.")) deliveries.push(data);
    });
    async function choose(station, room, counts, active, signal = false) {
        element('[data-station="' + station + '"]').click();
        await until(() => element("#network output").textContent === counts[2], "subscribe to " + room);
        const panels = [...element(".observers").children];
        if (panels.map(panel => panel.querySelector("output").textContent).join("") !== counts ||
            panels.filter(panel => panel.classList.contains("received")).map(panel => panel.id).join() !== active ||
            element("#room").textContent !== room) throw new Error("incorrect room filters for " + room);

        const messages = deliveries.splice(0);
        if (messages.some(message => message.room !== room)) throw new Error("unexpected cross-room delivery");
        if (signal) {
            if (messages.length !== 1 || messages[0].name !== "SIGNAL_SENT" || messages[0].family !== "event" ||
                messages[0].meta.source.instanceId !== "panel") throw new Error("the signal must bypass the station");
        } else {
            const [command, fact] = messages;
            if (messages.length !== 2 || command.name !== "TAKE_READING" || command.family !== "command" ||
                command.meta.target.instanceId !== station || fact.family !== "fact" ||
                fact.meta.source.instanceId !== station || fact.meta.causationId !== command.meta.messageId ||
                element("#path").textContent !== "panel → TAKE_READING → " + station + " → TEMPERATURE_RECORDED") {
                throw new Error("missing command to fact chain for " + station);
            }
        }
    }
    await choose("port", "weather.north.port", "111", "local,north,network");
    await choose("peak", "weather.north.peak", "122", "north,network");
    await choose("bay", "weather.south.bay", "123", "network");
    element('[value="signal"]').click();
    await choose("peak", "weather.north.peak", "134", "north,network", true);
    if (element("#local strong").textContent !== "Порт · 8 °C" ||
        element("#north strong").textContent !== "Перевал · сигнал" || bus.getDispatchErrorLog().length) {
        throw new Error("unrelated panels must keep their last reading");
    }
}

async function checkCharts() {
    await open("/examples/shared-model/", '[data-ym-role="line"] .line');
    const left = selector => element('[data-ym-role="ranges"] ' + selector);
    const right = selector => element('[data-ym-role="line"] ' + selector);
    function checkReading(value) {
        const reading = value + " °C";
        if (left("output").textContent !== reading || right("output").textContent !== reading ||
            element("#count").textContent !== "2" || element("#same").textContent !== "true") {
            throw new Error("charts must share one model and show " + reading);
        }
    }
    checkReading(24);
    const marker = () => left("svg").querySelectorAll(".evening")[2].getAttribute("d");
    const point = () => Number(right("circle.selected").getAttribute("cy"));
    const before = {marker: marker(), y: point()};
    left('[data-step="1"]').click();
    checkReading(25);
    if (marker() === before.marker || point() >= before.y) throw new Error("both plots must move up");
    right('[data-index="4"]').click();
    right('[data-step="-1"]').click();
    checkReading(18);
    if (left('[aria-pressed="true"]').dataset.index !== "4") throw new Error("missing selected day");
    element("#toggle").click();
    if (element("#count").textContent !== "1" || right("svg")) throw new Error("unsubscribe detached chart");
    left('[data-step="1"]').click();
    element("#toggle").click();
    checkReading(19);
    right('[data-step="1"]').click();
    checkReading(20);
}

async function checkThemeLayout() {
    await open("/examples/theme-layout/", "#routes li");
    const progress = element('[data-ym-role="book-progress"] [role="progressbar"]');
    const controls = element('[data-ym-role="reader-tools"] [data-ym-role="reader-fields"]');
    const [read, hue] = controls.querySelectorAll('input[type="range"]');
    const set = (input, value) => {
        input.value = value;
        input.dispatchEvent(new frame.contentWindow.Event("input", {bubbles: true}));
    };
    set(read, 77);
    set(hue, 214);
    await until(() => progress.getAttribute("aria-valuenow") === "77" &&
        frame.contentDocument.body.style.getPropertyValue("--hue") === "214", "update reading controls");

    const book = element(".preview");
    const side = element("aside");
    if (side.getBoundingClientRect().left < book.getBoundingClientRect().right) throw new Error("panel on the right");
    element("#below").click();
    if (side.getBoundingClientRect().top < book.getBoundingClientRect().bottom ||
        progress.parentElement.dataset.ymRole !== "book-progress") throw new Error("move panel with CSS");

    element("#alternate").click();
    if (progress.parentElement.dataset.ymRole !== "tools-progress" || !progress.isConnected ||
        !read.isConnected || hue.value !== "214") throw new Error("keep children on frame template change");
    set(read, 15);
    await until(() => progress.getAttribute("aria-valuenow") === "15", "keep listeners on the new layout");
    element("#alternate").click();
    if (progress.parentElement.dataset.ymRole !== "book-progress" || !progress.isConnected ||
        progress.getAttribute("aria-valuenow") !== "15") throw new Error("restore theme template");
}

function beginDrag(item, handle = item) {
    const {DataTransfer, DragEvent, MouseEvent} = frame.contentWindow;
    const dataTransfer = new DataTransfer();
    handle.dispatchEvent(new MouseEvent("mousedown", {bubbles: true}));
    function send(type, target = item, x = 0.5, y = 0.5) {
        const rect = target.getBoundingClientRect();
        return target.dispatchEvent(new DragEvent(type, {
            bubbles: true, cancelable: true, dataTransfer,
            clientX: rect.left + rect.width * x, clientY: rect.top + rect.height * y
        }));
    }
    return send("dragstart") ? send : null;
}

async function checkSlides() {
    await open("/examples/custom-dnd/", "#moon .picture");
    const track = element('[data-dnd-dropzone="items"]');
    const start = id => {
        const slide = element("#" + id);
        return beginDrag(slide, slide.querySelector(".picture"));
    };
    if (start("cover")) throw new Error("cover should be pinned");
    const drag = start("moon");
    await until(() => element(".slide-preview"), "show original position");
    const ghost = element(".slide-preview");
    drag("dragover", element("#cover"), 0.1);
    if (track.dataset.ymDndState !== "rejected") throw new Error("missing rejection feedback");
    drag("dragover", element("#mars"), 0.95);
    if (track.dataset.ymDndState || track.dataset.preview !== "2" || ghost !== element(".slide-preview") ||
        element("#order").textContent !== "Обложка → Луна → Марс → Сатурн") {
        throw new Error("preview changed the model or retained the rejection");
    }
    drag("drop", track, 0.65);
    drag("dragend");
    const moved = "Обложка → Марс → Луна → Сатурн";
    if (element("#order").textContent !== moved) throw new Error("commit new slide order");
    const cancel = start("saturn");
    await until(() => element(".slide-preview"), "show next drag");
    cancel("dragover", element("#mars"), 0.1);
    cancel("dragend");
    if (element(".slide-preview, [data-preview], [data-ym-dnd-current-draggable], [data-ym-dnd-state]") ||
        element("#order").textContent !== moved || track.lastElementChild.id !== "saturn") {
        throw new Error("cancel must restore the slide and clear feedback");
    }
    element('#moon button[data-shift="-1"]').click();
    if (track.children[1].id !== "moon") throw new Error("move with the slide button");
}

async function checkConversion() {
    await open("/examples/dnd-conversion/", ".film");
    const films = element(".films");
    const shows = element(".shows");
    const coast = films.firstElementChild;
    const orbit = coast.nextElementSibling;
    async function start(item) {
        const drag = beginDrag(item);
        await until(() => element(".film.preview"), "preview a film");
        return drag;
    }

    const sort = await start(coast);
    sort("dragover", orbit, 0.5, 0.95);
    sort("drop", films, 0.5, 0.37);
    sort("dragend");
    if (films.children[1] !== coast) throw new Error("sort the same FilmCard");

    const move = await start(coast);
    move("dragover", shows);
    if (element(".shows .preview")?.dataset.start !== "18:00" || element(".show")) {
        throw new Error("empty schedule should only preview the first screening");
    }
    move("drop", shows);
    move("dragend");
    const first = element(".show");
    if (!first || coast.isConnected || films.childElementCount !== 3 || first.id === coast.id ||
        first.querySelector("strong").textContent !== "Тихий берег" ||
        first.querySelector(".length").textContent !== "24 мин" || first.querySelector(".credits, .poster")) {
        throw new Error("replace a FilmCard with a new Screening");
    }

    const cancel = await start(orbit);
    cancel("dragover", first, 0.5, 0.1);
    if (first.querySelector("time").textContent !== "18:16") throw new Error("preview the later start");
    cancel("dragend");
    if (element(".preview") || first.querySelector("time").textContent !== "18:00" ||
        films.firstElementChild !== orbit || shows.childElementCount !== 1) throw new Error("cancel conversion");

    element("#keep").click();
    const copy = await start(orbit);
    copy("dragover", first, 0.5, 0.1);
    copy("drop", shows, 0.5, 0.1);
    copy("dragend");
    if (films.firstElementChild !== orbit || shows.children[1] !== first ||
        element(".show strong").textContent !== "Перигей") throw new Error("keep the original film");
    orbit.querySelector(".add").click();
    element(".discuss").click();
    if (first.querySelector("time").textContent !== "18:26" || shows.childElementCount !== 3 ||
        !element('.show:last-child .discuss[aria-pressed="false"]')) throw new Error("independent screenings");
    element("#models").click();
    const data = element(".show pre");
    const model = JSON.parse(data.textContent);
    if (!data.offsetHeight || !model.discussion || model.title !== "Перигей" || model.minutes !== 16 ||
        "director" in model || !JSON.parse(orbit.querySelector("pre").textContent).director) {
        throw new Error("inspect the projection of the film model");
    }
}

async function checkReplay(queue) {
    await open("/examples/replay/?queue=" + queue, "#record:enabled");
    const {Yoomount, __YM_BOOTSTRAP_DEBUG__} = frame.contentWindow;
    const bus = __YM_BOOTSTRAP_DEBUG__.runtime.getBus();
    const transport = queue === "worker" ? Yoomount.bus.WorkerQueueTransport : Yoomount.bus.LocalAsyncQueueTransport;
    if (!(bus.getQueueTransport() instanceof transport)) throw new Error("unexpected queue for " + queue);
    const clickTab = id => element(`[data-ym-context-id="${id}"] [data-ym-role="tab-title"]`).click();
    const active = id => element(`[data-ym-context-id="${id}"][data-ym-state-selected]`);
    element("#record").click();
    for (const id of ["notes", "sources", "draft"]) {
        clickTab(id);
        await until(() => active(id), "select " + id);
    }
    await until(() => element("#fact").textContent.includes("Черновик"), "receive tab change");
    element("#record").click();
    await until(() => element("#steps li:nth-child(3)") && element("#play:enabled"), "record three steps");
    clickTab("sources");
    await until(() => active("sources"), "change tab outside the recording");
    element("#play").click();
    await until(() => element("#play:enabled") && active("draft") &&
        element("#steps li:last-child[aria-current]") && !element("#steps li:nth-child(4)"),
        "replay all three steps in order with " + queue);
    if (bus.getDispatchErrorLog().length) throw new Error("failed delivery with " + queue);
    element("#record").click();
    element("#record").click();
    if (element("#steps li") || element("#play:enabled")) throw new Error("empty recording retained old commands");
}

async function checkIde() {
    await open("/playground/", ".monaco-editor");
    const doc = frame.contentDocument;
    const bus = frame.contentWindow.__YM_BOOTSTRAP_DEBUG__.runtime.getBus();
    const workspace = bus.getPluginInstanceResolver().resolveByInstanceId("workspace").getComponent();
    function editor(group) {
        const shell = group.getContextComponent(group.getActiveContextId());
        return shell?.getChildInRole("editor")?.pluginContainer?.getPlugin()?.editor;
    }
    const original = workspace.getChildComponents()[0];
    await until(() => editor(original), "mount draft");
    editor(original).setValue("First line");
    const menus = '[data-ym-tab-context-menu-command="split-view-right"]';
    const draft = element('[data-ym-context-id="draft"]');
    draft.dispatchEvent(new frame.contentWindow.MouseEvent("contextmenu", {
        bubbles: true, cancelable: true, clientX: 20, clientY: 20
    }));
    await until(() => element(menus), "open tab context menu");
    element(menus).click();
    await until(() => doc.querySelectorAll(".monaco-editor").length >= 2 &&
        doc.querySelectorAll('[data-ym-role="tabs-list"]').length === 2, "split document");
    report.checks.push("split-view-right");

    const [left, right] = workspace.getChildComponents();
    await until(() => editor(left) && editor(right), "mount both views");
    const model = editor(left).getModel();
    if (editor(right).getModel() !== model) throw new Error("split views use different models");
    if (doc.querySelectorAll('script[src="/dist/dev-monaco-plugin.js"]').length !== 1) {
        throw new Error("expected a single Monaco bundle");
    }
    if (editor(right).getValue() !== "First line") throw new Error("lost edits on split");
    editor(right).setValue(editor(right).getValue() + " (edited)");
    await until(() => editor(left).getValue() === "First line (edited)", "share document changes");
    right.closeContext(right.getActiveContextId());
    await until(() => !model.isDisposed() && editor(left).getValue() === "First line (edited)" &&
        doc.querySelectorAll('[data-ym-role="tabs-list"]').length === 1, "close just one view");
    report.checks.push("shared-model", "close-second-view");
}

try {
    if (new URLSearchParams(location.search).has("ide")) await checkIde();
    else await run();
    report.ok = true;
} catch (error) {
    report.error = String(error);
}
document.body.dataset.smokeStatus = report.ok ? "ok" : "failed";
document.querySelector("#smoke-report").textContent = JSON.stringify(report);
