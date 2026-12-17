import * as monaco from "monaco-editor/editor/editor.api";
import "monaco-editor/languages/definitions/markdown/register";
import DomBoundExternalPlugin from "../../src/bus/DomBoundExternalPlugin";
import {
    insertMonacoDroppedText,
    resolveNativeTextDropPayload
} from "./MonacoDropText";
import "./monacoMarkdownPlugin.css";

const PLUGIN_ID = "DevMonacoMarkdownEditor";
const ROOM = "workspace.dev.monaco";
const SET_MARKDOWN = "DEV_MONACO_SET_MARKDOWN";
const REQUEST_SAVE = "DEV_MONACO_REQUEST_SAVE";
const SAVE_REQUESTED = "DEV_MARKDOWN_SAVE_REQUESTED";
const READY = "DEV_MONACO_READY";
const CONTENT_CHANGED = "DEV_MONACO_CONTENT_CHANGED";
const TRANSPARENT_THEME = "yoomount-transparent-dark";
const MONACO_CANCELLATION_GUARD_KEY = "__yoomountDevMonacoCancellationGuard";

const INITIAL_MARKDOWN = [
    "# Два вида одного документа",
    "",
    "1. Нажмите правой кнопкой на заголовок вкладки.",
    "2. Выберите «Разделить справа».",
    "3. Измените эту строку и сравните обе области.",
    "",
    "Перетащите вкладку к нижнему краю, чтобы переместить её в новую группу.",
    "",
    "Текст хранится в памяти вкладки и исчезнет при перезагрузке."
].join("\n");

let workerEnvironmentInstalled = false;
let transparentThemeInstalled = false;
let sharedModelRegistry = new Map();
let sharedModelHolderSequence = 0;

function isObject(value) {
    return value != null && typeof value === "object";
}

function installWorkerEnvironment() {
    if (workerEnvironmentInstalled || typeof self === "undefined") {
        return;
    }
    workerEnvironmentInstalled = true;

    self.MonacoEnvironment = {
        getWorker() {
            return new Worker(
                new URL("monaco-editor/editor/editor.worker.js", import.meta.url),
                {type: "module"}
            );
        }
    };
}

function installTransparentTheme() {
    if (transparentThemeInstalled) {
        return;
    }

    monaco.editor.defineTheme(TRANSPARENT_THEME, {
        base: "vs-dark",
        inherit: true,
        rules: [],
        colors: {
            "editor.background": "#00000000",
            "editorGutter.background": "#00000000",
            "editorLineHighlightBackground": "#00000000",
            "editorLineHighlightBorder": "#00000000",
            "editorStickyScroll.background": "#00000000",
            "minimap.background": "#00000000"
        }
    });
    transparentThemeInstalled = true;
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

function isDisposedModel(model = null) {
    return model != null &&
        typeof model.isDisposed === "function" &&
        model.isDisposed();
}

function isCancellationError(error = null) {
    if (!isObject(error)) {
        return false;
    }

    return error.name === "Canceled" ||
        error.name === "CancellationError" ||
        error.message === "Canceled";
}

function isLikelyMonacoCancellationSource(error = null) {
    if (!isCancellationError(error)) {
        return false;
    }
    let stack = typeof error.stack === "string" ? error.stack : "";
    return stack.indexOf("monaco-editor") !== -1 ||
        stack.indexOf("/vs/base/common/async") !== -1 ||
        stack.indexOf("Delayer.cancel") !== -1 ||
        stack.indexOf("wordHighlighter") !== -1 ||
        isLikelyBundledMonacoCancellationSource(stack);
}

function isMonacoCancellationError(error = null) {
    return isCancellationError(error);
}

function isLikelyBundledMonacoCancellationSource(stack = "") {
    return stack.indexOf("dev-monaco-plugin.js") !== -1 &&
        stack.indexOf(".cancel") !== -1 &&
        stack.indexOf(".dispose") !== -1;
}

function preventMonacoCancellationEvent(event) {
    if (event == null || typeof event !== "object") {
        return false;
    }

    let error = Object.prototype.hasOwnProperty.call(event, "error")
        ? event.error
        : Object.prototype.hasOwnProperty.call(event, "reason")
            ? event.reason
            : null;
    let message = typeof event.message === "string" ? event.message : "";
    let filename = typeof event.filename === "string" ? event.filename : "";
    let sourceLooksLikeMonaco = filename.indexOf("monaco-editor") !== -1 ||
        filename.indexOf("/vs/") !== -1;
    if (!isLikelyMonacoCancellationSource(error) && !(message === "Canceled" && sourceLooksLikeMonaco)) {
        return false;
    }

    if (typeof event.preventDefault === "function") {
        event.preventDefault();
    }
    if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
    } else if (typeof event.stopPropagation === "function") {
        event.stopPropagation();
    }
    return true;
}

