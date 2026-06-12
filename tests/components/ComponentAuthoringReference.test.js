// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Container from "../../src/components/Container.js";
import AbstractModel from "../../src/components/AbstractModel.js";
import ComponentUI from "../../src/components/ui/ComponentUI.js";
import {createDataRoleTemplate} from "../../src/components/ui/RoleTemplate.js";
import DraggableProgram from "../../src/dnd2/DraggableProgram.js";
import DropZoneProgram from "../../src/dnd2/DropZoneProgram.js";
import {createDndTemplateDiagnostics} from "../../src/dnd2/DnDTemplateDiagnostics.js";
import {createJobMessage} from "../../src/bus/BusJobMessage.js";

const AUTHOR_COUNTER_SET_VALUE = "AUTHOR_COUNTER_SET_VALUE";
const AUTHOR_COUNTER_PREVIEW_VALUE = "AUTHOR_COUNTER_PREVIEW_VALUE";
const AUTHOR_COUNTER_VALUE_CHANGED = "AUTHOR_COUNTER_VALUE_CHANGED";
const AUTHOR_COUNTER_ROOM = "workspace.author.counter";

function createAuthorCounterPreviewJobMessage(name, meta = undefined, options = {}) {
    return createJobMessage(name, {
        meta,
        family: "command",
        room: typeof options.room === "string" ? options.room : AUTHOR_COUNTER_ROOM,
        semantic: "transient",
        transient: true,
        priority: 9,
        sessionId: options.sessionId
    });
}

class AuthorCounterModel extends AbstractModel {

    constructor(value = 0) {
        super();
        this.value = Number.isFinite(value) ? value : 0;
    }

    getValue() {
        return this.value;
    }

    setValue(value) {
        if (!Number.isFinite(value) || this.value === value) {
            return false;
        }

        this.value = value;
        this.fireStateChanged();
        return true;
    }

}

class AuthorCounterPanelUI extends ComponentUI {

    getComponentTypeName() {
        return "AuthorCounterPanel";
    }

    getBuiltinRoleTemplate() {
        return createDataRoleTemplate({
            html: [
                '<section class="author-counter" data-ym-role="counter-root">',
                '  <output data-ym-role="counter-value"></output>',
                '  <button type="button" data-ym-role="counter-increment">+</button>',
                '</section>'
            ].join(""),
            roles: {
                root: "counter-root",
                value: "counter-value",
                increment: "counter-increment"
            },
            defaultRole: "root"
        });
    }

    createHtml(component) {
        super.createHtml(component);
        this.render(component);
        this.bindIncrementButton(component);
    }

    installListeners() {
    }

    bindIncrementButton(component) {
        let button = component.getRoleTarget("increment");
        let handler = (event) => {
            event.preventDefault();
            component.requestSetValue(component.getValue() + 1);
        };

        component.__authorCounterIncrementHandler = handler;
        button.addEventListener("click", handler);
    }

    uninstallListeners(component) {
        let button = component.getRoleTarget("increment");

        if (button != null && component.__authorCounterIncrementHandler != null) {
            button.removeEventListener("click", component.__authorCounterIncrementHandler);
        }
        delete component.__authorCounterIncrementHandler;
    }

    render(component) {
        let valueElement = component.getRoleTarget("value");

        if (valueElement != null) {
            valueElement.textContent = String(component.getValue());
        }
    }

    transform(component) {
        this.render(component);
    }

}

class AuthorCounterPanel extends Container {

    constructor({
        value = 0
    } = {}) {
        super();
        this.name = "AuthorCounterPanel";
        this.model = new AuthorCounterModel(value);
        this.setUI(new AuthorCounterPanelUI());
    }

    getValue() {
        return this.model.getValue();
    }

    getValueDescriptor() {
        return {
            value: this.getValue()
        };
    }

    setValue(value) {
        let changed = this.model.setValue(value);
        if (changed !== true) {
            return false;
        }

        this.getUI().render(this);
        this.publishValueChanged();
        return true;
    }

    requestSetValue(value) {
        if (!Number.isFinite(value)) {
            return false;
        }

        return this.requestRuntimeCommand(
            AUTHOR_COUNTER_SET_VALUE,
            {
                value
            },
            () => this.setValue(value)
        );
    }

    requestPreviewValue(value) {
        if (!Number.isFinite(value)) {
            return false;
        }

        return this.requestRuntimeIntent(
            AUTHOR_COUNTER_PREVIEW_VALUE,
            {
                previewValue: value
            },
            createAuthorCounterPreviewJobMessage,
            () => false
        );
    }

    publishValueChanged() {
        return this.publishRuntimeFact(
            AUTHOR_COUNTER_VALUE_CHANGED,
            this.getValueDescriptor()
        );
    }

    transform() {
        this.getUI().transform(this);
    }

}

class AuthorCounterDashboardUI extends ComponentUI {

    getComponentTypeName() {
        return "AuthorCounterDashboard";
    }

