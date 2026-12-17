/** Address of a specific plugin instance on one bus. */
export interface Target {
    /** @minLength 1 */
    pluginId: string;
    /** @minLength 1 */
    instanceId: string;
}

/** An unambiguous plugin can be selected without an instance ID. */
export interface PluginTarget {
    /** @minLength 1 */
    pluginId: string;
    instanceId?: string | null;
}

export type MessageFamily = "command" | "request" | "fact" | "event";
export type SubscriptionScope = "exact" | "branch" | "global";
export type PluginType = "visible" | "hidden" | "system";

export interface MessageDescriptor<F extends MessageFamily = MessageFamily> {
    family?: F;
    /** A dot-separated room path. Use scope on subscriptions to include descendants.
     * @pattern ^(?!(?:=|exact:|branch:))(?!.*[./]\*{1,2}$).+$
     */
    room?: string;
    semantic?: string;
    transient?: boolean;
    [key: string]: unknown;
}

export interface Transport {
    accept?:
        | Record<
              string,
              MessageDescriptor<"command" | "request"> & {
                  deferredPolicy?: string;
                  deferredBufferLimit?: number;
                  deferredBufferTtlMs?: number;
              }
          >
        | string[];
    publish?: Record<string, MessageDescriptor> | string[];
    subscribe?:
        | Record<
              string,
              MessageDescriptor<"event" | "fact"> & {
                  scope?: SubscriptionScope;
              }
          >
        | string[];
}

export interface ComponentRuntime {
    /** @minLength 1 */
    pluginId: string;
    instanceId?: string;
    room?: string;
    transport?: Transport;
    capabilities?: unknown[];
}

export interface PluginManifest {
    identity: {
        /** @minLength 1 */
        id: string;
        version?: string;
        title?: string;
        [key: string]: unknown;
    };
    runtime?: {
        visual?: boolean;
        singleton?: boolean;
        lazyLoad?: boolean;
        deferredEndpointAllowed?: boolean;
        supportedProfiles?: string[];
        defaultProfile?: string;
        room?: string;
        [key: string]: unknown;
    };
    transport?: Transport;
    capabilities?: unknown[];
    config?: {defaults?: Record<string, unknown>; [key: string]: unknown};
    [key: string]: unknown;
}

export interface PluginCatalogItem {
    pluginId?: string;
    self?: {src: string; type?: string; [key: string]: unknown};
    manifest?: PluginManifest;
    manifestRef?: string | {src: string; exportName?: string};
    [key: string]: unknown;
}

export interface PluginAssemblyItem {
    target: PluginTarget;
    activation?: {eager?: boolean; [key: string]: unknown};
    config?: Record<string, unknown>;
    overrides?: Record<string, unknown>;
    [key: string]: unknown;
}

export interface RoleTemplate {
    html: string;
    roles?: Record<string, string>;
    defaultRole?: string | null;
    requiredRoles?: readonly string[];
}

export interface ThemeConfig {
    templatePack?: string;
    templatePacks?: string[];
    templates?: Record<string, RoleTemplate>;
}

export interface TabContext {
    contextId: string;
    title?: string;
    content?: TabContent;
    closable?: boolean;
    disabled?: boolean;
    modified?: boolean;
    readOnly?: boolean;
    [key: string]: unknown;
}

export interface Pane {
    id: string;
    sizePx?: number;
    minSizePx?: number;
    maxSizePx?: number;
    [key: string]: unknown;
}

export interface CollectionItem {
    id: string;
    label?: string;
    disabled?: boolean;
    [key: string]: unknown;
}

export interface TreeNode extends CollectionItem {
    children?: TreeNode[];
    expanded?: boolean;
}

export interface RangeState {
    min?: number;
    max?: number;
    value?: number;
    label?: string;
}

