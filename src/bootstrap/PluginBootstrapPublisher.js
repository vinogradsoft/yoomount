function normalizePluginConfigs(pluginConfigs) {
    return Array.isArray(pluginConfigs) ? pluginConfigs : [];
}

function createSessionId() {
    return "Plugin-" + Math.random().toString(36).slice(2, 14);
}

export default class PluginBootstrapPublisher {

    constructor(sender) {
        this.sender = sender;
    }

    publishAll(pluginConfigs) {
        let configs = normalizePluginConfigs(pluginConfigs);
        let sessionId = createSessionId();

        this.sendSessionInit(sessionId, configs.length);
        for (let i = 0; i < configs.length; i++) {
            this.publish(configs[i], sessionId);
        }
        this.sendSessionFinal(sessionId);

        return sessionId;
    }

    publish(pluginConfig, sessionId) {
        let registerMessage = this.createRegisterMessage(pluginConfig, sessionId);
        if (registerMessage != null) {
            this.sender.sendMessage(registerMessage);
        }

        let menuMessage = this.createMenuMessage(pluginConfig);
        if (menuMessage != null) {
            this.sender.sendMessage(menuMessage);
        }
    }

    createRegisterMessage(pluginConfig, sessionId) {
        if (pluginConfig == null || pluginConfig.load === "lazy") {
            return null;
        }

        let meta = {
            name: pluginConfig.name,
            self: pluginConfig.self
        };

        if (Object.prototype.hasOwnProperty.call(pluginConfig, "dependency")) {
            meta.dependency = pluginConfig.dependency;
        }

        if (Object.prototype.hasOwnProperty.call(pluginConfig, "loader")) {
            meta.loader = pluginConfig.loader;
        }

        return {
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                meta: meta,
                sessionId: sessionId,
                priority: 1
            }
        };
    }

    createMenuMessage(pluginConfig) {
        if (pluginConfig == null || !Object.prototype.hasOwnProperty.call(pluginConfig, "menus")) {
            return null;
        }

        return {
            head: "job",
            body: {
                name: "CREATE_MENU_ITEMS",
                meta: {
                    menus: pluginConfig.menus,
                    initial: pluginConfig.initial,
                    name: pluginConfig.name
                },
                priority: 1
            }
        };
    }

    sendSessionInit(sessionId, countActivity) {
        this.sender.sendMessage({
            head: "job",
            body: {
                name: "SESSION_INIT",
                meta: {
                    id: sessionId,
                    countActivity: countActivity
                },
                priority: 1
            }
        });
    }

    sendSessionFinal(sessionId) {
        this.sender.sendMessage({
            head: "job",
            body: {
                name: "SESSION_FINAL",
                meta: sessionId,
                priority: 1
            }
        });
    }
}