    getBuiltinRoleTemplate() {
        return createDataRoleTemplate({
            html: [
                '<section class="author-counter-dashboard" data-ym-role="dashboard-root">',
                '  <div data-ym-role="dashboard-primary"></div>',
                '  <div data-ym-role="dashboard-secondary"></div>',
                '</section>'
            ].join(""),
            roles: {
                root: "dashboard-root",
                primary: "dashboard-primary",
                secondary: "dashboard-secondary"
            },
            defaultRole: "primary"
        });
    }

    installListeners() {
    }

}

class AuthorCounterDashboard extends Container {

    constructor() {
        super();
        this.name = "AuthorCounterDashboard";
        this.setUI(new AuthorCounterDashboardUI());
    }

    addCounter(role, counter) {
        if (!(counter instanceof AuthorCounterPanel)) {
            return null;
        }
        return this.insertChild(counter, role);
    }

    getCounterByTarget(target, role = null) {
        return this.getChildByRuntimeTarget(target, role);
    }

    describeCounterTarget(target, role = null) {
        return this.describeChildRuntimeTarget(target, role);
    }

    requestSetCounterValue(target, value, role = null) {
        let counter = this.getCounterByTarget(target, role);
        return counter != null && typeof counter.requestSetValue === "function"
            ? counter.requestSetValue(value)
            : false;
    }

    transform() {
        if (this.getChildComponents().length > 0) {
            this.hierarchyManager.buildHierarchy(this.getChildComponents(), this);
        }
        this.getUI().transform(this);
    }

}

class AuthorCounterDragProgram extends DraggableProgram {

    constructor() {
        super("author-counter-drag");
    }

    dragCondition(draggableHtmlElement, draggableComponent) {
        return draggableHtmlElement instanceof Element
            && draggableComponent instanceof AuthorCounterPanel;
    }

}

class AuthorCounterDropProgram extends DropZoneProgram {

    getAcceptable() {
        return ["AuthorCounterPanel"];
    }

    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole
    ) {
        return draggableComponent instanceof AuthorCounterPanel
            && toDropzoneComponent instanceof AuthorCounterPanel
            && Number.isInteger(oldIndex)
            && oldIndex >= 0
            && Number.isInteger(newIndex)
            && newIndex >= 0
            && newRole === "counter";
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (!this.dropCondition(
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        )) {
            return false;
        }

        return toDropzoneComponent.requestSetValue(newIndex);
    }

}

function getValueElement(component) {
    return component.getRoleTarget("value");
}

function getIncrementButton(component) {
    return component.getRoleTarget("increment");
}

