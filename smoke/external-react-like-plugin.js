(function (scope) {
    const PLUGIN_ID = "SmokeReactLikeEditor";
    const UPDATE_MESSAGE = "SMOKE_REACT_LIKE_SET_MARKDOWN";
    const READY_MESSAGE = "SMOKE_REACT_LIKE_READY";
    const CONTENT_CHANGED_MESSAGE = "SMOKE_REACT_LIKE_CONTENT_CHANGED";
    const ROOM = "workspace.smoke.external.editor";

    function getProbe() {
        if (scope.__YM_SMOKE_EXTERNAL_REACT_LIKE__ == null) {
            scope.__YM_SMOKE_EXTERNAL_REACT_LIKE__ = {
                events: []
            };
        }
        return scope.__YM_SMOKE_EXTERNAL_REACT_LIKE__;
    }

    function record(type, details) {
        getProbe().events.push(Object.assign({
            type: type
        }, details || {}));
    }

    function resolveMeta(event) {
        return event != null && event.meta != null && typeof event.meta === "object"
            ? event.meta
            : {};
    }

    function resolveDomBoundBase() {
        let yoomount = scope.Yoomount != null && typeof scope.Yoomount === "object"
            ? scope.Yoomount
            : null;
        let bus = yoomount != null && yoomount.bus != null && typeof yoomount.bus === "object"
            ? yoomount.bus
            : null;
        let Base = bus != null ? bus.DomBoundExternalPlugin : null;
        if (typeof Base !== "function") {
            throw new Error("SmokeReactLikeEditor requires Yoomount.bus.DomBoundExternalPlugin");
        }
        return Base;
    }

    function createContextReport(context) {
        return {
            hasElement: context != null && context.element instanceof Element,
            targetPluginId: context != null && context.target != null ? context.target.pluginId : null,
            targetInstanceId: context != null && context.target != null ? context.target.instanceId : null,
            hostPluginId: context != null && context.hostTarget != null ? context.hostTarget.pluginId : null,
            hostInstanceId: context != null && context.hostTarget != null ? context.hostTarget.instanceId : null,
            room: context != null ? context.room : null,
            runtimeProfile: context != null ? context.runtimeProfile : null,
            visible: context != null ? context.visible : null,
            inserted: context != null ? context.inserted : null
        };
    }

    function appendInternalContent(plugin, element) {
        element.textContent = "";

        let label = element.ownerDocument.createElement("div");
        label.setAttribute("data-smoke-role", "markdown-preview");
        label.textContent = plugin.markdown;
        element.append(label);

        let input = element.ownerDocument.createElement("input");
        input.setAttribute("data-smoke-role", "internal-input");
        input.value = plugin.markdown;
        element.append(input);

        let button = element.ownerDocument.createElement("button");
        button.setAttribute("data-smoke-role", "internal-dnd-button");
        button.setAttribute("data-dnd-draggable", "");
        button.setAttribute("draggable", "true");
        button.textContent = "Internal drag handle";
        element.append(button);
    }

    const DomBoundExternalPlugin = resolveDomBoundBase();

    class SmokeReactLikePlugin extends DomBoundExternalPlugin {

        constructor(factoryContext = {}) {
            super({
                pluginId: PLUGIN_ID,
                title: "Smoke React-like editor",
                type: "visible",
                room: ROOM,
                instanceId: typeof factoryContext.instanceId === "string"
                    ? factoryContext.instanceId
                    : null,
                html: '<section class="smoke-react-like-editor" data-smoke-role="react-like-root"></section>'
            });
            this.markdown = "initial markdown";
            this.renderCount = 0;
            this.layoutCount = 0;
            this.readyPublished = false;
            record("createPlugin", {
                usesDomBoundBase: true,
                factoryPluginId: typeof factoryContext.pluginId === "string"
                    ? factoryContext.pluginId
                    : null,
                instanceId: this.instanceId
            });
        }

        getTransportMessageDescriptors() {
            return {
                accept: {
                    [UPDATE_MESSAGE]: {
                        family: "command",
                        room: ROOM
                    }
                },
                publish: {
                    [READY_MESSAGE]: {
                        family: "fact",
                        room: ROOM
                    },
                    [CONTENT_CHANGED_MESSAGE]: {
                        family: "fact",
                        room: ROOM
                    }
                },
                subscribe: {}
            };
        }

        getTransportHandlers() {
            return {
                accept: {
                    [UPDATE_MESSAGE]: this.acceptMarkdownUpdate
                },
                subscribe: {}
            };
        }

        onInit(component, context) {
            record("onInit", Object.assign({
                hasComponent: component != null
            }, createContextReport(context)));
        }

        onTerminate(component, context) {
            record("onTerminate", Object.assign({
                hasComponent: component != null,
                renderCount: this.renderCount
            }, createContextReport(context)));
        }

        onMount(element, context) {
            record("onMount", Object.assign({
                connected: element instanceof Element ? element.isConnected === true : false
            }, createContextReport(context)));
            this.render("mount");
            this.publishReady();
            return true;
        }

        onUnmount(element) {
            record("onUnmount", {
                hasElement: element instanceof Element,
                mountedBefore: element instanceof Element
                    ? element.getAttribute("data-smoke-mounted") === "true"
                    : false
            });
            if (element instanceof Element) {
                element.removeAttribute("data-smoke-mounted");
                element.removeAttribute("data-smoke-render-count");
                element.removeAttribute("data-smoke-layout-count");
                element.textContent = "";
            }
            this.readyPublished = false;
            return true;
        }

        onVisible(event, context) {
            record("onVisible", createContextReport(context));
        }

        onHidden(event, context) {
            record("onHidden", createContextReport(context));
        }

        onLayout(element, context) {
            this.layoutCount++;
            if (element instanceof Element) {
                element.setAttribute("data-smoke-layout-count", String(this.layoutCount));
            }
            record("onLayout", Object.assign({
                layoutCount: this.layoutCount
            }, createContextReport(context)));
            return true;
        }

        acceptMarkdownUpdate(event) {
            let meta = resolveMeta(event);
            this.markdown = typeof meta.markdown === "string"
                ? meta.markdown
                : "";
            record("acceptMarkdownUpdate", {
                markdown: this.markdown
            });
            this.render("command");
            this.publishContentChanged();
            return true;
        }

        render(reason) {
            let element = this.mountedElement instanceof Element
                ? this.mountedElement
                : this.resolveMountElement(this.context);
            if (!(element instanceof Element)) {
                record("renderSkipped", {
                    reason: reason
                });
                return false;
            }

            this.renderCount++;
            element.setAttribute("data-smoke-mounted", "true");
            element.setAttribute("data-smoke-render-count", String(this.renderCount));
            appendInternalContent(this, element);

            record("render", {
                reason: reason,
                markdown: this.markdown,
                renderCount: this.renderCount
            });
            return true;
        }

        publishReady() {
            if (this.readyPublished === true) {
                return false;
            }
            this.readyPublished = true;
            let sent = this.send(READY_MESSAGE, {
                target: this.getTargetMeta(),
                valueLength: this.markdown.length
            });
            record("publishReady", {
                sent: sent,
                targetPluginId: this.getTargetMeta().pluginId,
                targetInstanceId: this.getTargetMeta().instanceId
            });
            return sent;
        }

        publishContentChanged() {
            let sent = this.send(CONTENT_CHANGED_MESSAGE, {
                target: this.getTargetMeta(),
                valueLength: this.markdown.length
            });
            record("publishContentChanged", {
                sent: sent,
                targetPluginId: this.getTargetMeta().pluginId,
                targetInstanceId: this.getTargetMeta().instanceId
            });
            return sent;
        }
    }

    function createPlugin(factoryContext = {}) {
        return new SmokeReactLikePlugin(factoryContext);
    }

    scope[PLUGIN_ID] = {
        createPlugin: createPlugin
    };
})(window);
