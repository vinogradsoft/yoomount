// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import SplitPane from "../../src/components/SplitPane.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import {
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "../../src/components/SplitPaneIntentNames.js";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";

function createEnvironment(config) {
    let currentDefinition = config;
    let factory = new ComponentFactory();

    return {
        getDefinition() {
            return currentDefinition;
        },
        setDefinition(definition) {
            currentDefinition = definition;
        },
        withDefinition(definition, callback) {
            let previousDefinition = currentDefinition;
            currentDefinition = definition;
            try {
                return callback();
            } finally {
                currentDefinition = previousDefinition;
            }
        },
        createComponent(name) {
            return factory.create(name);
        },
        notifyComponentCreated() {
        }
    };
}

describe("SplitPane", () => {

    it("owns start and end panes through root component roles", () => {
        let splitPane = new SplitPane();
        let start = new TabbedPane();
        let end = new TabbedPane();

        splitPane.addTo("start", start);
        splitPane.addTo("end", end);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        expect(splitPane.getStartComponents()).toEqual([start]);
        expect(splitPane.getEndComponents()).toEqual([end]);
        expect(root.querySelector('[data-ym-role="split-pane-start"]').contains(start.getHtml().get())).toBe(true);
        expect(root.querySelector('[data-ym-role="split-pane-end"]').contains(end.getHtml().get())).toBe(true);
    });

    it("roundtrips orientation, size constraints and nested panes through config", () => {
        let splitPane = new SplitPane();
        let nested = new SplitPane({
            orientation: "vertical",
            primarySizePx: 180,
            minStartSizePx: 120,
            minEndSizePx: 140,
            maxStartSizePx: 620
        });

        splitPane.setOrientation("horizontal");
        splitPane.setMinStartSizePx(160);
        splitPane.setMinEndSizePx(220);
        splitPane.setMaxStartSizePx(900);
        splitPane.setPrimarySizePx(320.4);
        splitPane.addTo("start", nested);
        splitPane.addTo("end", new TabbedPane());

        let config = splitPane.toConfig();

        expect(config).toMatchObject({
            component: "SplitPane",
            state: {
                primarySizePx: 320,
                minStartSizePx: 160,
                minEndSizePx: 220,
                maxStartSizePx: 900
            },
            children: [{
                component: "SplitPane",
                role: "start",
                state: {
                    orientation: "vertical",
                    primarySizePx: 180,
                    minStartSizePx: 120,
                    minEndSizePx: 140,
                    maxStartSizePx: 620
                }
            }, {
                component: "TabbedPane",
                role: "end"
            }]
        });

        let restored = new SplitPane();
        restored.buildFromEnvironment(createEnvironment(config));

        expect(restored.getOrientation()).toBe("horizontal");
        expect(restored.getPrimarySizePx()).toBe(320);
        expect(restored.getMinStartSizePx()).toBe(160);
        expect(restored.getMinEndSizePx()).toBe(220);
        expect(restored.getMaxStartSizePx()).toBe(900);
        expect(restored.getStartComponents()[0]).toBeInstanceOf(SplitPane);
        expect(restored.getStartComponents()[0].getOrientation()).toBe("vertical");
        expect(restored.getStartComponents()[0].getMinStartSizePx()).toBe(120);
        expect(restored.getStartComponents()[0].getMinEndSizePx()).toBe(140);
        expect(restored.getStartComponents()[0].getMaxStartSizePx()).toBe(620);
        expect(restored.getEndComponents()[0]).toBeInstanceOf(TabbedPane);
    });

    it("applies configured size bounds to the DOM contract", () => {
        let splitPane = new SplitPane({
            primarySizePx: 320,
            minStartSizePx: 140,
            minEndSizePx: 210,
            maxStartSizePx: 760
        });
        let root = splitPane.getHtml().get();

        expect(root.style.getPropertyValue("--studio-split-pane-primary-size")).toBe("320px");
        expect(root.style.getPropertyValue("--studio-split-pane-min-start-size")).toBe("140px");
        expect(root.style.getPropertyValue("--studio-split-pane-min-end-size")).toBe("210px");
        expect(root.style.getPropertyValue("--studio-split-pane-max-start-size")).toBe("760px");
    });

    it("requests split pane resize and orientation through semantic commands when sender is available", () => {
        let splitPane = new SplitPane();
        let sent = [];

        splitPane.setRuntimeContract({
            pluginId: "WorkspaceSplit",
            instanceId: "workspaceSplit",
            room: "workspace.layout"
        });
        splitPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(splitPane.requestSetPrimarySizePx(412.6)).toBe(true);
        expect(splitPane.requestSetOrientation("vertical")).toBe(true);
        expect(splitPane.getPrimarySizePx()).toBe(null);
        expect(splitPane.getOrientation()).toBe("horizontal");
        expect(sent).toHaveLength(2);
        expect(sent[0]).toMatchObject({
            body: {
                name: SPLIT_PANE_RESIZE,
                family: "command",
                room: "workspace.layout",
                meta: {
                    target: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit"
                    },
                    dividerIndex: 0,
                    primarySizePx: 413
                }
            }
        });
        expect(sent[1]).toMatchObject({
            body: {
                name: SPLIT_PANE_SET_ORIENTATION,
                family: "command",
                room: "workspace.layout",
                meta: {
                    target: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit"
                    },
                    orientation: "vertical"
                }
            }
        });
    });

    it("resizes through the divider without recording pointer movement as commands", () => {
        let splitPane = new SplitPane();
        let requestSetPrimarySizePx = vi.spyOn(splitPane, "requestSetPrimarySizePx");
        let root = splitPane.getHtml().get();
        let startPane = root.querySelector('[data-ym-role="split-pane-start"]');
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 150,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(290);
        expect(root.style.getPropertyValue("--studio-split-pane-primary-size")).toBe("290px");
        expect(root.getAttribute("data-ym-state-resizing")).toBe("true");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 150,
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetPrimarySizePx).toHaveBeenCalledWith(290);
        expect(root.hasAttribute("data-ym-state-resizing")).toBe(false);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("keeps the secondary pane reachable when the divider is dragged past the container edge", () => {
        let splitPane = new SplitPane();
        let requestSetPrimarySizePx = vi.spyOn(splitPane, "requestSetPrimarySizePx");
        let root = splitPane.getHtml().get();
        let startPane = root.querySelector('[data-ym-role="split-pane-start"]');
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 240});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 900,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(414);
        expect(root.style.getPropertyValue("--studio-split-pane-primary-size")).toBe("414px");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 900,
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetPrimarySizePx).toHaveBeenCalledWith(414);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("starts divider resize from the visible pane size when the model size is clamped by layout", () => {
        let splitPane = new SplitPane({
            primarySizePx: 1000,
            minEndSizePx: 120
        });
        let requestSetPrimarySizePx = vi.spyOn(splitPane, "requestSetPrimarySizePx");
        let root = splitPane.getHtml().get();
        let startPane = root.querySelector('[data-ym-role="split-pane-start"]');
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 240});
        startPane.getBoundingClientRect = () => ({width: 374, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 80,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(354);
        expect(root.style.getPropertyValue("--studio-split-pane-primary-size")).toBe("354px");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 80,
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetPrimarySizePx).toHaveBeenCalledWith(354);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("uses configured start/end bounds when resizing with the divider", () => {
        let splitPane = new SplitPane({
            minStartSizePx: 160,
            minEndSizePx: 180,
            maxStartSizePx: 360
        });
        let requestSetPrimarySizePx = vi.spyOn(splitPane, "requestSetPrimarySizePx");
        let root = splitPane.getHtml().get();
        let startPane = root.querySelector('[data-ym-role="split-pane-start"]');
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 240});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 900,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(314);
        expect(root.style.getPropertyValue("--studio-split-pane-primary-size")).toBe("314px");

        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: -900,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(160);

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: -900,
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetPrimarySizePx).toHaveBeenCalledWith(160);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("does not apply a hidden max start bound when maxStartSizePx is not configured", () => {
        let splitPane = new SplitPane({
            minEndSizePx: 10
        });
        let requestSetPrimarySizePx = vi.spyOn(splitPane, "requestSetPrimarySizePx");
        let root = splitPane.getHtml().get();
        let startPane = root.querySelector('[data-ym-role="split-pane-start"]');
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 2600, height: 240});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 3000,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getMaxStartSizePx()).toBe(null);
        expect(splitPane.getPrimarySizePx()).toBe(2584);
        expect(root.style.getPropertyValue("--studio-split-pane-max-start-size")).toBe("100%");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 3000,
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetPrimarySizePx).toHaveBeenCalledWith(2584);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

});
