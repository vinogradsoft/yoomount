import {
    createRuntimeJobMessage,
    SESSION_END,
    SESSION_START
} from "./RuntimeMessageNames";
import {
    createProvisioningTarget,
    createProvisioningTargetKey,
    normalizeProvisioningMeta,
    resolveProvisioningPluginId
} from "./PluginProvisioningMeta";

export default class Session {

    constructor(id, sender) {
        this.id = id;
        this.sender = sender;
        this.tasks = new Map();
        this.pluginHistory = [];
        this.flagFinal = false;

        this.sender.sendMessage(createRuntimeJobMessage(SESSION_START, id, {
            priority: 1
        }));
    }

    addTask(event) {
        let targetKey = createProvisioningTargetKey(event);
        if (targetKey == null) {
            return false;
        }

        this.tasks.set(targetKey, normalizeProvisioningMeta(event));
        return true;
    }

    activity(event) {
        let targetKey = createProvisioningTargetKey(event);
        if (targetKey == null) {
            return true;
        }

        this.tasks.delete(targetKey);
        this.pluginHistory.push({
            pluginId: resolveProvisioningPluginId(event),
            target: createProvisioningTarget(event),
            activity: event.name
        });

        if (this.tasks.size === 0 && this.flagFinal) {
            this.sender.sendMessage(createRuntimeJobMessage(SESSION_END, {
                sessionId: this.id,
                history: this.pluginHistory
            }, {
                priority: 1
            }));
            return false;
        }
        return true;
    }

    final() {
        this.flagFinal = true;
    }

}
