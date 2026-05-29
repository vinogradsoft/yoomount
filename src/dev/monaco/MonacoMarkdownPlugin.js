import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution";
import "./monacoMarkdownPlugin.css";

const PLUGIN_ID = "DevMonacoMarkdownEditor";
const ROOM = "workspace.dev.monaco";
const SET_MARKDOWN = "DEV_MONACO_SET_MARKDOWN";
const READY = "DEV_MONACO_READY";
const CONTENT_CHANGED = "DEV_MONACO_CONTENT_CHANGED";

const INITIAL_MARKDOWN = [
    "# Monaco smoke",
    "",
    "This editor is mounted through:",
    "",
    "- TabbedPane context",
    "- EditorShell",
    "- ExternalPluginHost",
    "- lazy external plugin runtime",
    "",
    "The wrapper is dev-only and should not become platform core."
].join("\n");

let workerEnvironmentInstalled = false;

function installWorkerEnvironment() {
    if (workerEnvironmentInstalled || typeof self === "undefined") {
        return;
    }
    workerEnvironmentInstalled = true;

    self.MonacoEnvironment = {
        getWorker() {
            return new Worker(
                new URL("monaco-editor/esm/vs/editor/editor.worker.js", import.meta.url),
                {type: "module"}
            );
        }
    };
}

function resolveObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function resolveMessageMeta(event = null) {
    let body = resolveObject(event != null ? event.body : null);
    return resolveObject(body != null ? body.meta : null)
        || resolveObject(event != null ? event.meta : null)
        || {};
}

function resolveMarkdownValue(event = null) {
    let meta = resolveMessageMeta(event);
    if (typeof meta.markdown === "string") {
        return meta.markdown;
    }
    if (typeof meta.value === "string") {
        return meta.value;
    }

    let body = resolveObject(event != null ? event.body : null);
    let payload = resolveObject(body != null ? body.payload : null)
        || resolveObject(event != null ? event.payload : null);
    if (typeof (payload != null ? payload.markdown : null) === "string") {
        return payload.markdown;
    }
    if (typeof (payload != null ? payload.value : null) === "string") {
        return payload.value;
    }

    return null;
}

function createRuntimeMessage(name, meta = {}) {
    return {
        head: "job",
        body: {
            name: name,
            meta: meta
        }
    };
}

function resolveNativeElement(context = null) {
    return context != null && context.element instanceof Element
        ? context.element
        : null;
}

function resolveEditorElement(context = null) {
    let root = resolveNativeElement(context);
    if (!(root instanceof Element)) {
        return null;
    }
    let editor = root.querySelector("[data-dev-role='monaco-editor']");
    return editor instanceof Element ? editor : root;
}

function registerEntryPoint(scope) {
    if (scope == null || typeof scope !== "object") {
        return;
    }

    scope[PLUGIN_ID] = {
        createPlugin
    };
}

