import Frame from "../components/Frame";
import Bus from "../bus/Bus";
import {createReplayContributionRegistry} from "../bus/ReplayContributionRegistry";
import {createRuntimePluginDefinitionDescriptor} from "../bus/RuntimePluginDefinitionDescriptor";
import {assignPluginDefinitionDescriptor} from "../bus/PluginDefinitionDescriptor";
import DocumentHeadAssetLoader from "./DocumentHeadAssetLoader";
import FrameEnvironment from "./FrameEnvironment";
import PluginCatalogManifestResolver from "./PluginCatalogManifestResolver";
import PluginBootstrapPublisher from "./PluginBootstrapPublisher";
import {normalizePluginAssemblyConfig} from "./PluginAssemblyConfig";
import {normalizeRecordReplayConfig} from "./RecordReplayAssemblyConfig";
import ReplayPresetCatalog from "./ReplayPresetCatalog";
import RuntimeConfig from "./RuntimeConfig";
import StaticConfigProvider from "./StaticConfigProvider";
import createQueueTransport from "../bus/QueueTransportFactory";
import ComponentTransportParticipantFactory from "../components/transport/ComponentTransportParticipantFactory";

const RUNTIME_PARTICIPANT_KEY = Symbol("platform-runtime-participant");
const RUNTIME_CHILD_LISTENER_KEY = Symbol("platform-runtime-child-listener");

function normalizeDescriptors(descriptors) {
    if (Array.isArray(descriptors)) {
        return descriptors;
    }
    if (descriptors != null && typeof descriptors === "object") {
        return [descriptors];
    }
    return [];
}

function mergeUniqueStringArray(...inputs) {
    let seen = new Set();
    let merged = [];

    for (let i = 0; i < inputs.length; i++) {
        let values = Array.isArray(inputs[i]) ? inputs[i] : [];
        for (let j = 0; j < values.length; j++) {
            let value = typeof values[j] === "string" && values[j].length > 0
                ? values[j]
                : null;
            if (value == null || seen.has(value)) {
                continue;
            }
            seen.add(value);
            merged.push(value);
        }
    }

    return merged;
}

export default class PlatformBootstrap {

    constructor({
        frameFactory = null,
        busFactory = null,
        queueTransportFactory = null,
        assetLoader = new DocumentHeadAssetLoader(),
        componentFactory = null,
        environmentFactory = null,
        componentTransportParticipantFactory = null,
        pluginPublisherFactory = null,
        replayPresetCatalog = null,
        pluginCatalogManifestResolver = null
    } = {}) {
        this.frameFactory = typeof frameFactory === "function"
            ? frameFactory
            : () => new Frame();
        this.busFactory = typeof busFactory === "function"
            ? busFactory
            : (queueTransport) => new Bus({
                queueTransport: queueTransport
            });
        this.queueTransportFactory = typeof queueTransportFactory === "function"
            ? queueTransportFactory
            : (queueTransportConfig) => createQueueTransport(queueTransportConfig);
        this.assetLoader = assetLoader;
        this.componentFactory = componentFactory;
        this.environmentFactory = typeof environmentFactory === "function"
            ? environmentFactory
            : () => new FrameEnvironment(this.componentFactory || undefined);
        this.componentTransportParticipantFactory = this.resolveComponentTransportParticipantFactory(
            componentTransportParticipantFactory
        );
        this.pluginPublisherFactory = typeof pluginPublisherFactory === "function"
            ? pluginPublisherFactory
            : (sender) => new PluginBootstrapPublisher(sender);
        this.replayPresetCatalog = replayPresetCatalog instanceof ReplayPresetCatalog
            ? replayPresetCatalog
            : new ReplayPresetCatalog();
        this.pluginCatalogManifestResolver = pluginCatalogManifestResolver instanceof PluginCatalogManifestResolver
            ? pluginCatalogManifestResolver
            : new PluginCatalogManifestResolver();
    }

    start(source) {
        let provider = this.resolveProvider(source);
        return provider.load()
            .then((config) => this.prepareConfig(config))
            .then((config) => this.bootstrap(config));
    }

    async prepareConfig(config) {
        if (config == null || typeof config.getJsonObject !== "function") {
            return config;
        }

        let jsonObject = config.getJsonObject();
        let resolvedJsonObject = this.pluginCatalogManifestResolver != null
            && typeof this.pluginCatalogManifestResolver.resolveJsonObject === "function"
            ? await this.pluginCatalogManifestResolver.resolveJsonObject(jsonObject)
            : jsonObject;

        if (resolvedJsonObject === jsonObject) {
            return config;
        }

        return new RuntimeConfig({
            jsonObject: resolvedJsonObject,
            queueTransport: typeof config.getQueueTransportConfig === "function"
                ? config.getQueueTransportConfig()
                : null
        });
    }

