// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import MenuBar from "../../src/components/MenuBar.js";
import MenuBarTransportAdapter from "../../src/components/transport/MenuBarTransportAdapter.js";

function createDefinitionRegistry(definitions = []) {
    return {
        getDefinition(pluginId) {
            return definitions.find((definition) => definition.pluginId === pluginId) || null;
        },
        getDefinitions() {
            return definitions.slice();
        }
    };
}

function createFakeMenuItem() {
    return {
        actionCommand: null,
        listener: null,
        setActionCommand(value) {
            this.actionCommand = value;
        },
        addActionListener(listener) {
            this.listener = listener;
        },
        removeActionListener(listener) {
            if (this.listener === listener) {
                this.listener = null;
            }
        }
    };
}

function createCreateEvent(menuItem, params) {
    return {
        getValue() {
            return menuItem;
        },
        getSource() {
            return {
                getExecutionParams() {
                    return params;
                }
            };
        }
    };
}

function createMenuMutationEvent(meta) {
    return {meta};
}

function getNestedMenuItem(menuBar, rootLabel, itemLabel) {
    let rootItem = menuBar.getComponentOf(rootLabel);
    let menu = rootItem != null ? rootItem.getMenu() : null;
    return menu != null ? menu.getComponentOf(itemLabel) : null;
}

function getMenuItemByPath(menuBar, path) {
    let parts = typeof path === "string" ? path.split("/") : [];
    if (parts.length === 0) {
        return null;
    }

    let current = menuBar.getComponentOf(parts[0]);
    for (let i = 1; i < parts.length; i++) {
        let menu = current != null && typeof current.getMenu === "function"
            ? current.getMenu()
            : null;
        current = menu != null && typeof menu.getComponentOf === "function"
            ? menu.getComponentOf(parts[i])
            : null;
    }

    return current;
}