function createPlugin(factoryContext = {}) {
    return {
        context: null,
        component: null,
        sender: null,
        editor: null,
        model: null,
        resizeObserver: null,
        contentSubscription: null,
        mounted: false,
        readyPublished: false,
        value: INITIAL_MARKDOWN,
        instanceId: typeof factoryContext.instanceId === "string"
            ? factoryContext.instanceId
            : null,

        getName() {
            return PLUGIN_ID;
        },

        getTitle() {
            return "Monaco Markdown";
        },

        getType() {
            return "visible";
        },

        getHtml() {
            return [
                '<section class="dev-monaco-markdown-plugin" data-dev-role="monaco-root">',
                '<div class="dev-monaco-markdown-plugin__editor" data-dev-role="monaco-editor"></div>',
                '</section>'
            ].join("");
        },

        setSender(sender) {
            this.sender = sender || null;
        },

        getSender() {
            return this.sender;
        },

        getTransportMessageDescriptors() {
            return {
                accept: {
                    [SET_MARKDOWN]: {
                        family: "command",
                        room: ROOM
                    }
                },
                publish: {
                    [READY]: {
                        family: "fact",
                        room: ROOM
                    },
                    [CONTENT_CHANGED]: {
                        family: "fact",
                        room: ROOM
                    }
                },
                subscribe: {}
            };
        },

        getTransportHandlers() {
            return {
                accept: {
                    [SET_MARKDOWN]: this.acceptSetMarkdown.bind(this)
                },
                subscribe: {}
            };
        },

        init(component, context) {
            this.component = component || null;
            this.context = context || null;
            this.mount(context);
        },

        terminate() {
            this.unmount();
            this.component = null;
            this.context = null;
        },

        onEventListeners(component, context) {
            this.component = component || this.component;
            this.context = context || this.context;
            this.mount(this.context);
        },

        offEventListeners() {
            this.unmount();
        },

        componentVisible(event, context) {
            this.context = context || this.context;
            this.mount(this.context);
            this.layoutEditor();
        },

        componentHidden() {
            this.layoutEditor();
        },

        componentLayoutChanged(event, context) {
            this.context = context || this.context;
            this.mount(this.context);
            this.layoutEditor();
        },

        acceptSetMarkdown(event) {
            let value = resolveMarkdownValue(event);
            if (value == null) {
                return false;
            }

            this.value = value;
            if (this.model != null) {
                this.model.setValue(value);
            }
            return true;
        },

        mount(context = this.context) {
            if (this.editor != null) {
                this.layoutEditor();
                return true;
            }

            let element = resolveEditorElement(context);
            if (!(element instanceof Element) || element.isConnected !== true) {
                return false;
            }

            installWorkerEnvironment();

            this.model = monaco.editor.createModel(this.value, "markdown");
            this.editor = monaco.editor.create(element, {
                model: this.model,
                theme: "vs-dark",
                minimap: {
                    enabled: false
                },
                automaticLayout: false,
                scrollBeyondLastLine: false,
                wordWrap: "on",
                fontSize: 13,
                lineHeight: 20,
                padding: {
                    top: 12,
                    bottom: 12
                }
            });
            this.mounted = true;
            this.installResizeObserver(element);
            this.installContentPublisher();
            this.layoutEditor();
            this.publishReady();
            return true;
        },

        unmount() {
            if (this.model != null) {
                this.value = this.model.getValue();
            }
            if (this.contentSubscription != null) {
                this.contentSubscription.dispose();
                this.contentSubscription = null;
            }
            if (this.resizeObserver != null) {
                this.resizeObserver.disconnect();
                this.resizeObserver = null;
            }
            if (this.editor != null) {
                this.editor.dispose();
                this.editor = null;
            }
            if (this.model != null) {
                this.model.dispose();
                this.model = null;
            }
            this.mounted = false;
            this.readyPublished = false;
            return true;
        },

        installResizeObserver(element) {
            if (typeof ResizeObserver === "undefined" || !(element instanceof Element)) {
                return false;
            }

            this.resizeObserver = new ResizeObserver(() => {
                this.layoutEditor();
            });
            this.resizeObserver.observe(element);
            return true;
        },

        installContentPublisher() {
            if (this.model == null || this.contentSubscription != null) {
                return false;
            }

            this.contentSubscription = this.model.onDidChangeContent(() => {
                this.value = this.model.getValue();
                this.publishContentChanged();
            });
            return true;
        },

        layoutEditor() {
            if (this.editor == null) {
                return false;
            }
            this.editor.layout();
            return true;
        },

        publishReady() {
            if (this.readyPublished) {
                return false;
            }
            this.readyPublished = true;
            return this.send(READY, {
                target: {
                    pluginId: PLUGIN_ID,
                    instanceId: this.instanceId
                },
                language: "markdown",
                valueLength: this.value.length
            });
        },

        publishContentChanged() {
            return this.send(CONTENT_CHANGED, {
                target: {
                    pluginId: PLUGIN_ID,
                    instanceId: this.instanceId
                },
                valueLength: this.value.length
            });
        },

        send(name, meta = {}) {
            if (this.sender != null && typeof this.sender.sendMessage === "function") {
                this.sender.sendMessage(createRuntimeMessage(name, meta));
                return true;
            }

            let context = this.context;
            if (context != null && typeof context.sendMessage === "function") {
                context.sendMessage(createRuntimeMessage(name, meta));
                return true;
            }

            return false;
        }
    };
}

registerEntryPoint(typeof globalThis !== "undefined" ? globalThis : null);

export {createPlugin};
export default {
    createPlugin
};