    bootstrap(config) {
        let frame = this.frameFactory();
        let bus = this.createBus(config.getQueueTransportConfig());
        let environment = this.createEnvironment(config.getJsonObject());

        this.applyRecordReplayAssembly(config, bus);
        frame.setRuntimeConfig(config);
        frame.setBus(bus);
        this.exposeDebugBus(bus);
        this.loadSystemStyles(config.getJsonObject().styles);
        this.bindEnvironmentToRuntime(environment, bus);
        frame.buildFromEnvironment(environment);
        frame.setVisible(true);
        this.publishConfiguredPlugins(config, bus);

        return {
            frame: frame,
            config: config,
            bus: bus
        };
    }

    createBus(queueTransportConfig = null) {
        let queueTransport = this.createQueueTransport(queueTransportConfig);
        let bus = this.busFactory(queueTransport);
        if (bus == null || typeof bus.getSender !== "function") {
            throw new Error("PlatformBootstrap busFactory must return a Bus-like instance");
        }
        return bus;
    }

    createQueueTransport(queueTransportConfig = null) {
        let queueTransport = this.queueTransportFactory(queueTransportConfig);
        if (queueTransport == null
            || typeof queueTransport.postMessage !== "function"
            || typeof queueTransport.addEventListener !== "function"
            || typeof queueTransport.removeEventListener !== "function") {
            throw new Error("PlatformBootstrap queueTransportFactory must return a transport-like instance");
        }
        return queueTransport;
    }

    applyRecordReplayAssembly(config, bus) {
        let replayConfig = config != null && typeof config.getRecordReplayConfig === "function"
            ? config.getRecordReplayConfig()
            : normalizeRecordReplayConfig();
        let selectedPresets = this.resolveReplayPresets(replayConfig.presets);
        let policyPacks = [];

        for (let i = 0; i < selectedPresets.length; i++) {
            let preset = selectedPresets[i];
            if (preset != null && preset.policyPack != null) {
                policyPacks.push(preset.policyPack);
            }
        }

        if (policyPacks.length > 0) {
            bus.setReplayContributionRegistry(createReplayContributionRegistry({
                policyPacks: policyPacks
            }));
        }

        bus.setReplayConfig(this.resolveReplayAssemblyConfig(replayConfig, selectedPresets));
        bus.setRecorderConfig(this.resolveRecorderAssemblyConfig(replayConfig, selectedPresets));
        bus.setRecordReplayDebugConfig(replayConfig.debug);
    }

    resolveReplayPresets(inputs) {
        return this.replayPresetCatalog.resolvePresets(inputs);
    }

    resolveRecorderAssemblyConfig(replayConfig, presets = []) {
        let recorder = replayConfig != null && replayConfig.recorder != null && typeof replayConfig.recorder === "object"
            ? replayConfig.recorder
            : null;

        if (recorder == null || recorder.enabled === false) {
            return null;
        }

        let mode = typeof recorder.mode === "string" && recorder.mode.length > 0
            ? recorder.mode
            : "macro-record";
        let allow = this.resolveRecorderAllowlist(recorder, presets);
        let config = {
            ...recorder,
            enabled: recorder.enabled !== false,
            mode: mode
        };

        if (allow.length > 0) {
            config.allow = allow;
        }

        this.applyPresetFilterDefaults(config, presets, "recorderDefaults");

        return config;
    }

    resolveReplayAssemblyConfig(replayConfig, presets = []) {
        let replay = replayConfig != null && replayConfig.replay != null && typeof replayConfig.replay === "object"
            ? replayConfig.replay
            : null;
        let config = replay != null
            ? {
                ...replay
            }
            : {
                allowlistProfile: "default",
                allow: [],
                delayMs: 0
            };
        let allow = this.resolveReplayAllowlist(config, presets);

        if (allow.length > 0) {
            config.allow = allow;
        }

        this.applyPresetFilterDefaults(config, presets, "replayDefaults");

        return config;
    }

