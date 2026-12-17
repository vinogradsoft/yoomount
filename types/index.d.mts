import type {
    MessageFamily,
    PluginManifest,
    PluginType,
    QueueConfig,
    RecorderConfig,
    ReplayConfig,
    RoleTemplate,
    SubscriptionScope,
    Target,
    ThemeConfig,
    Transport,
    YoomountConfig
} from "./config.mjs";
import type * as components from "./components.mjs";

export type * from "./config.mjs";
export * as components from "./components.mjs";
export type ConfigSource = YoomountConfig | bootstrap.ConfigProvider;
export interface AppOptions {
    bootstrap?: bootstrap.PlatformBootstrap;
    debugTarget?: object | null;
}
export interface Runtime {
    frame: components.Frame;
    bus: bus.Bus;
    config: bootstrap.RuntimeConfig;
    theme: theme.ThemeManager;
    onDestroy(callback: () => void): () => boolean;
    destroy(): boolean;
}
export interface Application {
    start(source?: ConfigSource): Promise<Runtime>;
    mount(target: string | HTMLElement, source?: ConfigSource): Promise<Runtime>;
    startDefault(args?: Map<string, string>): Promise<Runtime>;
    createStaticProvider(
        config?: YoomountConfig,
        options?: {queueTransport?: QueueConfig}
    ): bootstrap.StaticConfigProvider;
    createUrlProvider(options: {url: string; queueTransport?: QueueConfig}): bootstrap.JsonUrlConfigProvider;
    getBootstrap(): bootstrap.PlatformBootstrap;
}

export function createYoomountApp(options?: AppOptions): Application;
export function mount(target: string | HTMLElement, source?: ConfigSource, options?: AppOptions): Promise<Runtime>;
export function startYoomountApp(source?: ConfigSource, options?: AppOptions): Promise<Runtime>;
export function startDefaultYoomountApp(options?: AppOptions): Promise<Runtime>;
export function startYoomountWithArgs(args: Map<string, string>, options?: AppOptions): Promise<Runtime>;
export function createDefaultPlatformBootstrap(): bootstrap.PlatformBootstrap;
export function createDefaultYoomountArgs(): Map<string, string>;
export function createBootstrapDebugApi(): Record<string, unknown>;
export function exposeBootstrapDebugApi(target?: object | null): Record<string, unknown> | null;
export const app: {
    mount: typeof mount;
    createYoomountApp: typeof createYoomountApp;
    startYoomountApp: typeof startYoomountApp;
    startDefaultYoomountApp: typeof startDefaultYoomountApp;
    startYoomountWithArgs: typeof startYoomountWithArgs;
    createDefaultPlatformBootstrap: typeof createDefaultPlatformBootstrap;
    createDefaultYoomountArgs: typeof createDefaultYoomountArgs;
    createBootstrapDebugApi: typeof createBootstrapDebugApi;
    exposeBootstrapDebugApi: typeof exposeBootstrapDebugApi;
};

export interface Diagnostics {
    issues: {code: string; message: string; severity: string; details?: unknown}[];
}

export interface LayoutDiagnostics extends Diagnostics {
    healthy: boolean;
    summary: {children: number; runtimeNodes: number; issues: number; errors: number; warnings: number};
}

export namespace bootstrap {
    type ComponentConstructor = new () => components.Component;
    class ComponentFactory {
        constructor(registry?: Record<string, ComponentConstructor>);
        register(name: string, type: ComponentConstructor): this;
        register(type: ComponentConstructor): this;
        has(name: string): boolean;
        resolve(name: string): ComponentConstructor | null;
        create(name: string): components.Component;
    }
    class PlatformBootstrap {
        constructor(options?: {
            componentFactory?: ComponentFactory;
            frameFactory?: () => components.Frame;
            [key: string]: unknown;
        });
        start(source?: ConfigSource): Promise<Runtime>;
        mount(target: string | HTMLElement, source?: ConfigSource): Promise<Runtime>;
    }
    class RuntimeConfig {
        constructor(options?: {jsonObject?: YoomountConfig; queueTransport?: QueueConfig});
        getJsonObject(): YoomountConfig;
        getQueueTransportConfig(): QueueConfig;
        getLayoutDiagnostics(): LayoutDiagnostics;
        getPluginAssemblyDiagnostics(): Diagnostics;
        getThemeDiagnostics(): Diagnostics;
    }
    abstract class ConfigProvider {
        abstract load(): Promise<RuntimeConfig>;
    }
    class StaticConfigProvider extends ConfigProvider {
        constructor(config?: YoomountConfig, options?: {queueTransport?: QueueConfig});
        load(): Promise<RuntimeConfig>;
    }
    class JsonUrlConfigProvider extends ConfigProvider {
        constructor(options: {url: string; queueTransport?: QueueConfig});
        load(): Promise<RuntimeConfig>;
    }
    class PluginManifestModuleLoader {
        loadManifest(ref: string | {src: string; exportName?: string}): Promise<PluginManifest>;
    }
}

export interface MessageMeta {
    source?: Target;
    target?: Partial<Target>;
    messageId?: string;
    correlationId?: string;
    causationId?: string;
    [key: string]: unknown;
}

