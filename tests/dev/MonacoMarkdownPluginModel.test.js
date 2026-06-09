// @vitest-environment jsdom

import {beforeEach, describe, expect, it, vi} from "vitest";

const MONACO_CANCELLATION_GUARD_KEY = "__yoomountDevMonacoCancellationGuard";

function createFakeMonaco({
    editorDisposeError = null
} = {}) {
    let models = new Map();
    let createModel = vi.fn((value, language, uri) => {
        let listeners = [];
        let model = {
            value: typeof value === "string" ? value : "",
            language: language,
            uri: uri,
            disposed: false,
            getValue() {
                return this.value;
            },
            setValue(nextValue) {
                this.value = typeof nextValue === "string" ? nextValue : "";
                listeners.slice().forEach((listener) => listener());
            },
            onDidChangeContent(listener) {
                listeners.push(listener);
                return {
                    dispose() {
                        let index = listeners.indexOf(listener);
                        if (index !== -1) {
                            listeners.splice(index, 1);
                        }
                    }
                };
            },
            isDisposed() {
                return this.disposed;
            },
            dispose() {
                this.disposed = true;
            }
        };
        if (uri != null && typeof uri.toString === "function") {
            models.set(uri.toString(), model);
        }
        return model;
    });
    let createEditor = vi.fn((element, options) => {
        let focusListeners = [];
        let editorElement = document.createElement("div");
        editorElement.className = "monaco-editor";
        element.append(editorElement);
        return {
            element,
            editorElement,
            model: options.model,
            disposed: false,
            setModel(model) {
                this.model = model;
            },
            onDidFocusEditorText(listener) {
                focusListeners.push(listener);
                return {
                    dispose() {
                        let index = focusListeners.indexOf(listener);
                        if (index !== -1) {
                            focusListeners.splice(index, 1);
                        }
                    }
                };
            },
            focusText() {
                focusListeners.slice().forEach((listener) => listener());
            },
            layout: vi.fn(),
            dispose() {
                this.disposed = true;
                if (this.editorElement.parentNode != null) {
                    this.editorElement.parentNode.removeChild(this.editorElement);
                }
                if (editorDisposeError != null) {
                    throw editorDisposeError;
                }
            }
        };
    });

    return {
        monaco: {
            Uri: {
                parse(value) {
                    return {
                        value,
                        toString() {
                            return value;
                        }
                    };
                }
            },
            editor: {
                create: createEditor,
                createModel,
                defineTheme: vi.fn(),
                getModel(uri) {
                    return uri != null && typeof uri.toString === "function"
                        ? models.get(uri.toString()) || null
                        : null;
                },
                setModelLanguage(model, language) {
                    model.language = language;
                }
            }
        },
        models,
        createModel,
        createEditor
    };
}

async function loadPluginWithFakeMonaco(options = {}) {
    vi.resetModules();
    let fake = createFakeMonaco(options);
    vi.doMock("monaco-editor/esm/vs/editor/editor.api", () => fake.monaco);
    vi.doMock("monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution", () => ({}));
    let module = await import("../../src/dev/monaco/MonacoMarkdownPlugin.js");
    return {
        ...fake,
        createPlugin: module.createPlugin
    };
}

function createMountContext(resourceUri, {
    contextId = "markdown-readme",
    sendMessage = vi.fn()
} = {}) {
    let root = document.createElement("section");
    let editor = document.createElement("div");
    editor.setAttribute("data-dev-role", "monaco-editor");
    root.append(editor);
    document.body.append(root);

    return {
        element: root,
        sendMessage,
        ownerContext: {
            tabId: contextId,
            contextData: {
                resourceUri,
                language: "markdown"
            }
        }
    };
}

function getSentRuntimeMessages(sendMessage, name) {
    return sendMessage.mock.calls
        .map((call) => call[0])
        .filter((message) => {
            return message != null &&
                message.body != null &&
                message.body.name === name;
        });
}

