import {acceptsRuntimeCommand, normalizeRuntimeTransportDescriptors} from "../bus/RuntimePluginContract";
import {COLOR_PICKER_SET_STATE, COLOR_PICKER_SET_VALUE} from "../components/ColorPickerIntentNames";
import {LIST_SELECT_ITEM} from "../components/ListIntentNames";
import {SLIDER_SET_VALUE} from "../components/SliderIntentNames";
import {SPLIT_PANE_RESIZE} from "../components/SplitPaneIntentNames";
import {TABBED_PANE_CLOSE_MODE_LOCKED} from "../components/TabbedPaneCloseModes";
import {
    enrichTabbedPaneIntentTransportDescriptors,
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB
} from "../components/TabbedPaneIntentNames";
import {TABLE_SELECT_CELL} from "../components/TableIntentNames";
import {TREE_SELECT_NODE, TREE_TOGGLE_NODE} from "../components/TreeIntentNames";

const list = value => Array.isArray(value) ? value : [];
const enabled = item => item != null && item.disabled !== true;

// Only check gestures offered by the initial UI. A programmatic setter is not a required route.
function interactiveCommands(component, state) {
    switch (component) {
        case "TabbedPane": {
            const tabs = list(state.contexts).filter(tab => tab?.contextId);
            const disabled = new Set(list(state.disabledContextIds));
            const active = tabs.filter(tab => enabled(tab) && !disabled.has(tab.contextId));
            if (!active.length) return [];
            const commands = [TABBED_PANE_SELECT_TAB];
            if (tabs.length > 1) commands.push(TABBED_PANE_MOVE_TAB);
            if (state.closeMode !== TABBED_PANE_CLOSE_MODE_LOCKED && active.some(tab => tab.closable !== false)) {
                commands.push(TABBED_PANE_CLOSE_TAB);
            }
            return commands;
        }
        case "Slider":
            return enabled(state) ? [SLIDER_SET_VALUE] : [];
        case "ColorPicker":
            return enabled(state) ? [COLOR_PICKER_SET_VALUE, COLOR_PICKER_SET_STATE] : [];
        case "SplitPane":
            return Array.isArray(state.panes) && state.panes.length < 2 ? [] : [SPLIT_PANE_RESIZE];
        case "List":
            return list(state.items).some(enabled) ? [LIST_SELECT_ITEM] : [];
        case "Tree": {
            const nodes = list(state.nodes).filter(enabled);
            if (!nodes.length) return [];
            return nodes.some(node => list(node.children).length) ? [TREE_SELECT_NODE, TREE_TOGGLE_NODE] : [TREE_SELECT_NODE];
        }
        case "Table":
            return list(state.rows).length && list(state.columns).length ? [TABLE_SELECT_CELL] : [];
        default:
            return [];
    }
}

export function appendLayoutCommandDiagnostics(issues, node, path) {
    const {component, runtime, state} = node;
    // Tabs opt in to each command. Other built-in adapters supply defaults until a transport overrides them.
    if (component !== "TabbedPane" && runtime?.transport == null) return;
    const commands = interactiveCommands(component, state || {});
    if (!commands.length) return;

    const room = runtime?.room || null;
    const transport = normalizeRuntimeTransportDescriptors(runtime?.transport, {room});
    const accept = component === "TabbedPane"
        ? enrichTabbedPaneIntentTransportDescriptors(transport, {room}).accept
        : transport?.accept;
    for (const command of commands) {
        const route = accept?.[command];
        if (acceptsRuntimeCommand(accept, command, room)) continue;
        const key = path + ".runtime.transport.accept." + command;
        const target = room ? ' in room "' + room + '"' : " without a room";
        issues.push({
            code: route ? "layout-command-route-mismatch" : "missing-layout-command",
            severity: "warning",
            message: component + " needs " + key + ' with family "command"' + target + ".",
            details: {path: key, component, command, room, pluginId: runtime?.pluginId || component}
        });
    }
}
