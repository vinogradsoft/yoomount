import DnDProgram from "./DnDProgram";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";
import {
    createPrimarySecondaryFeedback,
    createTargetWithOutlineFeedback
} from "./DnDFeedbackPresets";
import LinearPlacementResolver from "./LinearPlacementResolver";
import {
    createLinearReorderPreview,
    createTemplatePlaceholderCompositePreview
} from "./DnDPreviewPresets";
import {
    createFixedPlacementZone,
    createPayloadTypeZone,
    createResolvedPlacementZone
} from "./DnDZonePresets";
import TabUI from "../components/ui/TabUI";
import tabTemplate from "../components/html/tab-container.html";

function normalizeLabel(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function escapeHtml(value) {
    if (typeof value !== "string" || value.length < 1) {
        return "";
    }

    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\"", "&quot;")
        .replaceAll("'", "&#39;");
}

function resolveTabDnDBehavior(component = null) {
    let tabContainer = component != null && typeof component.getTabContainer === "function"
        ? component.getTabContainer()
        : null;
    return tabContainer != null && typeof tabContainer.getTabDnDBehavior === "function"
        ? tabContainer.getTabDnDBehavior()
        : null;
}

function resolveSelector(component = null, methodName = "", fallback = null) {
    if (component != null && typeof component[methodName] === "function") {
        let selector = component[methodName]();
        if (typeof selector === "string" && selector.length > 0) {
            return selector;
        }
    }

    return fallback;
}

export default class TabbedPaneDnDProgram extends DnDProgram {

    constructor() {
        super();
        this.stripPlacementResolver = new LinearPlacementResolver({
            axis: "horizontal",
            threshold: 0.5,
            forwardThreshold: 0.32,
            backwardThreshold: 0.32
        });
    }

    getScopeId(component) {
        let componentId = component != null && typeof component.getId === "function"
            ? component.getId()
            : null;
        if (typeof componentId === "string" && componentId.length > 0) {
            return "tabbed-pane:" + componentId;
        }
        return "tabbed-pane:group";
    }

    getWorkspaceSurfaceId(component) {
        return this.getScopeId(component) + ":workspace";
    }

    getTabEndSurfaceId(component) {
        return this.getScopeId(component) + ":tab-end";
    }

    getTabStripSurfaceId(component) {
        return this.getScopeId(component) + ":tab-strip";
    }

    getTabStripSelector(component) {
        return resolveSelector(component, "getSelectorOfTabSpace", '[data-ym-role="tabs-list"]');
    }

    getWorkspaceSelector(component) {
        return resolveSelector(component, "getSelectorOfEditorSpace", '[data-ym-role="editor"]');
    }

    getTabEndSelector(component) {
        return resolveSelector(component, "getSelectorOfTabEndDropSpace", '[data-ym-role="tabs-end-drop"]');
    }

    getReorderPreviewSelector() {
        return '[data-ym-dnd-preview="true"].cmln-dnd-tab-reorder-preview';
    }

    createWorkspaceOpenPreviewLabel(data = {}) {
        return normalizeLabel(data.label)
            || normalizeLabel(data.pluginId)
            || "New context";
    }

    createWorkspaceTabFallbackHtml(label) {
        let text = escapeHtml(label);
        return [
            '<div class="cmln-tab cmln-dnd-workspace-open-tab">',
            '    <div class="cmln-tab-content">',
            '        <div class="cmln-tab-icon">+</div>',
            '        <div class="cmln-tab-text">' + text + '</div>',
            '    </div>',
            '</div>'
        ].join("");
    }

