// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import DragEngine from "../../src/dnd2/DragEngine.js";
import DraggableProgram from "../../src/dnd2/DraggableProgram.js";
import DropZoneProgram from "../../src/dnd2/DropZoneProgram.js";
import SpaceOrientation from "../../src/dnd2/geometry/SpaceOrientation.js";
import {DND_NATIVE_FILES_PAYLOAD_NAME} from "../../src/dnd2/DnDPayload.js";
import Container from "../../src/components/Container.js";
import $ from "../../src/utils/DOMUtils.js";

class AcceptingDropZoneProgram extends DropZoneProgram {

    constructor(acceptedNames) {
        super();
        this.acceptedNames = acceptedNames;
    }

    getAcceptable() {
        return this.acceptedNames;
    }

}

class BoundDraggableProgram extends DraggableProgram {

    constructor() {
        super("bound-draggable");
        this.marker = "draggable-program";
    }

    dragCondition() {
        if (this.marker !== "draggable-program") {
            throw new Error("unbound draggable program");
        }
        return false;
    }

}

class FormatDraggableProgram extends DraggableProgram {

    constructor() {
        super("program-format");
    }

    dragCondition() {
        return true;
    }

    convertFormat() {
        return "converted";
    }

    createGhost() {
        let element = document.createElement("div");
        return {
            default: element,
            draggable: element
        };
    }

}

class SnippetDraggableProgram extends DraggableProgram {

    constructor() {
        super("snippet-root");
    }

    getDataTransferFormats() {
        return ["text/html", "text/plain"];
    }

    dragCondition() {
        return true;
    }

    convertFormat(draggableComponent, format) {
        if (format === "text/html") {
            return "<strong>Snippet</strong>";
        }
        if (format === "text/plain") {
            return "Snippet";
        }
        return null;
    }

    createGhost() {
        let element = document.createElement("div");
        return {
            default: element,
            draggable: element
        };
    }

}

class DataOnlySnippetDraggableProgram extends SnippetDraggableProgram {

    usesPlatformGhost() {
        return false;
    }

}

class BoundDropZoneProgram extends DropZoneProgram {

    constructor() {
        super();
        this.marker = "dropzone-program";
    }

    getAcceptable() {
        return ["Slot"];
    }

    dropCondition() {
        return this.marker === "dropzone-program";
    }

    drop() {
        return this.marker === "dropzone-program";
    }

}

class NativeFilesDropZoneProgram extends DropZoneProgram {

    getAcceptable() {
        return [DND_NATIVE_FILES_PAYLOAD_NAME];
    }

}

