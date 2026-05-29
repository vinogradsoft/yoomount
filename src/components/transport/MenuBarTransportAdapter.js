import ComponentTransportAdapter from "./ComponentTransportAdapter";
import FreeCommandExecutor from "../FreeCommandExecutor";
import PluginPlacementCommunicator from "../PluginPlacementCommunicator";
import {assertHostedPluginRefUsesTarget} from "../HostedPluginReference";
import {
    CREATE_MENU_ITEMS,
    REMOVE_MENU_ITEMS,
    resolvePlatformUiMessageDescriptor,
    UPDATE_MENU_ITEMS
} from "../../bus/PlatformUiMessageNames";

export default class MenuBarTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "MENU_BAR_RUNTIME"
        });
        this.freeCommandExecutor = new FreeCommandExecutor({
            targetIdentityError: "Menu command target identity must be declared in target",
            dataTargetMismatchError: "Menu command data target must match command target"
        });
        this.pluginPlacementCommunicator = new PluginPlacementCommunicator();
        if (component != null && typeof component.setCommandExecutor === "function") {
            component.setCommandExecutor(this);
        }
    }

    setSender(sender) {
        super.setSender(sender);
        this.freeCommandExecutor.setSender(sender);
        this.pluginPlacementCommunicator.sender = sender || null;
        return sender;
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [CREATE_MENU_ITEMS]: resolvePlatformUiMessageDescriptor(CREATE_MENU_ITEMS),
                [UPDATE_MENU_ITEMS]: resolvePlatformUiMessageDescriptor(UPDATE_MENU_ITEMS),
                [REMOVE_MENU_ITEMS]: resolvePlatformUiMessageDescriptor(REMOVE_MENU_ITEMS)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [CREATE_MENU_ITEMS]: this.acceptCreateMenuItems.bind(this),
                [UPDATE_MENU_ITEMS]: this.acceptUpdateMenuItems.bind(this),
                [REMOVE_MENU_ITEMS]: this.acceptRemoveMenuItems.bind(this)
            },
            subscribe: {}
        };
    }

    acceptCreateMenuItems(event) {
        let component = this.getComponent();
        let payload = this.resolveMenuMutationPayload(event);
        return component != null && payload != null && typeof component.createMenuItems === "function"
            ? component.createMenuItems(payload)
            : false;
    }

    acceptUpdateMenuItems(event) {
        let component = this.getComponent();
        let payload = this.resolveMenuMutationPayload(event);
        return component != null && payload != null && typeof component.updateMenuItems === "function"
            ? component.updateMenuItems(payload)
            : false;
    }

    acceptRemoveMenuItems(event) {
        let component = this.getComponent();
        let payload = this.resolveMenuMutationPayload(event);
        return component != null && payload != null && typeof component.removeMenuItems === "function"
            ? component.removeMenuItems(payload)
            : false;
    }

    resolveMenuMutationPayload(event) {
        if (event != null
            && typeof event === "object"
            && event.meta != null
            && typeof event.meta === "object"
            && !Array.isArray(event.meta)) {
            return event.meta;
        }
        return null;
    }

    executeMenuCommand(commandSpec = null) {
        if (commandSpec == null || typeof commandSpec !== "object") {
            return false;
        }

        assertHostedPluginRefUsesTarget(commandSpec, "Menu command target identity must be declared in target");

        if (commandSpec.type === "plugin-placement") {
            return this.pluginPlacementCommunicator.communication(null, {
                target: commandSpec.target,
                placementArea: commandSpec.placementArea
            });
        }

        return this.freeCommandExecutor.execute(commandSpec);
    }
}