    createWorkspaceOpenPreview(label, component = null) {
        let previewComponent = component != null && typeof component === "object"
            ? component
            : null;
        let tabUi = TabUI.createUi(previewComponent);
        return createTemplatePlaceholderCompositePreview({
            templateTargetId: this.getTabStripSurfaceId(component),
            component: previewComponent,
            ui: tabUi,
            template: tabTemplate,
            templateVariant: "root",
            templateFallbackHtml: this.createWorkspaceTabFallbackHtml(label),
            templateInsert: "append-to-target",
            templateScrollIntoView: "end",
            templateClassName: "cmln-dnd-inline-preview cmln-dnd-tab-preview cmln-dnd-workspace-tab-preview",
            templateDecorate: (element) => {
                let title = element.querySelector('[data-ym-role="tab-title"]');
                if (title instanceof Element) {
                    title.textContent = label;
                }

                let icon = element.querySelector('[data-ym-role="tab-icon"]');
                if (icon instanceof Element) {
                    icon.textContent = "+";
                }

                let closeTrigger = element.querySelector('[data-ym-role="tab-close-trigger"]');
                if (closeTrigger instanceof Element) {
                    closeTrigger.style.display = "none";
                }
            },
            placeholderTargetId: this.getWorkspaceSurfaceId(component),
            placeholderInsert: "append-to-target",
            placeholderClassName: "cmln-dnd-workspace-drop-preview",
            placeholderHtml: this.createWorkspacePlaceholderHtml(label)
        });
    }

    createWorkspacePlaceholderHtml(label) {
        let text = escapeHtml(label);
        return [
            '<div class="cmln-dnd-workspace-placeholder-card">',
            '    <div class="cmln-dnd-workspace-placeholder-eyebrow">Open in workspace</div>',
            '    <div class="cmln-dnd-workspace-placeholder-title">' + text + '</div>',
            '    <div class="cmln-dnd-workspace-placeholder-note">Drop to create a new tab and mount its content here.</div>',
            '</div>'
        ].join("");
    }

    createWorkspaceOpenDecisionMeta(component, data = {}) {
        let label = this.createWorkspaceOpenPreviewLabel(data);
        return {
            feedback: createPrimarySecondaryFeedback({
                bodyTarget: this.getWorkspaceSurfaceId(component),
                primaryTargetId: this.getWorkspaceSurfaceId(component),
                primaryState: "accept",
                primaryOver: true,
                primaryVariant: "workspace-open",
                secondaryTargetId: this.getTabEndSurfaceId(component),
                secondaryState: "accept",
                secondaryOver: false,
                secondaryVariant: "tab-end-target"
            }),
            preview: this.createWorkspaceOpenPreview(label, component)
        };
    }

    acceptResolvedTabPlacement(component, session, placement = null) {
        let behavior = resolveTabDnDBehavior(component);
        if (behavior != null && placement != null && typeof behavior.acceptResolvedDrop === "function") {
            return behavior.acceptResolvedDrop(session, placement);
        }

        return {
            accepted: false,
            reason: "unsupported-type"
        };
    }

    dropResolvedTabPlacement(component, session, placement = null) {
        let behavior = resolveTabDnDBehavior(component);
        if (behavior != null && placement != null && typeof behavior.dropResolved === "function") {
            let result = behavior.dropResolved(session, placement);
            if (session != null && typeof session.id === "string") {
                this.stripPlacementResolver.clear(session);
            }
            return {
                accepted: result != null && result.moved === true,
                moved: result != null ? result.moved === true : false,
                result: result
            };
        }

        return {
            accepted: false,
            reason: "unsupported-type"
        };
    }

    createTabReorderDecisionMeta(component, {targetId = null, position = "before"} = {}) {
        if (typeof targetId !== "string" || targetId.length < 1) {
            return null;
        }

        let isEnd = position === "end";

        let preview = createLinearReorderPreview({
            position: position,
            targetId: targetId,
            containerTargetId: this.getTabStripSurfaceId(component),
            className: "cmln-dnd-inline-preview cmln-dnd-tab-preview cmln-dnd-tab-reorder-preview",
            anchorClosestRole: "tab-root",
            hideSourceInFlow: true
        });

        return {
            feedback: createTargetWithOutlineFeedback({
                bodyTarget: targetId,
                targetId: null,
                targetSelector: this.getReorderPreviewSelector(),
                targetState: "accept",
                targetOver: true,
                targetVariant: isEnd ? "tab-end-target" : "tab-reorder-target",
                outlineTargetId: this.getWorkspaceSurfaceId(component),
                outlineState: "accept",
                outlineOver: false,
                outlineVariant: "workspace-outline"
            }),
            preview: preview
        };
    }

