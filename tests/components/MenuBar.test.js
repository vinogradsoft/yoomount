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

});
