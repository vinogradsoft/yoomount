import {createRequire} from "node:module";
import {describe, expect, it} from "vitest";
import Ajv from "ajv";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";
import counter from "../../examples/custom-plugin/counter.manifest.js";
import route from "../../examples/lazy-plugin/route.manifest.js";
import panel from "../../examples/rooms/panel.manifest.js";

const require = createRequire(import.meta.url);
const {createSchemas} = require("../../scripts/build-schemas.js");
const schemas = createSchemas();
const schema = schemas["yoomount.schema.json"];
const validate = new Ajv().compile(schema);
const validatePlugin = new Ajv().compile(schemas["plugin.schema.json"]);
const layout = node => ({layout: {children: [node]}});

describe("schemas generated from the declarations", () => {
    it("offers every component that a standard factory can build", () => {
        const registered = [...new ComponentFactory().mapFactory.keys()].sort();
        const components = schema.definitions.ComponentNode.anyOf.map(node => node.properties.component.const);
        expect(components.sort()).toEqual(registered);
        for (const component of registered) expect(validate(layout({component, role: "center"}))).toBe(true);
    });

    it("handles tab content without a role and checks actual configurations and manifests", () => {
        expect(validate(layout({component: "TabbedPane", role: "center", state: {
            contexts: [{contextId: "draft", content: {component: "HtmlSurface", state: {documentHtml: "<p/>"}}}]
        }}))).toBe(true);
        for (const name of ["starter", "workbench"]) {
            const {layout, plugins, theme, automation} = require("../fixtures/" + name + ".json");
            expect(validate({layout, plugins, theme, automation})).toBe(true);
        }
        for (const manifest of [counter, route, panel]) expect(validatePlugin(manifest)).toBe(true);
    });

    it("catches misspellings, invalid values and subscription rules before boot", () => {
        for (const node of [
            {component: "Slider"},
            {component: "Tree", role: ""},
            {component: "Slidr", role: "center"},
            {component: "Slider", role: "top", state: {value: "5"}},
            {component: "Slider", role: "top", runtime: {instanceId: "zoom"}}
        ]) expect(validate(layout(node))).toBe(false);
        const accepts = descriptor => validatePlugin({
            identity: {id: "Observer"}, transport: {subscribe: {RECORDED: descriptor}}
        });
        expect(accepts({family: "fact", room: "weather", scope: "branch"})).toBe(true);
        expect(accepts({family: "command"})).toBe(false);
        expect(accepts({room: "weather.*"})).toBe(false);
        expect(accepts({scope: "branches"})).toBe(false);
        expect(validatePlugin({identity: {id: ""}})).toBe(false);
    });
});
