import Sender from "./Sender";
import PluginAssemblyRegistry from "./PluginAssemblyRegistry";
import PluginDefinitionRegistry from "./PluginDefinitionRegistry";
import PluginInstanceRegistry from "./PluginInstanceRegistry";
import PluginInstanceResolver from "./PluginInstanceResolver";
import BusDispatcher from "./BusDispatcher";
import BusRouter from "./BusRouter";
import PluginLoader from "./PluginLoader";
import BusPluginRegistry from "./BusPluginRegistry";
import PluginRuntimeCoordinator from "./PluginRuntimeCoordinator";
import DeferredPluginRuntime from "./DeferredPluginRuntime";
import CapabilityResolver from "./CapabilityResolver";
import PluginReferenceResolver from "./PluginReferenceResolver";
import LocalAsyncQueueTransport from "./LocalAsyncQueueTransport";
import {resolveBusMessageCausality} from "./BusMessageCausality";
import {
    applyBusCausalityPolicy,
    createBusCausalityPolicyMessageDiagnostics,
    createBusCausalityPolicyState,
    createBusCausalityPolicyStateDiagnostics,
    normalizeBusCausalityPolicy
} from "./BusCausalityPolicy";
import {createBusMessageDiagnostics} from "./BusMessageDiagnostics";

const MAX_DISPATCH_ERROR_LOG = 100;

