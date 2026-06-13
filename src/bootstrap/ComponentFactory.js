import TopBar from "../components/TopBar";
import ColorPicker from "../components/ColorPicker";
import DockArea from "../components/DockArea";
import MenuBar from "../components/MenuBar";
import Instruments from "../components/Instruments";
import List from "../components/List";
import ModalDialog from "../components/ModalDialog";
import Palettes from "../components/Palettes";
import ProgressBar from "../components/ProgressBar";
import Slider from "../components/Slider";
import SplitPane from "../components/SplitPane";
import TabbedPane from "../components/TabbedPane";
import Table from "../components/Table";
import Tree from "../components/Tree";
import EditorShell from "../components/EditorShell";
import ExternalPluginHost from "../components/ExternalPluginHost";
import FileDropZone from "../components/FileDropZone";
import HtmlSnippet from "../components/HtmlSnippet";
import HtmlSelectionInspector from "../components/HtmlSelectionInspector";
import HtmlSurface from "../components/HtmlSurface";
import HorizontalDndStrip from "../components/HorizontalDndStrip";
import HorizontalDndItem from "../components/HorizontalDndItem";

export default class ComponentFactory {

    constructor(registry = null) {
        this.mapFactory = new Map();
        this.registerDefaults();
        this.registerAll(registry);
    }

    registerDefaults() {
        this.register('TopBar', TopBar);
        this.register('ColorPicker', ColorPicker);
        this.register('DockArea', DockArea);
        this.register('MenuBar', MenuBar);
        this.register('Instruments', Instruments);
        this.register('List', List);
        this.register('ModalDialog', ModalDialog);
        this.register('Palettes', Palettes);
        this.register('ProgressBar', ProgressBar);
        this.register('Slider', Slider);
        this.register('SplitPane', SplitPane);
        this.register('TabbedPane', TabbedPane);
        this.register('Table', Table);
        this.register('Tree', Tree);
        this.register('EditorShell', EditorShell);
        this.register('ExternalPluginHost', ExternalPluginHost);
        this.register('FileDropZone', FileDropZone);
        this.register('HtmlSnippet', HtmlSnippet);
        this.register('HtmlSelectionInspector', HtmlSelectionInspector);
        this.register('HtmlSurface', HtmlSurface);
        this.register('HorizontalDndStrip', HorizontalDndStrip);
        this.register('HorizontalDndItem', HorizontalDndItem);
    }

    register(componentName, componentType = null) {
        let resolvedType = componentType;
        let resolvedName = componentName;

        if (typeof componentName === "function" && componentType == null) {
            resolvedType = componentName;
            resolvedName = componentName.componentName || componentName.name;
        }

        if (typeof resolvedName !== "string" || resolvedName.length < 1) {
            throw new Error("ComponentFactory cannot register a component without a name");
        }
        if (typeof resolvedType !== "function") {
            throw new Error('ComponentFactory cannot register component "' + resolvedName + '" without a constructor');
        }

        this.mapFactory.set(resolvedName, resolvedType);
        return this;
    }

    registerAll(registry = null) {
        if (registry == null) {
            return this;
        }

        if (registry instanceof Map) {
            for (let [name, componentType] of registry) {
                this.register(name, componentType);
            }
            return this;
        }

        if (Array.isArray(registry)) {
            for (let i = 0; i < registry.length; i++) {
                let entry = registry[i];
                if (typeof entry === "function") {
                    this.register(entry);
                } else if (entry != null && typeof entry === "object") {
                    this.register(entry.name || entry.componentName, entry.component || entry.componentType);
                }
            }
            return this;
        }

        if (typeof registry === "object") {
            for (let name of Object.getOwnPropertyNames(registry)) {
                this.register(name, registry[name]);
            }
        }

        return this;
    }

    has(componentName) {
        return typeof componentName === "string" && this.mapFactory.has(componentName);
    }

    resolve(componentName) {
        return typeof componentName === "string"
            ? this.mapFactory.get(componentName) || null
            : null;
    }

    create(componentName) {
        let componentProto = this.resolve(componentName);
        if (componentProto == null) {
            throw new Error('ComponentFactory cannot resolve component "' + componentName + '"');
        }
        return new componentProto();
    }
}