    resolveStripDropPlacement(component, session, data = null) {
        let tabContainer = component != null && typeof component.getTabContainer === "function"
            ? component.getTabContainer()
            : null;
        if (tabContainer == null || typeof tabContainer.getTabs !== "function") {
            return null;
        }

        let payload = session != null ? session.payload : null;
        let sourceContextId = payload != null && payload.data != null
            ? normalizeLabel(payload.data.contextId)
            : null;

        let tabs = tabContainer.getTabs();
        let candidates = Array.isArray(tabs)
            ? tabs.filter((tab) => {
                let tabId = tab != null && typeof tab.getId === "function" ? tab.getId() : null;
                return typeof tabId === "string" && tabId.length > 0 && tabId !== sourceContextId;
            })
            : [];

        if (candidates.length < 1) {
            return null;
        }

        return this.stripPlacementResolver.resolve(session, {
            data: data,
            candidates: candidates.map((tab) => {
                let tabId = tab.getId();
                return {
                    id: tabId,
                    element: typeof document !== "undefined"
                        ? document.getElementById(tabId)
                        : null
                };
            }),
            createBeforePlacement: (candidate) => ({
                position: "before",
                targetId: "tab-target:" + candidate.id,
                targetContextId: candidate.id
            }),
            createEndPlacement: () => ({
                position: "end",
                targetId: this.getTabEndSurfaceId(component),
                targetContextId: null
            })
        });
    }

    getZones(component) {
        let scopeId = this.getScopeId(component);
        return [
            createPayloadTypeZone({
                id: this.getWorkspaceSurfaceId(component),
                role: "workspace",
                groupId: scopeId,
                selector: ({component: owner}) => this.getWorkspaceSelector(owner),
                feedbackLabel: "Workspace",
                payloadType: DND_CONTENT_TYPES.PLUGIN_SLOT,
                acceptPayload: ({component: owner, payloadData}) => ({
                    accepted: true,
                    effect: DND_EFFECTS.COPY,
                    meta: this.createWorkspaceOpenDecisionMeta(owner, payloadData)
                }),
                dropPayload: ({component: owner, payloadData}) => {
                    let label = normalizeLabel(payloadData.label) || normalizeLabel(payloadData.pluginId) || "Tab";
                    let opened = typeof owner.openContext === "function"
                        ? owner.openContext({
                            title: label,
                            contextData: {
                                sourceType: DND_CONTENT_TYPES.PLUGIN_SLOT,
                                pluginId: normalizeLabel(payloadData.pluginId)
                            },
                            select: true
                        })
                        : null;

                    return {
                        accepted: opened != null && opened.contextId != null,
                        opened: opened
                    };
                }
            }),
            createResolvedPlacementZone({
                id: this.getTabStripSurfaceId(component),
                role: "tab-strip",
                groupId: scopeId,
                selector: ({component: owner}) => this.getTabStripSelector(owner),
                feedbackLabel: "Tabs",
                payloadType: DND_CONTENT_TYPES.TAB_CONTEXT,
                resolvePlacement: ({component: owner, session, data}) => this.resolveStripDropPlacement(owner, session, data),
                acceptResolved: ({component: owner, session, placement}) => this.acceptResolvedTabPlacement(owner, session, placement),
                dropResolved: ({component: owner, session, placement}) => this.dropResolvedTabPlacement(owner, session, placement)
            }),
            createFixedPlacementZone({
                id: this.getTabEndSurfaceId(component),
                role: "tab-end",
                groupId: scopeId,
                selector: ({component: owner}) => this.getTabEndSelector(owner),
                feedbackLabel: "Append tab",
                payloadType: DND_CONTENT_TYPES.TAB_CONTEXT,
                placement: ({component: owner}) => ({
                    position: "end",
                    targetId: this.getTabEndSurfaceId(owner),
                    targetContextId: null
                }),
                acceptResolved: ({component: owner, session, placement}) => this.acceptResolvedTabPlacement(owner, session, placement),
                dropResolved: ({component: owner, session, placement}) => this.dropResolvedTabPlacement(owner, session, placement)
            })
        ];
    }

}
