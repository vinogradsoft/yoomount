import DnDBehavior from "./DnDBehavior";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function normalizeSpec(spec) {
    if (spec == null) {
        return null;
    }

    if (typeof spec === "function") {
        return spec;
    }

    if (typeof spec === "object") {
        return cloneValue(spec);
    }

    return null;
}

function resolveConfiguredSpec(spec, context = {}) {
    if (typeof spec === "function") {
        let resolved = spec(context);
        if (resolved == null || typeof resolved !== "object") {
            return null;
        }
        return cloneValue(resolved);
    }

    if (spec != null && typeof spec === "object") {
        return cloneValue(spec);
    }

    return null;
}

function resolveTabLabel(tab) {
    if (tab != null && typeof tab.getLabel === "function") {
        let label = tab.getLabel();
        if (typeof label === "string" && label.length > 0) {
            return label;
        }
    }
    return null;
}

function resolveGroupId(tabContainer) {
    if (tabContainer == null || typeof tabContainer.getParent !== "function") {
        return "tabbed-pane-group";
    }

    let parent = tabContainer.getParent();
    let parentId = parent != null && typeof parent.getId === "function" ? parent.getId() : null;
    if (typeof parentId === "string" && parentId.length > 0) {
        return "tabbed-pane:" + parentId;
    }

    let ownId = typeof tabContainer.getId === "function" ? tabContainer.getId() : null;
    if (typeof ownId === "string" && ownId.length > 0) {
        return "tab-container:" + ownId;
    }

    return "tabbed-pane-group";
}

function resolveSessionContextId(session = null) {
    let payload = session != null ? session.payload : null;
    let data = payload != null ? payload.data : null;
    return data != null && typeof data.contextId === "string" && data.contextId.length > 0
        ? data.contextId
        : null;
}

function resolveTabbedPaneDnDProgram(tabContainer = null) {
    let parent = tabContainer != null && typeof tabContainer.getParent === "function"
        ? tabContainer.getParent()
        : null;
    let coordinator = parent != null && typeof parent.getDnDCoordinator === "function"
        ? parent.getDnDCoordinator()
        : null;

    if (coordinator == null || typeof coordinator.createTabReorderDecisionMeta !== "function") {
        return null;
    }

    return {
        component: parent,
        program: coordinator
    };
}

function resolveLivePlacement(tabContainer, session = null, data = null, fallback = null) {
    let resolved = resolveTabbedPaneDnDProgram(tabContainer);
    if (resolved == null || typeof resolved.program.resolveStripDropPlacement !== "function") {
        return fallback;
    }

    let placement = resolved.program.resolveStripDropPlacement(resolved.component, session, data);
    if (placement == null || typeof placement !== "object") {
        return fallback;
    }

    return placement;
}

class TabEntryDnDBehavior extends DnDBehavior {

    constructor(owner, tabId) {
        super();
        this.owner = owner;
        this.tabId = tabId;
    }

    createSourceSpec(component) {
        return this.owner.createSourceSpec(this.tabId, component);
    }

    createTargetSpec(component) {
        return this.owner.createTargetSpec(this.tabId, component);
    }

}

export default class TabContainerDnDBehavior {

    constructor(tabContainer) {
        this.tabContainer = tabContainer;
        this.tabSourceSpecs = new Map();
        this.tabTargetSpecs = new Map();
    }

    createTabBehavior(tabId) {
        return new TabEntryDnDBehavior(this, tabId);
    }

    setTabSourceSpec(tabId, spec) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        let normalized = normalizeSpec(spec);
        if (normalized == null) {
            this.tabSourceSpecs.delete(tabId);
            return true;
        }

