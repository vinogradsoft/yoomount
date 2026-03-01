import ActiveDocumentContributionBinder from "./ActiveDocumentContributionBinder";
import ActiveDocumentMenuBinder from "./ActiveDocumentMenuBinder";
import {createActiveDocumentMenuContributions} from "./ActiveDocumentMenuDefaults";
import ContributionPanelHost from "./ContributionPanelHost";
import DataManager from "./DataManager";
import EditorManager from "./EditorManager";
import MemoryDataManager from "./MemoryDataManager";
import MenuBar from "./MenuBar";
import TemplateHtmlPlanningPlugin, {TEMPLATE_HTML_PLANNING_GOALS} from "./TemplateHtmlPlanningPlugin";
import TemplateHtmlSessionModule, {
    TEMPLATE_HTML_COMMANDS,
    TEMPLATE_HTML_MODULE_TYPE,
    TEMPLATE_HTML_TASKS
} from "./TemplateHtmlSessionModule";
import TopBar from "./TopBar";
import WorkspaceDocumentEditor from "./WorkspaceDocumentEditor";

export const TEMPLATE_HTML_WORKBENCH_VIEW_IDS = Object.freeze({
    CANVAS: "template-html-canvas",
    SOURCE: "template-html-source"
});

export const TEMPLATE_HTML_WORKBENCH_TAB_LABELS = Object.freeze({
    CANVAS: "Source Canvas",
    SOURCE: "Source HTML"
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

export default class TemplateHtmlWorkbench {

    constructor({
        tabbedPane = null,
        frame = null,
        module = null,
        planningPlugin = null,
        menuHost = null,
        toolHost = null,
        leftPanelHost = null,
        rightPanelHost = null,
        canvasViewId = TEMPLATE_HTML_WORKBENCH_VIEW_IDS.CANVAS,
        sourceViewId = TEMPLATE_HTML_WORKBENCH_VIEW_IDS.SOURCE
    } = {}) {
        this.tabbedPane = null;
        this.frame = null;
        this.canvasViewId = normalizeNullableString(canvasViewId) || TEMPLATE_HTML_WORKBENCH_VIEW_IDS.CANVAS;
        this.sourceViewId = normalizeNullableString(sourceViewId) || TEMPLATE_HTML_WORKBENCH_VIEW_IDS.SOURCE;
        this.module = module || new TemplateHtmlSessionModule({
            tabbedPane: tabbedPane,
            planningPlugin: planningPlugin || new TemplateHtmlPlanningPlugin({
                tabbedPane: tabbedPane
            })
        });
        this.menuHost = menuHost || null;
        this.toolHost = toolHost || null;
        this.leftPanelHost = leftPanelHost || null;
        this.rightPanelHost = rightPanelHost || null;
        this.createdMenuHost = null;
        this.createdToolHost = null;
        this.createdLeftPanelHost = null;
        this.createdRightPanelHost = null;
        this.createdDataManager = false;
        this.createdEditorManager = false;
        this.createdViewIds = new Set();
        this.defaultMenuContributionKeys = [];
        this.contributionBinder = new ActiveDocumentContributionBinder({
            tabbedPane: tabbedPane,
            toolHost: this.toolHost,
            panelHosts: {
                left: this.leftPanelHost,
                right: this.rightPanelHost
            }
        });
        this.menuBinder = new ActiveDocumentMenuBinder({
            tabbedPane: tabbedPane,
            menuBar: this.menuHost
        });
        this.setFrame(frame);
        this.setTabbedPane(tabbedPane);
    }

    setTabbedPane(tabbedPane) {
        this.tabbedPane = tabbedPane;
        this.contributionBinder.setTabbedPane(tabbedPane);
        this.menuBinder.setTabbedPane(tabbedPane);
        if (this.module != null && typeof this.module.setTabbedPane === "function") {
            this.module.setTabbedPane(tabbedPane);
        }
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    setFrame(frame) {
        this.frame = frame || null;
    }

    getFrame() {
        return this.frame;
    }

    getModule() {
        return this.module;
    }

    getContributionBinder() {
        return this.contributionBinder;
    }

    getMenuBinder() {
        return this.menuBinder;
    }

    getMenuHost() {
        return this.menuHost;
    }

    getToolHost() {
        return this.toolHost;
    }

    getLeftPanelHost() {
        return this.leftPanelHost;
    }

    getRightPanelHost() {
        return this.rightPanelHost;
    }

    getDocumentType() {
        return TEMPLATE_HTML_MODULE_TYPE;
    }

    getViewIds() {
        return {
            canvas: this.canvasViewId,
            source: this.sourceViewId
        };
    }

    install({
        tabbedPane = null,
        frame = null,
        menuHost = null,
        toolHost = null,
        leftPanelHost = null,
        rightPanelHost = null
    } = {}) {
        let host = tabbedPane || this.getTabbedPane();
        if (host == null) {
            return false;
        }

        this.setTabbedPane(host);
        if (frame != null) {
            this.setFrame(frame);
        }
        this.ensureDataManager(host);
        this.ensureEditorManager(host);
        this.ensureEditorViews(host);
        this.ensureContributionHosts({
            frame: this.getFrame(),
            menuHost: menuHost,
            toolHost: toolHost,
            leftPanelHost: leftPanelHost,
            rightPanelHost: rightPanelHost
        });
        this.ensureDefaultMenuContributions(host);
        host.registerDocumentTypeModule(TEMPLATE_HTML_MODULE_TYPE, this.module);
        this.menuBinder.install();
        this.contributionBinder.install();
        return true;
    }

    uninstall() {
        let host = this.getTabbedPane();
        if (host == null) {
            return false;
        }

        this.menuBinder.uninstall();
        this.contributionBinder.uninstall();
        this.unregisterDefaultMenuContributions(host);
        host.unregisterDocumentTypeModule(TEMPLATE_HTML_MODULE_TYPE);
        this.unregisterCreatedEditorViews(host);
        this.detachCreatedContributionHosts();

        if (this.createdEditorManager && host.getEditorManager() != null) {
            host.setEditorManager(null);
            this.createdEditorManager = false;
        }

        if (this.createdDataManager && host.getDataManager() != null) {
            host.setDataManager(null);
            this.createdDataManager = false;
        }

        return true;
    }

    openTemplateDocument({
        sessionId = null,
        sessionTitle = null,
        title = null,
        resourceRef = null,
        projectData = {},
        sourceLabel = null,
        canvasLabel = null
    } = {}) {
        let host = this.getTabbedPane();
        if (host == null) {
            return null;
        }

        this.install();

        let resolvedTitle = normalizeNullableString(title) || "Untitled Template";
        let resolvedResourceRef = normalizeNullableString(resourceRef) || "workspace-document:" + resolvedTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        let resolvedProjectData = Object.assign({}, cloneValue(projectData) || {}, {
            documentType: TEMPLATE_HTML_MODULE_TYPE,
            source: "template-html",
            templateTitle: resolvedTitle
        });
        let sourceContextId = host.openWorkspaceContext({
            title: normalizeNullableString(sourceLabel) || TEMPLATE_HTML_WORKBENCH_TAB_LABELS.SOURCE,
            sessionId: normalizeNullableString(sessionId),
            sessionTitle: normalizeNullableString(sessionTitle) || resolvedTitle,
            documentType: TEMPLATE_HTML_MODULE_TYPE,
            editorType: this.sourceViewId,
            resourceRef: resolvedResourceRef,
            projectData: resolvedProjectData
        });
        let canvasContextId = host.openWorkspaceContext({
            title: normalizeNullableString(canvasLabel) || TEMPLATE_HTML_WORKBENCH_TAB_LABELS.CANVAS,
            sessionId: normalizeNullableString(sessionId),
            sessionTitle: normalizeNullableString(sessionTitle) || resolvedTitle,
            documentType: TEMPLATE_HTML_MODULE_TYPE,
            editorType: this.canvasViewId,
            resourceRef: resolvedResourceRef,
            projectData: resolvedProjectData
        });
        let context = host.getWorkspaceRuntime().getContext(sourceContextId);

        return {
            sessionId: context != null ? context.documentSessionId : null,
            sourceContextId: sourceContextId,
            canvasContextId: canvasContextId
        };
    }

    describeActiveTemplate() {
        let host = this.getTabbedPane();
        return host != null
            ? host.executeActiveDocumentCommand({
                type: TEMPLATE_HTML_COMMANDS.DESCRIBE_TEMPLATE
            })
            : null;
    }

    setActiveCompileProfile(compileProfile) {
        let host = this.getTabbedPane();
        return host != null
            ? host.executeActiveDocumentCommand({
                type: TEMPLATE_HTML_COMMANDS.SET_COMPILE_PROFILE,
                payload: {
                    compileProfile: compileProfile
                }
            })
            : null;
    }

    setActiveCanvasMode(canvasMode) {
        let host = this.getTabbedPane();
        return host != null
            ? host.executeActiveDocumentCommand({
                type: TEMPLATE_HTML_COMMANDS.SET_CANVAS_MODE,
                payload: {
                    canvasMode: canvasMode
                }
            })
            : null;
    }

    compileActiveTemplate(input = {}) {
        let host = this.getTabbedPane();
        return host != null
            ? host.runActiveDocumentTask({
                taskType: TEMPLATE_HTML_TASKS.COMPILE_TEMPLATE,
                input: input
            })
            : null;
    }

    switchActiveToSource() {
        return this.runPlanningGoal(TEMPLATE_HTML_PLANNING_GOALS.SWITCH_TO_SOURCE, "Switch the active template to source");
    }

    switchActiveToCanvas() {
        return this.runPlanningGoal(TEMPLATE_HTML_PLANNING_GOALS.SWITCH_TO_CANVAS, "Switch the active template to canvas");
    }

    reviewActiveTemplate() {
        return this.runPlanningGoal(TEMPLATE_HTML_PLANNING_GOALS.REVIEW_ACTIVE_TEMPLATE, "Review the active template");
    }

    getActivePanels() {
        let host = this.getTabbedPane();
        return host != null
            ? host.getActiveDocumentContributions({
                category: "panel"
            })
            : [];
    }

    getActiveTools() {
        let host = this.getTabbedPane();
        return host != null
            ? host.getActiveDocumentContributions({
                category: "tool"
            })
            : [];
    }

    runPlanningGoal(goalType, text) {
        let host = this.getTabbedPane();
        return host != null
            ? host.runActiveDocumentLocalPlanning({
                goal: {
                    type: goalType,
                    text: text
                }
            })
            : null;
    }

    ensureDataManager(host) {
        if (host.getDataManager() != null) {
            return;
        }

        host.setDataManager(new DataManager({
            createManager() {
                return new MemoryDataManager();
            }
        }));
        this.createdDataManager = true;
    }

    ensureEditorManager(host) {
        if (host.getEditorManager() != null) {
            return;
        }

        host.setEditorManager(new EditorManager(host));
        this.createdEditorManager = true;
    }

    ensureEditorViews(host) {
        let runtime = host.getEditorHostRuntime();

        if (!runtime.hasView(this.canvasViewId)) {
            host.registerEditorView({
                viewId: this.canvasViewId,
                type: "visual",
                providerName: "template-html-workbench",
                editor: new WorkspaceDocumentEditor({
                    viewId: this.canvasViewId,
                    mode: "visual",
                    tabbedPane: host
                })
            });
            this.createdViewIds.add(this.canvasViewId);
        }

        if (!runtime.hasView(this.sourceViewId)) {
            host.registerEditorView({
                viewId: this.sourceViewId,
                type: "source",
                providerName: "template-html-workbench",
                editor: new WorkspaceDocumentEditor({
                    viewId: this.sourceViewId,
                    mode: "source",
                    tabbedPane: host
                })
            });
            this.createdViewIds.add(this.sourceViewId);
        }
    }

    unregisterCreatedEditorViews(host) {
        let viewIds = Array.from(this.createdViewIds.values());
        for (let i = 0; i < viewIds.length; i++) {
            host.unregisterEditorView(viewIds[i]);
        }
        this.createdViewIds = new Set();
    }

    ensureContributionHosts({
        frame = null,
        menuHost = null,
        toolHost = null,
        leftPanelHost = null,
        rightPanelHost = null
    } = {}) {
        let resolvedFrame = frame || this.getFrame();
        this.setMenuHost(menuHost || this.menuHost);
        this.setToolHost(toolHost || this.toolHost);
        this.setLeftPanelHost(leftPanelHost || this.leftPanelHost);
        this.setRightPanelHost(rightPanelHost || this.rightPanelHost);

        if (resolvedFrame == null) {
            this.syncContributionBinderHosts();
            return;
        }

        if (this.toolHost == null) {
            this.createdToolHost = new TopBar();
            this.toolHost = this.createdToolHost;
            resolvedFrame.addTo("top", this.toolHost);
        }

        if (this.menuHost == null) {
            this.createdMenuHost = new MenuBar();
            this.menuHost = this.createdMenuHost;
            this.toolHost.add(this.menuHost);
        }

        if (this.leftPanelHost == null) {
            this.createdLeftPanelHost = new ContributionPanelHost({
                position: "left"
            });
            this.leftPanelHost = this.createdLeftPanelHost;
            resolvedFrame.addTo("left", this.leftPanelHost);
        }

        if (this.rightPanelHost == null) {
            this.createdRightPanelHost = new ContributionPanelHost({
                position: "right"
            });
            this.rightPanelHost = this.createdRightPanelHost;
            resolvedFrame.addTo("right", this.rightPanelHost);
        }

        this.syncContributionBinderHosts();
    }

    setMenuHost(menuHost) {
        this.menuHost = menuHost || null;
        this.menuBinder.setMenuBar(this.menuHost);
    }

    setToolHost(toolHost) {
        this.toolHost = toolHost || null;
        this.contributionBinder.setToolHost(this.toolHost);
    }

    setLeftPanelHost(panelHost) {
        this.leftPanelHost = panelHost || null;
        this.syncContributionBinderHosts();
    }

    setRightPanelHost(panelHost) {
        this.rightPanelHost = panelHost || null;
        this.syncContributionBinderHosts();
    }

    syncContributionBinderHosts() {
        this.contributionBinder.setPanelHosts({
            left: this.leftPanelHost,
            right: this.rightPanelHost
        });
        this.contributionBinder.setToolHost(this.toolHost);
        this.menuBinder.setMenuBar(this.menuHost);
    }

    ensureDefaultMenuContributions(host) {
        if (this.defaultMenuContributionKeys.length > 0) {
            return;
        }

        let descriptors = createActiveDocumentMenuContributions();
        for (let i = 0; i < descriptors.length; i++) {
            let key = host.registerDefaultContribution(descriptors[i]);
            if (key != null) {
                this.defaultMenuContributionKeys.push(key);
            }
        }
    }

    unregisterDefaultMenuContributions(host) {
        for (let i = 0; i < this.defaultMenuContributionKeys.length; i++) {
            host.unregisterContribution(this.defaultMenuContributionKeys[i]);
        }
        this.defaultMenuContributionKeys = [];
    }

    detachCreatedContributionHosts() {
        let createdHosts = [
            this.createdMenuHost,
            this.createdToolHost,
            this.createdLeftPanelHost,
            this.createdRightPanelHost
        ];

        for (let i = 0; i < createdHosts.length; i++) {
            let host = createdHosts[i];
            if (host != null && typeof host.getParent === "function") {
                let parent = host.getParent();
                if (parent != null && typeof parent.removeComponent === "function") {
                    parent.removeComponent(host);
                }
            }
        }

        if (this.menuHost === this.createdMenuHost) {
            this.menuHost = null;
        }
        if (this.toolHost === this.createdToolHost) {
            this.toolHost = null;
        }
        if (this.leftPanelHost === this.createdLeftPanelHost) {
            this.leftPanelHost = null;
        }
        if (this.rightPanelHost === this.createdRightPanelHost) {
            this.rightPanelHost = null;
        }

        this.createdMenuHost = null;
        this.createdToolHost = null;
        this.createdLeftPanelHost = null;
        this.createdRightPanelHost = null;
        this.syncContributionBinderHosts();
    }
}
