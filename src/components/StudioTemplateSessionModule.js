import StudioTemplatePlanningPlugin, {STUDIO_TEMPLATE_PLANNING_GOALS} from "./StudioTemplatePlanningPlugin";
import StudioTemplateSessionRuntime from "./StudioTemplateSessionRuntime";

export const STUDIO_TEMPLATE_MODULE_TYPE = "studio-template";

export const STUDIO_TEMPLATE_COMMANDS = Object.freeze({
    DESCRIBE_TEMPLATE: "studio-template:describe-template",
    SET_COMPILE_OPTIONS: "studio-template:set-compile-options",
    SET_PREVIEW_DATA: "studio-template:set-preview-data",
    SET_ANNOTATIONS_JSON: "studio-template:set-annotations-json",
    SET_CANVAS_MODE: "studio-template:set-canvas-mode"
});

export const STUDIO_TEMPLATE_TASKS = Object.freeze({
    COMPILE_PREVIEW: "studio-template:compile-preview"
});

function normalizeNullableString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function normalizeObject(value) {
    return value != null && typeof value === "object" ? cloneValue(value) : {};
}

export default class StudioTemplateSessionModule {

    constructor({tabbedPane = null, planningPlugin = null, documentType = STUDIO_TEMPLATE_MODULE_TYPE, apiFactory = null} = {}) {
        this.tabbedPane = null;
        this.documentType = normalizeNullableString(documentType) || STUDIO_TEMPLATE_MODULE_TYPE;
        this.planningPlugin = planningPlugin || new StudioTemplatePlanningPlugin({
            tabbedPane: tabbedPane
        });
        this.apiFactory = typeof apiFactory === "function" ? apiFactory : null;
        this.contributionKeys = [];
        this.attachedSessionIds = new Set();
        this.sessionRuntimes = new Map();
        this.setTabbedPane(tabbedPane);
    }

    setTabbedPane(tabbedPane) {
        this.tabbedPane = tabbedPane;
        if (this.planningPlugin != null && typeof this.planningPlugin.setTabbedPane === "function") {
            this.planningPlugin.setTabbedPane(tabbedPane);
        }
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    getDocumentType() {
        return this.documentType;
    }

    getPlanningPlugin() {
        return this.planningPlugin;
    }

    getSessionRuntime(sessionId) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        return normalizedSessionId != null ? this.sessionRuntimes.get(normalizedSessionId) || null : null;
    }

    getSessionRuntimeByContextId(contextId) {
        let sessionManager = this.getSessionManager();
        let sessionId = sessionManager != null && typeof sessionManager.getSessionIdByContextId === "function"
            ? sessionManager.getSessionIdByContextId(contextId)
            : null;
        return sessionId != null ? this.getSessionRuntime(sessionId) : null;
    }

    syncSessionRuntime(sessionId) {
        let runtime = this.getSessionRuntime(sessionId);
        let sessionManager = this.getSessionManager();
        let session = sessionManager != null && typeof sessionManager.getSession === "function"
            ? sessionManager.getSession(sessionId)
            : null;
        if (runtime == null || session == null) {
            return null;
        }
        return runtime.syncFromSession(session);
    }

    install({tabbedPane = null, documentType = null} = {}) {
        let host = tabbedPane || this.getTabbedPane();
        let resolvedDocumentType = normalizeNullableString(documentType) || this.getDocumentType();
        if (host == null || resolvedDocumentType == null) {
            return false;
        }

        this.setTabbedPane(host);
        host.registerDocumentTypeTarget(resolvedDocumentType, "planning", this);
        this.registerContributions(host, resolvedDocumentType);
        return true;
    }

    uninstall({tabbedPane = null, documentType = null} = {}) {
        let host = tabbedPane || this.getTabbedPane();
        let resolvedDocumentType = normalizeNullableString(documentType) || this.getDocumentType();
        if (host == null || resolvedDocumentType == null) {
            return false;
        }

        host.unregisterDocumentTypeTarget(resolvedDocumentType, "planning");
        this.unregisterContributions(host);
        this.disposeAllSessionRuntimes();
        this.attachedSessionIds = new Set();
        return true;
    }

    attachSession({session = null, commandRuntime = null, eventLogRuntime = null, taskRuntime = null, tabbedPane = null} = {}) {
        let sessionId = session != null && typeof session.getSessionId === "function"
            ? normalizeNullableString(session.getSessionId())
            : null;
        if (sessionId == null || this.attachedSessionIds.has(sessionId)) {
            return false;
        }

        let runtime = this.ensureSessionRuntime(session, eventLogRuntime);
        this.registerCommands(commandRuntime);
        this.registerTasks(taskRuntime);
        let host = tabbedPane || this.getTabbedPane();
        if (host != null && typeof host.registerDocumentSessionTarget === "function") {
            host.registerDocumentSessionTarget(sessionId, "undo", runtime);
        }
        this.attachedSessionIds.add(sessionId);
        return true;
    }

