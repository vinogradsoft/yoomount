import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution";
import DomBoundExternalPlugin from "../../bus/DomBoundExternalPlugin";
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

function resolveEditorElement(context = null) {
    let root = context != null && context.element instanceof Element
        ? context.element
        : null;
    if (!(root instanceof Element)) {
        return null;
    }
    let editor = root.querySelector("[data-dev-role='monaco-editor']");
    return editor instanceof Element ? editor : root;
}

function resolveOwnerContext(context = null) {
    return resolveObject(context != null ? context.ownerContext : null) || {};
}

function resolveOwnerContextData(context = null) {
    let ownerContext = resolveOwnerContext(context);
    return resolveObject(ownerContext.contextData) || {};
}

function resolveOwnerContextId(context = null) {
    let ownerContext = resolveOwnerContext(context);
    if (typeof ownerContext.tabId === "string" && ownerContext.tabId.length > 0) {
        return ownerContext.tabId;
    }
    if (typeof ownerContext.contextId === "string" && ownerContext.contextId.length > 0) {
        return ownerContext.contextId;
    }

    let descriptor = resolveObject(ownerContext.descriptor);
    return typeof (descriptor != null ? descriptor.contextId : null) === "string" && descriptor.contextId.length > 0
        ? descriptor.contextId
        : null;
}

function resolveResourceUri(context = null) {
    let contextData = resolveOwnerContextData(context);
    return typeof contextData.resourceUri === "string" && contextData.resourceUri.length > 0
        ? contextData.resourceUri
        : null;
}

function resolveLanguage(context = null) {
    let contextData = resolveOwnerContextData(context);
    return typeof contextData.language === "string" && contextData.language.length > 0
        ? contextData.language
        : "markdown";
}

function createMonacoUri(resourceUri = null) {
    if (typeof resourceUri !== "string" || resourceUri.length < 1) {
        return undefined;
    }

    try {
        return monaco.Uri.parse(resourceUri);
    } catch (error) {
        return undefined;
    }
}

function resolveModelUri(model = null) {
    return model != null &&
        model.uri != null &&
        typeof model.uri.toString === "function"
        ? model.uri.toString()
        : null;
}

function registerEntryPoint(scope) {
    if (scope == null || typeof scope !== "object") {
        return;
    }

    scope[PLUGIN_ID] = {
        createPlugin
    };
}

class MonacoMarkdownPlugin extends DomBoundExternalPlugin {

