import WorkspaceDocumentPlanningPlugin, {WORKSPACE_DOCUMENT_PLANNING_GOALS} from "./WorkspaceDocumentPlanningPlugin";

export const WORKSPACE_DOCUMENT_MODULE_TYPE = "workspace-document";

export const WORKSPACE_DOCUMENT_COMMANDS = Object.freeze({
    DESCRIBE_SESSION: "workspace-document:describe-session",
    SET_DIRTY: "workspace-document:set-dirty",
    SET_LIFECYCLE_STATE: "workspace-document:set-lifecycle-state",
    SET_TITLE: "workspace-document:set-title"
});

export const WORKSPACE_DOCUMENT_TASKS = Object.freeze({
    COMPILE_PREVIEW: "workspace-document:compile-preview"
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

function normalizeBoolean(value) {
    return value === true;
}

export default class WorkspaceDocumentSessionModule {

    constructor({tabbedPane = null, planningPlugin = null, documentType = WORKSPACE_DOCUMENT_MODULE_TYPE} = {}) {
        this.tabbedPane = null;
        this.documentType = normalizeNullableString(documentType) || WORKSPACE_DOCUMENT_MODULE_TYPE;
        this.planningPlugin = planningPlugin || new WorkspaceDocumentPlanningPlugin({
            tabbedPane: tabbedPane
        });
        this.contributionKeys = [];
        this.attachedSessionIds = new Set();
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
        this.attachedSessionIds = new Set();
        return true;
    }

    attachSession({session = null, commandRuntime = null, taskRuntime = null} = {}) {
        let sessionId = session != null && typeof session.getSessionId === "function"
            ? normalizeNullableString(session.getSessionId())
            : null;
        if (sessionId == null || this.attachedSessionIds.has(sessionId)) {
            return false;
        }

        this.registerCommands(commandRuntime);
        this.registerTasks(taskRuntime);
        this.attachedSessionIds.add(sessionId);
        return true;
    }

    detachSession({sessionId = null} = {}) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        if (normalizedSessionId == null) {
            return false;
        }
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
                id: "workspace-document.panel.inspector",
                category: "panel",
                label: "Document Inspector",
                targetSlots: ["right"],
                order: 20,
                meta: {
                    documentType: documentType
                }
            },
            {
                id: "workspace-document.panel.history",
                category: "panel",
                label: "Snapshot History",
                targetSlots: ["left"],
                order: 30,
                meta: {
                    documentType: documentType
                }
            },
            {
                id: "workspace-document.tool.switch-visual",
                category: "tool",
                label: "Switch to Visual",
                order: 10,
                meta: {
                    action: "switch-visual",
                    execute: {
                        channel: "planning",
                        actionName: "runLocal",
                        payload: {
                            goal: {
                                type: WORKSPACE_DOCUMENT_PLANNING_GOALS.SWITCH_TO_VISUAL,
                                text: "Switch the active workspace document to visual"
                            }
                        }
                    }
                }
            },
            {
                id: "workspace-document.tool.switch-source",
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
                                type: WORKSPACE_DOCUMENT_PLANNING_GOALS.SWITCH_TO_SOURCE,
                                text: "Switch the active workspace document to source"
                            }
                        }
                    }
                }
            },
            {
                id: "workspace-document.tool.compile-preview",
                category: "tool",
                label: "Compile Preview",
                order: 30,
                meta: {
                    action: "compile-preview",
                    execute: {
                        channel: "task",
                        actionName: "run",
                        payload: {
                            taskType: WORKSPACE_DOCUMENT_TASKS.COMPILE_PREVIEW,
                            input: {
                                mode: "preview"
                            }
                        }
                    }
                }
            },
            {
                id: "workspace-document.menu.switch-visual",
                category: "menu",
                label: "Switch to Visual",
                order: 10,
                meta: {
                    path: "View/Switch to Visual",
                    execute: {
                        channel: "planning",
                        actionName: "runLocal",
                        payload: {
                            goal: {
                                type: WORKSPACE_DOCUMENT_PLANNING_GOALS.SWITCH_TO_VISUAL,
                                text: "Switch the active workspace document to visual"
                            }
                        }
                    }
                }
            },
            {
                id: "workspace-document.menu.switch-source",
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
                                type: WORKSPACE_DOCUMENT_PLANNING_GOALS.SWITCH_TO_SOURCE,
                                text: "Switch the active workspace document to source"
                            }
                        }
                    }
                }
            },
            {
                id: "workspace-document.menu.compile-preview",
                category: "menu",
                label: "Compile Preview",
                order: 30,
                meta: {
                    path: "Run/Compile Preview",
                    execute: {
                        channel: "task",
                        actionName: "run",
                        payload: {
                            taskType: WORKSPACE_DOCUMENT_TASKS.COMPILE_PREVIEW,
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

        if (!commandRuntime.hasCommand(WORKSPACE_DOCUMENT_COMMANDS.DESCRIBE_SESSION)) {
            commandRuntime.registerCommand(WORKSPACE_DOCUMENT_COMMANDS.DESCRIBE_SESSION, ({route}) => {
                return this.describeRoute(route);
            });
        }

        if (!commandRuntime.hasCommand(WORKSPACE_DOCUMENT_COMMANDS.SET_DIRTY)) {
            commandRuntime.registerCommand(WORKSPACE_DOCUMENT_COMMANDS.SET_DIRTY, ({command, route}) => {
                let dirty = normalizeBoolean(command != null && command.payload != null ? command.payload.dirty : false);
                return this.updateSession(route, {
                    dirty: dirty
                });
            });
        }

        if (!commandRuntime.hasCommand(WORKSPACE_DOCUMENT_COMMANDS.SET_LIFECYCLE_STATE)) {
            commandRuntime.registerCommand(WORKSPACE_DOCUMENT_COMMANDS.SET_LIFECYCLE_STATE, ({command, route}) => {
                let lifecycleState = normalizeNullableString(command != null && command.payload != null ? command.payload.lifecycleState : null) || "editing";
                return this.updateSession(route, {
                    lifecycleState: lifecycleState
                });
            });
        }

        if (!commandRuntime.hasCommand(WORKSPACE_DOCUMENT_COMMANDS.SET_TITLE)) {
            commandRuntime.registerCommand(WORKSPACE_DOCUMENT_COMMANDS.SET_TITLE, ({command, route}) => {
                let title = normalizeNullableString(command != null && command.payload != null ? command.payload.title : null) || "";
                return this.updateSession(route, {
                    title: title
                });
            });
        }
    }

    registerTasks(taskRuntime) {
        if (taskRuntime == null || taskRuntime.hasHandler(WORKSPACE_DOCUMENT_TASKS.COMPILE_PREVIEW)) {
            return;
        }

        taskRuntime.registerHandler(WORKSPACE_DOCUMENT_TASKS.COMPILE_PREVIEW, ({task, route, controller}) => {
            controller.progress(25, {
                step: "collect"
            });

            return Promise.resolve().then(() => {
                controller.progress(90, {
                    step: "render"
                });

                let description = this.describeRoute(route);
                return {
                    sessionId: description.sessionId,
                    documentType: description.documentType,
                    resourceRef: description.resourceRef,
                    title: description.title,
                    lifecycleState: description.lifecycleState,
                    dirty: description.dirty,
                    activeContextId: description.activeContextId,
                    activeViewId: description.activeViewId,
                    input: cloneValue(task != null ? task.input : null)
                };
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

    updateSession(route, patch) {
        let sessionManager = this.getSessionManager();
        let sessionId = route != null && typeof route === "object"
            ? normalizeNullableString(route.sessionId)
            : null;
        if (sessionManager == null || sessionId == null) {
            return null;
        }

        sessionManager.updateSession(Object.assign({
            sessionId: sessionId
        }, patch));
        return this.describeRoute(route);
    }

    describeRoute(route) {
        let sessionManager = this.getSessionManager();
        let sessionId = route != null && typeof route === "object"
            ? normalizeNullableString(route.sessionId)
            : null;
        let session = sessionManager != null && sessionId != null
            ? sessionManager.getSession(sessionId)
            : null;

        return {
            sessionId: sessionId,
            documentType: route != null && typeof route === "object" ? normalizeNullableString(route.documentType) : null,
            resourceRef: session != null && typeof session.getResourceRef === "function" ? session.getResourceRef() : null,
            title: session != null && typeof session.getTitle === "function" ? session.getTitle() : "",
            lifecycleState: session != null && typeof session.getLifecycleState === "function" ? session.getLifecycleState() : null,
            dirty: session != null && typeof session.isDirty === "function" ? session.isDirty() : false,
            activeContextId: route != null && typeof route === "object" ? normalizeNullableString(route.activeContextId) : null,
            activeViewId: route != null && typeof route === "object" ? normalizeNullableString(route.activeViewId) : null,
            contextIds: session != null && typeof session.getContextIds === "function" ? session.getContextIds() : []
        };
    }

    getSessionManager() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getDocumentSessionManager === "function"
            ? tabbedPane.getDocumentSessionManager()
            : null;
    }
}