function cloneDiagnosticValue(value) {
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

export default class Bus {

    constructor({
        queueTransport = null,
        causalityPolicy = null
    } = {}) {
        this.pluginAssemblyRegistry = new PluginAssemblyRegistry();
        this.pluginDefinitionRegistry = new PluginDefinitionRegistry();
        this.pluginInstanceRegistry = new PluginInstanceRegistry();
        this.pluginInstanceResolver = new PluginInstanceResolver(this.pluginInstanceRegistry);
        this.dispatcher = new BusDispatcher({bus: this});
        this.messageRouter = new BusRouter();
        this.dispatcher.setRouter(this.messageRouter);
        this.replayContributionRegistry = null;
        this.replayConfig = null;
        this.recorderConfig = null;
        this.recordReplayDebugConfig = null;
        this.deferredEndpointInspector = null;
        this.recordReplayLogs = new Map();
        this.messageObservers = new Set();
        this.recorderContributionState = new Map();
        this.busMessageIdCounter = 0;
        this.currentBusMessageCausalityStack = [];
        this.dispatchErrorLog = [];
        this.causalityPolicy = normalizeBusCausalityPolicy(causalityPolicy);
        this.causalityPolicyState = createBusCausalityPolicyState();
        this.queueTransport = queueTransport != null
            ? queueTransport
            : new LocalAsyncQueueTransport();
        this.dispatcher.setQueueTransport(this.queueTransport);

        this.sender = new Sender(this.queueTransport, {bus: this});
        this.messageRouter.setSender(this.sender);
        this.messageRouter.setPluginDefinitionRegistry(this.pluginDefinitionRegistry);
        this.pluginRegistry = new BusPluginRegistry(
            this.pluginInstanceRegistry,
            this.pluginInstanceResolver,
            this.messageRouter
        );

        this.pluginLoader = new PluginLoader(
            this.pluginRegistry,
            undefined,
            this.pluginDefinitionRegistry
        );
        this.pluginRuntimeCoordinator = new PluginRuntimeCoordinator(this.pluginInstanceResolver, this.messageRouter);
        this.messageRouter.setPluginRuntimeCoordinator(this.pluginRuntimeCoordinator);
        this.deferredPluginRuntime = new DeferredPluginRuntime(
            this.pluginRegistry,
            this.pluginDefinitionRegistry,
            this.pluginInstanceResolver,
            this.pluginRuntimeCoordinator
        );
        this.capabilityResolver = new CapabilityResolver(
            this.pluginDefinitionRegistry,
            this.pluginInstanceResolver,
            this.deferredPluginRuntime
        );
        this.deferredPluginRuntime.setCapabilityResolver(this.capabilityResolver);
        this.pluginReferenceResolver = new PluginReferenceResolver(
            this.pluginDefinitionRegistry,
            this.pluginInstanceResolver,
            this.deferredPluginRuntime,
            this.pluginAssemblyRegistry
        );
        this.pluginReferenceResolver.setSender(this.sender);

        this.registerPlugin(this.pluginLoader);
        this.registerPlugin(this.deferredPluginRuntime);
        this.registerPlugin(this.pluginRuntimeCoordinator);
        this.setDeferredEndpointInspector(this.deferredPluginRuntime);
        this.messageRouter.subscribeDeclaredMessages(this.deferredPluginRuntime);
        this.messageRouter.subscribeDeclaredMessages(this.pluginRuntimeCoordinator);
    }

    registerPlugin(plugin) {
        if (this.disposed) throw new Error("Cannot register a plugin on a disposed bus");
        return this.pluginRegistry.register(plugin);
    }

    isDisposed() {
        return this.disposed === true;
    }

    dispose() {
        if (this.disposed) return false;
        this.disposed = true;
        this.messageObservers.clear();
        const errors = [];
        const release = callback => {
            try {
                callback();
            } catch (error) {
                errors.push(error);
            }
        };
        release(() => this.dispatcher.setQueueTransport(null));
        release(() => this.pluginLoader.dispose());
        for (const plugin of this.pluginInstanceRegistry.getInstances().reverse()) {
            release(() => this.unregisterPlugin(plugin));
        }
        this.pluginInstanceRegistry.clear();
        this.pluginDefinitionRegistry.clear();
        this.messageRouter.dispose();
        this.deferredPluginRuntime.dispose();
        this.pluginAssemblyRegistry.replaceAll();
        this.recordReplayLogs.clear();
        this.recorderContributionState.clear();
        this.recorderConfig = null;
        release(() => this.queueTransport.dispose?.());
        if (errors.length) throw new AggregateError(errors, "Yoomount bus cleanup failed");
        return true;
    }

    unregisterPlugin(plugin) {
        return this.pluginRegistry.unregister(plugin);
    }

    updatePlugin(plugin) {
        return this.pluginRegistry.update(plugin);
    }

    getSender() {
        return this.sender;
    }

    getQueueTransport() {
        return this.queueTransport;
    }

    getMessageRouter() {
        return this.messageRouter;
    }

    getPluginDefinitionRegistry() {
        return this.pluginDefinitionRegistry;
    }

    getPluginAssemblyRegistry() {
        return this.pluginAssemblyRegistry;
    }

    getPluginInstanceRegistry() {
        return this.pluginInstanceRegistry;
    }

    getPluginInstanceResolver() {
        return this.pluginInstanceResolver;
    }

    getPluginRegistry() {
        return this.pluginRegistry;
    }

    getPluginLoader() {
        return this.pluginLoader;
    }

    getPluginRuntimeCoordinator() {
        return this.pluginRuntimeCoordinator;
    }

    getDeferredPluginRuntime() {
        return this.deferredPluginRuntime;
    }

    getCapabilityResolver() {
        return this.capabilityResolver;
    }

    getPluginReferenceResolver() {
        return this.pluginReferenceResolver;
    }

    setReplayContributionRegistry(replayContributionRegistry) {
        this.replayContributionRegistry = replayContributionRegistry;
    }

    getReplayContributionRegistry() {
        return this.replayContributionRegistry;
    }

    setReplayConfig(replayConfig) {
        this.replayConfig = replayConfig;
    }

    getReplayConfig() {
        return this.replayConfig;
    }

    setRecorderConfig(recorderConfig) {
        this.recorderConfig = recorderConfig;
    }

    getRecorderConfig() {
        return this.recorderConfig;
    }

    // Diagnostics must neither replace a user's recorder nor mutate a message in flight.
    observeMessages(listener) {
        if (typeof listener !== "function") throw new TypeError("Expected a message listener");
        if (!this.disposed) this.messageObservers.add(listener);
        return () => this.messageObservers.delete(listener);
    }

    notifyMessageObservers(phase, payload) {
        if (!this.messageObservers.size) return;
        const ts = Date.now();
        for (const listener of [...this.messageObservers]) {
            try {
                listener({phase, ts, payload: structuredClone(payload)});
            } catch (error) {
                // Non-cloneable local messages and broken inspectors must not block delivery.
                console.warn("Yoomount message observation failed", error);
            }
        }
    }

    setRecordReplayDebugConfig(recordReplayDebugConfig) {
        this.recordReplayDebugConfig = recordReplayDebugConfig;
    }

    getRecordReplayDebugConfig() {
        return this.recordReplayDebugConfig;
    }

    setDeferredEndpointInspector(deferredEndpointInspector) {
        this.deferredEndpointInspector = deferredEndpointInspector;
    }

    getDeferredEndpointInspector() {
        return this.deferredEndpointInspector;
    }

    ensureRecordReplayLog(key = "__YM_BUS_RECORDER_LOG__") {
        if (!this.recordReplayLogs.has(key)) {
            this.recordReplayLogs.set(key, []);
        }
        return this.recordReplayLogs.get(key);
    }

    getRecordReplayLog(key = "__YM_BUS_RECORDER_LOG__") {
        return this.recordReplayLogs.get(key) || null;
    }

    getRecordReplayLogs() {
        return new Map(this.recordReplayLogs);
    }

    getRecorderContributionState(key = "__YM_BUS_RECORDER_CONTRIBUTIONS__") {
        return this.recorderContributionState.get(key) || null;
    }

    setRecorderContributionState(key = "__YM_BUS_RECORDER_CONTRIBUTIONS__", state = null) {
        if (state == null) {
            this.recorderContributionState.delete(key);
            return;
        }
        this.recorderContributionState.set(key, state);
    }

    createBusMessageId() {
        this.busMessageIdCounter++;
        return "bus-msg-" + this.busMessageIdCounter;
    }

    getCurrentBusMessageCausality() {
        if (this.currentBusMessageCausalityStack.length === 0) {
            return null;
        }

        return this.currentBusMessageCausalityStack[this.currentBusMessageCausalityStack.length - 1] || null;
    }

    pushCurrentBusMessageCausality(message) {
        this.currentBusMessageCausalityStack.push(resolveBusMessageCausality(message));
        let released = false;

        return () => {
            if (released) {
                return;
            }
            released = true;
            this.currentBusMessageCausalityStack.pop();
        };
    }

    getCausalityPolicy() {
        return this.causalityPolicy;
    }

    getCausalityPolicyDiagnostics() {
        return createBusCausalityPolicyStateDiagnostics(this.causalityPolicyState, this.causalityPolicy);
    }

    getCausalityPolicyMessageDiagnostics(message = null) {
        return createBusCausalityPolicyMessageDiagnostics(message, this.causalityPolicyState, this.causalityPolicy);
    }

    getMessageDiagnostics(message = null) {
        let router = this.getMessageRouter();
        let route = router != null && typeof router.getRouteDiagnostics === "function"
            ? router.getRouteDiagnostics(message)
            : null;
        return createBusMessageDiagnostics({
            route: route,
            causalityPolicy: this.getCausalityPolicyMessageDiagnostics(message)
        });
    }

    setCausalityPolicy(causalityPolicy = null) {
        this.causalityPolicy = normalizeBusCausalityPolicy(causalityPolicy);
        this.causalityPolicyState = createBusCausalityPolicyState();
        return this.causalityPolicy;
    }

    applyCausalityPolicy(message) {
        let decision = applyBusCausalityPolicy(message, this.causalityPolicyState, this.causalityPolicy);
        if (!decision.ok) {
            let error = new Error(
                "Bus causality policy blocked message: " + decision.reason
            );
            error.causalityPolicyDecision = decision;
            throw error;
        }
        return decision;
    }

    recordDispatchError(error, message = null) {
        let entry = {
            phase: "dispatch",
            timestamp: Date.now(),
            errorName: error != null && typeof error.name === "string" ? error.name : null,
            errorMessage: error != null && typeof error.message === "string" ? error.message : String(error),
            errorStack: error != null && typeof error.stack === "string" ? error.stack : null,
            message: cloneDiagnosticValue(message),
            causalityPolicyDecision: error != null && error.causalityPolicyDecision != null
                ? cloneDiagnosticValue(error.causalityPolicyDecision)
                : null
        };

        this.dispatchErrorLog.push(entry);
        if (this.dispatchErrorLog.length > MAX_DISPATCH_ERROR_LOG) {
            this.dispatchErrorLog.splice(0, this.dispatchErrorLog.length - MAX_DISPATCH_ERROR_LOG);
        }
        return entry;
    }

    getDispatchErrorLog() {
        return this.dispatchErrorLog.map((entry) => cloneDiagnosticValue(entry));
    }

    clearDispatchErrorLog() {
        this.dispatchErrorLog = [];
    }
}
