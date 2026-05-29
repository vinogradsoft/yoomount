import Frame from "../components/Frame";
import Bus from "../bus/Bus";
import PLUGIN_DEFINITION_REPLAY_POLICY_PACK from "../bus/PluginDefinitionReplayPolicyPack";
import PLATFORM_UI_REPLAY_POLICY_PACK from "../bus/PlatformUiReplayPolicyPack";
import {createReplayContributionRegistry} from "../bus/ReplayContributionRegistry";
import {createRuntimePluginDefinitionDescriptor} from "../bus/RuntimePluginDefinitionDescriptor";
import {assignPluginDefinitionDescriptor} from "../bus/PluginDefinitionDescriptor";
import DocumentHeadAssetLoader from "./DocumentHeadAssetLoader";
import FrameEnvironment from "./FrameEnvironment";
import PluginCatalogManifestResolver from "./PluginCatalogManifestResolver";
import PluginBootstrapPublisher from "./PluginBootstrapPublisher";
import {normalizePluginAssemblyConfig} from "./PluginAssemblyConfig";
import {createPluginReplayPolicyPack} from "./PluginReplayPolicyPack";
import {normalizeRecordReplayConfig} from "./RecordReplayAssemblyConfig";
import ReplayPresetCatalog from "./ReplayPresetCatalog";
import RuntimeConfig from "./RuntimeConfig";
import StaticConfigProvider from "./StaticConfigProvider";
import createQueueTransport from "../bus/QueueTransportFactory";
import ComponentTransportParticipantFactory from "../components/transport/ComponentTransportParticipantFactory";
import ThemeManager from "../components/ui/ThemeManager";
import {normalizeRuntimeThemeConfig} from "./RuntimeThemeConfig";

