import Instruments from "../Instruments";
import ColorPicker from "../ColorPicker";
import Frame from "../Frame";
import List from "../List";
import ModalDialog from "../ModalDialog";
import MenuBar from "../MenuBar";
import Palettes from "../Palettes";
import ProgressBar from "../ProgressBar";
import Slider from "../Slider";
import SplitPane from "../SplitPane";
import TabbedPane from "../TabbedPane";
import Table from "../Table";
import Tree from "../Tree";
import ExternalPluginHost from "../ExternalPluginHost";
import HtmlSelectionInspector from "../HtmlSelectionInspector";
import HtmlSurface from "../HtmlSurface";
import FrameTransportAdapter from "./FrameTransportAdapter";
import InstrumentsTransportAdapter from "./InstrumentsTransportAdapter";
import HtmlSurfaceTransportAdapter from "./HtmlSurfaceTransportAdapter";
import ListTransportAdapter from "./ListTransportAdapter";
import ModalDialogTransportAdapter from "./ModalDialogTransportAdapter";
import MenuBarTransportAdapter from "./MenuBarTransportAdapter";
import PalettesTransportAdapter from "./PalettesTransportAdapter";
import ColorPickerTransportAdapter from "./ColorPickerTransportAdapter";
import ProgressBarTransportAdapter from "./ProgressBarTransportAdapter";
import SliderTransportAdapter from "./SliderTransportAdapter";
import SplitPaneTransportAdapter from "./SplitPaneTransportAdapter";
import TabbedPaneTransportAdapter from "./TabbedPaneTransportAdapter";
import TableTransportAdapter from "./TableTransportAdapter";
import TreeTransportAdapter from "./TreeTransportAdapter";
import ExternalPluginHostTransportAdapter from "./ExternalPluginHostTransportAdapter";
import HtmlSelectionInspectorTransportAdapter from "./HtmlSelectionInspectorTransportAdapter";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveComponentNames(component = null) {
    if (component == null || typeof component !== "object") {
        return [];
    }

    let names = [];
    if (component.constructor != null) {
        let constructorName = resolveString(component.constructor.name);
        if (constructorName != null) {
            names.push(constructorName);
        }
    }

    if (typeof component.getName === "function") {
        let componentName = resolveString(component.getName());
        if (componentName != null && names.indexOf(componentName) === -1) {
            names.push(componentName);
        }
    }

    return names;
}

function normalizeEntry(componentType, participantType = null) {
    let resolvedComponentType = componentType;
    let resolvedParticipantType = participantType;

    if (componentType != null
        && typeof componentType === "object"
        && !Array.isArray(componentType)) {
        resolvedComponentType = componentType.componentType || componentType.component || componentType.name;
        resolvedParticipantType = componentType.participantType
            || componentType.participant
            || componentType.adapterType
            || componentType.adapter;
    }

    if ((typeof resolvedComponentType !== "function" && resolveString(resolvedComponentType) == null)
        || typeof resolvedParticipantType !== "function") {
        return null;
    }

    return {
        componentType: resolvedComponentType,
        participantType: resolvedParticipantType
    };
}

export default class ComponentTransportParticipantFactory {

    constructor(registry = null) {
        this.entries = [];
        this.registerDefaults();
        this.registerAll(registry);
    }

    registerDefaults() {
        this.register(Frame, FrameTransportAdapter);
        this.register(TabbedPane, TabbedPaneTransportAdapter);
        this.register(MenuBar, MenuBarTransportAdapter);
        this.register(Palettes, PalettesTransportAdapter);
        this.register(SplitPane, SplitPaneTransportAdapter);
        this.register(Instruments, InstrumentsTransportAdapter);
        this.register(ColorPicker, ColorPickerTransportAdapter);
        this.register(List, ListTransportAdapter);
        this.register(ModalDialog, ModalDialogTransportAdapter);
        this.register(ProgressBar, ProgressBarTransportAdapter);
        this.register(Slider, SliderTransportAdapter);
        this.register(Table, TableTransportAdapter);
        this.register(Tree, TreeTransportAdapter);
        this.register(ExternalPluginHost, ExternalPluginHostTransportAdapter);
        this.register(HtmlSelectionInspector, HtmlSelectionInspectorTransportAdapter);
        this.register(HtmlSurface, HtmlSurfaceTransportAdapter);
        return this;
    }

    register(componentType, participantType = null) {
        let entry = normalizeEntry(componentType, participantType);
        if (entry == null) {
            throw new Error("ComponentTransportParticipantFactory cannot register a participant without component and adapter constructors");
        }

        this.entries.push(entry);
        return this;
    }

    registerAll(registry = null) {
        if (registry == null) {
            return this;
        }

        if (registry instanceof Map) {
            for (let [componentType, participantType] of registry) {
                this.register(componentType, participantType);
            }
            return this;
        }

        if (Array.isArray(registry)) {
            for (let i = 0; i < registry.length; i++) {
                let entry = registry[i];
                if (Array.isArray(entry)) {
                    this.register(entry[0], entry[1]);
                } else {
                    this.register(entry);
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

    create(component = null) {
        let entry = this.resolve(component);
        return entry != null
            ? new entry.participantType(component)
            : null;
    }

    resolve(component = null) {
        for (let i = this.entries.length - 1; i >= 0; i--) {
            let entry = this.entries[i];
            if (this.matches(entry.componentType, component)) {
                return entry;
            }
        }

        return null;
    }

    matches(componentType, component = null) {
        if (component == null || typeof component !== "object") {
            return false;
        }

        if (typeof componentType === "function") {
            return component instanceof componentType;
        }

        let name = resolveString(componentType);
        return name != null && resolveComponentNames(component).indexOf(name) !== -1;
    }
}
