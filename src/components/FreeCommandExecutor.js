import FreeCommandCommunicator from "./FreeCommandCommunicator";
import {
    assertHostedPluginRefUsesTarget,
    normalizeHostedPluginRef
} from "./HostedPluginReference";
import {resolveAcceptedMessageDescriptors} from "../bus/PluginDefinitionDescriptor";

export default class FreeCommandExecutor {

    constructor({
        targetIdentityError = "Command target identity must be declared in target",
        dataTargetMismatchError = "Command data target must match command target"
    } = {}) {
        this.targetIdentityError = targetIdentityError;
        this.dataTargetMismatchError = dataTargetMismatchError;
        this.freeCommandCommunicator = new FreeCommandCommunicator();
    }

    setSender(sender) {
        this.freeCommandCommunicator.sender = sender || null;
        return sender;
    }

    getSender() {
        return this.freeCommandCommunicator.sender || null;
    }

    execute(commandSpec = null) {
        if (commandSpec == null || typeof commandSpec !== "object") {
            return false;
        }

        assertHostedPluginRefUsesTarget(commandSpec, this.targetIdentityError);

        if (commandSpec.type !== "free-command" || commandSpec.command == null || typeof commandSpec.command !== "object") {
            return false;
        }

        let command = commandSpec.command;
        let message = typeof command.message === "string" ? command.message : null;
        if (message == null) {
            return false;
        }

        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let target = this.resolveCommandTarget(commandSpec);
        let descriptor = this.resolveDeclaredCommandDescriptor(target, message);
        this.freeCommandCommunicator.communication(message, this.resolveFreeCommandData(command, target), {
            family: this.resolveFreeCommandFamily(command, descriptor),
            room: this.resolveFreeCommandRoom(command, descriptor),
            semantic: this.resolveFreeCommandSemantic(command, descriptor),
            transient: this.resolveFreeCommandTransient(command, descriptor)
        });
        return true;
    }

    resolveCommandTarget(commandSpec = null) {
        return normalizeHostedPluginRef(commandSpec != null ? commandSpec.target : null);
    }

    resolveFreeCommandData(command, target = null) {
        let data = command != null && command.data != null && typeof command.data === "object"
            ? {
                ...command.data
            }
            : {};

        if (target != null) {
            if (Object.prototype.hasOwnProperty.call(data, "target") && data.target != null) {
                let dataTarget = normalizeHostedPluginRef(data.target);
                if (
                    dataTarget == null
                    || dataTarget.pluginId !== target.pluginId
                    || dataTarget.instanceId !== target.instanceId
                ) {
                    throw new Error(this.dataTargetMismatchError);
                }
            }
            data.target = target;
        }

        return data;
    }

    resolveFreeCommandFamily(command, descriptor = null) {
        if (command != null && typeof command.family === "string" && command.family.length > 0) {
            return command.family;
        }

        return descriptor != null && typeof descriptor.family === "string"
            ? descriptor.family
            : null;
    }

    resolveFreeCommandRoom(command, descriptor = null) {
        if (command != null && typeof command.room === "string" && command.room.length > 0) {
            return command.room;
        }

        return descriptor != null && typeof descriptor.room === "string"
            ? descriptor.room
            : null;
    }

    resolveFreeCommandSemantic(command, descriptor = null) {
        if (command != null && typeof command.semantic === "string" && command.semantic.length > 0) {
            return command.semantic;
        }

        return descriptor != null && typeof descriptor.semantic === "string"
            ? descriptor.semantic
            : null;
    }

    resolveFreeCommandTransient(command, descriptor = null) {
        if (command != null && typeof command.transient === "boolean") {
            return command.transient;
        }

        return descriptor != null && typeof descriptor.transient === "boolean"
            ? descriptor.transient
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