const RUNTIME_PARTICIPANT_KEY = Symbol("platform-runtime-participant");
const RUNTIME_CHILD_REGISTRATION_LISTENER_KEY = Symbol("platform-runtime-child-registration-listener");
const RUNTIME_CHILD_REMOVAL_LISTENER_KEY = Symbol("platform-runtime-child-removal-listener");
const RUNTIME_REGISTERED_COMPONENT_KEY = Symbol("platform-runtime-registered-component");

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
            : (queueTransport, runtimeConfig = null) => new Bus({
                queueTransport: queueTransport,
                causalityPolicy: runtimeConfig != null && typeof runtimeConfig.getCausalityPolicyConfig === "function"
                    ? runtimeConfig.getCausalityPolicyConfig()
                    : null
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
        this.assertRuntimeConfigDiagnosticsHealthy(config);

        this.applyRuntimeThemeConfig(config);
        let frame = this.frameFactory();
        let bus = this.createBus(config);
        let environment = this.createEnvironment(
            typeof config.getFrameEnvironmentDefinition === "function"
                ? config.getFrameEnvironmentDefinition()
                : config.getJsonObject()
        );

        this.applyRecordReplayAssembly(config, bus);
        frame.setRuntimeConfig(config);
        frame.setBus(bus);
        this.exposeDebugBus(bus);
        this.loadSystemStyles(config.getJsonObject().styles);
        this.publishConfiguredPlugins(config, bus);
        this.bindEnvironmentToRuntime(environment, bus, frame);
        frame.buildFromEnvironment(environment);
        frame.setVisible(true);

        return {
            frame: frame,
            config: config,
            bus: bus
        };
    }

    assertRuntimeConfigDiagnosticsHealthy(config) {
        let failures = [];

        this.appendRuntimeDiagnosticFailure(
            failures,
            "assembly",
            config != null && typeof config.getPluginAssemblyDiagnostics === "function"
                ? config.getPluginAssemblyDiagnostics()
                : null
        );
        this.appendRuntimeDiagnosticFailure(
            failures,
            "layout",
            config != null && typeof config.getLayoutDiagnostics === "function"
                ? config.getLayoutDiagnostics()
                : null
        );
        this.appendRuntimeDiagnosticFailure(
            failures,
            "theme",
            config != null && typeof config.getThemeDiagnostics === "function"
                ? config.getThemeDiagnostics()
                : null
        );

        if (failures.length > 0) {
            throw new Error("Runtime config diagnostics failed: " + failures.join("; "));
        }
    }

    appendRuntimeDiagnosticFailure(failures, name, diagnostics = null) {
        if (diagnostics == null || diagnostics.healthy !== false) {
            return false;
        }

        let issueCodes = Array.isArray(diagnostics.issues)
            ? diagnostics.issues.map((issue) => issue != null
                && typeof issue.code === "string"
                && issue.code.length > 0
                ? issue.code
                : "unknown")
            : [];
        failures.push(name + ": " + (issueCodes.length > 0 ? issueCodes.join(", ") : "unhealthy"));
        return true;
    }

    createBus(runtimeConfigOrQueueTransportConfig = null) {
        let runtimeConfig = runtimeConfigOrQueueTransportConfig != null
            && typeof runtimeConfigOrQueueTransportConfig.getQueueTransportConfig === "function"
            ? runtimeConfigOrQueueTransportConfig
            : null;
        let queueTransportConfig = runtimeConfig != null
            ? runtimeConfig.getQueueTransportConfig()
            : runtimeConfigOrQueueTransportConfig;
        let queueTransport = this.createQueueTransport(queueTransportConfig);
        let bus = this.busFactory(queueTransport, runtimeConfig);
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
        let pluginAssemblyConfig = this.resolvePluginAssemblyConfig(config);
        let policyPacks = [
            PLATFORM_UI_REPLAY_POLICY_PACK,
            PLUGIN_DEFINITION_REPLAY_POLICY_PACK
        ];

        for (let i = 0; i < selectedPresets.length; i++) {
            let preset = selectedPresets[i];
            if (preset != null && preset.policyPack != null) {
                policyPacks.push(preset.policyPack);
            }
        }

        let pluginPolicyPack = createPluginReplayPolicyPack(pluginAssemblyConfig);
        if (pluginPolicyPack != null) {
            policyPacks.push(pluginPolicyPack);
        }

        let replayContributionRegistry = policyPacks.length > 0
            ? createReplayContributionRegistry({
                policyPacks: policyPacks
            })
            : null;

        if (replayContributionRegistry != null) {
            bus.setReplayContributionRegistry(replayContributionRegistry);
        }

        bus.setReplayConfig(this.resolveReplayAssemblyConfig(
            replayConfig,
            selectedPresets,
            replayContributionRegistry
        ));
        bus.setRecorderConfig(this.resolveRecorderAssemblyConfig(
            replayConfig,
            selectedPresets,
            replayContributionRegistry
        ));
        bus.setRecordReplayDebugConfig(replayConfig.debug);
    }

    resolveReplayPresets(inputs) {
        return this.replayPresetCatalog.resolvePresets(inputs);
    }

    resolveRecorderAssemblyConfig(replayConfig, presets = [], replayContributionRegistry = null) {
        let recorder = replayConfig != null && replayConfig.recorder != null && typeof replayConfig.recorder === "object"
            ? replayConfig.recorder
            : null;

        if (recorder == null || recorder.enabled === false) {
            return null;
        }

        let mode = typeof recorder.mode === "string" && recorder.mode.length > 0
            ? recorder.mode
            : "macro-record";
        let allow = this.resolveRecorderAllowlist(recorder, presets, replayContributionRegistry);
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

    resolveReplayAssemblyConfig(replayConfig, presets = [], replayContributionRegistry = null) {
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
        let allow = this.resolveReplayAllowlist(config, presets, replayContributionRegistry);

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

    resolveRecorderAllowlist(recorder, presets = [], replayContributionRegistry = null) {
        if (Array.isArray(recorder.allow) && recorder.allow.length > 0) {
            return recorder.allow.slice();
        }

        let profileName = typeof recorder.allowlistProfile === "string" && recorder.allowlistProfile.length > 0
            ? recorder.allowlistProfile
            : "default";
        let names = this.resolvePresetAllowlist(profileName, presets);

        if (names.length === 0) {
            return [];
        }

        let registryAllow = replayContributionRegistry != null
            && typeof replayContributionRegistry.getDefaultMacroRecordAllowlist === "function"
            ? replayContributionRegistry.getDefaultMacroRecordAllowlist()
            : [];

        return mergeUniqueStringArray(registryAllow, names);
    }

    resolveReplayAllowlist(replay, presets = [], replayContributionRegistry = null) {
        if (Array.isArray(replay.allow) && replay.allow.length > 0) {
            return replay.allow.slice();
        }

        let profileName = typeof replay.allowlistProfile === "string" && replay.allowlistProfile.length > 0
            ? replay.allowlistProfile
            : "default";
        let names = this.resolvePresetAllowlist(profileName, presets);

        if (names.length === 0) {
            return [];
        }

        let registryAllow = replayContributionRegistry != null
            && typeof replayContributionRegistry.getDefaultMacroReplayAllowlist === "function"
            ? replayContributionRegistry.getDefaultMacroReplayAllowlist()
            : [];

        return mergeUniqueStringArray(registryAllow, names);
    }

    resolvePresetAllowlist(profileName = "default", presets = []) {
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

    applyRuntimeThemeConfig(config = null) {
        let themeConfig = config != null && typeof config.getThemeConfig === "function"
            ? config.getThemeConfig()
            : normalizeRuntimeThemeConfig(config != null && typeof config.getJsonObject === "function"
                ? config.getJsonObject()
                : null);
        if (themeConfig == null || themeConfig.declared !== true) {
            return false;
        }
        let templates = themeConfig != null && themeConfig.templates != null
            ? themeConfig.templates
            : {};
        return ThemeManager.getInstance().setTheme({
            templates: Object.assign({}, templates)
        });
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

    bindEnvironmentToRuntime(environment, bus, rootComponent = null) {
        let componentTransportParticipantFactory = this.componentTransportParticipantFactory;
        let unregisterRuntimeComponent = (component) => {
            if (component == null
                || typeof component !== "object"
                || component[RUNTIME_REGISTERED_COMPONENT_KEY] !== true) {
                return null;
            }

            let participant = component[RUNTIME_PARTICIPANT_KEY] || component;
            if (typeof bus.unregisterPlugin !== "function") {
                return null;
            }
            component[RUNTIME_REGISTERED_COMPONENT_KEY] = false;
            let removed = bus.unregisterPlugin(participant);
            let definitionRegistry = typeof bus.getPluginDefinitionRegistry === "function"
                ? bus.getPluginDefinitionRegistry()
                : null;
            let definition = participant != null && typeof participant.getDefinitionDescriptor === "function"
                ? participant.getDefinitionDescriptor()
                : null;
            if (definitionRegistry != null
                && definition != null
                && typeof definitionRegistry.remove === "function") {
                definitionRegistry.remove(definition);
            }
            return removed;
        };
        let unregisterRuntimeComponentTree = (component) => {
            let children = this.resolveRuntimeChildren(component);
            for (let i = children.length - 1; i >= 0; i--) {
                unregisterRuntimeComponentTree(children[i]);
            }
            return unregisterRuntimeComponent(component);
        };
        let registerRuntimeComponent = (component, {requireRuntimeIdentity = false} = {}) => {
            if (component == null || typeof component !== "object") {
                return null;
            }

            if (typeof component.setBus === "function") {
                component.setBus(bus);
            }

            let participant = null;
            if (this.shouldRegisterRuntimeParticipant(component, requireRuntimeIdentity)) {
                participant = this.resolveRuntimeParticipant(component, componentTransportParticipantFactory);
                let instanceRegistry = typeof bus.getPluginInstanceRegistry === "function"
                    ? bus.getPluginInstanceRegistry()
                    : null;
                let participantInstanceId = instanceRegistry != null && typeof instanceRegistry.resolveInstanceId === "function"
                    ? instanceRegistry.resolveInstanceId(participant)
                    : null;
                let registered = component[RUNTIME_REGISTERED_COMPONENT_KEY] === true
                    ? true
                    : participantInstanceId != null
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
                if (definition != null) {
                    if (registered !== true) {
                        bus.registerPlugin(participant);
                    }
                    component[RUNTIME_REGISTERED_COMPONENT_KEY] = true;
                }
            }

            this.bindRuntimeChildLifecycle(component, registerRuntimeComponentTree, unregisterRuntimeComponentTree);
            return participant;
        };
        let registerRuntimeComponentTree = (component, options = {}) => {
            let participant = registerRuntimeComponent(component, options);
            let children = this.resolveRuntimeChildren(component);
            for (let i = 0; i < children.length; i++) {
                registerRuntimeComponentTree(children[i], {
                    requireRuntimeIdentity: true
                });
            }
            return participant;
        };

        this.bindRuntimeChildLifecycle(rootComponent, registerRuntimeComponentTree, unregisterRuntimeComponentTree);

        environment.addCreationListener({
            complete(event) {
                let component = event.getValue();
                if (component === rootComponent) {
                    registerRuntimeComponent(component, {
                        requireRuntimeIdentity: true
                    });
                }
            },
            componentCreated(event) {
                let component = event.getValue();
                registerRuntimeComponent(component);
            }
        });
    }

    hasRuntimePluginIdentity(component) {
        return component != null
            && typeof component.getRuntimePluginId === "function"
            && component.getRuntimePluginId() != null;
    }

    shouldRegisterRuntimeParticipant(component, requireRuntimeIdentity = false) {
        return requireRuntimeIdentity !== true
            || this.hasRuntimePluginIdentity(component)
            || component[RUNTIME_PARTICIPANT_KEY] != null;
    }

    resolveRuntimeChildren(component) {
        if (component == null || typeof component.getChildComponents !== "function") {
            return [];
        }
        let children = component.getChildComponents();
        if (!Array.isArray(children)) {
            return [];
        }
        return children.filter((child) => child != null && typeof child === "object");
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

    bindRuntimeChildLifecycle(component, registerRuntimeComponentTree, unregisterRuntimeComponentTree) {
        let registered = this.bindRuntimeChildRegistration(component, registerRuntimeComponentTree);
        let unregistered = this.bindRuntimeChildUnregistration(component, unregisterRuntimeComponentTree);
        return registered || unregistered;
    }

    bindRuntimeChildRegistration(component, registerRuntimeComponentTree) {
        if (component == null
            || typeof component !== "object"
            || component[RUNTIME_CHILD_REGISTRATION_LISTENER_KEY] != null
            || typeof component.addPropertyChangeListener !== "function") {
            return false;
        }

        let listener = {
            firePropertyChange(event) {
                let child = event != null && typeof event.getNewValue === "function"
                    ? event.getNewValue()
                    : null;
                registerRuntimeComponentTree(child, {
                    requireRuntimeIdentity: true
                });
            }
        };
        Object.defineProperty(component, RUNTIME_CHILD_REGISTRATION_LISTENER_KEY, {
            configurable: true,
            enumerable: false,
            writable: true,
            value: listener
        });
        component.addPropertyChangeListener(listener, component.contextSupport.COMPONENT_ADDED);
        return true;
    }

    bindRuntimeChildUnregistration(component, unregisterRuntimeComponentTree) {
        if (component == null
            || typeof component !== "object"
            || component[RUNTIME_CHILD_REMOVAL_LISTENER_KEY] != null
            || typeof component.addPropertyChangeListener !== "function") {
            return false;
        }

        let listener = {
            firePropertyChange(event) {
                let child = event != null && typeof event.getNewValue === "function"
                    ? event.getNewValue()
                    : null;
                unregisterRuntimeComponentTree(child);
            }
        };
        Object.defineProperty(component, RUNTIME_CHILD_REMOVAL_LISTENER_KEY, {
            configurable: true,
            enumerable: false,
            writable: true,
            value: listener
        });
        component.addPropertyChangeListener(listener, component.contextSupport.COMPONENT_REMOVED);
        return true;
    }

    loadSystemStyles(styles) {
        if (styles == null || !Object.prototype.hasOwnProperty.call(styles, "css")) {
            return [];
        }
        return this.assetLoader.appendAll(normalizeDescriptors(styles.css), "link");
    }

    resolvePluginAssemblyConfig(config = null) {
        return config != null && typeof config.getPluginAssemblyConfig === "function"
            ? config.getPluginAssemblyConfig()
            : normalizePluginAssemblyConfig(config != null && typeof config.getJsonObject === "function"
                ? config.getJsonObject().plugins
                : null);
    }

    syncConfiguredPluginAssembly(config, bus) {
        let pluginAssemblyConfig = this.resolvePluginAssemblyConfig(config);
        let assemblyRegistry = bus != null && typeof bus.getPluginAssemblyRegistry === "function"
            ? bus.getPluginAssemblyRegistry()
            : null;

        if (assemblyRegistry != null && typeof assemblyRegistry.replaceAll === "function") {
            assemblyRegistry.replaceAll(pluginAssemblyConfig != null ? pluginAssemblyConfig.assembly : []);
        }

        return pluginAssemblyConfig;
    }

    publishConfiguredPlugins(config, bus) {
        let sender = bus.getSender();
        let publisher = this.pluginPublisherFactory(sender);
        let pluginAssemblyConfig = this.syncConfiguredPluginAssembly(config, bus);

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
