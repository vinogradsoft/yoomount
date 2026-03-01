import Frame from "../components/Frame";
import MenuItem from "../components/MenuItem";
import MenuBar from "../components/MenuBar";
import MenuBarItem from "../components/MenuBarItem";
import StudioTemplateEditor from "../components/StudioTemplateEditor";
import StudioTemplatePlanningPlugin, {
    STUDIO_TEMPLATE_PLANNING_GOALS
} from "../components/StudioTemplatePlanningPlugin";
import StudioTemplateSessionModule, {
    STUDIO_TEMPLATE_COMMANDS,
    STUDIO_TEMPLATE_MODULE_TYPE,
    STUDIO_TEMPLATE_TASKS
} from "../components/StudioTemplateSessionModule";
import StudioTemplateWorkbench, {
    STUDIO_TEMPLATE_WORKBENCH_TAB_LABELS,
    STUDIO_TEMPLATE_WORKBENCH_VIEW_IDS
} from "../components/StudioTemplateWorkbench";
import DataManager from "../components/DataManager";
import ActiveDocumentContributionBinder from "../components/ActiveDocumentContributionBinder";
import ActiveDocumentMenuBinder from "../components/ActiveDocumentMenuBinder";
import {
    ACTIVE_DOCUMENT_MENU_IDS,
    createActiveDocumentMenuContributions
} from "../components/ActiveDocumentMenuDefaults";
import ActiveDocumentRouter from "../components/ActiveDocumentRouter";
import ContributionPanelCard from "../components/ContributionPanelCard";
import ContributionPanelHost from "../components/ContributionPanelHost";
import ContributionRegistry from "../components/ContributionRegistry";
import ContributionToolButton from "../components/ContributionToolButton";
import DocumentSession from "../components/DocumentSession";
import DocumentSessionManager from "../components/DocumentSessionManager";
import EditorCommandRegistry from "../components/EditorCommandRegistry";
import EditorCommandRuntime from "../components/EditorCommandRuntime";
import EditorEventLogRuntime from "../components/EditorEventLogRuntime";
import EditorUndoRuntime, {EDITOR_UNDO_ENTRY_TYPES} from "../components/EditorUndoRuntime";
import TaskRuntime, {TASK_STATUSES} from "../components/TaskRuntime";
import MemoryDataManager from "../components/MemoryDataManager";
import PopUpMenu from "../components/PopUpMenu";
import Snapshot from "../components/Snapshot";
import SnapshotHistoryRuntime from "../components/SnapshotHistoryRuntime";
import DnDService from "../dnd/DnDService";
import DnDDomBridge from "../dnd/DnDDomBridge";
import {getGlobalDnDService} from "../dnd/DnDGlobal";
import {DND_CONTENT_TYPES, DND_EFFECTS, DND_EVENT_TYPES, DND_SESSION_STATES} from "../dnd/DnDConstants";
import Slot from "../components/Slot";
import TabbedPane from "../components/TabbedPane";
import TemplateHtmlWorkbench, {
    TEMPLATE_HTML_WORKBENCH_TAB_LABELS,
    TEMPLATE_HTML_WORKBENCH_VIEW_IDS
} from "../components/TemplateHtmlWorkbench";
import TemplateHtmlPlanningPlugin, {TEMPLATE_HTML_PLANNING_GOALS} from "../components/TemplateHtmlPlanningPlugin";
import TemplateHtmlSessionModule, {
    TEMPLATE_HTML_COMMANDS,
    TEMPLATE_HTML_MODULE_TYPE,
    TEMPLATE_HTML_TASKS
} from "../components/TemplateHtmlSessionModule";
import WorkspaceDocumentPlanningPlugin, {WORKSPACE_DOCUMENT_PLANNING_GOALS} from "../components/WorkspaceDocumentPlanningPlugin";
import WorkspaceDocumentSessionModule, {
    WORKSPACE_DOCUMENT_COMMANDS,
    WORKSPACE_DOCUMENT_MODULE_TYPE,
    WORKSPACE_DOCUMENT_TASKS
} from "../components/WorkspaceDocumentSessionModule";
import * as bootstrapApi from "../public/bootstrap";
import * as busApi from "../public/bus";
import * as componentsApi from "../public/components";
import * as dndApi from "../public/dnd";
import * as planningApi from "../public/planning";
import {classifyBusEnvelope, classifyBusMessage} from "../bus/BusMessageClassifier";
import {createBusReplayPreflight, replayBusRecords, WORKSPACE_REPLAY_CONTEXT_ALIASES} from "../bus/BusReplay";
import {
    BUS_RECORDER_MODES,
    DEFAULT_MACRO_RECORD_ALLOWLIST,
    WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST,
    WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST,
    WORKSPACE_SESSION_MACRO_ALLOWLIST
} from "../bus/BusRecorder";
import JsonUrlConfigProvider from "./JsonUrlConfigProvider";
import PlatformBootstrap from "./PlatformBootstrap";
import RuntimeConfig from "./RuntimeConfig";
import StaticConfigProvider from "./StaticConfigProvider";
import BuiltinDocumentWorkbenchInstaller from "./BuiltinDocumentWorkbenchInstaller";

