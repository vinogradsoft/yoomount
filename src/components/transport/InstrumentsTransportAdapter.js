import ComponentTransportAdapter from "./ComponentTransportAdapter";
import FreeCommandExecutor from "../FreeCommandExecutor";
import {normalizeHostedPluginRef} from "../HostedPluginReference";
import {
    INSTRUMENTS_TOGGLE_PLUGIN,
    resolvePlatformUiMessageDescriptor
} from "../../bus/PlatformUiMessageNames";
import {
    INSTRUMENTS_MOVE_ITEM,
    INSTRUMENTS_SELECT_ITEM,
    resolveInstrumentsIntentDescriptor
} from "../InstrumentsIntentNames";
import {
    REGISTER_COMPLETE,
    resolveRuntimeMessageDescriptor
} from "../../bus/RuntimeMessageNames";

export default class InstrumentsTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "PANEL_RUNTIME"
        });
        this.freeCommandExecutor = new FreeCommandExecutor({
            targetIdentityError: "Instrument command target identity must be declared in target",
            dataTargetMismatchError: "Instrument command data target must match command target"
        });
        if (component != null && typeof component.setCommandExecutor === "function") {
            component.setCommandExecutor(this);
        }
    }

    setSender(sender) {
        super.setSender(sender);
        this.freeCommandExecutor.setSender(sender);
        return sender;
    }

    getSupportedRuntimeProfiles() {
        return ["panel-docked"];
    }

    getDefaultRuntimeProfile() {
        return "panel-docked";
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [INSTRUMENTS_MOVE_ITEM]: resolveInstrumentsIntentDescriptor(INSTRUMENTS_MOVE_ITEM),
                [INSTRUMENTS_SELECT_ITEM]: resolveInstrumentsIntentDescriptor(INSTRUMENTS_SELECT_ITEM),
                [INSTRUMENTS_TOGGLE_PLUGIN]: resolvePlatformUiMessageDescriptor(INSTRUMENTS_TOGGLE_PLUGIN)
            },
            publish: {},
            subscribe: {
                [REGISTER_COMPLETE]: resolveRuntimeMessageDescriptor(REGISTER_COMPLETE)
            }
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [INSTRUMENTS_MOVE_ITEM]: this.acceptMoveItem.bind(this),
                [INSTRUMENTS_SELECT_ITEM]: this.acceptSelectItem.bind(this),
                [INSTRUMENTS_TOGGLE_PLUGIN]: this.acceptTogglePlugin.bind(this)
            },
            subscribe: {
                [REGISTER_COMPLETE]: this.handlePluginRegistered.bind(this)
            }
        };
    }

    acceptMoveItem(event) {
        let payload = this.resolveIntentMeta(event);
        let sourceItemId = payload != null && typeof payload.sourceItemId === "string"
            ? payload.sourceItemId
            : null;
        let targetItemId = payload != null && typeof payload.targetItemId === "string"
            ? payload.targetItemId
            : null;
        if (sourceItemId == null || targetItemId == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.moveItemById === "function"
            ? component.moveItemById(sourceItemId, targetItemId, payload.position)
            : false;
    }

    acceptSelectItem(event) {
        let payload = this.resolveIntentMeta(event);
        let itemId = payload != null && typeof payload.itemId === "string"
            ? payload.itemId
            : null;
        if (itemId == null) {
            return false;
        }

        let component = this.getComponent();
        if (component == null || typeof component.selectItemById !== "function") {
            return false;
        }
        if (typeof component.getSelectedItemId === "function" && component.getSelectedItemId() === itemId) {
            return true;
        }
        return component.selectItemById(itemId);
    }

    acceptTogglePlugin(event) {
        let pluginRef = this.resolvePlacementPluginRef(event);
        if (pluginRef == null) {
            return false;
        }
        let component = this.getComponent();
        return component != null && typeof component.togglePlugin === "function"
            ? component.togglePlugin(pluginRef)
            : false;
    }

    handlePluginRegistered(event) {
        let pluginRef = this.resolvePlacementPluginRef(event);
        if (pluginRef == null) {
            return false;
        }
        let component = this.getComponent();
        return component != null && typeof component.handlePluginRegistered === "function"
            ? component.handlePluginRegistered(pluginRef)
            : false;
    }

    executeInstrumentCommand(commandSpec = null) {
        if (this.isSplitPaneToggleCommand(commandSpec)) {
            return this.executeSplitPaneToggleCommand(commandSpec);
        }
        return this.freeCommandExecutor.execute(commandSpec);
    }

    isSplitPaneToggleCommand(commandSpec = null) {
        let command = commandSpec != null ? commandSpec.command : null;
        return command != null
            && typeof command === "object"
            && !Array.isArray(command)
            && command.kind === "split-pane-toggle";
    }

    executeSplitPaneToggleCommand(commandSpec = null) {
        let target = normalizeHostedPluginRef(commandSpec != null ? commandSpec.target : null);
        let command = commandSpec != null ? commandSpec.command : null;
        let data = command != null && command.data != null && typeof command.data === "object" && !Array.isArray(command.data)
            ? command.data
            : {};
        let paneId = typeof data.paneId === "string" && data.paneId.length > 0
            ? data.paneId
            : null;
        if (target == null || paneId == null) {
            return false;
        }

        let component = this.resolveCommandTargetComponent(target);
        if (component == null || typeof component.requestTogglePaneVisibility !== "function") {
            return false;
        }

        let options = {};
        if (Object.prototype.hasOwnProperty.call(data, "sizePx")) {
            options.fallbackSizePx = data.sizePx;
        }
        return component.requestTogglePaneVisibility(paneId, options);
    }

    resolveCommandTargetComponent(target = null) {
        let sender = this.getSender();
        let bus = sender != null && typeof sender.getBus === "function"
            ? sender.getBus()
            : null;
        let resolver = bus != null && typeof bus.getPluginInstanceResolver === "function"
            ? bus.getPluginInstanceResolver()
            : null;
        let participant = resolver != null && typeof resolver.resolve === "function"
            ? resolver.resolve(target)
            : null;
        return participant != null && typeof participant.getComponent === "function"
            ? participant.getComponent()
            : participant;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }

    resolvePlacementPluginRef(event) {
        let meta = this.resolveMessageMeta(event);
        return meta != null && meta.target != null ? meta.target : null;
    }
}