    applyPresetFilterDefaults(config, presets = [], presetKey = "") {
        if (config == null || typeof config !== "object") {
            return config;
        }

        let allowFamilies = Array.isArray(config.allowFamilies) && config.allowFamilies.length > 0
            ? config.allowFamilies.slice()
            : this.resolvePresetFilterValues(presets, presetKey, "allowFamilies");
        let allowRooms = Array.isArray(config.allowRooms) && config.allowRooms.length > 0
            ? config.allowRooms.slice()
            : this.resolvePresetFilterValues(presets, presetKey, "allowRooms");
        let excludeNames = Array.isArray(config.excludeNames) && config.excludeNames.length > 0
            ? config.excludeNames.slice()
            : this.resolvePresetFilterValues(presets, presetKey, "excludeNames");
        let excludeFamilies = Array.isArray(config.excludeFamilies) && config.excludeFamilies.length > 0
            ? config.excludeFamilies.slice()
            : this.resolvePresetFilterValues(presets, presetKey, "excludeFamilies");
        let excludeRooms = Array.isArray(config.excludeRooms) && config.excludeRooms.length > 0
            ? config.excludeRooms.slice()
            : this.resolvePresetFilterValues(presets, presetKey, "excludeRooms");

        config.allowFamilies = allowFamilies;
        config.allowRooms = allowRooms;
        config.excludeNames = excludeNames;
        config.excludeFamilies = excludeFamilies;
        config.excludeRooms = excludeRooms;
        return config;
    }

    resolvePresetFilterValues(presets = [], presetKey = "", valueKey = "") {
        let values = [];

        for (let i = 0; i < presets.length; i++) {
            let preset = presets[i];
            let defaults = preset != null && typeof preset === "object" && preset[presetKey] != null && typeof preset[presetKey] === "object"
                ? preset[presetKey]
                : null;
            values.push(defaults != null ? defaults[valueKey] : null);
        }

        return mergeUniqueStringArray(...values);
    }

    resolveRecorderAllowlist(recorder, presets = []) {
        if (Array.isArray(recorder.allow) && recorder.allow.length > 0) {
            return recorder.allow.slice();
        }

        let profileName = typeof recorder.allowlistProfile === "string" && recorder.allowlistProfile.length > 0
            ? recorder.allowlistProfile
            : "default";
        let names = new Set();

        for (let i = 0; i < presets.length; i++) {
            let preset = presets[i];
            let allowlists = preset != null && preset.macroRecordAllowlists != null && typeof preset.macroRecordAllowlists === "object"
                ? preset.macroRecordAllowlists
                : null;
            let values = allowlists != null && Array.isArray(allowlists[profileName])
                ? allowlists[profileName]
                : [];

            for (let j = 0; j < values.length; j++) {
                if (typeof values[j] === "string" && values[j].length > 0) {
                    names.add(values[j]);
                }
            }
        }

        return Array.from(names);
    }

    resolveReplayAllowlist(replay, presets = []) {
        if (Array.isArray(replay.allow) && replay.allow.length > 0) {
            return replay.allow.slice();
        }

        let profileName = typeof replay.allowlistProfile === "string" && replay.allowlistProfile.length > 0
            ? replay.allowlistProfile
            : "default";
        let names = new Set();

        for (let i = 0; i < presets.length; i++) {
            let preset = presets[i];
            let allowlists = preset != null && preset.macroRecordAllowlists != null && typeof preset.macroRecordAllowlists === "object"
                ? preset.macroRecordAllowlists
                : null;
            let values = allowlists != null && Array.isArray(allowlists[profileName])
                ? allowlists[profileName]
                : [];

            for (let j = 0; j < values.length; j++) {
                if (typeof values[j] === "string" && values[j].length > 0) {
                    names.add(values[j]);
                }
            }
        }

        return Array.from(names);
    }

    createEnvironment(definition) {
        let environment = this.environmentFactory();
        environment.setDefinition(definition);
        return environment;
    }

    resolveComponentTransportParticipantFactory(factory = null) {
        if (factory == null) {
            return new ComponentTransportParticipantFactory();
        }

        if (factory instanceof ComponentTransportParticipantFactory
            || (typeof factory === "object" && typeof factory.create === "function")) {
            return factory;
        }

        return new ComponentTransportParticipantFactory(factory);
    }