    constructor(factoryContext = {}) {
        super({
            pluginId: PLUGIN_ID,
            title: "Monaco Markdown",
            type: "visible",
            room: ROOM,
            instanceId: typeof factoryContext.instanceId === "string"
                ? factoryContext.instanceId
                : null,
            html: [
                '<section class="dev-monaco-markdown-plugin" data-dev-role="monaco-root">',
                '<div class="dev-monaco-markdown-plugin__editor" data-dev-role="monaco-editor"></div>',
                '</section>'
            ].join("")
        });
        this.editor = null;
        this.model = null;
        this.resizeObserver = null;
        this.contentSubscription = null;
        this.readyPublished = false;
        this.value = INITIAL_MARKDOWN;
        this.contextId = null;
        this.resourceUri = null;
        this.language = "markdown";
        this.modelResourceUri = null;
    }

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
    }

    getTransportHandlers() {
        return {
            accept: {
                [SET_MARKDOWN]: this.acceptSetMarkdown.bind(this)
            },
            subscribe: {}
        };
    }

    resolveMountElement(context = this.context) {
        return resolveEditorElement(context);
    }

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
    }

    onMount(element, context) {
        installWorkerEnvironment();
        this.applyOwnerContext(context);

        this.model = this.createEditorModel(this.value);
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
        this.installResizeObserver(element);
        this.installContentPublisher();
        this.layoutEditor();
        this.publishReady();
        return true;
    }

    onUnmount() {
        if (this.model != null) {
            this.value = this.model.getValue();
        }
        this.disposeContentSubscription();
        if (this.resizeObserver != null) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.editor != null) {
            this.editor.dispose();
            this.editor = null;
        }
        this.disposeEditorModel();
        this.readyPublished = false;
        return true;
    }

    installResizeObserver(element) {
        if (typeof ResizeObserver === "undefined" || !(element instanceof Element)) {
            return false;
        }

        this.resizeObserver = new ResizeObserver(() => {
            this.layoutEditor();
        });
        this.resizeObserver.observe(element);
        return true;
    }

    installContentPublisher() {
        if (this.model == null || this.contentSubscription != null) {
            return false;
        }

        this.contentSubscription = this.model.onDidChangeContent(() => {
            this.value = this.model.getValue();
            this.publishContentChanged();
        });
        return true;
    }

    onLayout() {
        return this.layoutEditor();
    }

    onOwnerContextChanged(event, context) {
        let previousResourceUri = this.resourceUri;
        let changed = this.applyOwnerContext(context);
        if (!changed || this.model == null) {
            return changed;
        }

        if (previousResourceUri !== this.resourceUri) {
            return this.replaceEditorModel();
        }

        if (typeof monaco.editor.setModelLanguage === "function") {
            monaco.editor.setModelLanguage(this.model, this.language);
        }
        return true;
    }

    applyOwnerContext(context = this.context) {
        let contextId = resolveOwnerContextId(context);
        let resourceUri = resolveResourceUri(context);
        let language = resolveLanguage(context);
        let changed = this.contextId !== contextId ||
            this.resourceUri !== resourceUri ||
            this.language !== language;

        this.contextId = contextId;
        this.resourceUri = resourceUri;
        this.language = language;
        return changed;
    }

    createEditorModel(value = this.value) {
        let model = monaco.editor.createModel(
            typeof value === "string" ? value : "",
            this.language,
            createMonacoUri(this.resourceUri)
        );
        this.modelResourceUri = resolveModelUri(model);
        return model;
    }

    replaceEditorModel() {
        let previousModel = this.model;
        let nextValue = previousModel != null && typeof previousModel.getValue === "function"
            ? previousModel.getValue()
            : this.value;

        this.disposeContentSubscription();
        this.model = this.createEditorModel(nextValue);
        this.value = this.model.getValue();
        if (this.editor != null && typeof this.editor.setModel === "function") {
            this.editor.setModel(this.model);
        }
        if (previousModel != null && previousModel !== this.model && typeof previousModel.dispose === "function") {
            previousModel.dispose();
        }
        this.installContentPublisher();
        this.layoutEditor();
        return true;
    }

    disposeContentSubscription() {
        if (this.contentSubscription == null) {
            return false;
        }
        this.contentSubscription.dispose();
        this.contentSubscription = null;
        return true;
    }

    disposeEditorModel() {
        if (this.model == null) {
            this.modelResourceUri = null;
            return false;
        }
        if (typeof this.model.dispose === "function") {
            this.model.dispose();
        }
        this.model = null;
        this.modelResourceUri = null;
        return true;
    }

    getResourceDescriptor() {
        return {
            target: this.getTargetMeta(),
            contextId: this.contextId,
            resourceUri: this.resourceUri,
            modelUri: this.modelResourceUri,
            language: this.language,
            valueLength: this.value.length
        };
    }

    layoutEditor() {
        if (this.editor == null) {
            return false;
        }
        this.editor.layout();
        return true;
    }

    publishReady() {
        if (this.readyPublished) {
            return false;
        }
        this.readyPublished = true;
        return this.send(READY, this.getResourceDescriptor());
    }

    publishContentChanged() {
        return this.send(CONTENT_CHANGED, this.getResourceDescriptor());
    }
}

function createPlugin(factoryContext = {}) {
    return new MonacoMarkdownPlugin(factoryContext);
}

registerEntryPoint(typeof globalThis !== "undefined" ? globalThis : null);

export {createPlugin};
export default {
    createPlugin
};