        this.tabSourceSpecs.set(tabId, normalized);
        return true;
    }

    getTabSourceSpec(tabId) {
        return this.tabSourceSpecs.get(tabId) || null;
    }

    setTabTargetSpec(tabId, spec) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        let normalized = normalizeSpec(spec);
        if (normalized == null) {
            this.tabTargetSpecs.delete(tabId);
            return true;
        }

        this.tabTargetSpecs.set(tabId, normalized);
        return true;
    }

    getTabTargetSpec(tabId) {
        return this.tabTargetSpecs.get(tabId) || null;
    }

    clearTab(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        this.tabSourceSpecs.delete(tabId);
        this.tabTargetSpecs.delete(tabId);
        return true;
    }

    getLastTabId() {
        if (this.tabContainer == null || typeof this.tabContainer.getTabs !== "function") {
            return null;
        }

        let tabs = this.tabContainer.getTabs();
        if (!Array.isArray(tabs) || tabs.length < 1) {
            return null;
        }

        let lastTab = tabs[tabs.length - 1];
        return lastTab != null && typeof lastTab.getId === "function"
            ? lastTab.getId()
            : null;
    }

    createTabReorderDecisionMeta(targetId, {position = "before"} = {}) {
        let resolved = resolveTabbedPaneDnDProgram(this.tabContainer);
        if (resolved == null) {
            return null;
        }

        return resolved.program.createTabReorderDecisionMeta(resolved.component, {
            targetId: targetId,
            position: position
        });
    }

    acceptResolvedDrop(session, {targetContextId = null, position = "before", targetId = null} = {}) {
        if (position === "end") {
            return this.acceptContainerDrop(session, {
                position: "end",
                targetId: targetId
            });
        }

        let payload = session != null ? session.payload : null;
        let data = payload != null ? payload.data : null;
        if (payload == null || payload.type !== DND_CONTENT_TYPES.TAB_CONTEXT) {
            return {
                accepted: false,
                reason: "unsupported-type"
            };
        }
        if (data == null || data.contextId === targetContextId) {
            return {
                accepted: false,
                reason: "same-source"
            };
        }

        if (this.tabContainer == null || typeof this.tabContainer.moveTabById !== "function") {
            return {
                accepted: false,
                reason: "target-unavailable"
            };
        }

        return {
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: this.createTabReorderDecisionMeta(
                typeof targetId === "string" && targetId.length > 0
                    ? targetId
                    : "tab-target:" + targetContextId,
                {
                    position: "before"
                }
            )
        };
    }

    dropResolved(session, {targetContextId = null, position = "before"} = {}) {
        if (position === "end") {
            return this.dropContainer(session, {position: "end"});
        }

        let sourceContextId = resolveSessionContextId(session);
        let moved = false;
        if (typeof sourceContextId === "string"
            && sourceContextId.length > 0
            && typeof targetContextId === "string"
            && targetContextId.length > 0
            && this.tabContainer != null) {
            moved = this.tabContainer.moveTabById(sourceContextId, targetContextId, "before");
        }

        if (moved && this.tabContainer != null && typeof this.tabContainer.selectTabById === "function") {
            this.tabContainer.selectTabById(sourceContextId);
        }

        return {
            moved: moved,
            sourceContextId: sourceContextId,
            targetContextId: targetContextId,
            position: position
        };
    }

    acceptContainerDrop(session, {position = "end", targetId = null} = {}) {
        let payload = session != null ? session.payload : null;
        if (payload == null || payload.type !== DND_CONTENT_TYPES.TAB_CONTEXT) {
            return {
                accepted: false,
                reason: "unsupported-type"
            };
        }

        let sourceContextId = resolveSessionContextId(session);
        if (sourceContextId == null) {
            return {
                accepted: false,
                reason: "invalid-payload"
            };
        }

        let lastTabId = this.getLastTabId();
        if (lastTabId == null || this.tabContainer == null || typeof this.tabContainer.moveTabById !== "function") {
            return {
                accepted: false,
                reason: "target-unavailable"
            };
        }

        if (position === "end" && sourceContextId === lastTabId) {
            return {
                accepted: false,
                reason: "same-source"
            };
        }

        return {
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: this.createTabReorderDecisionMeta(targetId, {position: position})
        };
    }

    dropContainer(session, {position = "end"} = {}) {
        let sourceContextId = resolveSessionContextId(session);
        let lastTabId = this.getLastTabId();
        let moved = false;

        if (sourceContextId != null
            && lastTabId != null
            && this.tabContainer != null
            && typeof this.tabContainer.moveTabById === "function") {
            let movePosition = position === "end" ? "after" : "before";
            moved = this.tabContainer.moveTabById(sourceContextId, lastTabId, movePosition);
        }

        if (moved && this.tabContainer != null && typeof this.tabContainer.selectTabById === "function") {
            this.tabContainer.selectTabById(sourceContextId);
        }

        return {
            moved: moved,
            sourceContextId: sourceContextId,
            targetContextId: lastTabId,
            position: position
        };
    }

    createSourceSpec(tabId, tab) {
        let configured = resolveConfiguredSpec(this.getTabSourceSpec(tabId), {
            tabId: tabId,
            tab: tab,
            sourceType: "tab"
        });

        if (configured != null) {
            let normalized = Object.assign({}, this.createDefaultSourceSpec(tabId, tab), configured);
            if (typeof normalized.id !== "string" || normalized.id.length < 1) {
                normalized.id = "tab:" + tabId;
            }
            if (typeof normalized.type !== "string" || normalized.type.length < 1) {
                normalized.type = DND_CONTENT_TYPES.TAB_CONTEXT;
            }
            if (!Array.isArray(normalized.allowedEffects) || normalized.allowedEffects.length < 1) {
                normalized.allowedEffects = [DND_EFFECTS.MOVE];
            }
            return normalized;
        }

        return this.createDefaultSourceSpec(tabId, tab);
    }

    createTargetSpec(tabId, tab) {
        let configured = resolveConfiguredSpec(this.getTabTargetSpec(tabId), {
            tabId: tabId,
            tab: tab,
            targetType: "tab"
        });

        if (configured != null) {
            let normalized = Object.assign({}, this.createDefaultTargetSpec(tabId, tab), configured);
            if (typeof normalized.id !== "string" || normalized.id.length < 1) {
                normalized.id = "tab-target:" + tabId;
            }
            if (typeof normalized.groupId !== "string" || normalized.groupId.length < 1) {
                normalized.groupId = resolveGroupId(this.tabContainer);
            }
            if (typeof normalized.role !== "string" || normalized.role.length < 1) {
                normalized.role = "tab-before";
            }
            return normalized;
        }

        return this.createDefaultTargetSpec(tabId, tab);
    }

    createDefaultSourceSpec(tabId, tab) {
        return {
            id: "tab:" + tabId,
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            allowedEffects: [DND_EFFECTS.MOVE],
            feedbackLabel() {
                let label = resolveTabLabel(tab);
                return label != null ? "Tab: " + label : "Tab";
            },
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: tabId,
                        label: resolveTabLabel(tab)
                    }
                };
            }
        };
    }

    createDefaultTargetSpec(tabId, tab) {
        let behavior = this;
        let tabContainer = this.tabContainer;

        return {
            id: "tab-target:" + tabId,
            role: "tab-before",
            groupId: resolveGroupId(tabContainer),
            feedbackLabel() {
                let label = resolveTabLabel(tab);
                return label != null ? "Insert before: " + label : "Insert before tab";
            },
            accept(input = {}) {
                let placement = resolveLivePlacement(tabContainer, input.session, input.data, {
                    targetContextId: tabId,
                    position: "before",
                    targetId: "tab-target:" + tabId
                });
                return behavior.acceptResolvedDrop(input.session, placement);
            },
            drop(input = {}) {
                let placement = resolveLivePlacement(tabContainer, input.session, input.data, {
                    targetContextId: tabId,
                    position: "before",
                    targetId: "tab-target:" + tabId
                });
                return behavior.dropResolved(input.session, placement);
            }
        };
    }

}