describe("component authoring reference", () => {

    it("keeps model state behind a useful root API and renders through ComponentUI", () => {
        let counter = new AuthorCounterPanel({
            value: 2
        });

        expect(counter.getName()).toBe("AuthorCounterPanel");
        expect(counter.getValueDescriptor()).toEqual({
            value: 2
        });
        expect(getValueElement(counter).textContent).toBe("2");

        expect(counter.setValue(5)).toBe(true);
        expect(counter.getValueDescriptor()).toEqual({
            value: 5
        });
        expect(getValueElement(counter).textContent).toBe("5");
        expect(counter.getChildComponents()).toEqual([]);
    });

    it("routes UI interaction through the root request helper with local fallback", () => {
        let counter = new AuthorCounterPanel({
            value: 1
        });
        let requestSetValue = vi.spyOn(counter, "requestSetValue");

        getIncrementButton(counter).dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetValue).toHaveBeenCalledWith(2);
        expect(counter.getValue()).toBe(2);
        expect(getValueElement(counter).textContent).toBe("2");
    });

    it("keeps DnD programs as author hooks that call the root request helper", () => {
        let source = new AuthorCounterPanel({
            value: 1
        });
        let target = new AuthorCounterPanel({
            value: 3
        });
        let requestSetValue = vi.spyOn(target, "requestSetValue");

        expect(source.setDraggableProgram(new AuthorCounterDragProgram())).toBe(true);
        expect(target.setDropZoneProgram("counter", new AuthorCounterDropProgram())).toBe(true);
        source.getHtml().get().setAttribute("data-dnd-draggable", "");
        source.getHtml().get().setAttribute("draggable", "true");
        getValueElement(source).setAttribute("data-dnd-draghandle", "author-counter-card");
        target.getHtml().get().setAttribute("data-dnd-dropzone", "counter");
        target.getHtml().get().setAttribute("data-dnd-role", "counter");

        let draggableProgram = source.getDraggableProgram();
        let dropProgram = target.getDropZoneProgram("counter");
        let sourceDiagnostics = createDndTemplateDiagnostics(source);
        let targetDiagnostics = createDndTemplateDiagnostics(target);

        expect(draggableProgram.getName()).toBe("author-counter-drag");
        expect(draggableProgram.dragCondition(source.getHtml().get(), source)).toBe(true);
        expect(dropProgram.getAcceptable()).toEqual(["AuthorCounterPanel"]);
        expect(sourceDiagnostics.summary.ok).toBe(true);
        expect(sourceDiagnostics.draggable).toMatchObject({
            markerCount: 1,
            handleCount: 1,
            programName: "author-counter-drag",
            ok: true
        });
        expect(targetDiagnostics.summary.ok).toBe(true);
        expect(targetDiagnostics.dropzones).toMatchObject([{
            name: "counter",
            role: "counter",
            registered: true
        }]);
        expect(dropProgram.dropCondition(
            source,
            source,
            0,
            "counter",
            target,
            4,
            "counter"
        )).toBe(true);
        expect(target.getValue()).toBe(3);

        expect(dropProgram.drop(
            source,
            source,
            0,
            "counter",
            target,
            4,
            "counter"
        )).toBe(true);

        expect(requestSetValue).toHaveBeenCalledWith(4);
        expect(target.getValue()).toBe(4);
        expect(getValueElement(target).textContent).toBe("4");
    });

    it("coordinates useful direct child components through runtime target lookup diagnostics", () => {
        let dashboard = new AuthorCounterDashboard();
        let primary = new AuthorCounterPanel({
            value: 1
        });
        let secondary = new AuthorCounterPanel({
            value: 2
        });

        primary.setRuntimeContract({
            pluginId: "AuthorCounterPanel",
            instanceId: "primaryCounter",
            room: AUTHOR_COUNTER_ROOM
        });
        secondary.setRuntimeContract({
            pluginId: "AuthorCounterPanel",
            instanceId: "secondaryCounter",
            room: AUTHOR_COUNTER_ROOM
        });

        expect(dashboard.addCounter("primary", primary)).toBe(primary);
        expect(dashboard.addCounter("secondary", secondary)).toBe(secondary);
        expect(dashboard.getChildComponents()).toEqual([primary, secondary]);

        expect(dashboard.getCounterByTarget("AuthorCounterPanel")).toBeNull();
        expect(dashboard.describeCounterTarget("AuthorCounterPanel")).toMatchObject({
            status: "ambiguous",
            matchCount: 2,
            matches: [{
                role: "primary",
                roleIndex: 0,
                runtimeTarget: {
                    pluginId: "AuthorCounterPanel",
                    instanceId: "primaryCounter"
                }
            }, {
                role: "secondary",
                roleIndex: 0,
                runtimeTarget: {
                    pluginId: "AuthorCounterPanel",
                    instanceId: "secondaryCounter"
                }
            }]
        });
        expect(dashboard.describeCounterTarget({
            pluginId: "MissingCounter"
        })).toMatchObject({
            status: "missing",
            matchCount: 0
        });
        expect(dashboard.getCounterByTarget({
            target: {
                pluginId: "AuthorCounterPanel",
                instanceId: "primaryCounter"
            }
        }, "primary")).toBe(primary);

        expect(dashboard.requestSetCounterValue({
            pluginId: "AuthorCounterPanel",
            instanceId: "primaryCounter"
        }, 8, "primary")).toBe(true);
        expect(primary.getValue()).toBe(8);
        expect(secondary.getValue()).toBe(2);
        expect(getValueElement(primary).textContent).toBe("8");
        expect(getValueElement(secondary).textContent).toBe("2");
        expect(dashboard.getRoleTarget("primary").contains(primary.getHtml().get())).toBe(true);
        expect(dashboard.getRoleTarget("secondary").contains(secondary.getHtml().get())).toBe(true);
    });

    it("uses Component runtime helpers for commands and facts without manual envelopes", () => {
        let counter = new AuthorCounterPanel({
            value: 7
        });
        let sender = {
            sendMessage: vi.fn()
        };

        counter.setRuntimeContract({
            pluginId: "AuthorCounterPanel",
            instanceId: "authorCounterA",
            room: AUTHOR_COUNTER_ROOM
        });
        counter.setSender(sender);

        expect(counter.requestSetValue(9)).toBe(true);
        expect(counter.getValue()).toBe(7);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: AUTHOR_COUNTER_SET_VALUE,
                priority: 1,
                meta: {
                    value: 9,
                    target: {
                        pluginId: "AuthorCounterPanel",
                        instanceId: "authorCounterA"
                    }
                },
                family: "command",
                room: AUTHOR_COUNTER_ROOM,
                semantic: "semantic",
                transient: false
            }
        });

        expect(counter.requestPreviewValue(13)).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: AUTHOR_COUNTER_PREVIEW_VALUE,
                priority: 9,
                meta: {
                    previewValue: 13,
                    target: {
                        pluginId: "AuthorCounterPanel",
                        instanceId: "authorCounterA"
                    }
                },
                family: "command",
                room: AUTHOR_COUNTER_ROOM,
                semantic: "transient",
                transient: true
            }
        });

        expect(counter.setValue(11)).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: AUTHOR_COUNTER_VALUE_CHANGED,
                priority: 1,
                meta: {
                    value: 11
                },
                family: "fact",
                room: AUTHOR_COUNTER_ROOM,
                semantic: "semantic",
                transient: false
            }
        });
    });

});
