(function (scope) {
    const PLUGIN_ID = "SmokeExternalAuthoringPanel";
    const SET_VALUE = "SMOKE_EXTERNAL_AUTHORING_SET_VALUE";
    const READY = "SMOKE_EXTERNAL_AUTHORING_READY";
    const VALUE_CHANGED = "SMOKE_EXTERNAL_AUTHORING_VALUE_CHANGED";
    const REQUEST_APPLY = "SMOKE_EXTERNAL_AUTHORING_REQUEST_APPLY";
    const APPLY_TARGET = {
        pluginId: "SmokeExternalAuthoringApplyTarget",
        instanceId: "smokeExternalAuthoringApplyTarget"
    };
    const ROOM = "workspace.smoke.external.authoring";

    function getProbe() {
        if (scope.__YM_SMOKE_EXTERNAL_AUTHORING__ == null) {
            scope.__YM_SMOKE_EXTERNAL_AUTHORING__ = {
                events: []
            };
        }
        return scope.__YM_SMOKE_EXTERNAL_AUTHORING__;
    }

    function record(type, details) {
        getProbe().events.push(Object.assign({
            type: type
        }, details || {}));
    }

    function resolveDomBoundBase() {
        let yoomount = scope.Yoomount != null && typeof scope.Yoomount === "object"
            ? scope.Yoomount
            : null;
        let Base = yoomount != null && yoomount.bus != null
            ? yoomount.bus.DomBoundExternalPlugin
            : null;
        if (typeof Base !== "function") {
            throw new Error("SmokeExternalAuthoringPanel requires Yoomount.bus.DomBoundExternalPlugin");
        }
        return Base;
    }

    const DomBoundExternalPlugin = resolveDomBoundBase();

    class SmokeExternalAuthoringPanel extends DomBoundExternalPlugin {

        constructor(factoryContext = {}) {
            super({
                pluginId: PLUGIN_ID,
                title: "External authoring panel",
                room: ROOM,
                html: '<section class="smoke-external-authoring-panel" data-smoke-role="authoring-root"></section>'
            });
            this.value = "initial authoring value";
            this.layoutCount = 0;
            record("constructor", {
                factoryPluginId: typeof factoryContext.pluginId === "string"
                    ? factoryContext.pluginId
                    : null,
                factoryInstanceId: typeof factoryContext.instanceId === "string"
                    ? factoryContext.instanceId
                    : null,
                constructorInstanceId: this.getInstanceId()
            });
        }

        getTransportMessageDescriptors() {
            return this.normalizeTransportDescriptors({
                accept: {
                    [SET_VALUE]: {
                        family: "command"
                    }
                },
                publish: {
                    [READY]: {
                        family: "fact"
                    },
                    [VALUE_CHANGED]: {
                        family: "fact"
                    },
                    [REQUEST_APPLY]: {
                        family: "command"
                    }
                },
                subscribe: {}
            });
        }

        getTransportHandlers() {
            return {
                accept: {
                    [SET_VALUE]: (event) => this.acceptSetValue(event)
                },
                subscribe: {}
            };
        }

        onMount(element) {
            this.render(element);
            record("onMount", {
                instanceId: this.getInstanceId(),
                targetInstanceId: this.getTargetMeta().instanceId,
                ownerContextId: this.getOwnerContextId(),
                resourceUri: this.getOwnerContextValue("resourceUri")
            });
            this.publishOwnerContextFact(READY, {
                value: this.value
            });
            this.sendCommand(REQUEST_APPLY, {
                target: APPLY_TARGET,
                contextId: this.getOwnerContextId(),
                value: this.value
            });
            return true;
        }

        onHidden() {
            record("onHidden", {
                instanceId: this.getInstanceId()
            });
        }

        onVisible() {
            record("onVisible", {
                instanceId: this.getInstanceId()
            });
        }

        onLayout(element) {
            this.layoutCount++;
            if (element instanceof Element) {
                element.setAttribute("data-smoke-layout-count", String(this.layoutCount));
            }
            return true;
        }

        acceptSetValue(event) {
            this.value = this.getMessageMetaValue(event, "value", "");
            this.render(this.mountedElement);
            this.publishOwnerContextFact(VALUE_CHANGED, {
                value: this.value
            });
            record("acceptSetValue", {
                value: this.value,
                instanceId: this.getInstanceId()
            });
            return true;
        }

        render(element) {
            if (!(element instanceof Element)) {
                return false;
            }
            element.setAttribute("data-smoke-mounted", "true");
            element.setAttribute("data-smoke-instance-id", this.getInstanceId() || "");
            element.textContent = "";

            let value = element.ownerDocument.createElement("span");
            value.setAttribute("data-smoke-role", "authoring-value");
            value.textContent = this.value;
            element.append(value);
            return true;
        }
    }

    scope[PLUGIN_ID] = {
        createPlugin(factoryContext = {}) {
            return new SmokeExternalAuthoringPanel(factoryContext);
        }
    };
})(window);
