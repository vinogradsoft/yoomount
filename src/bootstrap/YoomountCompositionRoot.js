import Frame from "../components/Frame";
import MenuItem from "../components/MenuItem";
import MenuBar from "../components/MenuBar";
import MenuBarItem from "../components/MenuBarItem";
import DataManager from "../components/DataManager";
import EditorShell from "../components/EditorShell";
import EditorUndoRuntime, {EDITOR_UNDO_ENTRY_TYPES} from "../components/EditorUndoRuntime";
import TaskRuntime, {TASK_STATUSES} from "../components/TaskRuntime";
import MemoryDataManager from "../components/MemoryDataManager";
import PopUpMenu from "../components/PopUpMenu";
import Snapshot from "../components/Snapshot";
import SnapshotHistoryRuntime from "../components/SnapshotHistoryRuntime";
import DnDRuntime from "../dnd/DnDRuntime";
import DnDDomBridge from "../dnd/DnDDomBridge";
import {getGlobalDnDRuntime} from "../dnd/DnDGlobal";
import {DND_CONTENT_TYPES, DND_EFFECTS, DND_EVENT_TYPES, DND_SESSION_STATES} from "../dnd/DnDConstants";
import Slot from "../components/Slot";
import TabbedPane from "../components/TabbedPane";
import * as bootstrapApi from "../public/bootstrap";
import * as busApi from "../public/bus";
import * as componentsApi from "../public/components";
import * as dndApi from "../public/dnd";
import * as legacyApi from "../public/legacy";
import * as planningApi from "../public/planning";
import {classifyBusEnvelope, classifyBusMessage} from "../bus/BusMessageClassifier";
import {createBusReplayPreflight, replayBusRecords} from "../bus/BusReplay";
import {
    BUS_RECORDER_MODES
} from "../bus/BusRecorder";
import ReplayContributionRegistry, {
    createReplayContributionRegistry,
    resolveReplayContributionRegistry
} from "../bus/ReplayContributionRegistry";
import WorkspaceReplayPolicyPack, {WORKSPACE_REPLAY_POLICY_PACK} from "../bus/WorkspaceReplayPolicyPack";
import WorkspaceReplayPreset, {
    createWorkspaceReplayContributionRegistry,
    WORKSPACE_REPLAY_PRESET
} from "../bus/WorkspaceReplayPreset";
import JsonUrlConfigProvider from "./JsonUrlConfigProvider";
import PlatformBootstrap from "./PlatformBootstrap";
import {
    createDeferredDebugApi,
    syncDeferredDebugApi
} from "./DeferredDebugApi";
import {
    createPluginRuntimeDebugApi,
    syncPluginRuntimeDebugApi
} from "./PluginRuntimeDebugApi";
import {
    createRecordReplayDebugApi,
    syncRecordReplayDebugApi
} from "./RecordReplayDebugApi";
import {
    createRuntimeDebugApi,
    syncRuntimeDebugApi
} from "./RuntimeDebugApi";
import ReplayPresetCatalog from "./ReplayPresetCatalog";
import {
    normalizeRecordReplayConfig,
    normalizeRecordReplayDebugConfig,
    normalizeReplayConfig,
    normalizeRecorderConfig,
    normalizeReplayPresetRefs,
    RECORD_REPLAY_RECORDER_MODES,
    RECORD_REPLAY_RECORDER_PHASES
} from "./RecordReplayAssemblyConfig";
import RuntimeConfig from "./RuntimeConfig";
import StaticConfigProvider from "./StaticConfigProvider";

export function createDefaultYoomountArgs() {
    let args = new Map();
    args.set("env", "dist/env/studio.json");
    args.set("queueTransport", "dist/queue-worker.js");
    return args;
}

export function createDefaultPlatformBootstrap() {
    return new PlatformBootstrap({
        frameFactory() {
            return new Frame();
        },
        replayPresetCatalog: new ReplayPresetCatalog({
            presets: [WORKSPACE_REPLAY_PRESET]
        })
    });
}

