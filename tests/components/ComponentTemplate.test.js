// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";
import Frame from "../../src/components/Frame.js";
import Palettes from "../../src/components/Palettes.js";
import Slot from "../../src/components/Slot.js";
import TopBar from "../../src/components/TopBar.js";
import ComponentUI from "../../src/components/ui/ComponentUI.js";
import {createRoleTemplate} from "../../src/components/ui/RoleTemplate.js";

describe("Component template contract", () => {

    it("stores a single component template override", () => {
        let component = new Component();

        expect(component.getTemplate()).toBe(null);

        component.setTemplate("<div class=\"root-template\"></div>");

        expect(component.getTemplate()).toBe("<div class=\"root-template\"></div>");
    });

    it("lets ComponentUI prefer component template overrides over fallback templates", () => {
        let ui = new ComponentUI();
        let component = {
            template: "<div class=\"component-root\"></div>",
            getId() {
                return "component-1";
            }
        };

        let html = ui.createHtmlFromTemplate(component, "<div class=\"fallback-root\"></div>");

        expect(component.html.get().classList.contains("component-root")).toBe(true);
        expect(component.html.attr("id")).toBe("component-1");
        expect(ui.getTemplate(component)).toBe("<div class=\"component-root\"></div>");
        expect(html).toBe(component.html);
    });

    it("keeps frame children in their roles after inserted template rebuild", () => {
        let frame = new Frame();
        let top = new TopBar();
        let center = new TopBar();
        let right = new TopBar();
        let mount = document.createElement("div");
        let alternateTemplate = createRoleTemplate({
            html: `
                <main class="custom-frame" data-ym-role="frame-root">
                    <aside class="custom-right" data-ym-role="frame-right"></aside>
                    <header class="custom-top" data-ym-role="frame-top"></header>
                    <section class="custom-center" data-ym-role="frame-center"></section>
                    <aside class="custom-left" data-ym-role="frame-left"></aside>
                    <footer class="custom-bottom" data-ym-role="frame-bottom"></footer>
                </main>
            `,
            roles: {
                top:    '[data-ym-role="frame-top"]',
                left:   '[data-ym-role="frame-left"]',
                center: '[data-ym-role="frame-center"]',
                right:  '[data-ym-role="frame-right"]',
                bottom: '[data-ym-role="frame-bottom"]'
            },
            defaultRole: "center",
            requiredRoles: [
                "frame-root",
                "frame-top",
                "frame-left",
                "frame-center",
                "frame-right",
                "frame-bottom"
            ]
        });

        frame.addTo("top", top);
        frame.addTo("center", center);
        frame.addTo("right", right);
        mount.appendChild(frame.getHtml().get());
        document.body.appendChild(mount);
        frame.insertToDocument();

        let oldRoot = document.getElementById(frame.getId());

        frame.setRoleTemplate(alternateTemplate);

        let newRoot = document.getElementById(frame.getId());

        expect(newRoot).not.toBe(oldRoot);
        expect(newRoot.classList.contains("custom-frame")).toBe(true);
        expect(newRoot.querySelector('[data-ym-role="frame-top"] #' + top.getId())).toBe(top.getHtml().get());
        expect(newRoot.querySelector('[data-ym-role="frame-center"] #' + center.getId())).toBe(center.getHtml().get());
        expect(newRoot.querySelector('[data-ym-role="frame-right"] #' + right.getId())).toBe(right.getHtml().get());

        frame.removeFromDocument();
        mount.remove();
    });

    it("rejects inserted template rebuild when a child role has no target selector", () => {
        let frame = new Frame();
        let right = new TopBar();
        let mount = document.createElement("div");
        let invalidTemplate = createRoleTemplate({
            html: `
                <main data-ym-role="frame-root">
                    <section data-ym-role="frame-center"></section>
                    <aside data-ym-role="frame-right"></aside>
                </main>
            `,
            roles: {
                center: '[data-ym-role="frame-center"]'
            },
            defaultRole: "center",
            requiredRoles: [
                "frame-root",
                "frame-center",
                "frame-right"
            ]
        });

        frame.addTo("right", right);
        mount.appendChild(frame.getHtml().get());
        document.body.appendChild(mount);
        frame.insertToDocument();

        let originalTemplate = frame.getRoleTemplate();
        let originalRoot = document.getElementById(frame.getId());

        try {
            expect(() => frame.setRoleTemplate(invalidTemplate)).toThrow(
                'Frame role template missing target selector for child role "right".'
            );
            expect(frame.getRoleTemplate()).toBe(originalTemplate);
            expect(document.getElementById(frame.getId())).toBe(originalRoot);
            expect(originalRoot.querySelector('[data-ym-role="frame-right"] #' + right.getId())).toBe(right.getHtml().get());
        } finally {
            frame.getUI().getDragEngine().unregisterFrame(frame);
            mount.remove();
        }
    });

    it("rebuilds nested detached component templates inside ancestor html", () => {
        let frame = new Frame();
        let palettes = new Palettes();
        let slot = new Slot();
        let alternateTemplate = createRoleTemplate({
            html: `
                <div class="custom-palettes" data-ym-role="panel-root">
                    <button data-ym-role="panel-expand-trigger"></button>
                    <button data-ym-role="panel-collapse-trigger"></button>
                    <button data-ym-role="panel-minimize-trigger"></button>
                    <section class="custom-slots"
                             data-ym-role="panel-slots"
                             data-dnd-dropzone="slots"
                             data-dnd-role="default"></section>
                </div>
            `,
            roles: {
                default: '[data-ym-role="panel-slots"]'
            },
            defaultRole: "default",
            requiredRoles: [
                "panel-root",
                "panel-slots",
                "panel-expand-trigger",
                "panel-collapse-trigger",
                "panel-minimize-trigger"
            ]
        });

        slot.setId("slot-a");
        palettes.add(slot);
        frame.addTo("right", palettes);

        let engine = palettes.getUI().getDragEngine();
        let oldRoot = palettes.getHtml().get();
        let oldDropzone = oldRoot.querySelector("[data-dnd-dropzone]");

        expect(engine.contexts.has(oldDropzone)).toBe(true);
        expect(slot.draggableFormat).toBe("slot-root");

        palettes.setRoleTemplate(alternateTemplate);

        let frameRoot = frame.getHtml().get();
        let newRoot = frameRoot.querySelector("#" + palettes.getId());
        let newDropzone = newRoot.querySelector("[data-dnd-dropzone]");

        expect(newRoot).not.toBe(oldRoot);
        expect(newRoot.classList.contains("custom-palettes")).toBe(true);
        expect(frameRoot.querySelector('[data-ym-role="frame-right"] #' + palettes.getId())).toBe(newRoot);
        expect(newDropzone.querySelector("#slot-a")).toBe(slot.getHtml().get());
        expect(engine.contexts.has(oldDropzone)).toBe(false);
        expect(engine.contexts.has(newDropzone)).toBe(true);
        expect(slot.draggableFormat).toBe("slot-root");

        engine.unregisterFrame(frame);
    });

});