function installMonacoCancellationGuard() {
    if (typeof window === "undefined" || isObject(window[MONACO_CANCELLATION_GUARD_KEY])) {
        return false;
    }

    let errorListener = (event) => {
        preventMonacoCancellationEvent(event);
    };
    let rejectionListener = (event) => {
        preventMonacoCancellationEvent(event);
    };

    window.addEventListener("error", errorListener, true);
    window.addEventListener("unhandledrejection", rejectionListener, true);
    window[MONACO_CANCELLATION_GUARD_KEY] = {
        errorListener,
        rejectionListener
    };
    return true;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function createGeneratedModelHolderId() {
    sharedModelHolderSequence += 1;
    return "monaco-holder-" + sharedModelHolderSequence;
}

function normalizeModelHolderId(holderId = null) {
    return resolveString(holderId) || createGeneratedModelHolderId();
}

function createSharedModelEntry(model) {
    return {
        model,
        holders: [],
        activePublisherId: null,
        pendingPublisherId: null
    };
}

function normalizeSharedModelEntry(entry) {
    if (entry == null || typeof entry !== "object") {
        return null;
    }
    if (!Array.isArray(entry.holders)) {
        entry.holders = [];
    }
    entry.refCount = entry.holders.length;
    if (entry.holders.indexOf(entry.activePublisherId) === -1) {
        entry.activePublisherId = entry.holders.length > 0 ? entry.holders[0] : null;
    }
    if (entry.holders.indexOf(entry.pendingPublisherId) === -1) {
        entry.pendingPublisherId = null;
    }
    return entry;
}

function addSharedModelHolder(entry, holderId) {
    let normalized = normalizeSharedModelEntry(entry);
    if (normalized == null) {
        return false;
    }
    if (normalized.holders.indexOf(holderId) === -1) {
        normalized.holders.push(holderId);
    }
    if (normalized.activePublisherId == null) {
        normalized.activePublisherId = normalized.holders[0];
    }
    normalized.refCount = normalized.holders.length;
    return true;
}

function removeSharedModelHolder(entry, holderId) {
    let normalized = normalizeSharedModelEntry(entry);
    if (normalized == null) {
        return false;
    }
    let index = normalized.holders.indexOf(holderId);
    if (index === -1) {
        return false;
    }
    normalized.holders.splice(index, 1);
    if (normalized.activePublisherId === holderId) {
        normalized.activePublisherId = normalized.holders.length > 0 ? normalized.holders[0] : null;
    }
    if (normalized.pendingPublisherId === holderId) {
        normalized.pendingPublisherId = null;
    }
    normalized.refCount = normalized.holders.length;
    return true;
}

function getEditorModelEntry(modelRef = null) {
    if (modelRef == null || modelRef.key == null || modelRef.model == null) {
        return null;
    }
    let entry = sharedModelRegistry.get(modelRef.key);
    if (entry == null || entry.model !== modelRef.model) {
        return null;
    }
    return normalizeSharedModelEntry(entry);
}

function getEditorModelPublisherId(modelRef = null) {
    let entry = getEditorModelEntry(modelRef);
    if (entry == null) {
        return null;
    }
    if (entry.pendingPublisherId != null) {
        return entry.pendingPublisherId;
    }
    if (entry.activePublisherId != null) {
        return entry.activePublisherId;
    }
    return entry.holders.length > 0 ? entry.holders[0] : null;
}

function setEditorModelActivePublisher(modelRef = null, holderId = null) {
    let entry = getEditorModelEntry(modelRef);
    let resolvedHolderId = resolveString(holderId);
    if (entry == null || resolvedHolderId == null || entry.holders.indexOf(resolvedHolderId) === -1) {
        return false;
    }
    entry.activePublisherId = resolvedHolderId;
    return true;
}

function beginEditorModelChangePublisher(modelRef = null, holderId = null) {
    let entry = getEditorModelEntry(modelRef);
    let resolvedHolderId = resolveString(holderId);
    if (entry == null || resolvedHolderId == null || entry.holders.indexOf(resolvedHolderId) === -1) {
        return null;
    }
    let previousPendingPublisherId = entry.pendingPublisherId;
    entry.pendingPublisherId = resolvedHolderId;
    entry.activePublisherId = resolvedHolderId;
    return () => {
        let currentEntry = getEditorModelEntry(modelRef);
        if (currentEntry == null) {
            return false;
        }
        currentEntry.pendingPublisherId = previousPendingPublisherId;
        return true;
    };
}

function isEditorModelPublisher(modelRef = null, holderId = null) {
    if (modelRef == null || modelRef.key == null) {
        return true;
    }
    return getEditorModelPublisherId(modelRef) === resolveString(holderId);
}

function createEditorModelRef(resourceUri, language, value, holderId = null) {
    let uri = createMonacoUri(resourceUri);
    let key = uri != null && typeof uri.toString === "function"
        ? uri.toString()
        : null;
    let normalizedValue = typeof value === "string" ? value : "";
    let normalizedHolderId = normalizeModelHolderId(holderId);

    if (key != null) {
        let entry = sharedModelRegistry.get(key);
        if (entry != null && entry.model != null && !isDisposedModel(entry.model)) {
            addSharedModelHolder(entry, normalizedHolderId);
            if (typeof monaco.editor.setModelLanguage === "function") {
                monaco.editor.setModelLanguage(entry.model, language);
            }
            return {
                key,
                model: entry.model,
                shared: true,
                holderId: normalizedHolderId
            };
        }
        if (entry != null) {
            sharedModelRegistry.delete(key);
        }

        let existingModel = typeof monaco.editor.getModel === "function"
            ? monaco.editor.getModel(uri)
            : null;
        if (existingModel != null && !isDisposedModel(existingModel)) {
            let existingEntry = createSharedModelEntry(existingModel);
            addSharedModelHolder(existingEntry, normalizedHolderId);
            sharedModelRegistry.set(key, existingEntry);
            if (typeof monaco.editor.setModelLanguage === "function") {
                monaco.editor.setModelLanguage(existingModel, language);
            }
            return {
                key,
                model: existingModel,
                shared: true,
                holderId: normalizedHolderId
            };
        }
    }

    let model = monaco.editor.createModel(normalizedValue, language, uri);
    if (key != null) {
        let entry = createSharedModelEntry(model);
        addSharedModelHolder(entry, normalizedHolderId);
        sharedModelRegistry.set(key, entry);
    }

    return {
        key,
        model,
        shared: key != null,
        holderId: normalizedHolderId
    };
}

function getEditorModelRefCount(modelRef = null) {
    if (modelRef == null || modelRef.model == null) {
        return 0;
    }
    if (modelRef.key == null) {
        return isDisposedModel(modelRef.model) ? 0 : 1;
    }
    let entry = getEditorModelEntry(modelRef);
    return entry != null
        ? entry.holders.length
        : 0;
}

function releaseEditorModelRef(modelRef = null) {
    if (modelRef == null || modelRef.model == null) {
        return false;
    }

    if (modelRef.key != null) {
        let entry = sharedModelRegistry.get(modelRef.key);
        if (entry != null && entry.model === modelRef.model) {
            removeSharedModelHolder(entry, modelRef.holderId);
            if (entry.holders.length > 0) {
                return true;
            }
            sharedModelRegistry.delete(modelRef.key);
        } else {
            return false;
        }
    }

    if (typeof modelRef.model.dispose === "function" && !isDisposedModel(modelRef.model)) {
        modelRef.model.dispose();
        return true;
    }
    return false;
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
        this.modelRef = null;
        this.resizeObserver = null;
        this.contentSubscription = null;
        this.readyPublished = false;
        this.value = INITIAL_MARKDOWN;
        this.contextId = null;
        this.resourceUri = null;
        this.language = "markdown";
        this.modelResourceUri = null;
        this.nativeTextDropDisposables = [];
        this.editorFocusSubscription = null;
        this.editorElement = null;
    }

    getTransportMessageDescriptors() {
        return this.normalizeTransportDescriptors({
            accept: {
                [SET_MARKDOWN]: {
                    family: "command"
                },
                [REQUEST_SAVE]: {
                    family: "command"
                }
            },
            publish: {
                [READY]: {
                    family: "fact"
                },
                [CONTENT_CHANGED]: {
                    family: "fact"
                },
                [SAVE_REQUESTED]: {
                    family: "command"
                }
            },
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [SET_MARKDOWN]: this.acceptSetMarkdown.bind(this),
                [REQUEST_SAVE]: this.acceptRequestSave.bind(this)
            },
            subscribe: {}
        };
    }

    resolveMountElement(context = this.context) {
        return resolveEditorElement(context);
    }

    acceptSetMarkdown(event) {
        if (!this.isMessageTargetedToSelf(event)) {
            return false;
        }

        let value = this.getMessageMetaValue(event, "markdown", null);
        if (typeof value !== "string") {
            value = this.getMessageMetaValue(event, "value", null);
        }
        if (value == null) {
            return false;
        }

        this.value = value;
        if (this.model != null) {
            this.runModelChangeAsPublisher(() => {
                this.model.setValue(value);
            });
        }
        return true;
    }

    acceptRequestSave(event) {
        if (!this.isMessageTargetedToSelf(event)) {
            return false;
        }

        let saveTarget = this.getMessageMetaValue(event, "saveTarget", null);
        return this.requestSave(saveTarget);
    }

    createSaveRequestMeta() {
        let contextId = this.getOwnerContextId();
        let meta = {
            ...this.getOwnerContextData(),
            ...this.getResourceMeta(),
            markdown: this.value
        };
        if (contextId != null) {
            meta.contextId = contextId;
        }
        return meta;
    }

    requestSave(target = null) {
        if (target == null || typeof target !== "object") {
            return false;
        }
        return this.sendCommandTo(target, SAVE_REQUESTED, this.createSaveRequestMeta());
    }

    onMount(element, context) {
        installWorkerEnvironment();
        installTransparentTheme();
        installMonacoCancellationGuard();
        this.applyOwnerContext(context);

        if (this.editor != null && this.editorElement === element) {
            if (this.model == null) {
                this.model = this.createEditorModel(this.value);
                if (typeof this.editor.setModel === "function") {
                    this.editor.setModel(this.model);
                }
            }
            this.installNativeTextDropHandler(element);
            this.installEditorFocusPublisher();
            this.installResizeObserver(element);
            this.installContentPublisher();
            this.layoutEditor();
            this.publishReady();
            return true;
        }

        if (this.editor != null) {
            this.onUnmount();
        }

        this.clearEditorElement(element);
        this.model = this.createEditorModel(this.value);
        this.editor = monaco.editor.create(element, {
            model: this.model,
            theme: TRANSPARENT_THEME,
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
        this.editorElement = element;
        this.installNativeTextDropHandler(element);
        this.installEditorFocusPublisher();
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
        let disposeError = null;
        this.disposeNativeTextDropHandler();
        this.disposeContentSubscription();
        this.disposeEditorFocusPublisher();
        if (this.resizeObserver != null) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.editor != null) {
            try {
                this.editor.dispose();
            } catch (error) {
                if (!isMonacoCancellationError(error)) {
                    disposeError = error;
                }
            }
            this.editor = null;
        }
        this.editorElement = null;
        this.disposeEditorModel();
        this.readyPublished = false;
        if (disposeError != null) {
            throw disposeError;
        }
        return true;
    }

    installNativeTextDropHandler(element) {
        this.disposeNativeTextDropHandler();
        if (!(element instanceof Element)) {
            return false;
        }

        let dragoverHandler = (event) => {
            let text = resolveNativeTextDropPayload(event != null ? event.dataTransfer : null);
            if (text == null) {
                return;
            }
            event.preventDefault();
            if (typeof event.stopImmediatePropagation === "function") {
                event.stopImmediatePropagation();
            } else {
                event.stopPropagation();
            }
            if (event.dataTransfer != null) {
                event.dataTransfer.dropEffect = "copy";
            }
        };
        let dropHandler = (event) => {
            let text = resolveNativeTextDropPayload(event != null ? event.dataTransfer : null);
            if (text == null) {
                return;
            }
            event.preventDefault();
            if (typeof event.stopImmediatePropagation === "function") {
                event.stopImmediatePropagation();
            } else {
                event.stopPropagation();
            }
            this.runModelChangeAsPublisher(() => {
                insertMonacoDroppedText(this.editor, monaco, text, event);
            });
        };

        element.addEventListener("dragover", dragoverHandler, true);
        element.addEventListener("drop", dropHandler, true);
        this.nativeTextDropDisposables = [{
            element: element,
            type: "dragover",
            handler: dragoverHandler
        }, {
            element: element,
            type: "drop",
            handler: dropHandler
        }];
        return true;
    }

    disposeNativeTextDropHandler() {
        let disposables = Array.isArray(this.nativeTextDropDisposables)
            ? this.nativeTextDropDisposables
            : [];
        for (let i = 0; i < disposables.length; i++) {
            let item = disposables[i];
            if (item.element instanceof Element && typeof item.handler === "function") {
                item.element.removeEventListener(item.type, item.handler, true);
            }
        }
        this.nativeTextDropDisposables = [];
        return disposables.length > 0;
    }

    installEditorFocusPublisher() {
        this.disposeEditorFocusPublisher();
        if (this.editor == null || typeof this.editor.onDidFocusEditorText !== "function") {
            return false;
        }

        this.editorFocusSubscription = this.editor.onDidFocusEditorText(() => {
            this.markAsActiveModelPublisher();
        });
        return true;
    }

    disposeEditorFocusPublisher() {
        if (this.editorFocusSubscription == null) {
            return false;
        }
        this.editorFocusSubscription.dispose();
        this.editorFocusSubscription = null;
        return true;
    }

    installResizeObserver(element) {
        if (this.resizeObserver != null) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (typeof ResizeObserver === "undefined" || !(element instanceof Element)) {
            return false;
        }

        this.resizeObserver = new ResizeObserver(() => {
            this.layoutEditor();
        });
        this.resizeObserver.observe(element);
        return true;
    }

    clearEditorElement(element) {
        if (!(element instanceof Element)) {
            return false;
        }
        if (element.childNodes.length < 1) {
            return false;
        }
        element.replaceChildren();
        return true;
    }

    installContentPublisher() {
        if (this.model == null || this.contentSubscription != null) {
            return false;
        }

        this.contentSubscription = this.model.onDidChangeContent(() => {
            this.value = this.model.getValue();
            if (this.isModelContentPublisher()) {
                this.publishContentChanged();
            }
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
        let contextId = this.getOwnerContextId(context);
        let resourceUriValue = this.getOwnerContextValue("resourceUri", null, context);
        let languageValue = this.getOwnerContextValue("language", "markdown", context);
        let resourceUri = typeof resourceUriValue === "string" && resourceUriValue.length > 0
            ? resourceUriValue
            : null;
        let language = typeof languageValue === "string" && languageValue.length > 0
            ? languageValue
            : "markdown";
        let changed = this.contextId !== contextId ||
            this.resourceUri !== resourceUri ||
            this.language !== language;

        this.contextId = contextId;
        this.resourceUri = resourceUri;
        this.language = language;
        return changed;
    }

    createEditorModel(value = this.value) {
        this.modelRef = createEditorModelRef(
            this.resourceUri,
            this.language,
            value,
            this.getModelHolderId()
        );
        this.modelResourceUri = resolveModelUri(this.modelRef.model);
        this.value = this.modelRef.model.getValue();
        return this.modelRef.model;
    }

    replaceEditorModel() {
        let previousRef = this.modelRef;
        let previousModel = previousRef != null ? previousRef.model : this.model;
        let nextValue = previousModel != null && typeof previousModel.getValue === "function"
            ? previousModel.getValue()
            : this.value;
        let nextRef = createEditorModelRef(
            this.resourceUri,
            this.language,
            nextValue,
            this.getModelHolderId()
        );

        this.disposeContentSubscription();
        this.modelRef = nextRef;
        this.model = nextRef.model;
        this.modelResourceUri = resolveModelUri(this.model);
        this.value = this.model.getValue();
        if (this.editor != null && typeof this.editor.setModel === "function") {
            this.editor.setModel(this.model);
        }
        if (previousRef != null && previousRef.model !== this.model) {
            releaseEditorModelRef(previousRef);
        }
        this.markAsActiveModelPublisher();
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
        if (this.model == null && this.modelRef == null) {
            this.modelResourceUri = null;
            return false;
        }
        let released = releaseEditorModelRef(this.modelRef || {
            key: null,
            model: this.model,
            shared: false
        });
        this.model = null;
        this.modelRef = null;
        this.modelResourceUri = null;
        return released;
    }

    getModelRefCount() {
        return getEditorModelRefCount(this.modelRef);
    }

    getModelHolderId() {
        let target = this.getTargetMeta();
        let pluginId = resolveString(target != null ? target.pluginId : null) || this.getName();
        let instanceId = resolveString(target != null ? target.instanceId : null);
        return instanceId != null ? pluginId + ":" + instanceId : pluginId;
    }

    markAsActiveModelPublisher() {
        return setEditorModelActivePublisher(this.modelRef, this.getModelHolderId());
    }

    runModelChangeAsPublisher(callback) {
        if (typeof callback !== "function") {
            return false;
        }

        let endPublisher = beginEditorModelChangePublisher(this.modelRef, this.getModelHolderId());
        try {
            return callback();
        } finally {
            if (typeof endPublisher === "function") {
                endPublisher();
            }
        }
    }

    isModelContentPublisher() {
        return isEditorModelPublisher(this.modelRef, this.getModelHolderId());
    }

    getResourceMeta() {
        return {
            resourceUri: this.resourceUri,
            modelUri: this.modelResourceUri,
            language: this.language,
            valueLength: this.value.length,
            modelShared: this.modelRef != null && this.modelRef.shared === true,
            modelRefCount: this.getModelRefCount(),
            modelPublisher: this.isModelContentPublisher()
        };
    }

    getResourceDescriptor() {
        return this.createOwnerContextMeta(this.getResourceMeta());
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
        return this.publishOwnerContextFact(READY, this.getResourceMeta());
    }

    publishContentChanged() {
        return this.publishOwnerContextFact(CONTENT_CHANGED, this.getResourceMeta());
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