describe("MenuBar", () => {

    it("resolves family and room for plugin-owned menu commands from plugin definitions", () => {
        let menuBar = new MenuBar();
        let sender = {
            sendMessage: vi.fn(),
            getBus() {
                return {
                    getPluginDefinitionRegistry() {
                        return createDefinitionRegistry([{
                            pluginId: "PlugVis",
                            transport: {
                                accept: {
                                    COMMAND1: {
                                        family: "command",
                                        room: "workspace.palette"
                                    }
                                },
                                publish: {},
                                subscribe: {}
                            }
                        }]);
                    }
                };
            }
        };
        let adapter = new MenuBarTransportAdapter(menuBar);
        adapter.setSender(sender);

        let menuItem = createFakeMenuItem();
        menuBar.menuHandler.menuItemCreated(createCreateEvent(menuItem, {
            pluginId: "PlugVis",
            command: {
                message: "COMMAND1",
                data: {
                    probe: true
                }
            }
        }));
        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return menuItem.actionCommand;
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "COMMAND1",
                meta: {
                    probe: true
                },
                family: "command",
                room: "workspace.palette",
                priority: 1
            }
        });
    });

    it("keeps distinct menu actions for repeated message names with different resolved owners", () => {
        let menuBar = new MenuBar();
        let sender = {
            sendMessage: vi.fn(),
            getBus() {
                return {
                    getPluginDefinitionRegistry() {
                        return createDefinitionRegistry([
                            {
                                pluginId: "PlugVis",
                                transport: {
                                    accept: {
                                        COMMAND1: {
                                            family: "command",
                                            room: "workspace.palette"
                                        }
                                    },
                                    publish: {},
                                    subscribe: {}
                                }
                            },
                            {
                                pluginId: "PeenTool2",
                                transport: {
                                    accept: {
                                        COMMAND1: {
                                            family: "command",
                                            room: "workspace.instruments"
                                        }
                                    },
                                    publish: {},
                                    subscribe: {}
                                }
                            }
                        ]);
                    }
                };
            }
        };
        let adapter = new MenuBarTransportAdapter(menuBar);
        adapter.setSender(sender);

        let paletteItem = createFakeMenuItem();
        let instrumentItem = createFakeMenuItem();

        menuBar.menuHandler.menuItemCreated(createCreateEvent(paletteItem, {
            pluginId: "PlugVis",
            command: {
                message: "COMMAND1",
                data: {
                    source: "palette"
                }
            }
        }));
        menuBar.menuHandler.menuItemCreated(createCreateEvent(instrumentItem, {
            pluginId: "PeenTool2",
            command: {
                message: "COMMAND1",
                data: {
                    source: "instrument"
                }
            }
        }));

        expect(paletteItem.actionCommand).not.toBe(instrumentItem.actionCommand);

        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return paletteItem.actionCommand;
            }
        });
        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return instrumentItem.actionCommand;
            }
        });

        expect(sender.sendMessage.mock.calls[0][0].body).toMatchObject({
            name: "COMMAND1",
            family: "command",
            room: "workspace.palette",
            meta: {
                source: "palette"
            }
        });
        expect(sender.sendMessage.mock.calls[1][0].body).toMatchObject({
            name: "COMMAND1",
            family: "command",
            room: "workspace.instruments",
            meta: {
                source: "instrument"
            }
        });
    });

    it("prefers explicit command family and room over inferred descriptors", () => {
        let menuBar = new MenuBar();
        let sender = {
            sendMessage: vi.fn(),
            getBus() {
                return {
                    getPluginDefinitionRegistry() {
                        return createDefinitionRegistry([{
                            pluginId: "PlugVis",
                            transport: {
                                accept: {
                                    COMMAND1: {
                                        family: "command",
                                        room: "workspace.palette"
                                    }
                                },
                                publish: {},
                                subscribe: {}
                            }
                        }]);
                    }
                };
            }
        };
        let adapter = new MenuBarTransportAdapter(menuBar);
        adapter.setSender(sender);

        let menuItem = createFakeMenuItem();
        menuBar.menuHandler.menuItemCreated(createCreateEvent(menuItem, {
            pluginId: "PlugVis",
            command: {
                message: "COMMAND1",
                family: "request",
                room: "custom.room",
                data: {
                    probe: true
                }
            }
        }));
        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return menuItem.actionCommand;
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "COMMAND1",
                meta: {
                    probe: true
                },
                family: "request",
                room: "custom.room",
                priority: 1
            }
        });
    });

    it("removes menu item command bindings when a leaf menu item is removed", () => {
        let menuBar = new MenuBar();
        let executor = {
            executeMenuCommand: vi.fn(() => true)
        };

        menuBar.setCommandExecutor(executor);
        menuBar.createMenuItemFromPaths(createMenuMutationEvent({
            pluginId: "PlugVis",
            placementArea: "workspace.palette",
            menus: [{
                path: "File/Open",
                command: {
                    message: "COMMAND1"
                }
            }]
        }));

        let openItem = getNestedMenuItem(menuBar, "File", "Open");
        let actionCommand = openItem.getActionCommand();

        expect(menuBar.menuHandler.commandStorage.has(actionCommand)).toBe(true);
        expect(openItem.actionListeners.has(menuBar.menuHandler)).toBe(true);

        menuBar.removeMenuItemFromPaths(createMenuMutationEvent({
            menus: [{
                path: "File/Open"
            }]
        }));

        expect(menuBar.getComponentOf("File")).toBe(null);
        expect(menuBar.menuHandler.commandStorage.has(actionCommand)).toBe(false);
        expect(openItem.actionListeners.has(menuBar.menuHandler)).toBe(false);
        expect(openItem.getActionCommand()).toBe(null);

        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return actionCommand;
            }
        });

        expect(executor.executeMenuCommand).not.toHaveBeenCalled();
    });

    it("updates menu item presentation without rebinding its command", () => {
        let menuBar = new MenuBar();
        let executor = {
            executeMenuCommand: vi.fn(() => true)
        };

        menuBar.setCommandExecutor(executor);
        menuBar.createMenuItemFromPaths(createMenuMutationEvent({
            pluginId: "PlugVis",
            placementArea: "workspace.palette",
            menus: [{
                path: "File/Open",
                command: {
                    message: "COMMAND1"
                }
            }]
        }));

        let openItem = getNestedMenuItem(menuBar, "File", "Open");
        let actionCommand = openItem.getActionCommand();

        menuBar.updateMenuItemFromPaths(createMenuMutationEvent({
            menus: [{
                path: "File/Open",
                icon: "icon-open",
                info: "Ctrl+O"
            }]
        }));

        expect(openItem.getIcon()).toBe("icon-open");
        expect(openItem.getLabelInfo()).toBe("Ctrl+O");
        expect(openItem.getActionCommand()).toBe(actionCommand);
        expect(menuBar.menuHandler.commandStorage.size).toBe(1);

        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return actionCommand;
            }
        });

        expect(executor.executeMenuCommand).toHaveBeenCalledWith({
            type: "free-command",
            pluginId: "PlugVis",
            command: {
                message: "COMMAND1"
            }
        });
    });

    it("removes nested sibling menu targets and keeps unrelated actions bound", () => {
        let menuBar = new MenuBar();

        menuBar.createMenuItemFromPaths(createMenuMutationEvent({
            menus: [
                {
                    path: "Dev/Remove Targets",
                    command: {message: "REMOVE"}
                },
                {
                    path: "Dev/Restore Targets",
                    command: {message: "RESTORE"}
                },
                {
                    path: "Dev/Update Targets",
                    command: {message: "UPDATE"}
                },
                {
                    path: "Dev/Targets/Alpha",
                    command: {message: "ALPHA"}
                },
                {
                    path: "Dev/Targets/Beta",
                    command: {message: "BETA"}
                }
            ]
        }));

        expect(getMenuItemByPath(menuBar, "Dev/Targets/Alpha")).not.toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Targets/Beta")).not.toBe(null);
        expect(menuBar.menuHandler.commandStorage.size).toBe(5);

        menuBar.removeMenuItemFromPaths(createMenuMutationEvent({
            menus: [
                {path: "Dev/Targets/Alpha"},
                {path: "Dev/Targets/Beta"}
            ]
        }));

        expect(getMenuItemByPath(menuBar, "Dev/Targets/Alpha")).toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Targets/Beta")).toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Targets")).toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Remove Targets")).not.toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Restore Targets")).not.toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Update Targets")).not.toBe(null);
        expect(menuBar.menuHandler.commandStorage.size).toBe(3);
    });

});