export function createDefaultDreamArgs() {
    let args = new Map();
    args.set('env', 'dist/env/studio.json');
    args.set('eventqueue', 'dist/eventqueue.js');
    return args;
}

export function createDefaultPlatformBootstrap() {
    return new PlatformBootstrap({
        frameFactory() {
            return new Frame();
        }
    });
}

export function createBootstrapDebugApi() {
    let appApi = {
        createBootstrapDebugApi: createBootstrapDebugApi,
        createDefaultDreamArgs: createDefaultDreamArgs,
        createDefaultPlatformBootstrap: createDefaultPlatformBootstrap,
        createDreamApp: createDreamApp,
        exposeBootstrapDebugApi: exposeBootstrapDebugApi,
        startDreamApp: startDreamApp,
        startDreamWithArgs: startDreamWithArgs,
        startDefaultDreamApp: startDefaultDreamApp
    };

    return {
        app: appApi,
        bootstrap: bootstrapApi,
        BuiltinDocumentWorkbenchInstaller: BuiltinDocumentWorkbenchInstaller,
        bus: busApi,
        components: componentsApi,
        planning: planningApi,
        PlatformBootstrap: PlatformBootstrap,
        JsonUrlConfigProvider: JsonUrlConfigProvider,
        RuntimeConfig: RuntimeConfig,
        StaticConfigProvider: StaticConfigProvider,
        Frame: Frame,
        MenuBar: MenuBar,
        MenuBarItem: MenuBarItem,
        StudioTemplateEditor: StudioTemplateEditor,
        StudioTemplateWorkbench: StudioTemplateWorkbench,
        STUDIO_TEMPLATE_WORKBENCH_TAB_LABELS: STUDIO_TEMPLATE_WORKBENCH_TAB_LABELS,
        STUDIO_TEMPLATE_WORKBENCH_VIEW_IDS: STUDIO_TEMPLATE_WORKBENCH_VIEW_IDS,
        StudioTemplatePlanningPlugin: StudioTemplatePlanningPlugin,
        STUDIO_TEMPLATE_PLANNING_GOALS: STUDIO_TEMPLATE_PLANNING_GOALS,
        StudioTemplateSessionModule: StudioTemplateSessionModule,
        STUDIO_TEMPLATE_MODULE_TYPE: STUDIO_TEMPLATE_MODULE_TYPE,
        STUDIO_TEMPLATE_COMMANDS: STUDIO_TEMPLATE_COMMANDS,
        STUDIO_TEMPLATE_TASKS: STUDIO_TEMPLATE_TASKS,
        TabbedPane: TabbedPane,
        TemplateHtmlWorkbench: TemplateHtmlWorkbench,
        TEMPLATE_HTML_WORKBENCH_TAB_LABELS: TEMPLATE_HTML_WORKBENCH_TAB_LABELS,
        TEMPLATE_HTML_WORKBENCH_VIEW_IDS: TEMPLATE_HTML_WORKBENCH_VIEW_IDS,
        TemplateHtmlPlanningPlugin: TemplateHtmlPlanningPlugin,
        TEMPLATE_HTML_PLANNING_GOALS: TEMPLATE_HTML_PLANNING_GOALS,
        TemplateHtmlSessionModule: TemplateHtmlSessionModule,
        TEMPLATE_HTML_MODULE_TYPE: TEMPLATE_HTML_MODULE_TYPE,
        TEMPLATE_HTML_COMMANDS: TEMPLATE_HTML_COMMANDS,
        TEMPLATE_HTML_TASKS: TEMPLATE_HTML_TASKS,
        WorkspaceDocumentPlanningPlugin: WorkspaceDocumentPlanningPlugin,
        WORKSPACE_DOCUMENT_PLANNING_GOALS: WORKSPACE_DOCUMENT_PLANNING_GOALS,
        WorkspaceDocumentSessionModule: WorkspaceDocumentSessionModule,
        WORKSPACE_DOCUMENT_MODULE_TYPE: WORKSPACE_DOCUMENT_MODULE_TYPE,
        WORKSPACE_DOCUMENT_COMMANDS: WORKSPACE_DOCUMENT_COMMANDS,
        WORKSPACE_DOCUMENT_TASKS: WORKSPACE_DOCUMENT_TASKS,
        Slot: Slot,
        MenuItem: MenuItem,
        PopUpMenu: PopUpMenu,
        DataManager: DataManager,
        ActiveDocumentContributionBinder: ActiveDocumentContributionBinder,
        ActiveDocumentMenuBinder: ActiveDocumentMenuBinder,
        ACTIVE_DOCUMENT_MENU_IDS: ACTIVE_DOCUMENT_MENU_IDS,
        createActiveDocumentMenuContributions: createActiveDocumentMenuContributions,
        ActiveDocumentRouter: ActiveDocumentRouter,
        ContributionPanelCard: ContributionPanelCard,
        ContributionPanelHost: ContributionPanelHost,
        ContributionRegistry: ContributionRegistry,
        ContributionToolButton: ContributionToolButton,
        DocumentSession: DocumentSession,
        DocumentSessionManager: DocumentSessionManager,
        EditorCommandRegistry: EditorCommandRegistry,
        EditorCommandRuntime: EditorCommandRuntime,
        EditorEventLogRuntime: EditorEventLogRuntime,
        EditorUndoRuntime: EditorUndoRuntime,
        EDITOR_UNDO_ENTRY_TYPES: EDITOR_UNDO_ENTRY_TYPES,
        TaskRuntime: TaskRuntime,
        TASK_STATUSES: TASK_STATUSES,
        MemoryDataManager: MemoryDataManager,
        Snapshot: Snapshot,
        SnapshotHistoryRuntime: SnapshotHistoryRuntime,
        DnDService: DnDService,
        DnDDomBridge: DnDDomBridge,
        dnd: dndApi,
        getGlobalDnDService: getGlobalDnDService,
        DND_CONTENT_TYPES: DND_CONTENT_TYPES,
        DND_EFFECTS: DND_EFFECTS,
        DND_EVENT_TYPES: DND_EVENT_TYPES,
        DND_SESSION_STATES: DND_SESSION_STATES,
        classifyBusEnvelope: classifyBusEnvelope,
        classifyBusMessage: classifyBusMessage,
        createBusReplayPreflight: createBusReplayPreflight,
        replayBusRecords: replayBusRecords,
        PlanRequestBuilder: planningApi.PlanRequestBuilder,
        ExecutionContextResolver: planningApi.ExecutionContextResolver,
        PlanValidator: planningApi.PlanValidator,
        PlanExecutor: planningApi.PlanExecutor,
        PlanningRemoteAdapter: planningApi.PlanningRemoteAdapter,
        FetchPlanningRemoteAdapter: planningApi.FetchPlanningRemoteAdapter,
        WorkerPlanningRemoteAdapter: planningApi.WorkerPlanningRemoteAdapter,
        PlanningPlugin: planningApi.PlanningPlugin,
        DEFAULT_PLANNING_INTENTS: planningApi.DEFAULT_PLANNING_INTENTS,
        PLANNING_MESSAGE_NAMES: planningApi.PLANNING_MESSAGE_NAMES,
        ACTIVE_CONTEXT_ALIAS: planningApi.ACTIVE_CONTEXT_ALIAS,
        LAST_OPENED_CONTEXT_ALIAS: planningApi.LAST_OPENED_CONTEXT_ALIAS,
        OPEN_CONTEXT_ALIAS_PREFIX: planningApi.OPEN_CONTEXT_ALIAS_PREFIX,
        BUS_RECORDER_MODES: BUS_RECORDER_MODES,
        DEFAULT_MACRO_RECORD_ALLOWLIST: DEFAULT_MACRO_RECORD_ALLOWLIST,
        WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST: WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST,
        WORKSPACE_SESSION_MACRO_ALLOWLIST: WORKSPACE_SESSION_MACRO_ALLOWLIST,
        WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST: WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST,
        WORKSPACE_REPLAY_CONTEXT_ALIASES: WORKSPACE_REPLAY_CONTEXT_ALIASES
    };
}