export interface MessageOptions<M = MessageMeta> {
    meta?: M;
    family?: MessageFamily;
    room?: string;
    priority?: number;
    semantic?: string;
    transient?: boolean;
    sessionId?: string;
}
export interface Message<M = MessageMeta> extends MessageOptions<M> {
    name: string;
}
export interface Job<M = MessageMeta> {
    head: "job";
    body: Message<M>;
}
export interface Sender {
    sendMessage(message: Job): void;
}
export interface TransportHandlers {
    accept?: Record<string, (message: Message) => void>;
    subscribe?: Record<string, (message: Message) => void>;
}
export interface Plugin {
    getName(): string;
    getType?(): PluginType;
    getInstanceId?(): string | null;
    setSender?(sender: Sender): void;
    getTransportMessageDescriptors?(): Transport;
    getTransportHandlers?(): TransportHandlers;
    getComponent?(): components.Component;
}
export interface QueueTransport {
    addEventListener(type: "message", listener: (event: {data: Message}) => void): void;
    removeEventListener(type: "message", listener: (event: {data: Message}) => void): void;
    postMessage(job: Job): void;
    dispose(): void;
}
export interface RouteSummary {
    name: string | null;
    room: string | null;
    family: string | null;
    routeFound: boolean;
    owner: Target | null;
    ownerRouting: {targetResolved: boolean; error: string | null} | null;
    subscriberCount: number;
    recipientCount: number;
    deliveryScopes: SubscriptionScope[];
}
export interface BusRecord {
    phase: string;
    normalizedName: string;
    raw?: Job;
    payload: Job | Message;
    causality?: MessageMeta;
    [key: string]: unknown;
}
export type MessageObservation =
    {phase: "send"; ts: number; payload: Job} | {phase: "dispatch"; ts: number; payload: Message};
export interface ReplayPreview {
    ok: boolean;
    replayableCount: number;
    skipped: {index: number; reason: string}[];
    missingHandlers: unknown[];
    validationErrors: unknown[];
}
export namespace bus {
    function createJobMessage<M extends MessageMeta = MessageMeta>(name: string, options?: MessageOptions<M>): Job<M>;
    function createBusReplayPreflight(bus: Bus, records: BusRecord[], options?: ReplayConfig): ReplayPreview;
    function replayBusRecords(
        bus: Bus,
        records: BusRecord[],
        options?: ReplayConfig
    ): Promise<{
        ok: boolean;
        replayedCount: number;
        replayedNames: string[];
        preflight: ReplayPreview;
    }>;
    function getBusTraceChain(records: BusRecord[], correlationId: string): {messages: BusRecord[]} | null;
    class Bus {
        constructor(options?: {queueTransport?: QueueTransport; causalityPolicy?: object});
        getSender(): Sender;
        isDisposed(): boolean;
        dispose(): boolean;
        getQueueTransport(): QueueTransport;
        registerPlugin<T extends Plugin>(plugin: T): T;
        unregisterPlugin(plugin: Plugin): Plugin | null;
        getPluginInstanceResolver(): {
            resolve(target: Partial<Target>): Plugin | null;
            resolveByInstanceId(instanceId: string): Plugin | null;
        };
        getPluginRuntimeCoordinator(): {
            subscribeDeclaredMessages(plugin: Plugin): void;
            unsubscribeDeclaredMessages(plugin: Plugin): void;
        };
        getDeferredPluginRuntime(): {
            getByInstanceId(id: string): {definitionState: string; bufferedCount: number} | null;
            getBufferedMessages(target: Target): Message[];
            getBufferedSummary(target: Target): Record<string, unknown>;
        };
        getMessageDiagnostics(message: Message): {routeSummary: RouteSummary};
        getDispatchErrorLog(): unknown[];
        setRecorderConfig(config: (RecorderConfig & {onRecord?: (record: BusRecord) => void}) | null): void;
        getRecorderConfig(): RecorderConfig | null;
        observeMessages(listener: (observation: MessageObservation) => void): () => boolean;
        setReplayConfig(config: ReplayConfig): void;
        getReplayConfig(): ReplayConfig | null;
        getRecordReplayLog(key?: string): BusRecord[] | null;
        ensureRecordReplayLog(key?: string): BusRecord[];
    }
    class DomBoundExternalPlugin implements Plugin {
        constructor(options: {
            pluginId: string;
            instanceId?: string;
            title?: string;
            html?: string;
            type?: PluginType;
            room?: string;
            transport?: Transport;
            handlers?: TransportHandlers;
        });
        getName(): string;
        getType(): PluginType;
        getInstanceId(): string | null;
        getSender(): Sender | null;
        setSender(sender: Sender): void;
        getTransportMessageDescriptors(): Transport;
        getTransportHandlers(): TransportHandlers;
        send(name: string, meta?: MessageMeta, options?: MessageOptions): boolean;
        sendCommandTo(target: Target, name: string, meta?: MessageMeta, options?: MessageOptions): boolean;
        onMount(element: HTMLElement, context: object): void;
        onUnmount(element: HTMLElement, context: object): void;
        onLayout(element: HTMLElement, context: object): void;
    }
}

export namespace theme {
    function createRoleTemplate(template: RoleTemplate): RoleTemplate;
    function createDataRoleTemplate(
        template: Omit<RoleTemplate, "roles"> & {
            roles?: string[] | Record<string, string>;
        }
    ): RoleTemplate;
    const STUDIO_THEME_TEMPLATE_DESCRIPTORS: Record<string, RoleTemplate>;
    class ThemeManager {
        static getInstance(): ThemeManager;
        getTheme(): ThemeConfig | null;
        setTheme(theme: ThemeConfig | null): boolean;
        setTemplate(name: string, template: RoleTemplate): void;
    }
}

/** Experimental. The planning protocol is subject to change. */
export const planning: Readonly<Record<string, unknown>>;
