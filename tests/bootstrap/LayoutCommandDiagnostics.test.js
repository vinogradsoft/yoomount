import {describe, expect, it} from "vitest";
import RuntimeConfig from "../../src/bootstrap/RuntimeConfig";
import {diagnoseRuntimeLayoutConfig} from "../../src/bootstrap/RuntimeLayoutConfig";

const contexts = [{contextId: "first", closable: false}, {contextId: "second", closable: false}];
const select = "TABBED_PANE_SELECT_TAB";
const move = "TABBED_PANE_MOVE_TAB";
const close = "TABBED_PANE_CLOSE_TAB";
const transport = accept => ({pluginId: "Book", room: "travel", transport: {accept}});
const book = (accept, state = {}) => ({
    component: "TabbedPane", role: "center", runtime: transport(accept), state: {contexts, ...state}
});
const layout = (...children) => ({layout: {children}});
const check = node => diagnoseRuntimeLayoutConfig(layout(node));

describe("layout command diagnostics", () => {
    it("points to the missing command in a nested pane and leaves the config untouched", () => {
        const config = layout({component: "Palettes", role: "left", state: {
            slots: [{children: [book([select])]}]
        }});
        const before = structuredClone(config);
        const report = new RuntimeConfig({jsonObject: config}).getLayoutDiagnostics();
        expect(report).toMatchObject({
            healthy: true,
            summary: {warnings: 1, errors: 0, runtimeNodes: 1},
            issues: [{severity: "warning", code: "missing-layout-command", details: {
                command: move, pluginId: "Book", room: "travel",
                path: "layout.children[0].state.slots[0].children[0].runtime.transport.accept." + move
            }}]
        });
        expect(report.issues[0].message).toContain(report.issues[0].details.path);
        expect(config).toEqual(before);
    });

    it("accounts for shorthand entries, room inheritance, locked panes and individual tabs", () => {
        const single = [{contextId: "one"}];
        expect(check(book([select, move])).issues).toEqual([]);
        expect(check(book({[select]: {}}, {contexts: single, closeMode: "locked"})).issues).toEqual([]);
        expect(check(book([select], {contexts: single})).issues[0].details.command).toBe(close);
        expect(check(book([], {contexts: single, disabledContextIds: ["one"]})).issues).toEqual([]);
        expect(check(book([], {contexts: [{contextId: "one", disabled: true}]})).issues).toEqual([]);
        expect(check(book([], {contexts: []})).issues).toEqual([]);
        expect(check({component: "TabbedPane", role: "center", state: {contexts}}).issues
            .map(issue => issue.details.command)).toEqual([select, move]);
    });

    it("distinguishes an absent command from an incorrect room or family", () => {
        const report = check(book({[move]: {room: "other"}, [select]: {family: "request"}}));
        expect(report.summary).toMatchObject({warnings: 2, errors: 0});
        expect(report.issues.map(issue => issue.code)).toEqual(Array(2).fill("layout-command-route-mismatch"));
        expect(report.issues[0].message).toContain('room "travel"');
    });

    it("checks tab content and reports real errors alongside warnings", () => {
        const content = {component: "Slider", runtime: {pluginId: "Level", transport: {accept: ["SLIDER_SET_VALUE"]}}};
        const tab = book([select], {contexts: [{...contexts[0], content}]});
        const report = check(tab);
        expect(report.issues[0].details.path).toBe(
            "layout.children[0].state.contexts[0].content.runtime.transport.accept.SLIDER_SET_VALUE"
        );
        const duplicate = diagnoseRuntimeLayoutConfig(layout(tab, book([select, move])));
        expect(duplicate.healthy).toBe(false);
        expect(duplicate.summary).toMatchObject({warnings: 1, errors: 1});
    });

    it.each([
        ["Slider", {}, ["SLIDER_SET_VALUE"]],
        ["Slider", {disabled: true}, []],
        ["ColorPicker", {}, ["COLOR_PICKER_SET_VALUE", "COLOR_PICKER_SET_STATE"]],
        ["SplitPane", {panes: [{id: "a"}, {id: "b"}]}, ["SPLIT_PANE_RESIZE"]],
        ["List", {items: [{id: "a"}]}, ["LIST_SELECT_ITEM"]],
        ["Tree", {nodes: [{id: "a", children: [{id: "b"}]}]}, ["TREE_SELECT_NODE", "TREE_TOGGLE_NODE"]],
        ["Table", {rows: [{id: "a"}], columns: [{id: "b"}]}, ["TABLE_SELECT_CELL"]],
        ["ProgressBar", {}, []],
        ["Custom", {}, []]
    ])("respects default adapters and explicit transports for %s", (component, state, names) => {
        const node = {component, role: "center", state};
        expect(check(node).issues).toEqual([]);
        const warnings = check({...node, runtime: transport({})}).issues;
        expect(warnings.map(item => item.details.command)).toEqual(names);
        const accepted = Object.fromEntries(names.map(name => [name, {family: "command"}]));
        expect(check({...node, runtime: transport(accepted)}).issues).toEqual([]);
    });
});
