import {app, bootstrap, bus, components, type ComponentNode, type PluginManifest, type YoomountConfig} from "yoomount";
import "yoomount/yoomount.css";
import {attachDevTools} from "yoomount/devtools";
import "yoomount/devtools.css";

declare module "yoomount" {
    interface ComponentStates {
        ZoomControl: {step?: number};
    }
}

class ZoomControl extends components.Slider {}
const factory = new bootstrap.ComponentFactory({ZoomControl});
const application = app.createYoomountApp({bootstrap: new bootstrap.PlatformBootstrap({componentFactory: factory})});
const settings = {
    layout: {children: [
        {component: "ZoomControl", role: "top", state: {step: 5}},
        {
            component: "TabbedPane", role: "center",
            runtime: {pluginId: "Pages", transport: {accept: ["TABBED_PANE_SELECT_TAB", "TABBED_PANE_CLOSE_TAB"]}},
            state: {contexts: [
                {contextId: "home", content: {component: "HtmlSurface", state: {documentHtml: "<p>Home</p>"}}}
            ]}
        }
    ]}
} satisfies YoomountConfig;
const editor = await application.start(settings);
const warnings: number = editor.config.getLayoutDiagnostics().summary.warnings;
const tools = await attachDevTools(editor, "#tools", {limit: 100, section: "Rooms", allowReplay: ["READ"]});
tools.show("Messages");
// @ts-expect-error Unrecognized inspector panel.
tools.show("Inbox");
tools.destroy();
const saved: YoomountConfig = editor.frame.toConfig();
const first = editor.frame.getChildComponents()[0];
const canEdit: boolean = first.canRequestRuntimeCommand("SLIDER_SET_VALUE");
if (first instanceof components.Slider) first.setValue(42);
const command = bus.createJobMessage("READ", {family: "command", meta: {target: {instanceId: "port"}}});
editor.bus.getSender().sendMessage(command);
const manifest: PluginManifest = {
    identity: {id: "Observer"},
    transport: {subscribe: {RECORDED: {family: "fact", room: "weather", scope: "branch"}}}
};

// @ts-expect-error A layout child must specify its insertion point.
const missing: ComponentNode = {component: "Slider"};
// @ts-expect-error The value of a slider must be numeric.
const wrong: ComponentNode = {component: "Slider", role: "center", state: {value: "12"}};
// @ts-expect-error The factory extension also has a typed state.
const custom: ComponentNode = {component: "ZoomControl", role: "top", state: {step: false}};
// @ts-expect-error Mistyped built-in component.
const unknown: ComponentNode = {component: "TabedPane", role: "center"};
// @ts-expect-error Use subscribe for facts.
const wrongRoute: PluginManifest = {identity: {id: "A"}, transport: {accept: {ITEM: {family: "fact"}}}};