function resetMonacoCancellationGuard() {
    let guard = window[MONACO_CANCELLATION_GUARD_KEY];
    if (guard != null && typeof guard === "object") {
        if (typeof guard.errorListener === "function") {
            window.removeEventListener("error", guard.errorListener, true);
        }
        if (typeof guard.rejectionListener === "function") {
            window.removeEventListener("unhandledrejection", guard.rejectionListener, true);
        }
    }
    delete window[MONACO_CANCELLATION_GUARD_KEY];
}

function createCancelableWindowEvent(type, properties = {}) {
    let event = new Event(type, {
        cancelable: true
    });
    for (let name of Object.keys(properties)) {
        Object.defineProperty(event, name, {
            configurable: true,
            value: properties[name]
        });
    }
    return event;
}

function createMonacoCanceledError() {
    let error = new Error("Canceled");
    error.name = "Canceled";
    error.stack = [
        "Canceled: Canceled",
        "    at Delayer.cancel (webpack-internal:///./node_modules/monaco-editor/esm/vs/base/common/async.js:282:29)",
        "    at WordHighlighter.dispose (webpack-internal:///./node_modules/monaco-editor/esm/vs/editor/contrib/wordHighlighter/browser/wordHighlighter.js:682:23)"
    ].join("\n");
    return error;
}

function createBundledMonacoCanceledError() {
    let error = new Error("Canceled");
    error.name = "Canceled";
    error.stack = [
        "Canceled: Canceled",
        "    at va.cancel (http://127.0.0.1:35943/dist/dev-monaco-plugin.js:2:527591)",
        "    at va.dispose (http://127.0.0.1:35943/dist/dev-monaco-plugin.js:2:527702)",
        "    at d_e.dispose (http://127.0.0.1:35943/dist/dev-monaco-plugin.js:2:3858886)"
    ].join("\n");
    return error;
}