    bindEnvironmentToRuntime(environment, bus) {
        let componentTransportParticipantFactory = this.componentTransportParticipantFactory;
        let registerRuntimeComponent = (component, {requireRuntimeIdentity = false} = {}) => {
            if (component == null || typeof component !== "object") {
                return null;
            }
            if (requireRuntimeIdentity
                && (typeof component.getRuntimePluginId !== "function" || component.getRuntimePluginId() == null)) {
                return null;
            }

            component.setBus(bus);
            let participant = this.resolveRuntimeParticipant(component, componentTransportParticipantFactory);
            let instanceRegistry = typeof bus.getPluginInstanceRegistry === "function"
                ? bus.getPluginInstanceRegistry()
                : null;
            let participantInstanceId = instanceRegistry != null && typeof instanceRegistry.resolveInstanceId === "function"
                ? instanceRegistry.resolveInstanceId(participant)
                : null;
            let registered = participantInstanceId != null
                ? instanceRegistry.getInstanceById(participantInstanceId) != null
                : instanceRegistry != null && typeof instanceRegistry.hasInstance === "function"
                    ? instanceRegistry.hasInstance(participant)
                    : false;
            let definitionRegistry = typeof bus.getPluginDefinitionRegistry === "function"
                ? bus.getPluginDefinitionRegistry()
                : null;
            let definition = createRuntimePluginDefinitionDescriptor(participant);
            assignPluginDefinitionDescriptor(participant, definition);
            if (definitionRegistry != null
                && typeof definitionRegistry.upsert === "function"
                && definition != null) {
                definitionRegistry.upsert(definition);
            }
            if (definition != null && registered !== true) {
                bus.registerPlugin(participant);
            }

            this.bindRuntimeChildRegistration(component, registerRuntimeComponent);
            return participant;
        };

        environment.addCreationListener({
            componentCreated(event) {
                let component = event.getValue();
                registerRuntimeComponent(component);
            }
        });
    }

    resolveRuntimeParticipant(component, componentTransportParticipantFactory) {
        if (component == null || typeof component !== "object") {
            return null;
        }
        if (component[RUNTIME_PARTICIPANT_KEY] != null) {
            return component[RUNTIME_PARTICIPANT_KEY];
        }

        let participant = componentTransportParticipantFactory.create(component) || component;
        Object.defineProperty(component, RUNTIME_PARTICIPANT_KEY, {
            configurable: true,
            enumerable: false,
            writable: true,
            value: participant
        });
        return participant;
    }

    bindRuntimeChildRegistration(component, registerRuntimeComponent) {
        if (component == null
            || typeof component !== "object"
            || component[RUNTIME_CHILD_LISTENER_KEY] != null
            || typeof component.addPropertyChangeListener !== "function") {
            return false;
        }

        let listener = {
            firePropertyChange(event) {
                let child = event != null && typeof event.getNewValue === "function"
                    ? event.getNewValue()
                    : null;
                registerRuntimeComponent(child, {
                    requireRuntimeIdentity: true
                });
            }
        };
        Object.defineProperty(component, RUNTIME_CHILD_LISTENER_KEY, {
            configurable: true,
            enumerable: false,
            writable: true,
            value: listener
        });
        component.addPropertyChangeListener(listener, component.contextSupport.COMPONENT_ADDED);
        return true;
    }

    loadSystemStyles(styles) {
        if (styles == null || !Object.prototype.hasOwnProperty.call(styles, "css")) {
            return [];
        }
        return this.assetLoader.appendAll(normalizeDescriptors(styles.css), "link");
    }

    publishConfiguredPlugins(config, bus) {
        let sender = bus.getSender();
        let publisher = this.pluginPublisherFactory(sender);
        let pluginAssemblyConfig = config != null && typeof config.getPluginAssemblyConfig === "function"
            ? config.getPluginAssemblyConfig()
            : normalizePluginAssemblyConfig(config != null && typeof config.getJsonObject === "function"
                ? config.getJsonObject().plugins
                : null);
        let assemblyRegistry = bus != null && typeof bus.getPluginAssemblyRegistry === "function"
            ? bus.getPluginAssemblyRegistry()
            : null;

        if (assemblyRegistry != null && typeof assemblyRegistry.replaceAll === "function") {
            assemblyRegistry.replaceAll(pluginAssemblyConfig != null ? pluginAssemblyConfig.assembly : []);
        }

        return publisher.publishAll(pluginAssemblyConfig);
    }

    exposeDebugBus(bus) {
        if (typeof globalThis !== "undefined") {
            globalThis.__CH_DEBUG_BUS__ = bus;
        }
    }

    resolveProvider(source) {
        if (source && typeof source.load === "function") {
            return source;
        }
        return new StaticConfigProvider(source);
    }
}