export function createBootstrapDebugApi() {
    let appApi = {
        createBootstrapDebugApi: createBootstrapDebugApi,
        createDeferredDebugApi: createDeferredDebugApi,
        createPluginRuntimeDebugApi: createPluginRuntimeDebugApi,
        createRecordReplayDebugApi: createRecordReplayDebugApi,
        createRuntimeDebugApi: createRuntimeDebugApi,
        createDefaultYoomountArgs: createDefaultYoomountArgs,
        createDefaultPlatformBootstrap: createDefaultPlatformBootstrap,
        createYoomountApp: createYoomountApp,
        exposeBootstrapDebugApi: exposeBootstrapDebugApi,
        startYoomountApp: startYoomountApp,
        startYoomountWithArgs: startYoomountWithArgs,
        startDefaultYoomountApp: startDefaultYoomountApp,
        syncDeferredDebugApi: syncDeferredDebugApi,
        syncPluginRuntimeDebugApi: syncPluginRuntimeDebugApi,
        syncRecordReplayDebugApi: syncRecordReplayDebugApi,
        syncRuntimeDebugApi: syncRuntimeDebugApi
    };

    return {
        app: appApi,
        bootstrap: bootstrapApi,
        bus: busApi,
        components: componentsApi,
        legacy: legacyApi,
        planning: planningApi,
        PlatformBootstrap: PlatformBootstrap,
        JsonUrlConfigProvider: JsonUrlConfigProvider,
        ReplayPresetCatalog: ReplayPresetCatalog,
        normalizeRecordReplayConfig: normalizeRecordReplayConfig,
        normalizeRecordReplayDebugConfig: normalizeRecordReplayDebugConfig,
        normalizeReplayConfig: normalizeReplayConfig,
        normalizeRecorderConfig: normalizeRecorderConfig,
        normalizeReplayPresetRefs: normalizeReplayPresetRefs,
        RECORD_REPLAY_RECORDER_MODES: RECORD_REPLAY_RECORDER_MODES,
        RECORD_REPLAY_RECORDER_PHASES: RECORD_REPLAY_RECORDER_PHASES,
        RuntimeConfig: RuntimeConfig,
        StaticConfigProvider: StaticConfigProvider,
        Frame: Frame,
        MenuBar: MenuBar,
        MenuBarItem: MenuBarItem,
        TabbedPane: TabbedPane,
        Slot: Slot,
        MenuItem: MenuItem,
        PopUpMenu: PopUpMenu,
        DataManager: DataManager,
        EditorShell: EditorShell,
        EditorUndoRuntime: EditorUndoRuntime,
        EDITOR_UNDO_ENTRY_TYPES: EDITOR_UNDO_ENTRY_TYPES,
        TaskRuntime: TaskRuntime,
        TASK_STATUSES: TASK_STATUSES,
        MemoryDataManager: MemoryDataManager,
        Snapshot: Snapshot,
        SnapshotHistoryRuntime: SnapshotHistoryRuntime,
        DnDRuntime: DnDRuntime,
        DnDDomBridge: DnDDomBridge,
        dnd: dndApi,
        getGlobalDnDRuntime: getGlobalDnDRuntime,
        DND_CONTENT_TYPES: DND_CONTENT_TYPES,
        DND_EFFECTS: DND_EFFECTS,
        DND_EVENT_TYPES: DND_EVENT_TYPES,
        DND_SESSION_STATES: DND_SESSION_STATES,
        classifyBusEnvelope: classifyBusEnvelope,
        classifyBusMessage: classifyBusMessage,
        createBusReplayPreflight: createBusReplayPreflight,
        replayBusRecords: replayBusRecords,
        ReplayContributionRegistry: ReplayContributionRegistry,
        createReplayContributionRegistry: createReplayContributionRegistry,
        resolveReplayContributionRegistry: resolveReplayContributionRegistry,
        WorkspaceReplayPolicyPack: WorkspaceReplayPolicyPack,
        WORKSPACE_REPLAY_POLICY_PACK: WORKSPACE_REPLAY_POLICY_PACK,
        WorkspaceReplayPreset: WorkspaceReplayPreset,
        WORKSPACE_REPLAY_PRESET: WORKSPACE_REPLAY_PRESET,
        createWorkspaceReplayContributionRegistry: createWorkspaceReplayContributionRegistry,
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
        WORKSPACE_REPLAY_CONTEXT_ALIASES: planningApi.WORKSPACE_REPLAY_CONTEXT_ALIASES
    };
}

export function exposeBootstrapDebugApi(target = globalThis) {
    if (typeof target === "undefined" || target == null) {
        return null;
    }
    let api = createBootstrapDebugApi();
    target.__CH_BOOTSTRAP_DEBUG__ = api;
    return api;
}

export function createYoomountApp({
    bootstrap = null,
    debugTarget = globalThis
} = {}) {
    let runtimeBootstrap = bootstrap || createDefaultPlatformBootstrap();
    exposeBootstrapDebugApi(debugTarget);
    let runtimeState = {
        runtime: null
    };

    return {
        start(source) {
            return runtimeBootstrap.start(source).then((runtime) => {
                runtimeState.runtime = runtime;
                syncRuntimeDebugApi(debugTarget, () => runtimeState.runtime);
                syncPluginRuntimeDebugApi(debugTarget, () => runtimeState.runtime);
                syncDeferredDebugApi(debugTarget, () => runtimeState.runtime);
                syncRecordReplayDebugApi(debugTarget, () => runtimeState.runtime);
                return runtime;
            });
        },
        startDefault(args = createDefaultYoomountArgs()) {
            return startYoomountWithArgs(args, {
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

export function startYoomountApp(source, options = {}) {
    return createYoomountApp(options).start(source);
}

export function startYoomountWithArgs(args, {
    bootstrap = null,
    debugTarget = globalThis
} = {}) {
    let app = createYoomountApp({
        bootstrap: bootstrap,
        debugTarget: debugTarget
    });
    let queueTransportWorkerUrl = args.get("queueTransport");
    let provider = app.createUrlProvider({
        url: args.get("env"),
        queueTransport: typeof queueTransportWorkerUrl === "string" && queueTransportWorkerUrl.length > 0
            ? {
                type: "worker",
                url: queueTransportWorkerUrl
            }
            : null
    });
    return app.start(provider);
}

export function startDefaultYoomountApp(options = {}) {
    return createYoomountApp(options).startDefault();
}
