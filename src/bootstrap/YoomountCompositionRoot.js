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
import Slot from "../components/Slot";
import TabbedPane from "../components/TabbedPane";
import * as bootstrapApi from "../public/bootstrap";
import * as busApi from "../public/bus";
import * as componentsApi from "../public/components";
import * as planningApi from "../public/planning";
import * as themeApi from "../public/theme";
import {classifyBusEnvelope, classifyBusMessage} from "../bus/BusMessageClassifier";
import ComponentFactory from "./ComponentFactory";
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
import ReplayPresetCatalog, {
    createReplayPresetFromConfig
} from "./ReplayPresetCatalog";
import {
    normalizeRecordReplayConfig,
    normalizeRecordReplayDebugConfig,
    normalizeReplayConfig,
    normalizeReplayPresetConfig,
    normalizeRecorderConfig,
    normalizeReplayPresetRefs,
    RECORD_REPLAY_RECORDABLE_PROFILES,
    RECORD_REPLAY_RECORDER_MODES,
    RECORD_REPLAY_RECORDER_PHASES
} from "./RecordReplayAssemblyConfig";
import RuntimeConfig from "./RuntimeConfig";
import StaticConfigProvider from "./StaticConfigProvider";

export function createDefaultYoomountArgs() {
    // An empty configuration starts a local frame with no network dependencies.
    return new Map();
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
        theme: themeApi,
        planning: planningApi,
        ComponentFactory: ComponentFactory,
        PlatformBootstrap: PlatformBootstrap,
        JsonUrlConfigProvider: JsonUrlConfigProvider,
        ReplayPresetCatalog: ReplayPresetCatalog,
        createReplayPresetFromConfig: createReplayPresetFromConfig,
        normalizeRecordReplayConfig: normalizeRecordReplayConfig,
        normalizeRecordReplayDebugConfig: normalizeRecordReplayDebugConfig,
        normalizeReplayConfig: normalizeReplayConfig,
        normalizeReplayPresetConfig: normalizeReplayPresetConfig,
        normalizeRecorderConfig: normalizeRecorderConfig,
        normalizeReplayPresetRefs: normalizeReplayPresetRefs,
        RECORD_REPLAY_RECORDABLE_PROFILES: RECORD_REPLAY_RECORDABLE_PROFILES,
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
    target.__YM_BOOTSTRAP_DEBUG__ = api;
    return api;
}

export const defaultDebugTarget = typeof document !== "undefined"
    && document.currentScript?.hasAttribute("data-yoomount-debug") ? globalThis : null;

function attachDebugger(target, runtime) {
    if (target == null) return runtime;
    const api = exposeBootstrapDebugApi(target);
    target.__YM_DEBUG_BUS__ = runtime.bus;
    const getRuntime = () => runtime;
    syncRuntimeDebugApi(target, getRuntime);
    syncPluginRuntimeDebugApi(target, getRuntime);
    syncDeferredDebugApi(target, getRuntime);
    syncRecordReplayDebugApi(target, getRuntime);
    runtime.onDestroy?.(() => {
        if (target.__YM_BOOTSTRAP_DEBUG__ === api) delete target.__YM_BOOTSTRAP_DEBUG__;
        if (target.__YM_DEBUG_BUS__ === runtime.bus) delete target.__YM_DEBUG_BUS__;
    });
    return runtime;
}

export function createYoomountApp({
    bootstrap = null,
    debugTarget = defaultDebugTarget
} = {}) {
    const runtimeBootstrap = bootstrap || createDefaultPlatformBootstrap();
    return {
        start(source) {
            return runtimeBootstrap.start(source).then(runtime => attachDebugger(debugTarget, runtime));
        },
        async mount(target, source = {}) {
            return attachDebugger(debugTarget, await runtimeBootstrap.mount(target, source));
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

export function mount(target, source = {}, options = {}) {
    return createYoomountApp(options).mount(target, source);
}

export function startYoomountWithArgs(args, {
    bootstrap = null,
    debugTarget = defaultDebugTarget
} = {}) {
    let app = createYoomountApp({
        bootstrap: bootstrap,
        debugTarget: debugTarget
    });
    let queueTransportWorkerUrl = args.get("queueTransport");
    let url = args.get("env");
    let options = {queueTransport: queueTransportWorkerUrl || null};
    let provider = url
        ? app.createUrlProvider({url, ...options})
        : app.createStaticProvider({}, options);
    return app.start(provider);
}

export function startDefaultYoomountApp(options = {}) {
    return createYoomountApp(options).startDefault();
}
