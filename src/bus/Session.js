import {
    createRuntimeJobMessage,
    SESSION_END,
    SESSION_START
} from "./RuntimeMessageNames";
import {
    createProvisioningTarget,
    createProvisioningTargetKey,
    normalizeProvisioningMeta
} from "./PluginProvisioningMeta";
import {createDerivedBusMessageMeta} from "./BusMessageTrace";

export default class Session {

    constructor(id, sender) {
        this.id = id != null && typeof id === "object" ? id.id : id;
        this.initMeta = id;
        this.sender = sender;
        this.tasks = new Map();
        this.pluginHistory = [];
        this.flagFinal = false;
        this.ended = false;

        this.sender.sendMessage(createRuntimeJobMessage(SESSION_START, createDerivedBusMessageMeta(id), {
            priority: 1
        }));
    }

    addTask(event) {
        if (this.ended) {
            return false;
        }
        let targetKey = createProvisioningTargetKey(event);
        if (targetKey == null) {
            return false;
        }

        this.tasks.set(targetKey, normalizeProvisioningMeta(event));
        return true;
    }

    activity(event) {
        if (this.ended) {
            return false;
        }
        let targetKey = createProvisioningTargetKey(event);
        if (targetKey == null) {
            return true;
        }

        this.tasks.delete(targetKey);
        this.pluginHistory.push({
            target: createProvisioningTarget(event),
            activity: event.name
        });

        return this.complete(event);
    }

    complete(event = null) {
        if (this.ended) {
            return false;
        }
        if (this.tasks.size === 0 && this.flagFinal) {
            this.ended = true;
            let parentMeta = event?.meta != null && typeof event.meta === "object" ? event.meta : this.initMeta;
            this.sender.sendMessage(createRuntimeJobMessage(SESSION_END, createDerivedBusMessageMeta(parentMeta, {
                sessionId: this.id,
                history: this.pluginHistory
            }), {
                priority: 1
            }));
            return false;
        }
        return true;
    }

    final(event = null) {
        this.flagFinal = true;
        return this.complete(event);
    }

}
