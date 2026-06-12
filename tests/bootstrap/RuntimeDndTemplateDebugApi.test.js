// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import {createRuntimeDebugApi} from "../../src/bootstrap/RuntimeDebugApi.js";
import {DND_TEMPLATE_DIAGNOSTIC_CODES} from "../../src/dnd2/DnDTemplateDiagnostics.js";

class DndDebugComponent {
    constructor({
        name,
        role = null,
        pluginId = null,
        instanceId = null,
        room = null,
        html = null,
        draggableProgramName = null,
        dropZoneProgramNames = [],
        dnd = [],
        children = []
    } = {}) {
        this.name = name;
        this.role = role;
        this.pluginId = pluginId;
        this.instanceId = instanceId;
        this.room = room;
        this.html = html;
        this.draggableProgramName = draggableProgramName;
        this.dropZoneProgramNames = dropZoneProgramNames;
        this.dnd = dnd;
        this.children = children;
    }

    getName() {
        return this.name;
    }

    getComponentConfigName() {
        return this.name;
    }

    getRole() {
        return this.role;
    }

    getRuntimePluginId() {
        return this.pluginId;
    }

    getRuntimeInstanceId() {
        return this.instanceId;
    }

    getRuntimeRoom() {
        return this.room;
    }

    isVisible() {
        return true;
    }

    getHtml() {
        return this.html != null
            ? {
                get: () => this.html
            }
            : null;
    }

    getDraggableProgram() {
        return this.draggableProgramName != null
            ? {
                getName: () => this.draggableProgramName
            }
            : null;
    }

    getDropZoneProgramNames() {
        return this.dropZoneProgramNames.slice();
    }

    getDndCapabilityDeclarations() {
        return this.dnd.slice();
    }

    getChildComponents() {
        return this.children.slice();
    }

    getChildIndexInRole(child, role) {
        return this.children.filter((component) => component.getRole() === role).indexOf(child);
    }
}

function createElement(html) {
    let template = document.createElement("template");
    template.innerHTML = html.trim();
    return template.content.firstElementChild;
}

describe("Runtime DnD template debug API", () => {

    it("exposes live DnD template diagnostics and console-table rows", () => {
        let draggable = new DndDebugComponent({
            name: "Slot",
            role: "main",
            pluginId: "Slot",
            instanceId: "slot",
            room: "workspace.left",
            html: createElement(`
                <article data-dnd-draggable>
                    <div data-ym-role="slot-head" data-dnd-draghandle="slot"></div>
                </article>
            `),
            draggableProgramName: "slot-root",
            dnd: [{
                type: "draggable",
                programName: "slot-root"
            }]
        });
        let brokenDropzone = new DndDebugComponent({
            name: "Palettes",
            role: "side",
            pluginId: "Palettes",
            instanceId: "palettes",
            room: "workspace.right",
            html: createElement(`
                <section>
                    <div data-ym-role="panel-slots" data-dnd-dropzone="wrong-slots"></div>
                </section>
            `),
            dropZoneProgramNames: ["slots"],
            dnd: [{
                type: "dropzone",
                programName: "slots"
            }]
        });
        let frame = new DndDebugComponent({
            name: "Frame",
            children: [draggable, brokenDropzone]
        });
        let api = createRuntimeDebugApi(() => ({
            frame: frame
        }));

        let diagnostics = api.getDndTemplateDiagnostics();
        let rows = api.getDndTemplateDiagnosticsRows();

        expect(diagnostics).toMatchObject({
            ok: false,
            componentCount: 3,
            dndComponentCount: 2,
            issueCount: 3
        });
        expect(rows).toEqual([expect.objectContaining({
            path: "frame/main[0]",
            component: "DndDebugComponent",
            name: "Slot",
            room: "workspace.left",
            ok: true,
            issues: 0,
            draggableProgram: "slot-root",
            draggableMarkers: 1,
            draghandles: 1,
            draghandleNames: "slot",
            dropzones: 0,
            dropzonePrograms: 0,
            capabilityCount: 1
        }), expect.objectContaining({
            path: "frame/side[0]",
            component: "DndDebugComponent",
            name: "Palettes",
            room: "workspace.right",
            ok: false,
            issues: 3,
            draggableProgram: null,
            draggableMarkers: 0,
            draghandles: 0,
            dropzones: 1,
            dropzonePrograms: 1,
            dropzoneNames: "wrong-slots",
            issueCodes: [
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_ROLE_MISSING,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_FOUND,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_MARKED
            ].join(",")
        })]);
    });

});