    detachSession({sessionId = null, tabbedPane = null} = {}) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        if (normalizedSessionId == null) {
            return false;
        }
        let host = tabbedPane || this.getTabbedPane();
        if (host != null && typeof host.registerDocumentSessionTarget === "function") {
            host.registerDocumentSessionTarget(normalizedSessionId, "undo", host.getEditorUndoRuntime(normalizedSessionId));
        }
        this.disposeSessionRuntime(normalizedSessionId);
        return this.attachedSessionIds.delete(normalizedSessionId);
    }

    dispatch(actionName, payload, route) {
        let normalizedActionName = normalizeNullableString(actionName);
        if (normalizedActionName === "buildRequest") {
            return this.planningPlugin.buildRequest(this.resolvePlanningInput(payload, route));
        }
        if (normalizedActionName === "validatePlan") {
            return this.planningPlugin.validatePlan(this.resolvePlanInput(payload, route));
        }
        if (normalizedActionName === "executePlan") {
            return this.planningPlugin.executePlan(this.resolvePlanInput(payload, route));
        }
        if (normalizedActionName === "runLocal") {
            return this.planningPlugin.runLocalPlanning(this.resolvePlanningInput(payload, route));
        }
        if (normalizedActionName === "runRemote") {
            return this.planningPlugin.runRemotePlanning(this.resolvePlanningInput(payload, route));
        }
        return null;
    }

    registerContributions(tabbedPane, documentType) {
        if (this.contributionKeys.length > 0) {
            return;
        }

        let descriptors = [
            {
                id: "studio-template.panel.compile-options",
                category: "panel",
                label: "Compile Options (JSON)",
                targetSlots: ["left"],
                order: 10,
                meta: {
                    documentType: documentType
                }
            },
            {
                id: "studio-template.panel.preview-data",
                category: "panel",
                label: "Preview Data (JSON)",
                targetSlots: ["left"],
                order: 20,
                meta: {
                    documentType: documentType
                }
            },
            {
                id: "studio-template.panel.inspector",
                category: "panel",
                label: "Inspector",
                targetSlots: ["right"],
                order: 30,
                meta: {
                    documentType: documentType
                }
            },
            {
                id: "studio-template.panel.annotations-json",
                category: "panel",
                label: "Annotations JSON",
                targetSlots: ["right"],
                order: 40,
                meta: {
                    documentType: documentType
                }
            },
            {
                id: "studio-template.tool.switch-canvas",
                category: "tool",
                label: "Switch to Canvas",
                order: 10,
                meta: {
                    action: "switch-canvas",
                    execute: {
                        channel: "planning",
                        actionName: "runLocal",
                        payload: {
                            goal: {
                                type: STUDIO_TEMPLATE_PLANNING_GOALS.SWITCH_TO_CANVAS,
                                text: "Switch the active Studio template to canvas"
                            }
                        }
                    }
                }
            },
            {
                id: "studio-template.tool.switch-source",
                category: "tool",
                label: "Switch to Source",
                order: 20,
                meta: {
                    action: "switch-source",
                    execute: {
                        channel: "planning",
                        actionName: "runLocal",
                        payload: {
                            goal: {
                                type: STUDIO_TEMPLATE_PLANNING_GOALS.SWITCH_TO_SOURCE,
                                text: "Switch the active Studio template to source"
                            }
                        }
                    }
                }
            },
            {
                id: "studio-template.tool.compile-preview",
                category: "tool",
                label: "Compile Preview",
                order: 30,
                meta: {
                    action: "compile-preview",
                    execute: {
                        channel: "task",
                        actionName: "run",
                        payload: {
                            taskType: STUDIO_TEMPLATE_TASKS.COMPILE_PREVIEW,
                            input: {
                                mode: "preview"
                            }
                        }
                    }
                }
            },
            {
                id: "studio-template.menu.switch-canvas",
                category: "menu",
                label: "Switch to Canvas",
                order: 10,
                meta: {
                    path: "View/Switch to Canvas",
                    execute: {
                        channel: "planning",
                        actionName: "runLocal",
                        payload: {
                            goal: {
                                type: STUDIO_TEMPLATE_PLANNING_GOALS.SWITCH_TO_CANVAS,
                                text: "Switch the active Studio template to canvas"
                            }
                        }
                    }
                }
            },
            {
                id: "studio-template.menu.switch-source",
                category: "menu",
                label: "Switch to Source",
                order: 20,
                meta: {
                    path: "View/Switch to Source",
                    execute: {
                        channel: "planning",
                        actionName: "runLocal",
                        payload: {
                            goal: {
                                type: STUDIO_TEMPLATE_PLANNING_GOALS.SWITCH_TO_SOURCE,
                                text: "Switch the active Studio template to source"
                            }
                        }
                    }
                }
            },
            {
                id: "studio-template.menu.compile-preview",
                category: "menu",
                label: "Compile Preview",
                order: 30,
                meta: {
                    path: "Run/Compile Preview",
                    execute: {
                        channel: "task",
                        actionName: "run",
                        payload: {
                            taskType: STUDIO_TEMPLATE_TASKS.COMPILE_PREVIEW,
                            input: {
                                mode: "preview"
                            }
                        }
                    }
                }
            }
        ];

        for (let i = 0; i < descriptors.length; i++) {
            let key = tabbedPane.registerDocumentTypeContribution(documentType, descriptors[i]);
            if (key != null) {
                this.contributionKeys.push(key);
            }
        }
    }

    unregisterContributions(tabbedPane) {
        for (let i = 0; i < this.contributionKeys.length; i++) {
            tabbedPane.unregisterContribution(this.contributionKeys[i]);
        }
        this.contributionKeys = [];
    }

    registerCommands(commandRuntime) {
        if (commandRuntime == null) {
            return;
        }

        if (!commandRuntime.hasCommand(STUDIO_TEMPLATE_COMMANDS.DESCRIBE_TEMPLATE)) {
            commandRuntime.registerCommand(STUDIO_TEMPLATE_COMMANDS.DESCRIBE_TEMPLATE, ({route}) => {
                return this.describeRoute(route);
            });
        }

        if (!commandRuntime.hasCommand(STUDIO_TEMPLATE_COMMANDS.SET_COMPILE_OPTIONS)) {
            commandRuntime.registerCommand(STUDIO_TEMPLATE_COMMANDS.SET_COMPILE_OPTIONS, ({command, route}) => {
                let compileOptions = normalizeObject(command != null && command.payload != null ? command.payload.compileOptions : null);
                return this.updateSessionRuntime(route, (runtime) => runtime.setCompileOptions(compileOptions));
            });
        }

        if (!commandRuntime.hasCommand(STUDIO_TEMPLATE_COMMANDS.SET_PREVIEW_DATA)) {
            commandRuntime.registerCommand(STUDIO_TEMPLATE_COMMANDS.SET_PREVIEW_DATA, ({command, route}) => {
                let previewData = normalizeObject(command != null && command.payload != null ? command.payload.previewData : null);
                return this.updateSessionRuntime(route, (runtime) => runtime.setPreviewData(previewData));
            });
        }

        if (!commandRuntime.hasCommand(STUDIO_TEMPLATE_COMMANDS.SET_ANNOTATIONS_JSON)) {
            commandRuntime.registerCommand(STUDIO_TEMPLATE_COMMANDS.SET_ANNOTATIONS_JSON, ({command, route}) => {
                let annotationsJson = normalizeObject(command != null && command.payload != null ? command.payload.annotationsJson : null);
                return this.updateSessionRuntime(route, (runtime) => runtime.setAnnotationsJson(annotationsJson));
            });
        }

        if (!commandRuntime.hasCommand(STUDIO_TEMPLATE_COMMANDS.SET_CANVAS_MODE)) {
            commandRuntime.registerCommand(STUDIO_TEMPLATE_COMMANDS.SET_CANVAS_MODE, ({command, route}) => {
                let canvasMode = normalizeNullableString(command != null && command.payload != null ? command.payload.canvasMode : null) || "preview";
                return this.updateSessionRuntime(route, (runtime) => runtime.setCanvasMode(canvasMode));
            });
        }
    }

    registerTasks(taskRuntime) {
        if (taskRuntime == null || taskRuntime.hasHandler(STUDIO_TEMPLATE_TASKS.COMPILE_PREVIEW)) {
            return;
        }

        taskRuntime.registerHandler(STUDIO_TEMPLATE_TASKS.COMPILE_PREVIEW, ({task, route, controller}) => {
            controller.progress(20, {
                step: "collect"
            });

            let runtime = this.resolveRuntimeByRoute(route);
            if (runtime == null) {
                throw new Error("Studio template runtime is not available");
            }

            return Promise.resolve().then(() => runtime.compilePreview(task != null ? task.input : null)).then((result) => {
                controller.progress(80, {
                    step: "compile"
                });
                return Object.assign({}, result, {
                    input: cloneValue(task != null ? task.input : null)
                });
            });
        });
    }

    resolvePlanningInput(payload, route) {
        let input = payload != null && typeof payload === "object"
            ? Object.assign({}, payload)
            : {};

        if (normalizeNullableString(input.contextId) == null && route != null && typeof route === "object") {
            input.contextId = normalizeNullableString(route.activeContextId);
        }

        return input;
    }

    resolvePlanInput(payload, route) {
        let input = payload != null && typeof payload === "object"
            ? Object.assign({}, payload)
            : {};

        if (normalizeNullableString(input.contextId) == null && route != null && typeof route === "object") {
            input.contextId = normalizeNullableString(route.activeContextId);
        }

        return input;
    }

    updateSessionRuntime(route, callback) {
        let runtime = this.resolveRuntimeByRoute(route);
        if (runtime == null || typeof callback !== "function") {
            return null;
        }
        return callback(runtime);
    }

    describeRoute(route) {
        let runtime = this.resolveRuntimeByRoute(route);
        if (runtime != null && typeof runtime.describe === "function") {
            let description = runtime.describe();
            return Object.assign({}, description, {
                documentType: route != null && typeof route === "object" ? normalizeNullableString(route.documentType) : this.getDocumentType(),
                activeContextId: route != null && typeof route === "object" ? normalizeNullableString(route.activeContextId) : null,
                activeViewId: route != null && typeof route === "object" ? normalizeNullableString(route.activeViewId) : null,
                lifecycleState: "editing",
                dirty: false,
                contextIds: this.resolveContextIds(route)
            });
        }

        let sessionManager = this.getSessionManager();
        let sessionId = route != null && typeof route === "object"
            ? normalizeNullableString(route.sessionId)
            : null;
        let session = sessionManager != null && sessionId != null
            ? sessionManager.getSession(sessionId)
            : null;
        let meta = session != null && typeof session.getMeta === "function" && session.getMeta() != null
            ? session.getMeta()
            : {};

        return {
            sessionId: sessionId,
            documentType: route != null && typeof route === "object" ? normalizeNullableString(route.documentType) : null,
            resourceRef: session != null && typeof session.getResourceRef === "function" ? session.getResourceRef() : null,
            title: session != null && typeof session.getTitle === "function" ? session.getTitle() : "",
            lifecycleState: session != null && typeof session.getLifecycleState === "function" ? session.getLifecycleState() : null,
            dirty: session != null && typeof session.isDirty === "function" ? session.isDirty() : false,
            activeContextId: route != null && typeof route === "object" ? normalizeNullableString(route.activeContextId) : null,
            activeViewId: route != null && typeof route === "object" ? normalizeNullableString(route.activeViewId) : null,
            canvasMode: normalizeNullableString(meta.canvasMode) || "preview",
            compileOptions: normalizeObject(meta.compileOptions),
            previewData: normalizeObject(meta.previewData),
            annotationsJson: normalizeObject(meta.annotationsJson),
            contextIds: session != null && typeof session.getContextIds === "function" ? session.getContextIds() : []
        };
    }

    getSessionManager() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getDocumentSessionManager === "function"
            ? tabbedPane.getDocumentSessionManager()
            : null;
    }

    resolveContextIds(route) {
        let sessionManager = this.getSessionManager();
        let sessionId = route != null && typeof route === "object"
            ? normalizeNullableString(route.sessionId)
            : null;
        let session = sessionManager != null && sessionId != null ? sessionManager.getSession(sessionId) : null;
        return session != null && typeof session.getContextIds === "function" ? session.getContextIds() : [];
    }

    resolveRuntimeByRoute(route) {
        let sessionId = route != null && typeof route === "object"
            ? normalizeNullableString(route.sessionId)
            : null;
        return sessionId != null ? this.getSessionRuntime(sessionId) : null;
    }

    ensureSessionRuntime(session, eventLogRuntime) {
        let sessionId = session != null && typeof session.getSessionId === "function"
            ? normalizeNullableString(session.getSessionId())
            : null;
        if (sessionId == null) {
            return null;
        }

        let runtime = this.getSessionRuntime(sessionId);
        if (runtime == null) {
            runtime = new StudioTemplateSessionRuntime({
                session: session,
                sessionManager: this.getSessionManager(),
                eventLogRuntime: eventLogRuntime,
                apiFactory: this.apiFactory
            });
            this.sessionRuntimes.set(sessionId, runtime);
        } else {
            runtime.setSessionManager(this.getSessionManager());
            runtime.eventLogRuntime = eventLogRuntime || runtime.eventLogRuntime;
            runtime.syncFromSession(session);
        }

        return runtime;
    }

    disposeSessionRuntime(sessionId) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        if (normalizedSessionId == null) {
            return false;
        }

        let runtime = this.sessionRuntimes.get(normalizedSessionId) || null;
        if (runtime != null && typeof runtime.dispose === "function") {
            runtime.dispose();
        }
        return this.sessionRuntimes.delete(normalizedSessionId);
    }

    disposeAllSessionRuntimes() {
        let sessionIds = Array.from(this.sessionRuntimes.keys());
        for (let i = 0; i < sessionIds.length; i++) {
            this.disposeSessionRuntime(sessionIds[i]);
        }
    }
}