export function exposeBootstrapDebugApi(target = globalThis) {
    if (typeof target === 'undefined' || target == null) {
        return null;
    }
    let api = createBootstrapDebugApi();
    target.__CH_BOOTSTRAP_DEBUG__ = api;
    return api;
}

export function createDreamApp({
    bootstrap = null,
    debugTarget = globalThis
} = {}) {
    let runtimeBootstrap = bootstrap || createDefaultPlatformBootstrap();
    exposeBootstrapDebugApi(debugTarget);

    return {
        start(source) {
            return runtimeBootstrap.start(source);
        },
        startDefault(args = createDefaultDreamArgs()) {
            return startDreamWithArgs(args, {
                bootstrap: runtimeBootstrap,
                debugTarget: debugTarget
            });
        },
        createUrlProvider(options = {}) {
            return new JsonUrlConfigProvider(options);
        },
        createStaticProvider(config = {}, options = {}) {
            return new StaticConfigProvider(config, options);
        },
        getBootstrap() {
            return runtimeBootstrap;
        }
    };
}

export function startDreamApp(source, options = {}) {
    return createDreamApp(options).start(source);
}

export function startDreamWithArgs(args, {
    bootstrap = null,
    debugTarget = globalThis
} = {}) {
    let app = createDreamApp({
        bootstrap: bootstrap,
        debugTarget: debugTarget
    });
    let provider = app.createUrlProvider({
        url: args.get('env'),
        eventQueue: args.get('eventqueue'),
        splashScreen: args.get('splashScreen')
    });

    return app.start(provider);
}

export function startDefaultDreamApp(options = {}) {
    return createDreamApp(options).startDefault();
}
