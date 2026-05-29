(function (scope) {
    const PLUGIN_ID = "SmokeReactLikeEditor";
    const UPDATE_MESSAGE = "SMOKE_REACT_LIKE_SET_MARKDOWN";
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

    function createPlugin() {
        return {
            markdown: "initial markdown",
            renderCount: 0,
            context: null,
            sender: null,

            getName() {
                return PLUGIN_ID;
            },

            getTitle() {
                return "Smoke React-like editor";
            },

            getType() {
                return "visible";
            },

            getHtml() {
                return '<section class="smoke-react-like-editor" data-smoke-role="react-like-root"></section>';
            },

            setSender(sender) {
                this.sender = sender || null;
            },

            getTransportMessageDescriptors() {
                return {
                    accept: {
                        [UPDATE_MESSAGE]: {
                            family: "command",
                            room: ROOM
                        }
                    },
                    publish: {},
                    subscribe: {}
                };
            },

            getTransportHandlers() {
                return {
                    accept: {
                        [UPDATE_MESSAGE]: this.acceptMarkdownUpdate
                    },
                    subscribe: {}
                };
            },

            init(component, context) {
                this.context = context;
                record("init", {
                    hasComponent: component != null,
                    hasElement: context != null && context.element instanceof Element,
                    targetPluginId: context != null && context.target != null ? context.target.pluginId : null,
                    targetInstanceId: context != null && context.target != null ? context.target.instanceId : null,
                    hostPluginId: context != null && context.hostTarget != null ? context.hostTarget.pluginId : null,
                    hostInstanceId: context != null && context.hostTarget != null ? context.hostTarget.instanceId : null,
                    room: context != null ? context.room : null,
                    runtimeProfile: context != null ? context.runtimeProfile : null,
                    visible: context != null ? context.visible : null,
                    inserted: context != null ? context.inserted : null
                });
                this.render("init");
            },

            terminate(component, context) {
                let element = context != null && context.element instanceof Element
                    ? context.element
                    : this.context != null ? this.context.element : null;
                record("terminate", {
                    hasComponent: component != null,
                    hasElement: element instanceof Element,
                    renderCount: this.renderCount,
                    mountedBefore: element instanceof Element
                        ? element.getAttribute("data-smoke-mounted") === "true"
                        : false
                });
                if (element instanceof Element) {
                    element.removeAttribute("data-smoke-mounted");
                    element.removeAttribute("data-smoke-render-count");
                    element.textContent = "";
                }
                this.context = null;
            },

            onEventListeners(component, context) {
                record("onEventListeners", {
                    hasElement: context != null && context.element instanceof Element,
                    inserted: context != null ? context.inserted : null
                });
            },

            offEventListeners(component, context) {
                record("offEventListeners", {
                    hasElement: context != null && context.element instanceof Element,
                    inserted: context != null ? context.inserted : null
                });
            },

            componentVisible(event, context) {
                record("componentVisible", {
                    hasElement: context != null && context.element instanceof Element,
                    visible: context != null ? context.visible : null
                });
            },

            componentHidden(event, context) {
                record("componentHidden", {
                    hasElement: context != null && context.element instanceof Element,
                    visible: context != null ? context.visible : null
                });
            },

            acceptMarkdownUpdate(event) {
                let meta = resolveMeta(event);
                this.markdown = typeof meta.markdown === "string"
                    ? meta.markdown
                    : "";
                record("acceptMarkdownUpdate", {
                    markdown: this.markdown
                });
                this.render("command");
                return true;
            },

            render(reason) {
                let element = this.context != null ? this.context.element : null;
                if (!(element instanceof Element)) {
                    record("renderSkipped", {
                        reason: reason
                    });
                    return false;
                }

                this.renderCount++;
                element.setAttribute("data-smoke-mounted", "true");
                element.setAttribute("data-smoke-render-count", String(this.renderCount));
                element.textContent = "";

                let label = element.ownerDocument.createElement("div");
                label.setAttribute("data-smoke-role", "markdown-preview");
                label.textContent = this.markdown;
                element.append(label);

                record("render", {
                    reason: reason,
                    markdown: this.markdown,
                    renderCount: this.renderCount
                });
                return true;
            }
        };
    }

    scope[PLUGIN_ID] = {
        createPlugin: createPlugin
    };
})(window);
