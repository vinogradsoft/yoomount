import frameContainer from "./html/frame-container.html";
import colorPickerContainer from "./html/color-picker-container.html";
import dockAreaContainer from "./html/dock-area-container.html";
import externalPluginHostContainer from "./html/external-plugin-host-container.html";
import fileDropZoneContainer from "./html/file-drop-zone-container.html";
import htmlSnippetContainer from "./html/html-snippet-container.html";
import htmlSelectionInspectorContainer from "./html/html-selection-inspector-container.html";
import htmlSurfaceContainer from "./html/html-surface-container.html";
import horizontalDndItemContainer from "./html/horizontal-dnd-item-container.html";
import horizontalDndStripContainer from "./html/horizontal-dnd-strip-container.html";
import iconButtonContainer from "./html/icon-button-container.html";
import instrumentsContainer from "./html/instruments-container.html";
import listContainer from "./html/list-container.html";
import modalDialogContainer from "./html/modal-dialog-container.html";
import menuBarContainer from "./html/menu-bar-container.html";
import menuBarItemContainer from "./html/menu-bar-item-container.html";
import menuItemContainer from "./html/menu-item-container.html";
import panelContainer from "./html/panel-container.html";
import progressBarContainer from "./html/progress-bar-container.html";
import popupMenuContainer from "./html/popup-menu-container.html";
import slotContainer from "./html/slot-container.html";
import sliderContainer from "./html/slider-container.html";
import splitPaneContainer from "./html/split-pane-container.html";
import tabContainerContainer from "./html/tab-container-container.html";
import tabContainer from "./html/tab-container.html";
import tabbedPaneContainer from "./html/tabbed-pane-container.html";
import tableContainer from "./html/table-container.html";
import toolContainer from "./html/tool-container.html";
import topBarContainer from "./html/top-bar-container.html";
import treeContainer from "./html/tree-container.html";

export const STUDIO_THEME_STYLE_HREF = "/src/themes/studio/style.css";

