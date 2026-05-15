import ComponentTransportAdapter from "./ComponentTransportAdapter";
import FreeCommandCommunicator from "../FreeCommandCommunicator";
import PluginPlacementCommunicator from "../PluginPlacementCommunicator";
import {resolveAcceptedMessageDescriptors} from "../../bus/PluginDefinitionDescriptor";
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
        this.freeCommandCommunicator = new FreeCommandCommunicator();
        this.pluginPlacementCommunicator = new PluginPlacementCommunicator();
        if (component != null && typeof component.setCommandExecutor === "function") {
            component.setCommandExecutor(this);
        }
    }

    setSender(sender) {
        super.setSender(sender);
        this.freeCommandCommunicator.sender = sender || null;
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
        return component != null && typeof component.createMenuItems === "function"
            ? component.createMenuItems(this.resolveMenuMutationPayload(event))
            : false;
    }

    acceptUpdateMenuItems(event) {
        let component = this.getComponent();
        return component != null && typeof component.updateMenuItems === "function"
            ? component.updateMenuItems(this.resolveMenuMutationPayload(event))
            : false;
    }

    acceptRemoveMenuItems(event) {
        let component = this.getComponent();
        return component != null && typeof component.removeMenuItems === "function"
            ? component.removeMenuItems(this.resolveMenuMutationPayload(event))
            : false;
    }

    resolveMenuMutationPayload(event) {
        if (event == null || typeof event !== "object") {
            return {};
        }
        if (event.meta != null && typeof event.meta === "object") {
            return event.meta;
        }
        return event;
    }

    executeMenuCommand(commandSpec = null) {
        if (commandSpec == null || typeof commandSpec !== "object") {
            return false;
        }

        if (commandSpec.type === "plugin-placement") {
            return this.pluginPlacementCommunicator.communication(null, {
                target: commandSpec.target || {
                    pluginId: commandSpec.pluginId,
                    instanceId: commandSpec.instanceId
                },
                placementArea: commandSpec.placementArea
            });
        }

        if (commandSpec.type !== "free-command" || commandSpec.command == null || typeof commandSpec.command !== "object") {
            return false;
        }

        let command = commandSpec.command;
        let message = typeof command.message === "string" ? command.message : null;
        if (message == null) {
            return false;
        }

        this.freeCommandCommunicator.communication(message, this.resolveFreeCommandData(command), {
            family: this.resolveFreeCommandFamily(commandSpec.pluginId, command),
            room: this.resolveFreeCommandRoom(commandSpec.pluginId, command)
        });
        return true;
    }

    resolveFreeCommandData(command) {
        return command != null && command.data != null && typeof command.data === "object"
            ? {
                ...command.data
            }
            : {};
    }

    resolveFreeCommandFamily(pluginId, command) {
        if (command != null && typeof command.family === "string" && command.family.length > 0) {
            return command.family;
        }

        let descriptor = this.resolveDeclaredCommandDescriptor(pluginId, command != null ? command.message : null);
        return descriptor != null && typeof descriptor.family === "string"
            ? descriptor.family
            : null;
    }

    resolveFreeCommandRoom(pluginId, command) {
        if (command != null && typeof command.room === "string" && command.room.length > 0) {
            return command.room;
        }

        let descriptor = this.resolveDeclaredCommandDescriptor(pluginId, command != null ? command.message : null);
        return descriptor != null && typeof descriptor.room === "string"
            ? descriptor.room
            : null;
    }

    resolveDeclaredCommandDescriptor(pluginId, messageName) {
        if (typeof messageName !== "string" || messageName.length < 1) {
            return null;
        }

        let definitionRegistry = this.resolveDefinitionRegistry();
        if (definitionRegistry == null) {
            return null;
        }

        let pluginDefinition = typeof pluginId === "string" && pluginId.length > 0
            && typeof definitionRegistry.getDefinition === "function"
            ? definitionRegistry.getDefinition(pluginId)
            : null;
        let pluginDescriptor = this.resolveDefinitionCommandDescriptor(pluginDefinition, messageName);
        if (pluginDescriptor != null) {
            return pluginDescriptor;
        }

        let definitions = typeof definitionRegistry.getDefinitions === "function"
            ? definitionRegistry.getDefinitions()
            : [];
        let resolved = null;

        for (let i = 0; i < definitions.length; i++) {
            let descriptor = this.resolveDefinitionCommandDescriptor(definitions[i], messageName);
            if (descriptor == null) {
                continue;
            }
            if (resolved != null) {
                return null;
            }
            resolved = descriptor;
        }

        return resolved;
    }

    resolveDefinitionCommandDescriptor(definition, messageName) {
        let descriptors = resolveAcceptedMessageDescriptors(definition);
        return descriptors != null && typeof descriptors === "object"
            ? descriptors[messageName] || null
            : null;
    }

    resolveDefinitionRegistry() {
        let sender = this.getSender();
        let bus = sender != null && typeof sender.getBus === "function"
            ? sender.getBus()
            : null;
        return bus != null && typeof bus.getPluginDefinitionRegistry === "function"
            ? bus.getPluginDefinitionRegistry()
            : null;
    }
}