describe("MonacoMarkdownPlugin shared model lifecycle", () => {

    beforeEach(() => {
        document.body.innerHTML = "";
        delete globalThis.MonacoEnvironment;
        resetMonacoCancellationGuard();
    });

    it("shares one Monaco model for editors with the same resource URI", async () => {
        let {createPlugin, createModel} = await loadPluginWithFakeMonaco();
        let first = createPlugin({
            instanceId: "markdown-a"
        });
        let second = createPlugin({
            instanceId: "markdown-b"
        });
        let firstContext = createMountContext("dev://markdown/shared.md", {
            contextId: "markdown-a"
        });
        let secondContext = createMountContext("dev://markdown/shared.md", {
            contextId: "markdown-b"
        });

        expect(first.onEventListeners({}, firstContext)).toBeUndefined();
        expect(second.onEventListeners({}, secondContext)).toBeUndefined();

        let sharedModel = first.model;
        expect(sharedModel).not.toBe(null);
        expect(second.model).toBe(sharedModel);
        expect(createModel).toHaveBeenCalledTimes(1);
        expect(first.getModelRefCount()).toBe(2);
        expect(second.getModelRefCount()).toBe(2);

        sharedModel.setValue("# Shared edit");

        expect(first.value).toBe("# Shared edit");
        expect(second.value).toBe("# Shared edit");

        first.offEventListeners();

        expect(sharedModel.isDisposed()).toBe(false);
        expect(second.getModelRefCount()).toBe(1);

        second.offEventListeners();

        expect(sharedModel.isDisposed()).toBe(true);
    });

    it("publishes shared model changes from the command target or focused editor only", async () => {
        let {createPlugin} = await loadPluginWithFakeMonaco();
        let first = createPlugin({
            instanceId: "markdown-a"
        });
        let second = createPlugin({
            instanceId: "markdown-b"
        });
        let firstContext = createMountContext("dev://markdown/shared.md", {
            contextId: "markdown-a"
        });
        let secondContext = createMountContext("dev://markdown/shared.md", {
            contextId: "markdown-b"
        });

        first.onEventListeners({}, firstContext);
        second.onEventListeners({}, secondContext);
        firstContext.sendMessage.mockClear();
        secondContext.sendMessage.mockClear();

        second.acceptSetMarkdown({
            meta: {
                target: {
                    pluginId: "DevMonacoMarkdownEditor",
                    instanceId: "markdown-b"
                },
                markdown: "# Split command edit"
            }
        });

        expect(first.value).toBe("# Split command edit");
        expect(second.value).toBe("# Split command edit");
        expect(getSentRuntimeMessages(firstContext.sendMessage, "DEV_MONACO_CONTENT_CHANGED")).toHaveLength(0);
        let splitFacts = getSentRuntimeMessages(secondContext.sendMessage, "DEV_MONACO_CONTENT_CHANGED");
        expect(splitFacts).toHaveLength(1);
        expect(splitFacts[0].body.meta.target.instanceId).toBe("markdown-b");
        expect(splitFacts[0].body.meta.modelPublisher).toBe(true);

        firstContext.sendMessage.mockClear();
        secondContext.sendMessage.mockClear();
        first.editor.focusText();
        first.model.setValue("# Focused edit");

        expect(first.value).toBe("# Focused edit");
        expect(second.value).toBe("# Focused edit");
        let focusedFacts = getSentRuntimeMessages(firstContext.sendMessage, "DEV_MONACO_CONTENT_CHANGED");
        expect(focusedFacts).toHaveLength(1);
        expect(focusedFacts[0].body.meta.target.instanceId).toBe("markdown-a");
        expect(getSentRuntimeMessages(secondContext.sendMessage, "DEV_MONACO_CONTENT_CHANGED")).toHaveLength(0);

        first.offEventListeners();
        secondContext.sendMessage.mockClear();
        second.model.setValue("# Remaining editor edit");

        let remainingFacts = getSentRuntimeMessages(secondContext.sendMessage, "DEV_MONACO_CONTENT_CHANGED");
        expect(remainingFacts).toHaveLength(1);
        expect(remainingFacts[0].body.meta.target.instanceId).toBe("markdown-b");

        second.offEventListeners();
    });

    it("switches one editor to a new resource without disposing the shared old model", async () => {
        let {createPlugin, createModel} = await loadPluginWithFakeMonaco();
        let first = createPlugin({
            instanceId: "markdown-a"
        });
        let second = createPlugin({
            instanceId: "markdown-b"
        });
        let firstContext = createMountContext("dev://markdown/shared.md", {
            contextId: "markdown-a"
        });
        let secondContext = createMountContext("dev://markdown/shared.md", {
            contextId: "markdown-b"
        });

        first.onEventListeners({}, firstContext);
        second.onEventListeners({}, secondContext);
        first.model.setValue("# Before split");

        let oldModel = second.model;
        let updatedContext = {
            ...firstContext,
            ownerContext: {
                ...firstContext.ownerContext,
                contextData: {
                    resourceUri: "dev://markdown/renamed.md",
                    language: "markdown"
                }
            }
        };

        first.ownerContextChanged(null, updatedContext);

        expect(first.model).not.toBe(oldModel);
        expect(second.model).toBe(oldModel);
        expect(oldModel.isDisposed()).toBe(false);
        expect(first.resourceUri).toBe("dev://markdown/renamed.md");
        expect(second.resourceUri).toBe("dev://markdown/shared.md");
        expect(first.getModelRefCount()).toBe(1);
        expect(second.getModelRefCount()).toBe(1);
        expect(first.value).toBe("# Before split");
        expect(second.value).toBe("# Before split");
        expect(createModel).toHaveBeenCalledTimes(2);

        first.model.setValue("# Renamed only");

        expect(first.value).toBe("# Renamed only");
        expect(second.value).toBe("# Before split");

        first.offEventListeners();
        expect(oldModel.isDisposed()).toBe(false);

        second.offEventListeners();
        expect(oldModel.isDisposed()).toBe(true);
    });

    it("treats Monaco cancellation during editor dispose as a completed unmount", async () => {
        let cancellation = new Error("Canceled");
        cancellation.name = "Canceled";
        let {createPlugin} = await loadPluginWithFakeMonaco({
            editorDisposeError: cancellation
        });
        let plugin = createPlugin({
            instanceId: "markdown-a"
        });
        let context = createMountContext("dev://markdown/cancel.md", {
            contextId: "markdown-a"
        });

        plugin.onEventListeners({}, context);
        let model = plugin.model;

        expect(() => plugin.offEventListeners()).not.toThrow();
        expect(plugin.editor).toBe(null);
        expect(plugin.model).toBe(null);
        expect(model.isDisposed()).toBe(true);
    });

    it("does not create a second editor when an already-mounted host receives a replayed mount", async () => {
        let {createPlugin, createEditor} = await loadPluginWithFakeMonaco();
        let plugin = createPlugin({
            instanceId: "markdown-a"
        });
        let context = createMountContext("dev://markdown/replayed-mount.md", {
            contextId: "markdown-a"
        });

        plugin.onEventListeners({}, context);
        let firstEditor = plugin.editor;
        let firstModel = plugin.model;
        let editorElement = context.element.querySelector("[data-dev-role='monaco-editor']");

        plugin.mounted = false;
        plugin.onEventListeners({}, context);

        expect(plugin.editor).toBe(firstEditor);
        expect(plugin.model).toBe(firstModel);
        expect(createEditor).toHaveBeenCalledTimes(1);
        expect(editorElement.querySelectorAll(".monaco-editor")).toHaveLength(1);

        plugin.offEventListeners();
    });

    it("keeps non-cancellation Monaco dispose errors visible after cleanup", async () => {
        let failure = new Error("dispose failed");
        let {createPlugin} = await loadPluginWithFakeMonaco({
            editorDisposeError: failure
        });
        let plugin = createPlugin({
            instanceId: "markdown-a"
        });
        let context = createMountContext("dev://markdown/fail.md", {
            contextId: "markdown-a"
        });

        plugin.onEventListeners({}, context);
        let model = plugin.model;

        expect(() => plugin.offEventListeners()).toThrow("dispose failed");
        expect(plugin.editor).toBe(null);
        expect(plugin.model).toBe(null);
        expect(model.isDisposed()).toBe(true);
    });

    it("prevents Monaco cancellation browser error events without hiding generic cancellation errors", async () => {
        let {createPlugin} = await loadPluginWithFakeMonaco();
        let plugin = createPlugin({
            instanceId: "markdown-a"
        });
        let context = createMountContext("dev://markdown/browser-error.md", {
            contextId: "markdown-a"
        });

        plugin.onEventListeners({}, context);

        let monacoErrorEvent = createCancelableWindowEvent("error", {
            error: createMonacoCanceledError(),
            message: "Canceled",
            filename: "webpack-internal:///./node_modules/monaco-editor/esm/vs/base/common/async.js"
        });
        let genericCanceledError = new Error("Canceled");
        genericCanceledError.name = "Canceled";
        genericCanceledError.stack = "Canceled: Canceled\n    at app.js:1:1";
        let genericErrorEvent = createCancelableWindowEvent("error", {
            error: genericCanceledError,
            message: "Canceled",
            filename: "app.js"
        });

        expect(window.dispatchEvent(monacoErrorEvent)).toBe(false);
        expect(window.dispatchEvent(genericErrorEvent)).toBe(true);

        plugin.offEventListeners();
    });

    it("prevents Monaco cancellation unhandled rejection events", async () => {
        let {createPlugin} = await loadPluginWithFakeMonaco();
        let plugin = createPlugin({
            instanceId: "markdown-a"
        });
        let context = createMountContext("dev://markdown/rejection.md", {
            contextId: "markdown-a"
        });

        plugin.onEventListeners({}, context);

        let event = createCancelableWindowEvent("unhandledrejection", {
            reason: createMonacoCanceledError()
        });
        let bundledEvent = createCancelableWindowEvent("unhandledrejection", {
            reason: createBundledMonacoCanceledError()
        });
        let genericCanceledError = new Error("Canceled");
        genericCanceledError.name = "Canceled";
        genericCanceledError.stack = [
            "Canceled: Canceled",
            "    at userland (http://127.0.0.1:35943/dist/dev-monaco-plugin.js:2:10)"
        ].join("\n");
        let genericEvent = createCancelableWindowEvent("unhandledrejection", {
            reason: genericCanceledError
        });

        expect(window.dispatchEvent(event)).toBe(false);
        expect(window.dispatchEvent(bundledEvent)).toBe(false);
        expect(window.dispatchEvent(genericEvent)).toBe(true);

        plugin.offEventListeners();
    });

});