export const STUDIO_THEME_TEMPLATE_DESCRIPTORS = Object.freeze({
    Frame: {
        html: frameContainer,
        roles: {
            top:    '[data-ym-role="frame-top"]',
            left:   '[data-ym-role="frame-left"]',
            center: '[data-ym-role="frame-center"]',
            right:  '[data-ym-role="frame-right"]',
            bottom: '[data-ym-role="frame-bottom"]'
        },
        defaultRole: "center",
        requiredRoles: ["frame-root", "frame-top", "frame-left", "frame-center", "frame-right", "frame-bottom"]
    },
    TopBar: {
        html: topBarContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["top-bar-root"]
    },
    DockArea: {
        html: dockAreaContainer,
        roles: {
            items: '[data-ym-role="dock-area-items"]'
        },
        defaultRole: "items",
        requiredRoles: ["dock-area-root", "dock-area-items"]
    },
    MenuBar: {
        html: menuBarContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["menu-bar-root"]
    },
    MenuBarItem: {
        html: menuBarItemContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["menu-bar-item-root", "menu-bar-item-title"]
    },
    PopUpMenu: {
        html: popupMenuContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["popup-menu-root"]
    },
    MenuItem: {
        html: menuItemContainer,
        roles: {
            icon:  '[data-ym-role="menu-item-icon"]',
            label: '[data-ym-role="menu-item-title"]',
            info:  '[data-ym-role="menu-item-info"]'
        },
        defaultRole: null,
        requiredRoles: ["menu-item-root", "menu-item-icon", "menu-item-title", "menu-item-info"]
    },
    Palettes: {
        html: panelContainer,
        roles: {
            default: '[data-ym-role="panel-slots"]'
        },
        defaultRole: "default",
        requiredRoles: [
            "panel-root",
            "panel-drag-handle",
            "panel-slots",
            "panel-resize-handle",
            "panel-expand-trigger",
            "panel-collapse-trigger",
            "panel-minimize-trigger"
        ]
    },
    Instruments: {
        html: instrumentsContainer,
        roles: {
            default: '[data-ym-role="panel-slots"]'
        },
        defaultRole: "default",
        requiredRoles: ["panel-root", "panel-drag-handle", "panel-slots"]
    },
    List: {
        html: listContainer,
        roles: {
            trigger: '[data-ym-role="list-trigger"]',
            items: '[data-ym-role="list-items"]'
        },
        defaultRole: "items",
        requiredRoles: ["list-root", "list-items"]
    },
    ColorPicker: {
        html: colorPickerContainer,
        roles: {
            label: '[data-ym-role="color-picker-label"]',
            input: '[data-ym-role="color-picker-input"]',
            alphaInput: '[data-ym-role="color-picker-alpha-input"]',
            alphaValue: '[data-ym-role="color-picker-alpha-value"]',
            preview: '[data-ym-role="color-picker-preview"]',
            value: '[data-ym-role="color-picker-value"]'
        },
        defaultRole: "input",
        requiredRoles: [
            "color-picker-root",
            "color-picker-input",
            "color-picker-alpha-input",
            "color-picker-alpha-value",
            "color-picker-preview",
            "color-picker-value"
        ]
    },
    ProgressBar: {
        html: progressBarContainer,
        roles: {
            track: '[data-ym-role="progress-bar-track"]',
            value: '[data-ym-role="progress-bar-value"]',
            label: '[data-ym-role="progress-bar-label"]'
        },
        defaultRole: "track",
        requiredRoles: ["progress-bar-root", "progress-bar-track", "progress-bar-value", "progress-bar-label"]
    },
    Slider: {
        html: sliderContainer,
        roles: {
            label: '[data-ym-role="slider-label"]',
            input: '[data-ym-role="slider-input"]',
            value: '[data-ym-role="slider-value"]'
        },
        defaultRole: "input",
        requiredRoles: ["slider-root", "slider-input", "slider-value"]
    },
    ModalDialog: {
        html: modalDialogContainer,
        roles: {
            backdrop: '[data-ym-role="modal-backdrop"]',
            surface: '[data-ym-role="modal-surface"]',
            title: '[data-ym-role="modal-title"]',
            close: '[data-ym-role="modal-close-trigger"]',
            message: '[data-ym-role="modal-message"]',
            content: '[data-ym-role="modal-content"]',
            footer: '[data-ym-role="modal-footer"]',
            actions: '[data-ym-role="modal-actions"]'
        },
        defaultRole: "content",
        requiredRoles: [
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
    },
    Tree: {
        html: treeContainer,
        roles: {
            nodes: '[data-ym-role="tree-nodes"]'
        },
        defaultRole: "nodes",
        requiredRoles: ["tree-root", "tree-nodes"]
    },
    Table: {
        html: tableContainer,
        roles: {
            grid: '[data-ym-role="table-grid"]',
            colgroup: '[data-ym-role="table-colgroup"]',
            head: '[data-ym-role="table-head"]',
            body: '[data-ym-role="table-body"]'
        },
        defaultRole: "body",
        requiredRoles: ["table-root", "table-viewport", "table-grid", "table-head", "table-body"]
    },
    Slot: {
        html: slotContainer,
        roles: {
            head:    '[data-ym-role="slot-head"]',
            control: '[data-ym-role="slot-content"]'
        },
        defaultRole: "control",
        requiredRoles: ["slot-root", "slot-icon", "slot-head", "slot-title", "slot-content", "slot-resize-handle"]
    },
    SplitPane: {
        html: splitPaneContainer,
        roles: {},
        defaultRole: "pane:start",
        requiredRoles: ["split-pane-root"]
    },
    Tool: {
        html: toolContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["tool-root", "tool-icon"]
    },
    IconButton: {
        html: iconButtonContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["icon-button-root"]
    },
    BasicButton: {
        html: iconButtonContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["icon-button-root"]
    },
    TabbedPane: {
        html: tabbedPaneContainer,
        roles: {
            tabContainer: '[data-ym-role="tabs-container"]',
            editor:       '[data-ym-role="workspace-container"]'
        },
        defaultRole: "editor",
        requiredRoles: ["tabs-container", "workspace-container"]
    },
    TabContainer: {
        html: tabContainerContainer,
        roles: {
            tabs:              '[data-ym-role="tabs-list"]',
            tabHeaderControls: '[data-ym-role="tabs-header-controls"]'
        },
        defaultRole: "tabs",
        requiredRoles: ["tabs-list", "tabs-overflow-space", "tabs-header-controls"]
    },
    Tab: {
        html: tabContainer,
        roles: {},
        defaultRole: null,
        requiredRoles: ["tab-root", "tab-icon", "tab-title", "tab-close-trigger"]
    },
    HorizontalDndStrip: {
        html: horizontalDndStripContainer,
        roles: {
            items: '[data-ym-role="horizontal-dnd-strip-items"]'
        },
        defaultRole: "items",
        requiredRoles: ["horizontal-dnd-strip-root", "horizontal-dnd-strip-items"]
    },
    HorizontalDndItem: {
        html: horizontalDndItemContainer,
        roles: {
            label: '[data-ym-role="horizontal-dnd-item-label"]'
        },
        defaultRole: null,
        requiredRoles: ["horizontal-dnd-item-root", "horizontal-dnd-item-label"]
    },
    ExternalPluginHost: {
        html: externalPluginHostContainer,
        roles: {
            content: '[data-ym-role="external-plugin-content"]'
        },
        defaultRole: "content",
        requiredRoles: ["external-plugin-host", "external-plugin-content"]
    },
    FileDropZone: {
        html: fileDropZoneContainer,
        roles: {
            surface: '[data-ym-role="file-drop-zone-surface"]',
            input: '[data-ym-role="file-drop-zone-input"]',
            body: '[data-ym-role="file-drop-zone-body"]',
            title: '[data-ym-role="file-drop-zone-title"]',
            trigger: '[data-ym-role="file-drop-zone-trigger"]',
            status: '[data-ym-role="file-drop-zone-status"]',
            files: '[data-ym-role="file-drop-zone-files"]'
        },
        defaultRole: "surface",
        requiredRoles: [
            "file-drop-zone-root",
            "file-drop-zone-surface",
            "file-drop-zone-input",
            "file-drop-zone-body",
            "file-drop-zone-title",
            "file-drop-zone-trigger",
            "file-drop-zone-status",
            "file-drop-zone-files"
        ]
    },
    HtmlSnippet: {
        html: htmlSnippetContainer,
        roles: {
            label: '[data-ym-role="html-snippet-label"]',
            description: '[data-ym-role="html-snippet-description"]',
            code: '[data-ym-role="html-snippet-code"]'
        },
        defaultRole: null,
        requiredRoles: [
            "html-snippet-root",
            "html-snippet-icon",
            "html-snippet-label",
            "html-snippet-description",
            "html-snippet-code"
        ]
    },
    HtmlSelectionInspector: {
        html: htmlSelectionInspectorContainer,
        roles: {
            empty: '[data-ym-role="html-selection-inspector-empty"]',
            content: '[data-ym-role="html-selection-inspector-content"]',
            summary: '[data-ym-role="html-selection-inspector-summary"]',
            patch: '[data-ym-role="html-selection-inspector-patch"]',
            attributeControls: '[data-ym-role="html-selection-inspector-attribute-controls"]',
            apply: '[data-ym-role="html-selection-inspector-apply"]',
            fields: '[data-ym-role="html-selection-inspector-fields"]'
        },
        defaultRole: "content",
        requiredRoles: [
            "html-selection-inspector-root",
            "html-selection-inspector-empty",
            "html-selection-inspector-content",
            "html-selection-inspector-summary",
            "html-selection-inspector-patch",
            "html-selection-inspector-attribute-controls",
            "html-selection-inspector-apply",
            "html-selection-inspector-fields"
        ]
    },
    HtmlSurface: {
        html: htmlSurfaceContainer,
        roles: {
            frame: '[data-ym-role="html-surface-frame"]',
            overlay: '[data-ym-role="html-surface-overlay"]',
            selection: '[data-ym-role="html-surface-selection"]'
        },
        defaultRole: null,
        requiredRoles: [
            "html-surface-root",
            "html-surface-frame",
            "html-surface-overlay",
            "html-surface-selection"
        ]
    }
});
