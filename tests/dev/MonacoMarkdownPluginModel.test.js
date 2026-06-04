// @vitest-environment jsdom

import {beforeEach, describe, expect, it, vi} from "vitest";

function createFakeMonaco() {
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
    let createEditor = vi.fn((element, options) => ({
        element,
        model: options.model,
        disposed: false,
        setModel(model) {
            this.model = model;
        },
        layout: vi.fn(),
        dispose() {
            this.disposed = true;
        }
    }));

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

async function loadPluginWithFakeMonaco() {
    vi.resetModules();
    let fake = createFakeMonaco();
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

describe("MonacoMarkdownPlugin shared model lifecycle", () => {

    beforeEach(() => {
        document.body.innerHTML = "";
        delete globalThis.MonacoEnvironment;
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

});