/** Extend this interface by declaration merging to add factory-registered components. */
export interface ComponentStates {
    TopBar: Record<string, unknown>;
    ColorPicker: {value?: string; alpha?: number; label?: string; disabled?: boolean};
    DockArea: {position?: string; [key: string]: unknown};
    MenuBar: {items?: unknown[]; [key: string]: unknown};
    Instruments: {slots?: unknown[]; [key: string]: unknown};
    List: {items?: CollectionItem[]; displayMode?: "list" | "dropdown"; selectedItemId?: string | null};
    ModalDialog: {
        title?: string;
        message?: string;
        open?: boolean;
        visible?: boolean;
        closeOnEscape?: boolean;
        closeOnBackdrop?: boolean;
        variant?: string;
        size?: string;
        actions?: unknown[];
    };
    Palettes: {slots?: unknown[]; [key: string]: unknown};
    ProgressBar: RangeState & {indeterminate?: boolean};
    Slider: RangeState & {step?: number; disabled?: boolean};
    SplitPane: {panes?: Pane[]; orientation?: "horizontal" | "vertical"; [key: string]: unknown};
    TabbedPane: {
        activeContextId?: string | null;
        disabledContextIds?: string[];
        contexts?: TabContext[];
        closeMode?: "closable" | "locked";
        contentSwitchStrategy?: "retain-mounted" | "active-mounted" | "shared-editor";
        [key: string]: unknown;
    };
    Table: {
        columns?: (CollectionItem & {widthPx?: number})[];
        rows?: {id: string; cells: Record<string, unknown>; [key: string]: unknown}[];
        [key: string]: unknown;
    };
    Tree: {nodes?: TreeNode[]; selectedNodeId?: string | null; [key: string]: unknown};
    EditorShell: Record<string, unknown>;
    ExternalPluginHost: {target?: PluginTarget; runtimeProfile?: string; visible?: boolean; [key: string]: unknown};
    FileDropZone: {multiple?: boolean; accept?: string[]; maxSizeBytes?: number; [key: string]: unknown};
    HtmlSnippet: {html?: string; label?: string; text?: string; description?: string; [key: string]: unknown};
    HtmlSelectionInspector: {surfaceTarget?: Target; attributeControls?: {attribute: string; [key: string]: unknown}[]};
    HtmlSurface: {documentHtml?: string; resourceUri?: string; viewportId?: string; [key: string]: unknown};
    HorizontalDndStrip: {items?: unknown[]; [key: string]: unknown};
    HorizontalDndItem: {label?: string; [key: string]: unknown};
}

export type ComponentName = keyof ComponentStates;

/** Insertion point in the parent template, e.g. center or pane:editor.
 * @minLength 1
 */
export type Role = string;

interface LayoutNode {
    runtime?: ComponentRuntime;
    roleOverrides?: Record<string, string>;
    children?: ComponentNode[];
}

export type TabContent = {
    [K in ComponentName]: LayoutNode & {component: K; state?: ComponentStates[K]; role?: Role};
}[ComponentName];

export type ComponentNode = TabContent & {role: Role};

export type QueueConfig = {type: "local"} | {type: "worker"; url: string};

export interface MessageFilters {
    allow?: string[];
    allowFamilies?: string[];
    allowRooms?: string[];
    excludeNames?: string[];
    excludeFamilies?: string[];
    excludeRooms?: string[];
}

export interface RecorderConfig extends MessageFilters {
    enabled?: boolean;
    mode?: "macro-record" | "trace-all-bus";
    logKey?: string;
    max?: number;
    phases?: ("send" | "dispatch")[];
    recordableFamilies?: MessageFamily[];
    [key: string]: unknown;
}

export interface ReplayConfig extends MessageFilters {
    delayMs?: number;
    [key: string]: unknown;
}

export interface YoomountConfig {
    $schema?: string;
    name?: string;
    title?: string;
    description?: string;
    layout?: LayoutNode;
    theme?: ThemeConfig;
    styles?: {css?: {href: string; [key: string]: unknown}[]};
    plugins?: {catalog?: PluginCatalogItem[]; assembly?: PluginAssemblyItem[]};
    queueTransport?: QueueConfig | string;
    automation?: {
        recordReplay?: {
            recorder?: RecorderConfig;
            replay?: ReplayConfig;
            presets?: {id: string; [key: string]: unknown}[];
            [key: string]: unknown;
        };
        [key: string]: unknown;
    };
}