describe("DragEngine", () => {

    it("keeps kaban vertical direction math intact", () => {
        let engine = new DragEngine();
        let segment = {side: SpaceOrientation.BOTTOM};

        expect(engine.verticalDirection(2, segment, 0, 3)).toBe(2);
        expect(engine.verticalDirection(2, {side: SpaceOrientation.TOP}, 4, 4)).toBe(1);
    });

    it("keeps kaban horizontal direction math intact", () => {
        let engine = new DragEngine();

        expect(engine.horizontalDirection(1, {side: SpaceOrientation.RIGHT}, 0, 2)).toBe(1);
        expect(engine.horizontalDirection(1, {side: SpaceOrientation.LEFT}, 3, 3)).toBe(0);
    });

    it("creates role-keyed ghost objects by default", () => {
        let element = document.createElement("div");
        let program = new DraggableProgram("slot-root");
        let ghost = program.createGhost({
            getHtml() {
                return $(element);
            }
        });

        expect(ghost.default).toBeInstanceOf(Element);
        expect(ghost.draggable).toBe(ghost.default);
        expect(ghost.default).not.toBe(element);
    });

    it("denies dragging from the base draggable program by default", () => {
        let program = new DraggableProgram("base-handle");
        let element = document.createElement("div");

        expect(program.dragCondition(element, {})).toBe(false);
    });

    it("does not mutate component trees from the base dropzone program", () => {
        let program = new DropZoneProgram();
        let dragged = {};
        let fromComponent = {
            removeComponent: vi.fn()
        };
        let toComponent = {
            insertChild: vi.fn()
        };

        expect(program.getAcceptable()).toEqual([]);
        expect(program.dropCondition(dragged, fromComponent, 1, "from", toComponent, 2, "to")).toBe(false);
        expect(program.drop(dragged, fromComponent, 1, "from", toComponent, 2, "to")).toBe(false);
        expect(fromComponent.removeComponent).not.toHaveBeenCalled();
        expect(toComponent.insertChild).not.toHaveBeenCalled();
    });

    it("makes drag ghost elements inert for pointer hit testing", () => {
        let engine = new DragEngine();
        let rootGhost = document.createElement("div");
        let nestedGhostPart = document.createElement("button");
        let secondaryGhost = document.createElement("div");

        rootGhost.setAttribute("draggable", "true");
        nestedGhostPart.setAttribute("draggable", "true");
        nestedGhostPart.style.pointerEvents = "auto";
        rootGhost.appendChild(nestedGhostPart);

        engine.prepareGhost({
            default: rootGhost,
            draggable: rootGhost,
            secondary: secondaryGhost
        });

        expect(rootGhost.style.pointerEvents).toBe("none");
        expect(nestedGhostPart.style.pointerEvents).toBe("none");
        expect(secondaryGhost.style.pointerEvents).toBe("none");
        expect(rootGhost.getAttribute("draggable")).toBe(null);
        expect(nestedGhostPart.getAttribute("draggable")).toBe(null);
        expect(rootGhost.getAttribute("aria-hidden")).toBe("true");
    });

    it("removes every mounted element from a composite drag ghost", () => {
        let engine = new DragEngine();
        let rootParent = document.createElement("div");
        let bodyParent = document.createElement("div");
        let rootGhost = document.createElement("div");
        let bodyGhost = document.createElement("section");

        rootParent.appendChild(rootGhost);
        bodyParent.appendChild(bodyGhost);
        engine.demoFragment = rootGhost;
        engine.demoGhost = {
            default: rootGhost,
            draggable: rootGhost,
            body: bodyGhost
        };

        expect(engine.removeDropGhost()).toBe(true);

        expect(rootGhost.parentElement).toBe(null);
        expect(bodyGhost.parentElement).toBe(null);
    });

    it("binds draggable program callbacks to the program instance", () => {
        let engine = new DragEngine();
        let program = new BoundDraggableProgram();
        let root = document.createElement("div");
        let listeners = {};
        root.dataset.dndDraggable = "bound-draggable";
        root.addEventListener = function(type, listener) {
            listeners[type] = listener;
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            }
        };
        let event = {
            preventDefault: vi.fn(),
            dataTransfer: {
                setData: vi.fn(),
                setDragImage: vi.fn()
            }
        };

        engine.detectAndInstall(component);

        expect(() => listeners.dragstart.handleEvent.call(listeners.dragstart, event)).not.toThrow();
        expect(event.preventDefault).toHaveBeenCalled();
    });

    it("uses the draggable program name as format instead of the template marker", () => {
        vi.useFakeTimers();
        let engine = new DragEngine();
        let program = new FormatDraggableProgram();
        let root = document.createElement("div");
        let listeners = {};
        let parent = {
            getChildRoleName: vi.fn(() => "default"),
            getChildIndexInRole: vi.fn(() => 0),
            getRoleTarget: vi.fn(() => root),
            ui: {
                insertElement: vi.fn()
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            },
            getParent() {
                return parent;
            },
            unmountFromDom: vi.fn()
        };
        let event = {
            preventDefault: vi.fn(),
            dataTransfer: {
                setData: vi.fn(),
                setDragImage: vi.fn()
            }
        };

        root.setAttribute("data-dnd-draggable", "");
        root.addEventListener = function(type, listener) {
            listeners[type] = listener;
        };

        try {
            engine.detectAndInstall(component);
            listeners.dragstart.handleEvent.call(listeners.dragstart, event);
            vi.runOnlyPendingTimers();
        } finally {
            vi.useRealTimers();
        }

        expect(component.draggableFormat).toBe("program-format");
        expect(event.dataTransfer.setData).toHaveBeenCalledWith("program-format", "converted");
    });

    it("writes several browser dataTransfer formats for export drags", () => {
        vi.useFakeTimers();
        let engine = new DragEngine();
        let program = new SnippetDraggableProgram();
        let root = document.createElement("div");
        let listeners = {};
        let parent = {
            getChildRoleName: vi.fn(() => "default"),
            getChildIndexInRole: vi.fn(() => 0),
            getRoleTarget: vi.fn(() => root),
            ui: {
                insertElement: vi.fn()
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            },
            getParent() {
                return parent;
            },
            unmountFromDom: vi.fn()
        };
        let event = {
            preventDefault: vi.fn(),
            dataTransfer: {
                setData: vi.fn(),
                setDragImage: vi.fn()
            }
        };

        root.setAttribute("data-dnd-draggable", "");
        root.addEventListener = function(type, listener) {
            listeners[type] = listener;
        };

        try {
            engine.detectAndInstall(component);
            listeners.dragstart.handleEvent.call(listeners.dragstart, event);
            vi.runOnlyPendingTimers();
        } finally {
            vi.useRealTimers();
        }

        expect(component.draggableFormat).toBe("snippet-root");
        expect(component.draggableFormats).toEqual(["snippet-root", "text/html", "text/plain"]);
        expect(event.dataTransfer.setData).toHaveBeenCalledWith("text/html", "<strong>Snippet</strong>");
        expect(event.dataTransfer.setData).toHaveBeenCalledWith("text/plain", "Snippet");
        expect(event.dataTransfer.setData).not.toHaveBeenCalledWith("snippet-root", expect.anything());
    });

    it("previews platform drops before deferred source ghost mounting", () => {
        vi.useFakeTimers();
        let engine = new DragEngine();
        let draggableProgram = new FormatDraggableProgram();
        let dropProgram = new AcceptingDropZoneProgram(["Slot"]);
        let sourceRoot = document.createElement("div");
        let targetRoot = document.createElement("div");
        let dropzone = document.createElement("div");
        let sourceListeners = {};
        let preventDefault = vi.fn();

        sourceRoot.setAttribute("data-dnd-draggable", "");
        sourceRoot.addEventListener = function(type, listener) {
            sourceListeners[type] = listener;
        };
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "items";
        targetRoot.appendChild(dropzone);

        let parent = {
            getHtml() {
                return $(targetRoot);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? dropProgram : null;
            },
            getChildrenInRole(role) {
                return role === "items" ? [] : [];
            },
            getChildIndexInRole(component, role) {
                return component === source && role === "items" ? 0 : -1;
            },
            getRoleTarget(role) {
                return role === "items" ? dropzone : null;
            },
            ui: {
                insertElement: vi.fn()
            }
        };
        let source = new Container();
        source.setName("Slot");
        source.setDraggableProgram(draggableProgram);
        source.getHtml = function() {
            return $(sourceRoot);
        };
        source.getParent = function() {
            return parent;
        };
        source.getRole = function() {
            return "items";
        };
        source.unmountFromDom = vi.fn();

        dropProgram.dropCondition = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole
        ) => draggableComponent === source
            && fromDropzoneComponent === parent
            && oldIndex === 0
            && oldRole === "items");
        dropProgram.insertGhost = vi.fn();

        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);

        try {
            engine.detectAndInstall(parent);
            engine.detectAndInstall(source);
            sourceListeners.dragstart.handleEvent.call(sourceListeners.dragstart, {
                preventDefault: vi.fn(),
                dataTransfer: {
                    setData: vi.fn(),
                    setDragImage: vi.fn()
                }
            });

            engine.dragover.call({manager: engine}, {
                clientX: 1,
                clientY: 1,
                preventDefault
            });

            expect(preventDefault).toHaveBeenCalled();
            expect(dropProgram.dropCondition).toHaveBeenCalledWith(
                source,
                parent,
                0,
                "items",
                parent,
                0,
                "items"
            );
            expect(dropProgram.insertGhost).toHaveBeenCalled();
            expect(source.unmountFromDom).not.toHaveBeenCalled();

            vi.runOnlyPendingTimers();
        } finally {
            document.elementFromPoint = oldElementFromPoint;
            vi.useRealTimers();
        }

        expect(source.unmountFromDom).toHaveBeenCalled();
    });

    it("allows data-only drags without replacing the source component with a platform ghost", () => {
        let engine = new DragEngine();
        let program = new DataOnlySnippetDraggableProgram();
        let root = document.createElement("div");
        let listeners = {};
        let parent = {
            getChildRoleName: vi.fn(() => "default"),
            getChildIndexInRole: vi.fn(() => 0),
            getRoleTarget: vi.fn(() => root),
            ui: {
                insertElement: vi.fn()
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            },
            getParent() {
                return parent;
            },
            unmountFromDom: vi.fn()
        };
        let event = {
            preventDefault: vi.fn(),
            dataTransfer: {
                setData: vi.fn(),
                setDragImage: vi.fn()
            }
        };

        root.setAttribute("data-dnd-draggable", "");
        root.addEventListener = function(type, listener) {
            listeners[type] = listener;
        };

        engine.detectAndInstall(component);
        listeners.dragstart.handleEvent.call(listeners.dragstart, event);

        expect(component.unmountFromDom).not.toHaveBeenCalled();
        expect(parent.ui.insertElement).not.toHaveBeenCalled();
        expect(event.dataTransfer.setData).toHaveBeenCalledWith("text/html", "<strong>Snippet</strong>");
        expect(event.dataTransfer.setData).toHaveBeenCalledWith("text/plain", "Snippet");

        listeners.dragend.handleEvent.call(listeners.dragend, event);
        expect(engine.currentDataDragged).toBeUndefined();
        expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("does not let a parent draggable hijack a nested data-only dragstart", () => {
        let engine = new DragEngine();
        let parentProgram = new FormatDraggableProgram();
        let childProgram = new DataOnlySnippetDraggableProgram();
        let parentRoot = document.createElement("div");
        let childRoot = document.createElement("article");
        let parentListeners = {};
        let childListeners = {};
        let parent = {
            getHtml() {
                return $(parentRoot);
            },
            getDraggableProgram() {
                return parentProgram;
            },
            getParent() {
                return null;
            },
            unmountFromDom: vi.fn()
        };
        let child = {
            getHtml() {
                return $(childRoot);
            },
            getDraggableProgram() {
                return childProgram;
            },
            getParent() {
                return parent;
            },
            unmountFromDom: vi.fn()
        };
        let event = {
            preventDefault: vi.fn(),
            target: childRoot,
            dataTransfer: {
                setData: vi.fn(),
                setDragImage: vi.fn()
            }
        };

        parentRoot.appendChild(childRoot);
        parentRoot.setAttribute("data-dnd-draggable", "");
        childRoot.setAttribute("data-dnd-draggable", "");
        parentRoot.addEventListener = function(type, listener) {
            parentListeners[type] = listener;
        };
        childRoot.addEventListener = function(type, listener) {
            childListeners[type] = listener;
        };

        engine.detectAndInstall(parent);
        engine.detectAndInstall(child);
        childListeners.dragstart.handleEvent.call(childListeners.dragstart, event);
        parentListeners.dragstart.handleEvent.call(parentListeners.dragstart, event);

        expect(child.unmountFromDom).not.toHaveBeenCalled();
        expect(parent.unmountFromDom).not.toHaveBeenCalled();
        expect(event.dataTransfer.setData).toHaveBeenCalledWith("text/html", "<strong>Snippet</strong>");
        expect(event.dataTransfer.setData).not.toHaveBeenCalledWith("program-format", "converted");
    });

    it("blocks platform drag starts from no-drag subtrees", () => {
        let engine = new DragEngine();
        let program = new FormatDraggableProgram();
        let dragCondition = vi.spyOn(program, "dragCondition");
        let root = document.createElement("div");
        let externalContent = document.createElement("section");
        let dataTransfer = {
            setData: vi.fn(),
            setDragImage: vi.fn()
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            }
        };

        root.setAttribute("data-dnd-draggable", "");
        externalContent.setAttribute("data-dnd-no-drag", "");
        externalContent.addEventListener("mousedown", (event) => event.stopPropagation());
        root.appendChild(externalContent);

        engine.detectAndInstall(component);

        externalContent.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true
        }));
        let event = new Event("dragstart", {
            bubbles: true,
            cancelable: true
        });
        Object.defineProperty(event, "dataTransfer", {
            value: dataTransfer
        });
        root.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
        expect(dragCondition).not.toHaveBeenCalled();
        expect(dataTransfer.setData).not.toHaveBeenCalled();
        expect(engine.currentDragged).toBeUndefined();
    });

    it("requires an own drag handle when a draggable root declares handles", () => {
        let engine = new DragEngine();
        let program = new DataOnlySnippetDraggableProgram();
        let dragCondition = vi.spyOn(program, "dragCondition");
        let root = document.createElement("article");
        let handle = document.createElement("header");
        let body = document.createElement("section");
        let dataTransfer = {
            setData: vi.fn(),
            setDragImage: vi.fn()
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            }
        };

        root.setAttribute("data-dnd-draggable", "");
        handle.setAttribute("data-dnd-draghandle", "slot");
        root.appendChild(handle);
        root.appendChild(body);

        engine.detectAndInstall(component);

        body.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true
        }));
        let event = new Event("dragstart", {
            bubbles: true,
            cancelable: true
        });
        Object.defineProperty(event, "dataTransfer", {
            value: dataTransfer
        });
        body.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
        expect(dragCondition).not.toHaveBeenCalled();
        expect(dataTransfer.setData).not.toHaveBeenCalled();
        expect(engine.currentDataDragged).toBeUndefined();
    });

    it("allows dragging from decoration inside any own drag handle", () => {
        let engine = new DragEngine();
        let program = new DataOnlySnippetDraggableProgram();
        let root = document.createElement("article");
        let iconHandle = document.createElement("div");
        let titleHandle = document.createElement("header");
        let title = document.createElement("span");
        let dataTransfer = {
            setData: vi.fn(),
            setDragImage: vi.fn()
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            }
        };

        root.setAttribute("data-dnd-draggable", "");
        iconHandle.setAttribute("data-dnd-draghandle", "slot");
        titleHandle.setAttribute("data-dnd-draghandle", "slot");
        titleHandle.appendChild(title);
        root.appendChild(iconHandle);
        root.appendChild(titleHandle);

        engine.detectAndInstall(component);

        expect(component.draghandleElements).toEqual([iconHandle, titleHandle]);

        title.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true
        }));
        let event = new Event("dragstart", {
            bubbles: true,
            cancelable: true
        });
        Object.defineProperty(event, "dataTransfer", {
            value: dataTransfer
        });
        title.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(false);
        expect(dataTransfer.setData).toHaveBeenCalledWith("text/html", "<strong>Snippet</strong>");
        expect(dataTransfer.setData).toHaveBeenCalledWith("text/plain", "Snippet");
        expect(engine.currentDataDragged).toBe(component);
    });

    it("does not treat nested component drag handles as parent handles", () => {
        let engine = new DragEngine();
        let parentRoot = document.createElement("article");
        let parentHandle = document.createElement("header");
        let childRoot = document.createElement("section");
        let childHandle = document.createElement("div");
        let parent = {
            getHtml() {
                return $(parentRoot);
            },
            getDraggableProgram() {
                return new DataOnlySnippetDraggableProgram();
            },
            getChildComponents() {
                return [child];
            }
        };
        let child = {
            getHtml() {
                return $(childRoot);
            },
            getDraggableProgram() {
                return new DataOnlySnippetDraggableProgram();
            }
        };

        parentRoot.setAttribute("data-dnd-draggable", "");
        parentHandle.setAttribute("data-dnd-draghandle", "parent");
        childHandle.setAttribute("data-dnd-draghandle", "child");
        childRoot.appendChild(childHandle);
        parentRoot.appendChild(parentHandle);
        parentRoot.appendChild(childRoot);

        engine.detectAndInstall(parent);

        expect(parent.draghandleElements).toEqual([parentHandle]);
    });

    it("requires a non-empty draggable program name when a template marks a draggable root", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        root.setAttribute("data-dnd-draggable", "");
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return new DraggableProgram("   ");
            }
        };

        expect(() => engine.detectAndInstall(component)).toThrow(
            "DraggableProgram.getName() must return a non-empty string."
        );
    });

    it("reinstalls draggable listeners without duplicates", () => {
        let engine = new DragEngine();
        let program = new BoundDraggableProgram();
        let root = document.createElement("div");
        let listeners = {};
        root.setAttribute("data-dnd-draggable", "");
        root.addEventListener = function(type, listener) {
            if (!Array.isArray(listeners[type])) {
                listeners[type] = [];
            }
            listeners[type].push(listener);
        };
        root.removeEventListener = function(type, listener) {
            listeners[type] = (listeners[type] || []).filter((item) => item !== listener);
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram() {
                return program;
            }
        };

        engine.detectAndInstall(component);
        engine.detectAndInstall(component);

        expect(listeners.dragstart).toHaveLength(1);
        expect(listeners.dragend).toHaveLength(1);

        engine.unregister(component);

        expect(listeners.dragstart).toHaveLength(0);
        expect(listeners.dragend).toHaveLength(0);
        expect(component.draggableFormat).toBeUndefined();
    });

    it("does not create component dnd runtime when the template has no dnd markers", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let component = {
            getHtml() {
                return $(root);
            },
            getDraggableProgram: vi.fn(() => new BoundDraggableProgram()),
            getDropZoneProgram: vi.fn(() => new BoundDropZoneProgram())
        };

        expect(engine.hasDndMarkers(root)).toBe(false);
        expect(engine.detectAndInstall(component)).toBe(false);
        expect(component.getDraggableProgram).not.toHaveBeenCalled();
        expect(component.getDropZoneProgram).not.toHaveBeenCalled();
        expect(component.draggableFormat).toBeUndefined();
        expect(engine.contexts.size).toBe(0);
    });

    it("does not register nested child dropzones as parent dropzones", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let childRoot = document.createElement("section");
        let childDropzone = document.createElement("div");
        childDropzone.dataset.dndDropzone = "slots";
        childDropzone.dataset.ymRole = "panel-slots";
        childRoot.appendChild(childDropzone);
        root.appendChild(childRoot);

        let child = {
            getHtml() {
                return $(childRoot);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getChildComponents() {
                return [child];
            },
            getDropZoneProgram: vi.fn(() => new BoundDropZoneProgram())
        };

        expect(engine.detectAndInstall(component)).toBe(false);
        expect(component.getDropZoneProgram).not.toHaveBeenCalled();
        expect(engine.contexts.has(childDropzone)).toBe(false);
    });

    it("binds dropzone program callbacks to the program instance", () => {
        let engine = new DragEngine();
        let program = new BoundDropZoneProgram();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };

        engine.detectAndInstall(component);
        let context = engine.contexts.get(dropzone);

        expect(context.acceptableComponentNames).toEqual(["Slot"]);
        expect(context.dropzoneAcceptable).toBeUndefined();
        expect(context.dropCondition(null, null, -1, null, null, 0, null)).toBe(true);
        expect(context.drop(null, null, -1, null, null, 0, null)).toBe(true);
    });

    it("falls back to ym role when a dropzone template has no dnd role", () => {
        let engine = new DragEngine();
        let program = new BoundDropZoneProgram();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };

        engine.detectAndInstall(component);

        expect(engine.contexts.get(dropzone).role).toBe("panel-slots");
    });

    it("unregisters dropzone contexts owned by a component", () => {
        let engine = new DragEngine();
        let program = new BoundDropZoneProgram();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };

        engine.detectAndInstall(component);
        expect(engine.contexts.has(dropzone)).toBe(true);

        engine.unregister(component);
        expect(engine.contexts.has(dropzone)).toBe(false);
    });

    it("reinstalls frame drag listeners without duplicates", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let listeners = {};
        root.addEventListener = function(type, listener) {
            if (!Array.isArray(listeners[type])) {
                listeners[type] = [];
            }
            listeners[type].push(listener);
        };
        root.removeEventListener = function(type, listener) {
            listeners[type] = (listeners[type] || []).filter((item) => item !== listener);
        };
        let frame = {
            getHtml() {
                return $(root);
            }
        };

        expect(engine.executeAfterCreatingAll(frame)).toBe(true);
        expect(engine.executeAfterCreatingAll(frame)).toBe(true);

        expect(listeners.dragover).toHaveLength(1);
        expect(listeners.drop).toHaveLength(1);
        expect(listeners.dragleave).toHaveLength(1);
        expect(listeners.dragenter).toHaveLength(1);

        engine.unregisterFrame(frame);

        expect(listeners.dragover).toHaveLength(0);
        expect(listeners.drop).toHaveLength(0);
        expect(listeners.dragleave).toHaveLength(0);
        expect(listeners.dragenter).toHaveLength(0);
    });

    it("installs frame drag listeners on fresh html before document lookup", () => {
        let engine = new DragEngine();
        let oldRoot = document.createElement("div");
        let newRoot = document.createElement("div");
        let oldListeners = {};
        let newListeners = {};
        oldRoot.addEventListener = function(type, listener) {
            if (!Array.isArray(oldListeners[type])) {
                oldListeners[type] = [];
            }
            oldListeners[type].push(listener);
        };
        newRoot.addEventListener = function(type, listener) {
            if (!Array.isArray(newListeners[type])) {
                newListeners[type] = [];
            }
            newListeners[type].push(listener);
        };
        let frame = {
            html: $(newRoot),
            getHtml() {
                return $(oldRoot);
            }
        };

        expect(engine.executeAfterCreatingAll(frame)).toBe(true);

        expect(oldListeners.dragover).toBeUndefined();
        expect(newListeners.dragover).toHaveLength(1);
        expect(newListeners.drop).toHaveLength(1);
        expect(newListeners.dragleave).toHaveLength(1);
        expect(newListeners.dragenter).toHaveLength(1);
    });

    it("requires a non-empty dropzone program name from the template", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        dropzone.setAttribute("data-dnd-dropzone", "");
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram() {
                return new BoundDropZoneProgram();
            }
        };

        expect(() => engine.detectAndInstall(component)).toThrow(
            "data-dnd-dropzone must contain a non-empty program name."
        );
    });

    it("normalizes dropzone threshold settings", () => {
        let engine = new DragEngine();
        let program = new DropZoneProgram();

        program.setThreshold(1.7);
        expect(engine.normalizeDropzoneThreshold(program)).toBe(1);

        program.setThreshold(-0.4);
        expect(engine.normalizeDropzoneThreshold(program)).toBe(0.4);

        program.setThreshold("bad");
        expect(engine.normalizeDropzoneThreshold(program)).toBe(0);
    });

    it("resolves dragenter context by draggable component identity", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.detectAndInstall(component);
        engine.currentDragged = {
            getName() {
                return "Slot";
            }
        };

        try {
            engine.dragenter.call({manager: engine}, {
                clientX: 10,
                clientY: 10
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(engine.getCurrentDraggableComponentName()).toBe("Slot");
        expect(engine.currentContext).toBe(engine.contexts.get(dropzone));
    });

    it("does not resolve dragenter context by draggable program name", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["slot-root"]);
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.detectAndInstall(component);
        engine.currentDragged = {
            getName() {
                return "Slot";
            },
            getDraggableProgram() {
                return {
                    getName() {
                        return "slot-root";
                    }
                };
            }
        };

        try {
            engine.dragenter.call({manager: engine}, {
                clientX: 10,
                clientY: 10
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(engine.getCurrentDraggableComponentName()).toBe("Slot");
        expect(engine.currentContext).toBeUndefined();
    });

    it("routes native file payloads without requiring a current dragged component", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new NativeFilesDropZoneProgram();
        let file = new File(["data"], "data.json", {type: "application/json"});
        let dataTransfer = {
            types: ["Files"],
            files: [file],
            dropEffect: "none"
        };
        let preventDefault = vi.fn();

        dropzone.dataset.dndDropzone = "files";
        dropzone.dataset.dndRole = "files";
        dropzone.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 80,
            width: 100,
            height: 80
        }));
        root.appendChild(dropzone);

        program.dropPayloadCondition = vi.fn(() => true);
        program.dropPayload = vi.fn(() => true);
        program.insertPayloadFeedback = vi.fn();
        program.removePayloadFeedback = vi.fn();

        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "files" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                dataTransfer: dataTransfer,
                preventDefault: preventDefault
            });
            engine.drop.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                dataTransfer: dataTransfer,
                preventDefault: preventDefault
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(preventDefault).toHaveBeenCalled();
        expect(dataTransfer.dropEffect).toBe("copy");
        expect(program.dropPayloadCondition).toHaveBeenCalled();
        expect(program.insertPayloadFeedback).toHaveBeenCalled();
        expect(program.dropPayload).toHaveBeenCalledWith(
            expect.objectContaining({
                name: DND_NATIVE_FILES_PAYLOAD_NAME,
                files: [file]
            }),
            component,
            "files",
            expect.anything(),
            expect.anything()
        );
        expect(program.removePayloadFeedback).toHaveBeenCalled();
        expect(engine.currentDragged).toBeUndefined();
    });

    it("waits for native file entries before dropping a file payload", async () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new NativeFilesDropZoneProgram();
        let first = new File(["one"], "one.md", {type: "text/markdown"});
        let second = new File(["two"], "two.json", {type: "application/json"});
        let dataTransfer = {
            types: ["Files"],
            files: [first],
            items: [{
                kind: "file",
                webkitGetAsEntry() {
                    return {
                        isFile: true,
                        file(callback) {
                            setTimeout(() => callback(second), 0);
                        }
                    };
                }
            }],
            dropEffect: "none"
        };
        let preventDefault = vi.fn();

        dropzone.dataset.dndDropzone = "files";
        dropzone.dataset.dndRole = "files";
        dropzone.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 80,
            width: 100,
            height: 80
        }));
        root.appendChild(dropzone);

        program.dropPayloadCondition = vi.fn(() => true);
        program.dropPayload = vi.fn(() => true);
        program.insertPayloadFeedback = vi.fn();
        program.removePayloadFeedback = vi.fn();

        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "files" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                dataTransfer: dataTransfer,
                preventDefault: preventDefault
            });
            engine.drop.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                dataTransfer: dataTransfer,
                preventDefault: preventDefault
            });
            await new Promise((resolve) => setTimeout(resolve, 1));
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropPayload).toHaveBeenCalledWith(
            expect.objectContaining({
                name: DND_NATIVE_FILES_PAYLOAD_NAME,
                files: [first, second],
                fileCount: 2
            }),
            component,
            "files",
            expect.anything(),
            expect.anything()
        );
    });

    it("prevents browser default when a native file payload is rejected", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new NativeFilesDropZoneProgram();
        let file = new File(["data"], "data.exe", {type: "application/octet-stream"});
        let dataTransfer = {
            types: ["Files"],
            files: [file],
            dropEffect: "copy"
        };
        let preventDefault = vi.fn();

        dropzone.dataset.dndDropzone = "files";
        dropzone.dataset.dndRole = "files";
        dropzone.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 80,
            width: 100,
            height: 80
        }));
        root.appendChild(dropzone);

        program.dropPayloadCondition = vi.fn(() => false);
        program.dropPayload = vi.fn();
        program.insertPayloadProhibitedFeedback = vi.fn();
        program.removePayloadFeedback = vi.fn();

        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "files" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                dataTransfer: dataTransfer,
                preventDefault: preventDefault
            });
            engine.drop.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                dataTransfer: dataTransfer,
                preventDefault: preventDefault
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(preventDefault).toHaveBeenCalled();
        expect(dataTransfer.dropEffect).toBe("none");
        expect(program.dropPayloadCondition).toHaveBeenCalled();
        expect(program.insertPayloadProhibitedFeedback).toHaveBeenCalled();
        expect(program.dropPayload).not.toHaveBeenCalled();
    });

    it("prefers dnd role over dom role for dropzone component children", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.dndRole = "default";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };

        engine.detectAndInstall(component);

        expect(engine.contexts.get(dropzone).role).toBe("default");
    });

    it("uses child DOM elements for dragover hit testing", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let childElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();
        let preventDefault = vi.fn();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(childElement);
        root.appendChild(dropzone);
        childElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 20,
            width: 100,
            height: 20
        }));
        program.dropCondition = vi.fn(() => true);
        program.insertGhost = vi.fn();
        program.setThreshold(0.5);
        dragged.name = "Slot";

        let childComponent = {
            containsPoint: vi.fn(() => {
                throw new Error("component containsPoint must not be used by dragover");
            }),
            getHtml() {
                return $(childElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [childComponent] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => childElement);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);
            expect(() => engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                preventDefault
            })).not.toThrow();
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(childComponent.containsPoint).not.toHaveBeenCalled();
        expect(preventDefault).toHaveBeenCalled();
        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            0,
            "panel-slots",
            component,
            0,
            "panel-slots"
        );
        expect(program.insertGhost).toHaveBeenCalled();
    });

    it("falls back to the dragover event target when elementFromPoint misses the dropzone", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let unrelated = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();
        let preventDefault = vi.fn();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        document.body.appendChild(root);
        document.body.appendChild(unrelated);
        program.dropCondition = vi.fn(() => true);
        program.insertGhost = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole,
            ghost
        ) => {
            dropzone.appendChild(ghost.draggable);
        });
        dragged.name = "Slot";

        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => unrelated);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                target: dropzone,
                preventDefault
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
            document.body.innerHTML = "";
        }

        expect(preventDefault).toHaveBeenCalled();
        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            0,
            "panel-slots",
            component,
            0,
            "panel-slots"
        );
        expect(program.insertGhost).toHaveBeenCalled();
        expect(demoFragment.parentElement).toBe(dropzone);
    });

    it("passes the component drop index as the default ghost target index", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let firstElement = document.createElement("div");
        let secondElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(firstElement);
        dropzone.appendChild(demoFragment);
        dropzone.appendChild(secondElement);
        root.appendChild(dropzone);
        firstElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 20,
            width: 100,
            height: 20
        }));
        secondElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 40,
            right: 100,
            bottom: 60,
            width: 100,
            height: 20
        }));
        program.dropCondition = vi.fn(() => true);
        program.insertGhost = vi.fn();
        program.setThreshold(0.5);
        dragged.name = "Slot";

        let firstComponent = {
            getHtml() {
                return $(firstElement);
            }
        };
        let secondComponent = {
            getHtml() {
                return $(secondElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [firstComponent, secondComponent] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => secondElement);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);
            let context = engine.contexts.get(dropzone);
            context.getIndex = vi.fn(() => 2);

            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 50,
                preventDefault: vi.fn()
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            0,
            "panel-slots",
            component,
            1,
            "panel-slots"
        );
        expect(program.insertGhost.mock.calls[0][8]).toBe(1);
    });

    it("uses component child order instead of raw dropzone DOM order", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let decoration = document.createElement("button");
        let firstElement = document.createElement("div");
        let secondElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(decoration);
        dropzone.appendChild(firstElement);
        dropzone.appendChild(secondElement);
        root.appendChild(dropzone);
        secondElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 40,
            right: 100,
            bottom: 60,
            width: 100,
            height: 20
        }));
        program.dropCondition = vi.fn(() => true);
        program.insertGhost = vi.fn();
        program.setThreshold(0.5);
        dragged.name = "Slot";

        let firstComponent = {
            getHtml() {
                return $(firstElement);
            }
        };
        let secondComponent = {
            getHtml() {
                return $(secondElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [firstComponent, secondComponent] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => secondElement);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);

            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 50,
                preventDefault: vi.fn()
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            0,
            "panel-slots",
            component,
            1,
            "panel-slots"
        );
    });

    it("normalizes hover drop indexes before calling user dropzone programs", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let childElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(childElement);
        root.appendChild(dropzone);
        childElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 20,
            width: 100,
            height: 20
        }));
        program.dropCondition = vi.fn(() => true);
        program.insertGhost = vi.fn();
        dragged.name = "Slot";

        let childComponent = {
            getHtml() {
                return $(childElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [dragged, childComponent] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => childElement);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        expect(engine.normalizeDropIndex(10, 1)).toBe(1);
        expect(engine.normalizeDropIndex(-10, 1)).toBe(0);

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 19,
                preventDefault: vi.fn()
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            0,
            "panel-slots",
            component,
            1,
            "panel-slots"
        );
        expect(program.insertGhost.mock.calls[0][5]).toBe(1);
        expect(program.insertGhost.mock.calls[0][8]).toBe(1);
    });

    it("uses dropzone threshold to switch indexes before the item midpoint", () => {
        function hoverWithThreshold(threshold, clientY) {
            let engine = new DragEngine();
            let root = document.createElement("div");
            let dropzone = document.createElement("div");
            let childElement = document.createElement("div");
            let demoFragment = document.createElement("div");
            let program = new AcceptingDropZoneProgram(["Slot"]);
            let dragged = new Container();

            program.setThreshold(threshold);
            program.dropCondition = vi.fn(() => true);
            program.insertGhost = vi.fn();
            dragged.name = "Slot";
            dropzone.dataset.dndDropzone = "slots";
            dropzone.dataset.ymRole = "panel-slots";
            dropzone.appendChild(childElement);
            root.appendChild(dropzone);
            childElement.getBoundingClientRect = vi.fn(() => ({
                left: 0,
                top: 0,
                right: 100,
                bottom: 100,
                width: 100,
                height: 100
            }));

            let childComponent = {
                getHtml() {
                    return $(childElement);
                }
            };
            let component = {
                getHtml() {
                    return $(root);
                },
                getDropZoneProgram(name) {
                    return name === "slots" ? program : null;
                },
                getChildrenInRole(role) {
                    return role === "panel-slots" ? [dragged, childComponent] : [];
                }
            };
            let oldElementFromPoint = document.elementFromPoint;
            document.elementFromPoint = vi.fn(() => childElement);
            engine.currentDragged = dragged;
            engine.oldParentCurrentDragged = component;
            engine.oldIndexCurrentDragged = 0;
            engine.oldRoleName = "panel-slots";
            engine.demoFragment = demoFragment;
            engine.demoGhost = {
                default: demoFragment,
                draggable: demoFragment
            };

            try {
                engine.detectAndInstall(component);
                engine.dragover.call({manager: engine}, {
                    clientX: 10,
                    clientY,
                    preventDefault: vi.fn()
                });
            } finally {
                document.elementFromPoint = oldElementFromPoint;
            }

            return program.insertGhost.mock.calls[0][5];
        }

        expect(hoverWithThreshold(0.5, 20)).toBe(0);
        expect(hoverWithThreshold(0.1, 20)).toBe(1);
    });

    it("previews a drop into an empty dropzone only once", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();
        let firstPreventDefault = vi.fn();
        let secondPreventDefault = vi.fn();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        program.dropCondition = vi.fn(() => true);
        program.insertGhost = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole,
            ghost
        ) => {
            dropzone.appendChild(ghost.draggable);
        });
        dragged.name = "Slot";

        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                preventDefault: firstPreventDefault
            });
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 10,
                preventDefault: secondPreventDefault
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(firstPreventDefault).toHaveBeenCalled();
        expect(secondPreventDefault).toHaveBeenCalled();
        expect(program.insertGhost).toHaveBeenCalledTimes(1);
        expect(engine.demoFragmentIndex).toBe(0);
    });

    it("keeps moving the ghost after prohibited middle and end positions", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();
        let elements = [];
        let childComponents = [];

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        for (let i = 0; i < 5; i++) {
            let element = document.createElement("div");
            element.id = "item-" + i;
            element.getBoundingClientRect = vi.fn(() => ({
                left: 0,
                top: i * 20,
                right: 100,
                bottom: i * 20 + 20,
                width: 100,
                height: 20
            }));
            elements.push(element);
            childComponents.push({
                getHtml() {
                    return $(element);
                }
            });
        }
        demoFragment.id = "ghost";
        dropzone.appendChild(elements[0]);
        dropzone.appendChild(demoFragment);
        for (let i = 1; i < elements.length; i++) {
            dropzone.appendChild(elements[i]);
        }
        root.appendChild(dropzone);

        program.dropCondition = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex
        ) => newIndex !== 2 && newIndex !== 5);
        program.insertGhost = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole,
            ghost,
            targetIndexHtml
        ) => {
            let children = Array.from(dropzone.children).filter((element) => element !== ghost.draggable);
            if (Number.isInteger(targetIndexHtml) && targetIndexHtml >= 0 && targetIndexHtml < children.length) {
                dropzone.insertBefore(ghost.draggable, children[targetIndexHtml]);
            } else {
                dropzone.appendChild(ghost.draggable);
            }
        });
        dragged.name = "Slot";

        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [dragged].concat(childComponents) : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 0;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoFragmentIndex = 1;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);

            document.elementFromPoint = vi.fn(() => elements[2]);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 46,
                preventDefault: vi.fn()
            });

            expect(program.dropCondition).toHaveBeenCalledWith(
                dragged,
                component,
                0,
                "panel-slots",
                component,
                2,
                "panel-slots"
            );
            expect(program.insertGhost).not.toHaveBeenCalled();
            expect(engine.demoFragmentIndex).toBe(1);

            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 54,
                preventDefault: vi.fn()
            });

            expect(program.dropCondition).toHaveBeenCalledWith(
                dragged,
                component,
                0,
                "panel-slots",
                component,
                3,
                "panel-slots"
            );
            expect(program.insertGhost).toHaveBeenCalledTimes(1);
            expect(engine.demoFragmentIndex).toBe(3);

            document.elementFromPoint = vi.fn(() => dropzone);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 112,
                preventDefault: vi.fn()
            });

            expect(program.dropCondition).toHaveBeenCalledWith(
                dragged,
                component,
                0,
                "panel-slots",
                component,
                5,
                "panel-slots"
            );
            expect(program.insertGhost).toHaveBeenCalledTimes(1);
            expect(engine.demoFragmentIndex).toBe(3);

            document.elementFromPoint = vi.fn(() => elements[4]);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 86,
                preventDefault: vi.fn()
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            0,
            "panel-slots",
            component,
            4,
            "panel-slots"
        );
        expect(program.insertGhost).toHaveBeenCalledTimes(2);
        let lastInsertGhostCall = program.insertGhost.mock.calls[program.insertGhost.mock.calls.length - 1];
        expect(lastInsertGhostCall[5]).toBe(4);
        expect(lastInsertGhostCall[8]).toBe(4);
        expect(engine.demoFragmentIndex).toBe(4);
        expect(Array.from(dropzone.children).map((element) => element.id)).toEqual([
            "item-0",
            "item-1",
            "item-2",
            "item-3",
            "ghost",
            "item-4"
        ]);
    });

    it("executes final drop with the resolved component index", () => {
        let engine = new DragEngine();
        let ghostParent = document.createElement("div");
        let demoFragment = document.createElement("div");
        let dragged = new Container();
        let fromComponent = {name: "from"};
        let toComponent = {name: "to"};
        let context = {
            component: toComponent,
            role: "default",
            dropCondition: vi.fn(() => true),
            drop: vi.fn(() => true),
            removeSelectorsActive: vi.fn()
        };

        ghostParent.appendChild(demoFragment);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = fromComponent;
        engine.oldIndexCurrentDragged = 1;
        engine.oldRoleName = "default";
        engine.demoFragment = demoFragment;
        engine.aborted = true;

        expect(engine.executeDropAtIndex(context, 2)).toBe(true);

        expect(demoFragment.parentElement).toBe(null);
        expect(context.dropCondition).toHaveBeenCalledWith(
            dragged,
            fromComponent,
            1,
            "default",
            toComponent,
            2,
            "default"
        );
        expect(context.drop).toHaveBeenCalledWith(
            dragged,
            fromComponent,
            1,
            "default",
            toComponent,
            2,
            "default"
        );
        expect(context.removeSelectorsActive).toHaveBeenCalledWith(context);
        expect(engine.aborted).toBe(false);
    });

    it("normalizes the final drop index before calling user dropzone programs", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let firstElement = document.createElement("div");
        let secondElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(firstElement);
        dropzone.appendChild(secondElement);
        dropzone.appendChild(demoFragment);
        root.appendChild(dropzone);
        program.dropCondition = vi.fn(() => true);
        program.drop = vi.fn(() => true);
        dragged.name = "Slot";
        let sourceComponent = {name: "source"};

        let firstComponent = {
            getHtml() {
                return $(firstElement);
            }
        };
        let secondComponent = {
            getHtml() {
                return $(secondElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [firstComponent, secondComponent] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = sourceComponent;
        engine.oldIndexCurrentDragged = 1;
        engine.oldRoleName = "source-role";
        engine.demoFragment = demoFragment;
        engine.demoFragmentIndex = 99;
        engine.aborted = true;

        try {
            engine.detectAndInstall(component);
            engine.drop.call({manager: engine}, {
                clientX: 10,
                clientY: 10
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            sourceComponent,
            1,
            "source-role",
            component,
            2,
            "panel-slots"
        );
        expect(program.drop).toHaveBeenCalledWith(
            dragged,
            sourceComponent,
            1,
            "source-role",
            component,
            2,
            "panel-slots"
        );
        expect(engine.currentDragged).toBeUndefined();
        expect(engine.oldParentCurrentDragged).toBeUndefined();
        expect(engine.demoFragmentIndex).toBeUndefined();
        expect(engine.aborted).toBeUndefined();
    });

    it("keeps final drop aborted when dropCondition rejects the index", () => {
        let engine = new DragEngine();
        let ghostParent = document.createElement("div");
        let demoFragment = document.createElement("div");
        let context = {
            component: {},
            role: "default",
            dropCondition: vi.fn(() => false),
            drop: vi.fn(),
            removeSelectorsActive: vi.fn()
        };

        ghostParent.appendChild(demoFragment);
        engine.demoFragment = demoFragment;
        engine.aborted = true;

        expect(engine.executeDropAtIndex(context, 0)).toBe(false);

        expect(demoFragment.parentElement).toBe(null);
        expect(context.drop).not.toHaveBeenCalled();
        expect(context.removeSelectorsActive).not.toHaveBeenCalled();
        expect(engine.aborted).toBe(true);
    });

    it("keeps final drop aborted when the user drop operation rejects", () => {
        let engine = new DragEngine();
        let ghostParent = document.createElement("div");
        let demoFragment = document.createElement("div");
        let context = {
            component: {},
            role: "default",
            dropCondition: vi.fn(() => true),
            drop: vi.fn(() => false),
            removeSelectorsActive: vi.fn()
        };

        ghostParent.appendChild(demoFragment);
        engine.demoFragment = demoFragment;
        engine.aborted = true;

        expect(engine.executeDropAtIndex(context, 0)).toBe(false);

        expect(demoFragment.parentElement).toBe(null);
        expect(context.drop).toHaveBeenCalled();
        expect(context.removeSelectorsActive).toHaveBeenCalledWith(context);
        expect(engine.aborted).toBe(true);
    });

    it("moves a raised bottom item ghost back to the end of the list", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let firstElement = document.createElement("div");
        let secondElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(firstElement);
        dropzone.appendChild(demoFragment);
        dropzone.appendChild(secondElement);
        root.appendChild(dropzone);
        firstElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 20,
            width: 100,
            height: 20
        }));
        demoFragment.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 20,
            right: 100,
            bottom: 40,
            width: 100,
            height: 20
        }));
        secondElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 40,
            right: 100,
            bottom: 60,
            width: 100,
            height: 20
        }));
        program.dropCondition = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex
        ) => newIndex !== oldIndex);
        program.drop = vi.fn(() => true);
        program.insertGhost = vi.fn();
        dragged.name = "Slot";

        let firstComponent = {
            getHtml() {
                return $(firstElement);
            }
        };
        let secondComponent = {
            getHtml() {
                return $(secondElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [firstComponent, secondComponent, dragged] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => secondElement);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 2;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoFragmentIndex = 1;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 59,
                preventDefault: vi.fn()
            });
            document.elementFromPoint = vi.fn(() => dropzone);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 70,
                preventDefault: vi.fn()
            });
            document.elementFromPoint = vi.fn(() => secondElement);
            engine.dragover.call({manager: engine}, {
                clientX: 10,
                clientY: 59,
                preventDefault: vi.fn()
            });
            engine.drop.call({manager: engine}, {
                clientX: 10,
                clientY: 59
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            2,
            "panel-slots",
            component,
            2,
            "panel-slots"
        );
        let lastInsertGhostCall = program.insertGhost.mock.calls[program.insertGhost.mock.calls.length - 1];
        expect(lastInsertGhostCall[5]).toBe(2);
        expect(lastInsertGhostCall[8]).toBe(2);
        expect(program.drop).not.toHaveBeenCalled();
    });

    it("keeps vertical end-of-list insertion when approaching the last item from the left", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let firstElement = document.createElement("div");
        let secondElement = document.createElement("div");
        let demoFragment = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        let dragged = new Container();

        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        dropzone.appendChild(firstElement);
        dropzone.appendChild(demoFragment);
        dropzone.appendChild(secondElement);
        root.appendChild(dropzone);
        firstElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 20,
            width: 100,
            height: 20
        }));
        secondElement.getBoundingClientRect = vi.fn(() => ({
            left: 0,
            top: 40,
            right: 100,
            bottom: 60,
            width: 100,
            height: 20
        }));
        program.dropCondition = vi.fn((
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex
        ) => newIndex !== oldIndex);
        program.insertGhost = vi.fn();
        dragged.name = "Slot";

        let firstComponent = {
            getHtml() {
                return $(firstElement);
            }
        };
        let secondComponent = {
            getHtml() {
                return $(secondElement);
            }
        };
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            },
            getChildrenInRole(role) {
                return role === "panel-slots" ? [firstComponent, secondComponent, dragged] : [];
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.currentDragged = dragged;
        engine.oldParentCurrentDragged = component;
        engine.oldIndexCurrentDragged = 2;
        engine.oldRoleName = "panel-slots";
        engine.demoFragment = demoFragment;
        engine.demoFragmentIndex = 1;
        engine.demoGhost = {
            default: demoFragment,
            draggable: demoFragment
        };

        try {
            engine.detectAndInstall(component);
            engine.dragover.call({manager: engine}, {
                clientX: -1,
                clientY: 55,
                preventDefault: vi.fn()
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(program.dropCondition).toHaveBeenCalledWith(
            dragged,
            component,
            2,
            "panel-slots",
            component,
            2,
            "panel-slots"
        );
        let lastInsertGhostCall = program.insertGhost.mock.calls[program.insertGhost.mock.calls.length - 1];
        expect(lastInsertGhostCall[5]).toBe(2);
        expect(lastInsertGhostCall[8]).toBe(2);
        expect(engine.demoFragmentIndex).toBe(2);
    });

});
