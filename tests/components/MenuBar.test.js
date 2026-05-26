// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import MenuBar from "../../src/components/MenuBar.js";
import MenuBarTransportAdapter from "../../src/components/transport/MenuBarTransportAdapter.js";
import TopBar from "../../src/components/TopBar.js";
import {
    CREATE_MENU_ITEMS,
    INSTRUMENTS_TOGGLE_PLUGIN,
    REMOVE_MENU_ITEMS,
    UPDATE_MENU_ITEMS
} from "../../src/bus/PlatformUiMessageNames.js";

function createDefinitionRegistry(definitions = []) {
    function resolveInstanceId(definition) {
        let runtime = definition != null && definition.runtime != null && typeof definition.runtime === "object"
            ? definition.runtime
            : null;
        if (typeof (runtime != null ? runtime.instanceId : null) === "string") {
            return runtime.instanceId;
        }

        return null;
    }

    return {
        getDefinition(ref) {
            if (ref != null && typeof ref === "object" && typeof ref.instanceId === "string") {
                return definitions.find((definition) => resolveInstanceId(definition) === ref.instanceId) || null;
            }

            let pluginId = typeof ref === "string"
                ? ref
                : ref != null && typeof ref === "object" && typeof ref.pluginId === "string"
                    ? ref.pluginId
                    : null;
            let matches = definitions.filter((definition) => definition.pluginId === pluginId);
            return matches.length === 1 ? matches[0] : null;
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

function getNestedMenuItem(menuBar, rootLabel, itemLabel) {
    let rootItem = menuBar.getMenuBarItemByLabel(rootLabel);
    let menu = rootItem != null ? rootItem.getMenu() : null;
    return menu != null ? menu.getMenuItemByLabel(itemLabel) : null;
}

function getMenuItemByPath(menuBar, path) {
    let parts = typeof path === "string" ? path.split("/") : [];
    if (parts.length === 0) {
        return null;
    }

    let current = menuBar.getMenuBarItemByLabel(parts[0]);
    for (let i = 1; i < parts.length; i++) {
        let menu = current != null && typeof current.getMenu === "function"
            ? current.getMenu()
            : null;
        current = menu != null && typeof menu.getMenuItemByLabel === "function"
            ? menu.getMenuItemByLabel(parts[i])
            : null;
    }

    return current;
}

describe("MenuBar", () => {

    it("keeps menu bus event shape inside the transport adapter", () => {
        let menuBar = new MenuBar();
        let adapter = new MenuBarTransportAdapter(menuBar);
        let handlers = adapter.getTransportHandlers().accept;
        let createPayload = {
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            placementArea: "workspace.palette",
            menus: [{path: "View/Palette"}]
        };
        let updatePayload = {
            menus: [{path: "View/Palette", info: "Ctrl+P"}]
        };
        let removePayload = {
            menus: [{path: "View/Palette"}]
        };

        vi.spyOn(menuBar, "createMenuItems").mockReturnValue(true);
        vi.spyOn(menuBar, "updateMenuItems").mockReturnValue(true);
        vi.spyOn(menuBar, "removeMenuItems").mockReturnValue(true);

        expect(handlers[CREATE_MENU_ITEMS]({meta: createPayload})).toBe(true);
        expect(handlers[UPDATE_MENU_ITEMS]({meta: updatePayload})).toBe(true);
        expect(handlers[REMOVE_MENU_ITEMS]({meta: removePayload})).toBe(true);

        expect(menuBar.createMenuItems).toHaveBeenCalledWith(createPayload);
        expect(menuBar.updateMenuItems).toHaveBeenCalledWith(updatePayload);
        expect(menuBar.removeMenuItems).toHaveBeenCalledWith(removePayload);

        menuBar.createMenuItems.mockClear();
        menuBar.updateMenuItems.mockClear();
        menuBar.removeMenuItems.mockClear();

        expect(handlers[CREATE_MENU_ITEMS](createPayload)).toBe(false);
        expect(handlers[UPDATE_MENU_ITEMS]({
            payload: updatePayload
        })).toBe(false);
        expect(handlers[REMOVE_MENU_ITEMS]({
            menus: removePayload.menus
        })).toBe(false);

        expect(menuBar.createMenuItems).not.toHaveBeenCalled();
        expect(menuBar.updateMenuItems).not.toHaveBeenCalled();
        expect(menuBar.removeMenuItems).not.toHaveBeenCalled();
    });

    it("selects root menu items by menu item order instead of raw child index", () => {
        let menuBar = new MenuBar();
        let usefulChild = new TopBar();

        menuBar.addTo("body", usefulChild);
        menuBar.createMenuItems({
            target: {
                pluginId: "MenuOwner",
                instanceId: null
            },
            menus: [{
                path: "File"
            }, {
                path: "Edit"
            }]
        });

        let file = menuBar.getMenuBarItemByLabel("File");
        let edit = menuBar.getMenuBarItemByLabel("Edit");

        expect(menuBar.getComponentOf).toBeUndefined();
        expect(menuBar.getComponentByPath).toBeUndefined();
        expect(menuBar.getMenuEntryByPath("File")).toBe(file);
        expect(menuBar.toggleItemSelectionById(file.getId())).toBe(true);
        expect(menuBar.isSelected(0)).toBe(true);

        expect(menuBar.hoverItemById(edit.getId())).toBe(true);
        expect(menuBar.isSelected(1)).toBe(true);
        expect(menuBar.getMenuBarItemById(file.getId())).toBe(file);
        expect(menuBar.getMenuBarItemIndexById(edit.getId())).toBe(1);
    });

    it("delegates menu bar UI selection through request APIs", () => {
        let menuBar = new MenuBar();
        let itemElement = document.createElement("div");
        itemElement.id = "menu-file";
        let requestToggle = vi.spyOn(menuBar, "requestToggleItemSelectionById").mockReturnValue(true);
        let requestHover = vi.spyOn(menuBar, "requestHoverItemById").mockReturnValue(true);
        let toggle = vi.spyOn(menuBar, "toggleItemSelectionById").mockReturnValue(true);
        let hover = vi.spyOn(menuBar, "hoverItemById").mockReturnValue(true);

        menuBar.getUI().clickHandler({
            currentTarget: itemElement,
            data: {
                menubar: menuBar
            }
        });
        menuBar.getUI().executeHandle({
            currentTarget: itemElement,
            data: {
                menubar: menuBar
            }
        });

        expect(requestToggle).toHaveBeenCalledWith("menu-file");
        expect(requestHover).toHaveBeenCalledWith("menu-file");
        expect(toggle).not.toHaveBeenCalled();
        expect(hover).not.toHaveBeenCalled();
    });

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
                                        room: "workspace.palette",
                                        semantic: "semantic",
                                        transient: false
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
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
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
                    probe: true,
                    target: {
                        pluginId: "PlugVis",
                        instanceId: null
                    }
                },
                family: "command",
                room: "workspace.palette",
                semantic: "semantic",
                transient: false,
                priority: 1
            }
        });
    });

    it("lets explicit menu command semantic policy override inferred descriptors", () => {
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
                                        room: "workspace.palette",
                                        semantic: "semantic",
                                        transient: false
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
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            command: {
                message: "COMMAND1",
                semantic: "transient",
                transient: true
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
                    target: {
                        pluginId: "PlugVis",
                        instanceId: null
                    }
                },
                family: "command",
                room: "workspace.palette",
                semantic: "transient",
                transient: true,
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
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            command: {
                message: "COMMAND1",
                data: {
                    source: "palette"
                }
            }
        }));
        menuBar.menuHandler.menuItemCreated(createCreateEvent(instrumentItem, {
            target: {
                pluginId: "PeenTool2",
                instanceId: null
            },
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
                source: "palette",
                target: {
                    pluginId: "PlugVis",
                    instanceId: null
                }
            }
        });
        expect(sender.sendMessage.mock.calls[1][0].body).toMatchObject({
            name: "COMMAND1",
            family: "command",
            room: "workspace.instruments",
            meta: {
                source: "instrument",
                target: {
                    pluginId: "PeenTool2",
                    instanceId: null
                }
            }
        });
    });

    it("resolves repeated plugin command descriptors by runtime target", () => {
        let menuBar = new MenuBar();
        let sender = {
            sendMessage: vi.fn(),
            getBus() {
                return {
                    getPluginDefinitionRegistry() {
                        return createDefinitionRegistry([
                            {
                                pluginId: "InspectorTool",
                                runtime: {
                                    instanceId: "leftInspectorTool"
                                },
                                transport: {
                                    accept: {
                                        COMMAND1: {
                                            family: "command",
                                            room: "workspace.left.inspector"
                                        }
                                    },
                                    publish: {},
                                    subscribe: {}
                                }
                            },
                            {
                                pluginId: "InspectorTool",
                                runtime: {
                                    instanceId: "rightInspectorTool"
                                },
                                transport: {
                                    accept: {
                                        COMMAND1: {
                                            family: "command",
                                            room: "workspace.right.inspector"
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

        let menuItem = createFakeMenuItem();
        menuBar.menuHandler.menuItemCreated(createCreateEvent(menuItem, {
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            },
            command: {
                message: "COMMAND1",
                data: {
                    side: "right"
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
                    side: "right",
                    target: {
                        pluginId: "InspectorTool",
                        instanceId: "rightInspectorTool"
                    }
                },
                family: "command",
                room: "workspace.right.inspector",
                priority: 1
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
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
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
                    probe: true,
                    target: {
                        pluginId: "PlugVis",
                        instanceId: null
                    }
                },
                family: "request",
                room: "custom.room",
                priority: 1
            }
        });
    });

    it("sends placement menu commands with runtime target identity", () => {
        let menuBar = new MenuBar();
        let sender = {
            sendMessage: vi.fn()
        };
        let adapter = new MenuBarTransportAdapter(menuBar);
        adapter.setSender(sender);
        let target = {
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        };

        menuBar.createMenuItems({
            menus: [{
                path: "Tools/Inspector",
                target: target,
                placementArea: "instruments"
            }]
        });

        let inspectorItem = getNestedMenuItem(menuBar, "Tools", "Inspector");
        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return inspectorItem.getActionCommand();
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: INSTRUMENTS_TOGGLE_PLUGIN,
                family: "platform-ui",
                room: "platform.ui.placement",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: target,
                    placementArea: "instruments"
                },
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
        menuBar.createMenuItems({
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            placementArea: "workspace.palette",
            menus: [{
                path: "File/Open",
                command: {
                    message: "COMMAND1"
                }
            }]
        });

        let openItem = getNestedMenuItem(menuBar, "File", "Open");
        let actionCommand = openItem.getActionCommand();

        expect(menuBar.menuHandler.commandStorage.has(actionCommand)).toBe(true);
        expect(openItem.actionListeners.has(menuBar.menuHandler)).toBe(true);

        menuBar.removeMenuItems({
            menus: [{
                path: "File/Open"
            }]
        });

        expect(menuBar.getMenuBarItemByLabel("File")).toBe(null);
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

    it("uses canonical menu entry targets without mutating menu entries", () => {
        let menuBar = new MenuBar();
        let executor = {
            executeMenuCommand: vi.fn(() => true)
        };
        let menuEntry = {
            path: "View/Palette",
            target: {
                pluginId: "EntryOwner",
                instanceId: null
            },
            command: {
                message: "ENTRY_COMMAND"
            }
        };

        menuBar.setCommandExecutor(executor);
        menuBar.createMenuItems({
            target: {
                pluginId: "DefaultOwner",
                instanceId: null
            },
            placementArea: "workspace.palette",
            menus: [menuEntry]
        });

        let paletteItem = getNestedMenuItem(menuBar, "View", "Palette");
        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return paletteItem.getActionCommand();
            }
        });

        expect(menuEntry).toEqual({
            path: "View/Palette",
            target: {
                pluginId: "EntryOwner",
                instanceId: null
            },
            command: {
                message: "ENTRY_COMMAND"
            }
        });
        expect(executor.executeMenuCommand).toHaveBeenCalledWith({
            type: "free-command",
            target: {
                pluginId: "EntryOwner",
                instanceId: null
            },
            command: {
                message: "ENTRY_COMMAND"
            }
        });
    });

    it("uses menu runtime target as command default", () => {
        let menuBar = new MenuBar();
        let executor = {
            executeMenuCommand: vi.fn(() => true)
        };
        let target = {
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        };

        menuBar.setCommandExecutor(executor);
        menuBar.createMenuItems({
            target: target,
            menus: [{
                path: "Tools/Inspector",
                command: {
                    message: "INSPECT"
                }
            }]
        });

        let inspectorItem = getNestedMenuItem(menuBar, "Tools", "Inspector");
        menuBar.menuHandler.actionPerformed({
            getActionCommand() {
                return inspectorItem.getActionCommand();
            }
        });

        expect(executor.executeMenuCommand).toHaveBeenCalledWith({
            type: "free-command",
            target: target,
            command: {
                message: "INSPECT"
            }
        });
    });

    it("rejects free-command data with a conflicting runtime target", () => {
        let menuBar = new MenuBar();
        let sender = {
            sendMessage: vi.fn()
        };
        let adapter = new MenuBarTransportAdapter(menuBar);
        adapter.setSender(sender);

        expect(() => adapter.executeMenuCommand({
            type: "free-command",
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            command: {
                message: "COMMAND1",
                data: {
                    target: {
                        pluginId: "OtherPlugin",
                        instanceId: null
                    }
                }
            }
        })).toThrow("Menu command data target must match command target");
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

    it("rejects menu payloads with top-level runtime identity", () => {
        let menuBar = new MenuBar();
        let adapter = new MenuBarTransportAdapter(menuBar);

        expect(() => menuBar.createMenuItems({
            pluginId: "OtherTool",
            menus: [{
                path: "Tools/Inspector"
            }]
        })).toThrow("Menu runtime target identity must be declared in target");

        expect(() => menuBar.createMenuItems({
            menus: [{
                path: "Tools/Inspector",
                instanceId: "leftInspectorTool"
            }]
        })).toThrow("Menu runtime target identity must be declared in target");

        expect(() => adapter.executeMenuCommand({
            type: "free-command",
            pluginId: "OtherTool",
            command: {
                message: "INSPECT"
            }
        })).toThrow("Menu command target identity must be declared in target");
    });

    it("updates menu item presentation without rebinding its command", () => {
        let menuBar = new MenuBar();
        let executor = {
            executeMenuCommand: vi.fn(() => true)
        };

        menuBar.setCommandExecutor(executor);
        menuBar.createMenuItems({
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            placementArea: "workspace.palette",
            menus: [{
                path: "File/Open",
                command: {
                    message: "COMMAND1"
                }
            }]
        });

        let openItem = getNestedMenuItem(menuBar, "File", "Open");
        let actionCommand = openItem.getActionCommand();

        menuBar.updateMenuItems({
            menus: [{
                path: "File/Open",
                icon: "icon-open",
                info: "Ctrl+O"
            }]
        });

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
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            command: {
                message: "COMMAND1"
            }
        });
    });

    it("removes nested sibling menu targets and keeps unrelated actions bound", () => {
        let menuBar = new MenuBar();

        menuBar.createMenuItems({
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
        });

        expect(getMenuItemByPath(menuBar, "Dev/Targets/Alpha")).not.toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Targets/Beta")).not.toBe(null);
        expect(menuBar.menuHandler.commandStorage.size).toBe(5);

        menuBar.removeMenuItems({
            menus: [
                {path: "Dev/Targets/Alpha"},
                {path: "Dev/Targets/Beta"}
            ]
        });

        expect(getMenuItemByPath(menuBar, "Dev/Targets/Alpha")).toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Targets/Beta")).toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Targets")).toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Remove Targets")).not.toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Restore Targets")).not.toBe(null);
        expect(getMenuItemByPath(menuBar, "Dev/Update Targets")).not.toBe(null);
        expect(menuBar.menuHandler.commandStorage.size).toBe(3);
    });

});
