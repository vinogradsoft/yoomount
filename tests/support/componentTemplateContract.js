export function createComponentTemplateCases(components = {}) {
    return [{
        typeName: "Frame",
        create: () => new components.Frame(),
        roles: ["frame-root", "frame-top", "frame-left", "frame-center", "frame-right", "frame-bottom"]
    }, {
        typeName: "DockArea",
        create: () => new components.DockArea(),
        roles: ["dock-area-root", "dock-area-items"]
    }, {
        typeName: "MenuBar",
        create: () => new components.MenuBar(),
        roles: ["menu-bar-root"]
    }, {
        typeName: "MenuBarItem",
        create: () => new components.MenuBarItem(),
        roles: ["menu-bar-item-root", "menu-bar-item-title"]
    }, {
        typeName: "PopUpMenu",
        create: () => new components.PopUpMenu(),
        roles: ["popup-menu-root"]
    }, {
        typeName: "MenuItem",
        create: () => new components.MenuItem(),
        roles: ["menu-item-root", "menu-item-icon", "menu-item-title", "menu-item-info"]
    }, {
        typeName: "Palettes",
        create: () => new components.Palettes(),
        roles: [
            "panel-root",
            "panel-drag-handle",
            "panel-slots",
            "panel-resize-handle",
            "panel-expand-trigger",
            "panel-collapse-trigger",
            "panel-minimize-trigger"
        ]
    }, {
        typeName: "Instruments",
        create: () => new components.Instruments(),
        roles: ["panel-root", "panel-drag-handle", "panel-slots"]
    }, {
        typeName: "List",
        create: () => new components.List(),
        roles: ["list-root", "list-items"]
    }, {
        typeName: "ColorPicker",
        create: () => new components.ColorPicker(),
        roles: [
            "color-picker-root",
            "color-picker-input",
            "color-picker-alpha-input",
            "color-picker-alpha-value",
            "color-picker-preview",
            "color-picker-value"
        ]
    }, {
        typeName: "ProgressBar",
        create: () => new components.ProgressBar(),
        roles: ["progress-bar-root", "progress-bar-track", "progress-bar-value", "progress-bar-label"]
    }, {
        typeName: "Slider",
        create: () => new components.Slider(),
        roles: ["slider-root", "slider-input", "slider-value"]
    }, {
        typeName: "ModalDialog",
        create: () => new components.ModalDialog(),
        roles: [
            "modal-root",
            "modal-backdrop",
            "modal-surface",
            "modal-title",
            "modal-close-trigger",
            "modal-message",
            "modal-content",
            "modal-footer",
            "modal-actions"
        ]
    }, {
        typeName: "Tree",
        create: () => new components.Tree(),
        roles: ["tree-root", "tree-nodes"]
    }, {
        typeName: "Table",
        create: () => new components.Table(),
        roles: ["table-root", "table-viewport", "table-grid", "table-head", "table-body"]
    }, {
        typeName: "Slot",
        create: () => new components.Slot(),
        roles: ["slot-root", "slot-icon", "slot-head", "slot-title", "slot-content", "slot-resize-handle"]
    }, {
        typeName: "SplitPane",
        create: () => new components.SplitPane(),
        roles: ["split-pane-root", "split-pane-pane", "split-pane-divider"]
    }, {
        typeName: "Tool",
        create: () => new components.Tool(),
        roles: ["tool-root", "tool-icon"]
    }, {
        typeName: "TopBar",
        create: () => new components.TopBar(),
        roles: ["top-bar-root"]
    }, {
        typeName: "IconButton",
        create: () => new components.IconButton(),
        roles: ["icon-button-root"]
    }, {
        typeName: "TabbedPane",
        create: () => new components.TabbedPane(),
        roles: ["tabs-container", "workspace-container"]
    }, {
        typeName: "TabContainer",
        create: () => new components.TabContainer(),
        roles: ["tabs-list", "tabs-overflow-space", "tabs-header-controls"]
    }, {
        typeName: "Tab",
        create: () => new components.Tab(),
        roles: ["tab-root", "tab-icon", "tab-title", "tab-close-trigger"]
    }, {
        typeName: "HorizontalDndStrip",
        create: () => new components.HorizontalDndStrip(),
        roles: ["horizontal-dnd-strip-root", "horizontal-dnd-strip-items"]
    }, {
        typeName: "HorizontalDndItem",
        create: () => new components.HorizontalDndItem(),
        roles: ["horizontal-dnd-item-root", "horizontal-dnd-item-label"]
    }, {
        typeName: "ExternalPluginHost",
        create: () => new components.ExternalPluginHost(),
        roles: ["external-plugin-host", "external-plugin-content"]
    }, {
        typeName: "FileDropZone",
        create: () => new components.FileDropZone(),
        roles: [
            "file-drop-zone-root",
            "file-drop-zone-surface",
            "file-drop-zone-input",
            "file-drop-zone-body",
            "file-drop-zone-title",
            "file-drop-zone-trigger",
            "file-drop-zone-status",
            "file-drop-zone-files"
        ]
    }, {
        typeName: "HtmlSnippet",
        create: () => new components.HtmlSnippet(),
        roles: [
            "html-snippet-root",
            "html-snippet-icon",
            "html-snippet-label",
            "html-snippet-description",
            "html-snippet-code"
        ]
    }, {
        typeName: "HtmlSelectionInspector",
        create: () => new components.HtmlSelectionInspector(),
        roles: [
            "html-selection-inspector-root",
            "html-selection-inspector-empty",
            "html-selection-inspector-content",
            "html-selection-inspector-summary",
            "html-selection-inspector-patch",
            "html-selection-inspector-attribute-controls",
            "html-selection-inspector-apply",
            "html-selection-inspector-fields"
        ]
    }, {
        typeName: "HtmlSurface",
        create: () => new components.HtmlSurface(),
        roles: [
            "html-surface-root",
            "html-surface-frame",
            "html-surface-overlay",
            "html-surface-selection"
        ]
    }];
}
