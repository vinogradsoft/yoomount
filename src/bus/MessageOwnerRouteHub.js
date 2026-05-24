import MessageHandlerBinding from "./MessageHandlerBinding";
import {
    assertPluginRuntimeTargetUsesTarget,
    normalizePluginRuntimeTarget
} from "./PluginRuntimeTarget";
import {resolvePluginId} from "./PluginIdentity";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveBody(input = null) {
    return input != null && input.body != null && typeof input.body === "object"
        ? input.body
        : null;
}

function resolveMeta(input = null) {
    if (input != null && input.meta != null && typeof input.meta === "object") {
        return input.meta;
    }

    let body = resolveBody(input);
    return body != null && body.meta != null && typeof body.meta === "object"
        ? body.meta
        : null;
}

export function createOwnerRouteTarget(plugin = null) {
    return {
        pluginId: resolvePluginId(plugin),
        instanceId: resolvePluginInstanceId(plugin)
    };
}

export function createOwnerRouteTargetKey(target = null) {
    let normalized = normalizePluginRuntimeTarget(target);
    if (normalized == null) {
        return null;
    }
    if (normalized.instanceId != null) {
        return "instance:" + normalized.instanceId;
    }
    return normalized.pluginId != null ? "plugin:" + normalized.pluginId : null;
}

export function resolveBusMessageRuntimeTarget(message = null) {
    let meta = resolveMeta(message);
    if (meta == null) {
        return null;
    }

    assertPluginRuntimeTargetUsesTarget(
        meta,
        "Bus message target identity must be declared in meta.target"
    );

    return meta.target != null ? normalizePluginRuntimeTarget(meta.target) : null;
}

export function doesOwnerRouteTargetMatch(ownerTarget = null, requestedTarget = null) {
    let owner = normalizePluginRuntimeTarget(ownerTarget);
    let requested = normalizePluginRuntimeTarget(requestedTarget);
    if (owner == null || requested == null) {
        return requested == null;
    }

    if (requested.pluginId != null && owner.pluginId !== requested.pluginId) {
        return false;
    }

    if (requested.instanceId != null && owner.instanceId !== requested.instanceId) {
        return false;
    }

    return requested.pluginId != null || requested.instanceId != null;
}

function createTargetDiagnostics(target = null) {
    let normalized = normalizePluginRuntimeTarget(target);
    return normalized != null
        ? {
            pluginId: normalized.pluginId,
            instanceId: normalized.instanceId
        }
        : null;
}

function createOwnerEntry(binding) {
    let plugin = binding instanceof MessageHandlerBinding ? binding.getPlugin() : null;
    let target = createOwnerRouteTarget(plugin);
    return {
        binding: binding,
        plugin: plugin,
        target: target,
        targetKey: createOwnerRouteTargetKey(target)
    };
}

function createNoTargetError(messageName) {
    return "Message " + messageName + " has multiple owner routes; provide meta.target.instanceId";
}

function createAmbiguousPluginError(messageName, pluginId) {
    return "Message " + messageName + " target pluginId " + pluginId + " is ambiguous; provide meta.target.instanceId";
}

function createNoOwnerError(messageName) {
    return "Message " + messageName + " has no owner route for meta.target";
}

export default class MessageOwnerRouteHub {

    constructor(messageName = null) {
        this.messageName = resolveString(messageName);
        this.entries = [];
    }

    add(binding) {
        let entry = createOwnerEntry(binding);
        if (entry.targetKey == null) {
            throw new Error("Addressable owner route requires pluginId or instanceId");
        }
        if (this.hasTargetKey(entry.targetKey)) {
            throw new Error("Addressable owner route already has target " + entry.targetKey);
        }
        this.entries.push(entry);
    }

    hasTargetKey(targetKey) {
        return this.entries.some((entry) => entry.targetKey === targetKey);
    }

    canAdd(binding) {
        let entry = createOwnerEntry(binding);
        return entry.targetKey != null && !this.hasTargetKey(entry.targetKey);
    }

    removePlugin(plugin = null) {
        this.entries = this.entries.filter((entry) => entry.plugin !== plugin);
    }

    getSize() {
        return this.entries.length;
    }

    getSingleBinding() {
        return this.entries.length === 1 ? this.entries[0].binding : null;
    }

    accept(message) {
        let match = this.resolveBinding(message);
        return match.accept(message);
    }

    resolveBinding(message = null) {
        let result = this.resolveOwnerRoute(message);
        if (result.binding instanceof MessageHandlerBinding) {
            return result.binding;
        }
        throw new Error(result.error || createNoOwnerError(this.resolveMessageName(message)));
    }

    resolveOwnerRoute(message = null) {
        let messageName = this.resolveMessageName(message);
        let target = resolveBusMessageRuntimeTarget(message);
        if (target == null) {
            if (this.entries.length === 1) {
                return {
                    binding: this.entries[0].binding,
                    entry: this.entries[0],
                    target: null
                };
            }
            return {
                binding: null,
                entry: null,
                target: null,
                error: createNoTargetError(messageName)
            };
        }

        if (target.instanceId != null) {
            let targetKey = createOwnerRouteTargetKey(target);
            let entry = this.entries.find((item) => item.targetKey === targetKey
                && doesOwnerRouteTargetMatch(item.target, target));
            return entry != null
                ? {
                    binding: entry.binding,
                    entry: entry,
                    target: target
                }
                : {
                    binding: null,
                    entry: null,
                    target: target,
                    error: createNoOwnerError(messageName)
                };
        }

        if (target.pluginId != null) {
            let matches = this.entries.filter((entry) => entry.target.pluginId === target.pluginId);
            if (matches.length === 1) {
                return {
                    binding: matches[0].binding,
                    entry: matches[0],
                    target: target
                };
            }
            return {
                binding: null,
                entry: null,
                target: target,
                error: matches.length > 1
                    ? createAmbiguousPluginError(messageName, target.pluginId)
                    : createNoOwnerError(messageName)
            };
        }

        return {
            binding: null,
            entry: null,
            target: target,
            error: createNoOwnerError(messageName)
        };
    }

    getOwnerRouteDiagnostics(message = null) {
        let result = this.resolveOwnerRoute(message);
        return {
            ownerCount: this.entries.length,
            target: createTargetDiagnostics(result.target),
            targetResolved: result.binding instanceof MessageHandlerBinding,
            error: result.error || null,
            selectedOwner: result.entry != null ? createTargetDiagnostics(result.entry.target) : null,
            owners: this.entries.map((entry) => createTargetDiagnostics(entry.target))
        };
    }

    resolveMessageName(message = null) {
        if (message != null && typeof message.name === "string" && message.name.length > 0) {
            return message.name;
        }
        let body = resolveBody(message);
        return body != null ? resolveString(body.name) : this.messageName;
    }

}
