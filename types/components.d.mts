import type {bus, Sender} from "./index.mjs";
import type {ComponentStates, RoleTemplate, TabContext, Target, YoomountConfig} from "./config.mjs";

export interface StateListener<T> {
    stateChanged(event: {getSource(): T}): void;
}
export class AbstractModel {
    addStateChangedListener(listener: StateListener<this>): void;
    removeStateChangedListener(listener: StateListener<this>): void;
    getStateChangedListenerCount(): number;
    fireStateChanged(): void;
}

export class ComponentUI {
    getBuiltinRoleTemplate(): RoleTemplate;
    installUI(component: Component): void;
    uninstallUI(component: Component): void;
    installDomListeners(component: Component): void;
    uninstallDomListeners(component: Component): void;
    transform(component: Component): void;
    resolveRoleTarget(component: Component, role: string): HTMLElement | null;
}
export class Component {
    getName(): string;
    setName(name: string): void;
    getId(): string;
    setId(id: string): void;
    getParent(): Container | null;
    getRole(): string | null;
    getRoleTarget(role: string): HTMLElement | null;
    getRoleTemplate(): RoleTemplate | null;
    setRoleTemplate(template: RoleTemplate | null): void;
    getHtml(): {get(): HTMLElement};
    getUI(): ComponentUI;
    setUI(ui: ComponentUI): void;
    getBus(): bus.Bus | null;
    getSender(): Sender | null;
    canRequestRuntimeCommand(name: string, room?: string | null): boolean;
    getRuntimePluginId(): string | null;
    getRuntimeInstanceId(): string | null;
    getRuntimeRoom(): string | null;
    getDraggableProgram(): DraggableProgram | null;
    setDraggableProgram(program: DraggableProgram | null): void;
    setVisible(visible: boolean): void;
    isVisible(): boolean;
    isDocumentInserted(): boolean;
    addDocumentChangedListener(listener: {insert?(): void; remove?(): void}): void;
    removeDocumentChangedListener(listener: object): void;
    toConfig(): object;
}

export class Container extends Component {
    getChildComponents(): Component[];
    getChildrenInRole(role: string): Component[];
    getChildInRole(role: string, index?: number): Component | null;
    getChildByRuntimeTarget(target: Partial<Target>, role?: string): Component | null;
    add(component: Component): void;
    addTo(role: string, component: Component): void;
    insertChild<T extends Component>(child: T, role?: string, index?: number): T;
    removeComponent(child: Component): boolean;
    setRoleOverride(role: string, selector: string | null): void;
    setDropZoneProgram(name: string, program: DropZoneProgram): void;
    getDropZoneProgram(name: string): DropZoneProgram | null;
}
export class Frame extends Container {
    toConfig(): YoomountConfig;
}
export class TopBar extends Container {}
export class MenuBar extends Container {}
export class EditorShell extends Container {}
export class DockArea extends Container {}
export class ExternalPluginHost extends Container {
    getHostedPluginContext(): object | null;
}
export class HtmlSurface extends Container {
    selectNodeById(id: string): boolean;
}
export class HtmlSnippet extends Container {
    getSnippetHtml(): string;
    setSnippetHtml(html: string): boolean;
}
export class HtmlSelectionInspector extends Container {}
export class FileDropZone extends Container {}
export class ModalDialog extends Container {
    getTitle(): string;
    setTitle(title: string): boolean;
}
export class SplitPane extends Container {
    getOrientation(): "horizontal" | "vertical";
    setOrientation(orientation: "horizontal" | "vertical"): boolean;
    setPaneSizePx(paneId: string, sizePx: number | null): boolean;
}
export class TabbedPane extends Container {
    getActiveContextId(): string | null;
    getContextDescriptors(): {contextId: string; label: string; [key: string]: unknown}[];
    openContext(context: TabContext): {index: number; contextId: string | null};
    closeContext(id: string): boolean;
    selectContext(id: string): boolean;
    updateContext(id: string, patch: Partial<TabContext>): boolean;
    moveContext(source: string, target: string, position?: "before" | "after"): boolean;
    moveContextToIndex(id: string, index: number): boolean;
    requestSelectContext(id: string): boolean;
    requestCloseContext(id: string): boolean;
    requestMoveContext(id: string, target: string, position?: "before" | "after"): boolean;
}
export class List extends Container {
    getSelectedItemId(): string | null;
}
export class Tree extends Container {
    getSelectedNodeId(): string | null;
}
export class Table extends Container {
    getCellDescriptor(row: string, column: string): object | null;
}
export class ColorPicker extends Container {
    getValue(): string;
    setValue(value: string): boolean;
}
export class SliderModel {
    addStateChangedListener(listener: StateListener<this>): void;
    removeStateChangedListener(listener: StateListener<this>): void;
    getValue(): number;
    setValue(value: number): boolean;
}
export class Slider extends Container {
    constructor(config?: ComponentStates["Slider"]);
    getValue(): number;
    setValue(value: number): boolean;
    requestSetValue(value: number): boolean;
    setRange(range: {min?: number; max?: number; step?: number}): boolean;
    getLabel(): string;
    setLabel(label: string): boolean;
    getModel(): SliderModel;
}
export class ProgressBar extends Container {
    constructor(config?: ComponentStates["ProgressBar"]);
    getValue(): number;
    setValue(value: number): boolean;
    getProgressRatio(): number;
    setIndeterminate(value: boolean): boolean;
}

export interface Ghost {
    draggable: HTMLElement;
    default: HTMLElement;
    dropzoneElement?: HTMLElement;
}
export type DropArguments = [
    item: Component,
    source: Container,
    oldIndex: number,
    oldRole: string,
    destination: Container,
    newIndex: number,
    newRole: string,
    context?: object,
    event?: DragEvent
];
export class DraggableProgram {
    constructor(name: string);
    getName(): string;
    dragCondition(target: Element, component: Component): boolean;
    createGhost(component: Component): Ghost;
    getDataTransferFormats(component: Component): string[];
    convertFormat(component: Component, format: string): unknown;
    dragend(component: Component): void;
}
export class DropZoneProgram {
    constructor(threshold?: number, direction?: "horizontal" | "vertical");
    getAcceptable(): string[];
    dropCondition(...args: DropArguments): boolean;
    drop(...args: DropArguments): boolean;
    prepareDrop(...args: DropArguments): unknown;
}
export class HorizontalDndItem extends Container {
    constructor(data?: {label?: string});
    getLabel(): string;
    setLabel(label: string): void;
}
export class HorizontalDndStrip extends Container {
    getItems(): HorizontalDndItem[];
    getItem(index: number): HorizontalDndItem | null;
    insertItem(item: HorizontalDndItem, index?: number): HorizontalDndItem | null;
    moveItemToIndex(id: string, index: number): boolean;
}
export function createDndTemplateDiagnostics(component: Component): object;
