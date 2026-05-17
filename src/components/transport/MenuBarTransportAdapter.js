import ComponentTransportAdapter from "./ComponentTransportAdapter";
import FreeCommandCommunicator from "../FreeCommandCommunicator";
import PluginPlacementCommunicator from "../PluginPlacementCommunicator";
import {
    assertHostedPluginRefIdentityConsistent,
    normalizeHostedPluginRef
} from "../HostedPluginReference";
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

        assertHostedPluginRefIdentityConsistent(commandSpec, "Menu command target identity fields must agree");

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

        let target = this.resolveCommandTarget(commandSpec);
        this.freeCommandCommunicator.communication(message, this.resolveFreeCommandData(command), {
            family: this.resolveFreeCommandFamily(target, command),
            room: this.resolveFreeCommandRoom(target, command)
        });
        return true;
    }

    resolveCommandTarget(commandSpec = null) {
        return normalizeHostedPluginRef(commandSpec != null && commandSpec.target != null
            ? commandSpec.target
            : {
                pluginId: commandSpec != null ? commandSpec.pluginId : null,
                instanceId: commandSpec != null ? commandSpec.instanceId : null
            });
    }

    resolveFreeCommandData(command) {
        return command != null && command.data != null && typeof command.data === "object"
            ? {
                ...command.data
            }
            : {};
    }

    resolveFreeCommandFamily(target, command) {
        if (command != null && typeof command.family === "string" && command.family.length > 0) {
            return command.family;
        }

        let descriptor = this.resolveDeclaredCommandDescriptor(target, command != null ? command.message : null);
        return descriptor != null && typeof descriptor.family === "string"
            ? descriptor.family
            : null;
    }

    resolveFreeCommandRoom(target, command) {
        if (command != null && typeof command.room === "string" && command.room.length > 0) {
            return command.room;
        }

        let descriptor = this.resolveDeclaredCommandDescriptor(target, command != null ? command.message : null);
        return descriptor != null && typeof descriptor.room === "string"
            ? descriptor.room
            : null;
    }

    resolveDeclaredCommandDescriptor(target, messageName) {
        if (typeof messageName !== "string" || messageName.length < 1) {
            return null;
        }

        let definitionRegistry = this.resolveDefinitionRegistry();
        if (definitionRegistry == null) {
            return null;
        }

        let normalizedTarget = normalizeHostedPluginRef(target);
        let pluginDefinition = normalizedTarget != null
            && typeof definitionRegistry.getDefinition === "function"
            ? definitionRegistry.getDefinition(normalizedTarget.instanceId != null
                ? normalizedTarget
                : normalizedTarget.pluginId)
            : null;
        let pluginDescriptor = this.resolveDefinitionCommandDescriptor(pluginDefinition, messageName);
        if (normalizedTarget != null) {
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
