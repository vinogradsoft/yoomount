// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import DockArea from "../../src/components/DockArea.js";
import Instruments from "../../src/components/Instruments.js";
import Palettes from "../../src/components/Palettes.js";
import TopBar from "../../src/components/TopBar.js";

function createComponentTestEnvironment(config, registry = {}) {
    let currentDefinition = config;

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
                callback();
            } finally {
                currentDefinition = previousDefinition;
            }
        },
        createComponent(componentType) {
            let ComponentType = registry[componentType] || TopBar;
            let component = new ComponentType();
            component.setComponentConfigName(componentType);
            return component;
        },
        notifyComponentCreated() {
            return true;
        }
    };
}

function getDockItemNames(dockArea) {
    return dockArea.getItems().map((item) => item.getName());
}

describe("DockArea", () => {

    it("owns dock items in one public items role and syncs their side position", () => {
        let dockArea = new DockArea({position: "right"});
        let instruments = new Instruments({position: "left"});
        let palettes = new Palettes({position: "left"});

        dockArea.add(instruments);
        dockArea.insertItem(palettes, 0);

        expect(dockArea.getName()).toBe("DockArea");
        expect(dockArea.getPosition()).toBe("right");
        expect(dockArea.getItems()).toEqual([palettes, instruments]);
        expect(palettes.getRole()).toBe("items");
        expect(instruments.getRole()).toBe("items");
        expect(palettes.getPosition()).toBe("right");
        expect(instruments.getPosition()).toBe("right");
    });

    it("reorders items through the component API and mirrors DOM order", () => {
        let dockArea = new DockArea({position: "left"});
        let instruments = new Instruments();
        let palettes = new Palettes();

        dockArea.add(instruments);
        dockArea.add(palettes);

        expect(dockArea.moveItemToIndex(instruments.getId(), 1)).toBe(true);
        expect(dockArea.getItems()).toEqual([palettes, instruments]);

        let itemElements = Array.from(dockArea.getRoleTarget("items").children);
        expect(itemElements).toEqual([
            palettes.getHtml().get(),
            instruments.getHtml().get()
        ]);
    });

    it("transfers items between dock areas without touching child internals", () => {
        let leftDock = new DockArea({position: "left"});
        let rightDock = new DockArea({position: "right"});
        let instruments = new Instruments({position: "left"});
        let palettes = new Palettes({position: "right"});
        let secondPalettes = new Palettes({position: "right"});
        let leftTransform = vi.spyOn(leftDock, "transform");
        let rightTransform = vi.spyOn(rightDock, "transform");

        leftDock.add(instruments);
        rightDock.add(palettes);
        rightDock.add(secondPalettes);

        expect(rightDock.transferItemToDockArea(secondPalettes, leftDock, 1)).toBe(true);

        expect(getDockItemNames(leftDock)).toEqual(["Instruments", "Palettes"]);
        expect(rightDock.getItems()).toEqual([palettes]);
        expect(secondPalettes.getParent()).toBe(leftDock);
        expect(secondPalettes.getRole()).toBe("items");
        expect(secondPalettes.getPosition()).toBe("left");
        expect(leftTransform).toHaveBeenCalledWith(leftDock);
        expect(rightTransform).toHaveBeenCalledWith(rightDock);
    });

    it("roundtrips position state and child items from config", () => {
        let restored = new DockArea();
        restored.setComponentConfigName("DockArea");
        restored.buildFromEnvironment(createComponentTestEnvironment({
            component: "DockArea",
            role: "left",
            state: {
                position: "right"
            },
            children: [{
                component: "Instruments",
                role: "items",
                state: {
                    position: "left"
                }
            }, {
                component: "Palettes",
                role: "items",
                state: {
                    position: "left"
                }
            }]
        }, {
            Instruments,
            Palettes
        }));

        expect(restored.getPosition()).toBe("right");
        expect(getDockItemNames(restored)).toEqual(["Instruments", "Palettes"]);
        expect(restored.getItems().map((item) => item.getPosition())).toEqual(["right", "right"]);
        expect(restored.toConfig()).toMatchObject({
            component: "DockArea",
            state: {
                position: "right"
            },
            children: [{
                component: "Instruments",
                role: "items"
            }, {
                component: "Palettes",
                role: "items"
            }]
        });
    });

});
