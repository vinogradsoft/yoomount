import TabbedPane, {TABBED_PANE_CONTEXTS_CHANGED} from "./TabbedPane";
import {
    normalizeSplitPanePaneId,
    normalizeSplitPaneOrientation,
    resolveSplitPanePaneIdFromRole,
    toSplitPanePaneRole
} from "./SplitPaneModel";

function resolveContextCount(tabbedPane = null) {
    if (tabbedPane == null || typeof tabbedPane.getContextDescriptors !== "function") {
        return 0;
    }
    let descriptors = tabbedPane.getContextDescriptors();
    return Array.isArray(descriptors) ? descriptors.length : 0;
}

function normalizePosition(position = null) {
    return position === "before" ? "before" : "after";
}

function resolveRequestedOrientation(options = {}) {
    return options != null && typeof options === "object"
        ? normalizeSplitPaneOrientation(options.orientation)
        : undefined;
}

function resolveContextDescriptor(tabbedPane = null, contextId = null) {
    if (tabbedPane == null || typeof tabbedPane.getContextDescriptorById !== "function") {
        return null;
    }
    return tabbedPane.getContextDescriptorById(contextId, {
        effectiveClosable: false
    });
}

function normalizeNonEmptyString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function hasOwn(object, propertyName) {
    return object != null
        && typeof object === "object"
        && Object.prototype.hasOwnProperty.call(object, propertyName);
}

function resolvePrimarySizeFromRect(rect, orientation) {
    let size = orientation === "vertical"
        ? rect != null ? rect.height : null
        : rect != null ? rect.width : null;
    return Number.isFinite(size) && size > 0 ? Math.round(size) : null;
}

function isDomElement(element) {
    return typeof Element !== "undefined" && element instanceof Element;
}

function resolveElementPrimarySize(element, orientation) {
    if (!isDomElement(element) || typeof element.getBoundingClientRect !== "function") {
        return null;
    }
    return resolvePrimarySizeFromRect(element.getBoundingClientRect(), orientation);
}

function resolveComponentRootElement(component) {
    let html = component != null && typeof component.getHtml === "function"
        ? component.getHtml()
        : component != null
            ? component.html
            : null;
    let element = html != null && typeof html.get === "function" ? html.get() : html;
    return isDomElement(element) ? element : null;
}

function resolveDirectSplitPaneElement(root, paneId) {
    if (!isDomElement(root) || typeof paneId !== "string") {
        return null;
    }
    let children = Array.from(root.children);
    for (let i = 0; i < children.length; i++) {
        if (children[i].getAttribute("data-ym-role") === "split-pane-pane"
            && children[i].getAttribute("data-ym-pane-id") === paneId) {
            return children[i];
        }
    }
    return null;
}

function resolveSplitPaneDividerSize(splitPane, orientation) {
    let root = resolveComponentRootElement(splitPane);
    if (!(root instanceof Element)) {
        return 6;
    }
    let divider = root.querySelector('[data-ym-role="split-pane-divider"]');
    let size = resolveElementPrimarySize(divider, orientation);
    return Number.isFinite(size) ? size : 6;
}

function resolveContextGroupIdentityKey(descriptor = null, content = null) {
    if (content != null && typeof content.getTabGroupIdentityKey === "function") {
        let key = normalizeNonEmptyString(content.getTabGroupIdentityKey(descriptor));
        if (key != null) {
            return key;
        }
    }
    if (content != null && typeof content.getContextIdentityKey === "function") {
        let key = normalizeNonEmptyString(content.getContextIdentityKey(descriptor));
        if (key != null) {
            return key;
        }
    }

    let contextData = descriptor != null && descriptor.contextData != null && typeof descriptor.contextData === "object"
        ? descriptor.contextData
        : null;
    let explicit = contextData != null
        ? normalizeNonEmptyString(contextData.tabGroupIdentityKey)
            || normalizeNonEmptyString(contextData.groupIdentityKey)
        : null;
    if (explicit != null) {
        return explicit;
    }

    let resourceUri = contextData != null ? normalizeNonEmptyString(contextData.resourceUri) : null;
    return resourceUri != null ? "resource-uri:" + resourceUri : null;
}

function findEquivalentContextDescriptor(tabbedPane = null, descriptor = null, content = null) {
    if (!(tabbedPane instanceof TabbedPane)
        || descriptor == null
        || typeof descriptor.contextId !== "string"
        || typeof tabbedPane.getContextDescriptors !== "function") {
        return null;
    }

    let sourceKey = resolveContextGroupIdentityKey(descriptor, content);
    if (sourceKey == null) {
        return null;
    }

    let descriptors = tabbedPane.getContextDescriptors({
        effectiveClosable: false
    });
    for (let i = 0; i < descriptors.length; i++) {
        let candidate = descriptors[i];
        if (candidate == null || candidate.contextId === descriptor.contextId) {
            continue;
        }
        let candidateContent = typeof tabbedPane.getContextComponent === "function"
            ? tabbedPane.getContextComponent(candidate.contextId)
            : null;
        if (resolveContextGroupIdentityKey(candidate, candidateContent) === sourceKey) {
            return candidate;
        }
    }
    return null;
}

function createOpenContextInput(descriptor = null, content = null, options = {}) {
    if (descriptor == null || typeof descriptor.contextId !== "string" || descriptor.contextId.length < 1) {
        return null;
    }

    let input = {
        contextId: descriptor.contextId,
        title: descriptor.label,
        icon: descriptor.icon,
        closable: descriptor.closable,
        dirty: descriptor.dirty,
        enabled: descriptor.disabled !== true,
        tooltip: descriptor.tooltip,
        contextData: descriptor.contextData,
        select: options.select !== false
    };
    if (content != null) {
        input.content = content;
    }
    if (Number.isInteger(options.index)) {
        input.index = options.index;
    }
    return input;
}

function isHostedComponent(component) {
    return component != null
        && typeof component === "object"
        && typeof component.getParent === "function";
}

function createOpenContextInputFromSplitView(descriptor = null, splitView = null, options = {}) {
    if (descriptor == null || typeof descriptor.contextId !== "string" || descriptor.contextId.length < 1) {
        return null;
    }

    let source = splitView != null
        && typeof splitView === "object"
        && !isHostedComponent(splitView)
        ? splitView
        : {};
    let content = Object.prototype.hasOwnProperty.call(source, "content")
        ? source.content
        : Object.prototype.hasOwnProperty.call(source, "component")
            ? source.component
            : splitView;
    if (!isHostedComponent(content)) {
        return null;
    }

    let input = createOpenContextInput({
        ...descriptor,
        contextId: typeof source.contextId === "string" && source.contextId.length > 0
            ? source.contextId
            : options.contextId
    }, content, {
        ...options,
        select: options.select !== false
    });
    if (input == null) {
        return null;
    }

    if (Object.prototype.hasOwnProperty.call(source, "title")) {
        input.title = source.title;
    }
    if (Object.prototype.hasOwnProperty.call(source, "icon")) {
        input.icon = source.icon;
    }
    if (Object.prototype.hasOwnProperty.call(source, "closable")) {
        input.closable = source.closable;
    }
    if (Object.prototype.hasOwnProperty.call(source, "dirty")) {
        input.dirty = source.dirty;
    }
    if (Object.prototype.hasOwnProperty.call(source, "tooltip")) {
        input.tooltip = source.tooltip;
    }
    if (Object.prototype.hasOwnProperty.call(source, "contextData")) {
        input.contextData = source.contextData;
    }
    return input;
}

export default class SplitPaneTabGroupController {

    constructor(splitPane) {
        this.splitPane = splitPane;
        this.bindings = new Map();
        this.splitPane.addPropertyChangeListener(this, this.splitPane.contextSupport.COMPONENT_ADDED);
        this.splitPane.addPropertyChangeListener(this, this.splitPane.contextSupport.COMPONENT_REMOVED);
        this.sync();
    }

    destroy() {
        this.splitPane.removePropertyChangeListener(this);
        for (let tabbedPane of Array.from(this.bindings.keys())) {
            this.unbindTabbedPane(tabbedPane);
        }
        this.bindings.clear();
    }

    sync() {
        let children = typeof this.splitPane.getChildComponents === "function"
            ? this.splitPane.getChildComponents()
            : [];
        for (let i = 0; i < children.length; i++) {
            this.bindTabbedPane(children[i]);
        }
    }

    firePropertyChange(event) {
        let source = event.getSource();
        if (source === this.splitPane) {
            this.handleSplitPaneChange(event);
            return;
        }

        if (source instanceof TabbedPane) {
            this.handleTabbedPaneChange(source);
        }
    }

    handleSplitPaneChange(event) {
        let name = event.getPropertyName();
        if (name === this.splitPane.contextSupport.COMPONENT_ADDED) {
            this.bindTabbedPane(event.getNewValue());
        } else if (name === this.splitPane.contextSupport.COMPONENT_REMOVED) {
            let removed = event.getNewValue();
            let paneId = this.resolvePaneId(removed);
            this.unbindTabbedPane(removed);
            this.removeEmptyPaneAfterTabbedPaneRemoval(removed, paneId);
        }
    }

    bindTabbedPane(component) {
        if (!(component instanceof TabbedPane) || this.bindings.has(component)) {
            return false;
        }

        let paneId = this.resolvePaneId(component);
        if (paneId == null || !this.splitPane.hasPane(paneId)) {
            return false;
        }

        this.bindings.set(component, {
            paneId: paneId,
            contextCount: resolveContextCount(component)
        });
        component.addPropertyChangeListener(this, TABBED_PANE_CONTEXTS_CHANGED);
        return true;
    }

    unbindTabbedPane(component) {
        if (!(component instanceof TabbedPane) || !this.bindings.has(component)) {
            return false;
        }

        component.removePropertyChangeListener(this);
        this.bindings.delete(component);
        return true;
    }

    handleTabbedPaneChange(tabbedPane) {
        let binding = this.bindings.get(tabbedPane);
        if (binding == null) {
            return false;
        }

        let previousCount = binding.contextCount;
        let currentCount = resolveContextCount(tabbedPane);
        binding.contextCount = currentCount;

        if (previousCount > 0 && currentCount === 0) {
            return this.removeEmptyGroup(tabbedPane, binding.paneId);
        }
        return false;
    }

    removeEmptyPaneAfterTabbedPaneRemoval(component, paneId) {
        if (!(component instanceof TabbedPane)
            || paneId == null
            || typeof this.splitPane.hasPane !== "function"
            || !this.splitPane.hasPane(paneId)
            || this.splitPane.getPaneIds().length <= 1
            || this.splitPane.getPaneComponents(paneId).length > 0) {
            return false;
        }

        let removed = this.splitPane.removePane(paneId);
        if (removed) {
            this.collapseSinglePaneNestedSplit();
        }
        return removed;
    }

    removeEmptyGroup(tabbedPane, paneId) {
        if (this.splitPane.getPaneIds().length <= 1
            || tabbedPane.getParent() !== this.splitPane
            || resolveContextCount(tabbedPane) > 0) {
            return false;
        }

        let currentPaneId = this.resolvePaneId(tabbedPane);
        if (currentPaneId == null || currentPaneId !== paneId) {
            return false;
        }

        let paneComponents = this.splitPane.getPaneComponents(paneId);
        if (paneComponents.length !== 1 || paneComponents[0] !== tabbedPane) {
            return false;
        }

        this.splitPane.removeComponent(tabbedPane);
        let removed = !this.splitPane.hasPane(paneId) || this.splitPane.removePane(paneId);
        if (removed) {
            this.collapseSinglePaneNestedSplit();
        }
        return removed;
    }

    resolvePaneId(component) {
        return component != null && typeof component.getRole === "function"
            ? resolveSplitPanePaneIdFromRole(component.getRole())
            : null;
    }

    resolveComponentPaneId(splitPane, component) {
        if (!this.isSplitPaneComponent(splitPane)
            || component == null
            || typeof splitPane.getPaneIds !== "function"
            || typeof splitPane.getPaneComponents !== "function") {
            return null;
        }

        let paneIds = splitPane.getPaneIds();
        for (let i = 0; i < paneIds.length; i++) {
            if (splitPane.getPaneComponents(paneIds[i]).indexOf(component) !== -1) {
                return paneIds[i];
            }
        }
        return null;
    }

    collapseSinglePaneNestedSplit() {
        if (!this.isSplitPaneComponent(this.splitPane)
            || (typeof this.splitPane.shouldCollapseSinglePane === "function"
                && !this.splitPane.shouldCollapseSinglePane())
            || typeof this.splitPane.getPaneIds !== "function"
            || typeof this.splitPane.getPaneComponents !== "function") {
            return false;
        }

        let paneIds = this.splitPane.getPaneIds();
        if (paneIds.length !== 1) {
            return false;
        }

        let childComponents = this.splitPane.getPaneComponents(paneIds[0]);
        if (childComponents.length !== 1) {
            return false;
        }

        let parent = typeof this.splitPane.getParent === "function"
            ? this.splitPane.getParent()
            : null;
        if (!this.isSplitPaneComponent(parent)) {
            return false;
        }

        let parentPaneId = this.resolveComponentPaneId(parent, this.splitPane);
        if (parentPaneId == null || typeof parent.removeComponent !== "function" || typeof parent.addTo !== "function") {
            return false;
        }

        let child = childComponents[0];
        if (!parent.removeComponent(this.splitPane)) {
            return false;
        }

        parent.addTo(parentPaneId, child);
        return child.getParent() === parent;
    }

    createGroupAdjacentTo(tabbedPane, options = {}) {
        if (!(tabbedPane instanceof TabbedPane) || tabbedPane.getParent() !== this.splitPane) {
            return null;
        }

        let sourcePaneId = this.resolvePaneId(tabbedPane);
        let sourcePaneIndex = this.splitPane.getPaneIds().indexOf(sourcePaneId);
        if (sourcePaneId == null || sourcePaneIndex === -1) {
            return null;
        }

        let requestedOrientation = resolveRequestedOrientation(options);
        if (typeof requestedOrientation !== "undefined" && requestedOrientation !== this.splitPane.getOrientation()) {
            return this.createGroupInNestedSplitPane(tabbedPane, sourcePaneId, requestedOrientation, options);
        }

        let sourceVisibleSizePx = Number.isFinite(options.sourceVisibleSizePx) && options.sourceVisibleSizePx > 0
            ? options.sourceVisibleSizePx
            : this.resolveVisiblePaneSizePx(sourcePaneId);
        let paneId = this.resolveNewPaneId(options.paneId, sourcePaneId);
        let insertIndex = normalizePosition(options.position) === "before"
            ? sourcePaneIndex
            : sourcePaneIndex + 1;
        let paneOptions = options.pane != null && typeof options.pane === "object"
            ? options.pane
            : {};
        if (!this.splitPane.insertPane(paneId, insertIndex, paneOptions)) {
            return null;
        }

        let group = options.tabbedPane instanceof TabbedPane
            ? options.tabbedPane
            : new TabbedPane();
        if (typeof group.setContentSwitchStrategy === "function"
            && typeof tabbedPane.getContentSwitchStrategy === "function") {
            group.setContentSwitchStrategy(tabbedPane.getContentSwitchStrategy());
        }
        if (typeof group.setCloseMode === "function" && typeof tabbedPane.getCloseMode === "function") {
            group.setCloseMode(tabbedPane.getCloseMode());
        }
        if (options.runtime != null && typeof group.setRuntimeContract === "function") {
            group.setRuntimeContract(options.runtime);
        }

        this.splitPane.addTo(toSplitPanePaneRole(paneId), group);
        if (options.deferSplitSizing !== true) {
            this.applyEvenSplitPaneSizes(sourcePaneId, paneId, {
                ...options,
                sourceVisibleSizePx: sourceVisibleSizePx
            });
        }
        return group;
    }

    canCreateGroupAdjacentTo(tabbedPane, options = {}) {
        if (!(tabbedPane instanceof TabbedPane) || tabbedPane.getParent() !== this.splitPane) {
            return false;
        }

        let sourcePaneId = this.resolvePaneId(tabbedPane);
        let sourcePaneIndex = this.splitPane.getPaneIds().indexOf(sourcePaneId);
        if (sourcePaneId == null || sourcePaneIndex === -1) {
            return false;
        }

        let requestedOrientation = resolveRequestedOrientation(options);
        if (typeof requestedOrientation !== "undefined" && requestedOrientation !== this.splitPane.getOrientation()) {
            let paneComponents = this.splitPane.getPaneComponents(sourcePaneId);
            return paneComponents.length === 1 && paneComponents[0] === tabbedPane;
        }

        let paneId = this.resolveNewPaneId(options.paneId, sourcePaneId);
        return typeof paneId === "string" && paneId.length > 0 && !this.splitPane.hasPane(paneId);
    }

    createGroupInNestedSplitPane(tabbedPane, sourcePaneId, orientation, options = {}) {
        let paneComponents = this.splitPane.getPaneComponents(sourcePaneId);
        if (paneComponents.length !== 1 || paneComponents[0] !== tabbedPane) {
            return null;
        }
        let sourceVisibleSizePx = this.resolveVisiblePaneSizePx(sourcePaneId, orientation);

        let SplitPaneClass = this.splitPane.constructor;
        let nestedSplitPane = new SplitPaneClass({
            orientation: orientation,
            panes: [{
                id: sourcePaneId
            }]
        });

        this.splitPane.addTo(toSplitPanePaneRole(sourcePaneId), nestedSplitPane);
        nestedSplitPane.addTo(toSplitPanePaneRole(sourcePaneId), tabbedPane);
        if (nestedSplitPane.getParent() !== this.splitPane || tabbedPane.getParent() !== nestedSplitPane) {
            this.rollbackNestedSplitPane(nestedSplitPane, tabbedPane, sourcePaneId);
            return null;
        }

        let group = nestedSplitPane.createTabbedPaneGroupAdjacentTo(tabbedPane, {
            ...options,
            orientation: orientation,
            deferSplitSizing: false,
            sourceVisibleSizePx: sourceVisibleSizePx
        });
        if (group == null) {
            this.rollbackNestedSplitPane(nestedSplitPane, tabbedPane, sourcePaneId);
        }
        return group;
    }

    rollbackNestedSplitPane(nestedSplitPane, tabbedPane, sourcePaneId) {
        if (nestedSplitPane == null || tabbedPane == null) {
            return false;
        }

        if (tabbedPane.getParent() === nestedSplitPane) {
            this.splitPane.addTo(toSplitPanePaneRole(sourcePaneId), tabbedPane);
        }
        if (nestedSplitPane.getParent() === this.splitPane) {
            this.splitPane.removeComponent(nestedSplitPane);
        }
        return true;
    }

    resolveNewGroupAnchor(tabbedPane, options = {}) {
        let anchor = options != null && options.anchorTabbedPane instanceof TabbedPane
            ? options.anchorTabbedPane
            : tabbedPane;
        return anchor instanceof TabbedPane && anchor.getParent() === this.splitPane
            ? anchor
            : null;
    }

    canMoveContextToNewGroup(tabbedPane, contextReference, options = {}) {
        let contextId = tabbedPane instanceof TabbedPane && typeof tabbedPane.resolveContextId === "function"
            ? tabbedPane.resolveContextId(contextReference)
            : null;
        let descriptor = resolveContextDescriptor(tabbedPane, contextId);
        let anchor = this.resolveNewGroupAnchor(tabbedPane, options);
        return descriptor != null
            && descriptor.disabled !== true
            && anchor != null
            && this.canUseGroupAnchor(tabbedPane, anchor)
            && this.canCreateGroupAdjacentTo(anchor, options);
    }

    moveContextToNewGroup(tabbedPane, contextReference, options = {}) {
        let contextId = tabbedPane instanceof TabbedPane && typeof tabbedPane.resolveContextId === "function"
            ? tabbedPane.resolveContextId(contextReference)
            : null;
        let descriptor = resolveContextDescriptor(tabbedPane, contextId);
        if (descriptor == null) {
            return null;
        }

        let anchor = this.resolveNewGroupAnchor(tabbedPane, options);
        if (anchor == null || !this.canUseGroupAnchor(tabbedPane, anchor)) {
            return null;
        }

        let anchorPaneId = this.resolvePaneId(anchor);
        let anchorVisibleSizePx = this.resolveVisiblePaneSizePx(anchorPaneId);
        let group = this.createGroupAdjacentTo(anchor, {
            ...options,
            deferSplitSizing: true
        });
        if (group == null) {
            return null;
        }

        let detached = typeof tabbedPane.detachContext === "function"
            ? tabbedPane.detachContext(contextId, {
                force: true,
                preserveContent: true
            })
            : null;
        if (detached == null) {
            this.rollbackEmptyGroup(group);
            return null;
        }

        let openInput = createOpenContextInput(descriptor, detached.content, options);
        let opened = openInput != null ? group.openContext(openInput) : null;
        if (opened == null || opened.contextId == null) {
            this.restoreDetachedContext(tabbedPane, detached);
            this.rollbackEmptyGroup(group);
            return null;
        }
        this.applyEvenSplitPaneSizesForCreatedGroup(anchorPaneId, group, {
            ...options,
            sourceVisibleSizePx: anchorVisibleSizePx
        });

        return {
            group: group,
            contextId: opened.contextId,
            paneId: this.resolvePaneId(group)
        };
    }

    canSplitContextView(tabbedPane, contextReference, options = {}) {
        let contextId = tabbedPane instanceof TabbedPane && typeof tabbedPane.resolveContextId === "function"
            ? tabbedPane.resolveContextId(contextReference)
            : null;
        let descriptor = resolveContextDescriptor(tabbedPane, contextId);
        let content = tabbedPane instanceof TabbedPane && typeof tabbedPane.getContextComponent === "function"
            ? tabbedPane.getContextComponent(contextId)
            : null;
        return descriptor != null
            && descriptor.disabled !== true
            && isHostedComponent(content)
            && typeof content.createSplitView === "function"
            && this.canCreateGroupAdjacentTo(tabbedPane, options);
    }

    splitContextView(tabbedPane, contextReference, options = {}) {
        let contextId = tabbedPane instanceof TabbedPane && typeof tabbedPane.resolveContextId === "function"
            ? tabbedPane.resolveContextId(contextReference)
            : null;
        let descriptor = resolveContextDescriptor(tabbedPane, contextId);
        let sourceContent = tabbedPane instanceof TabbedPane && typeof tabbedPane.getContextComponent === "function"
            ? tabbedPane.getContextComponent(contextId)
            : null;
        if (descriptor == null
            || descriptor.disabled === true
            || !isHostedComponent(sourceContent)
            || typeof sourceContent.createSplitView !== "function") {
            return null;
        }

        let sourcePaneId = this.resolvePaneId(tabbedPane);
        let sourceVisibleSizePx = this.resolveVisiblePaneSizePx(sourcePaneId);
        let group = this.createGroupAdjacentTo(tabbedPane, {
            ...options,
            deferSplitSizing: true
        });
        if (group == null) {
            return null;
        }
        let targetSplitPane = typeof group.getParent === "function" && group.getParent() != null
            ? group.getParent()
            : this.splitPane;

        let targetContextId = this.resolveSplitContextId(group, contextId, options.contextId);
        let splitView = sourceContent.createSplitView({
            sourceTabbedPane: tabbedPane,
            sourceDescriptor: descriptor,
            sourceContextId: contextId,
            targetTabbedPane: group,
            targetContextId: targetContextId,
            splitPane: targetSplitPane,
            options: options
        });
        let openInput = createOpenContextInputFromSplitView(descriptor, splitView, {
            contextId: targetContextId,
            select: options.select !== false
        });
        let opened = openInput != null ? group.openContext(openInput) : null;
        if (opened == null || opened.contextId == null) {
            this.rollbackEmptyGroup(group);
            return null;
        }
        this.applyEvenSplitPaneSizesForCreatedGroup(sourcePaneId, group, {
            ...options,
            sourceVisibleSizePx: sourceVisibleSizePx
        });

        return {
            group: group,
            sourceGroup: tabbedPane,
            sourceContextId: contextId,
            contextId: opened.contextId,
            paneId: this.resolvePaneId(group)
        };
    }

    canMoveContextToAdjacentGroup(tabbedPane, contextReference, options = {}) {
        let contextId = tabbedPane instanceof TabbedPane && typeof tabbedPane.resolveContextId === "function"
            ? tabbedPane.resolveContextId(contextReference)
            : null;
        let descriptor = resolveContextDescriptor(tabbedPane, contextId);
        let targetGroup = this.resolveAdjacentGroup(tabbedPane, options);
        return descriptor != null
            && descriptor.disabled !== true
            && targetGroup != null
            && targetGroup !== tabbedPane
            && typeof targetGroup.getContextDescriptorById === "function"
            && targetGroup.getContextDescriptorById(contextId) == null;
    }

    moveContextToAdjacentGroup(tabbedPane, contextReference, options = {}) {
        let contextId = tabbedPane instanceof TabbedPane && typeof tabbedPane.resolveContextId === "function"
            ? tabbedPane.resolveContextId(contextReference)
            : null;
        let descriptor = resolveContextDescriptor(tabbedPane, contextId);
        let targetGroup = this.resolveAdjacentGroup(tabbedPane, options);
        if (descriptor == null
            || targetGroup == null
            || targetGroup === tabbedPane
            || typeof targetGroup.getContextDescriptorById !== "function"
            || targetGroup.getContextDescriptorById(contextId) != null) {
            return null;
        }

        let sourceContent = typeof tabbedPane.getContextComponent === "function"
            ? tabbedPane.getContextComponent(contextId)
            : null;
        let sourcePaneId = this.resolvePaneId(tabbedPane);
        let sourcePaneIndex = this.splitPane.getPaneIds().indexOf(sourcePaneId);
        let sourcePaneDescriptor = this.splitPane.getPaneDescriptor(sourcePaneId);
        let targetPaneId = this.resolvePaneId(targetGroup);
        let equivalent = findEquivalentContextDescriptor(targetGroup, descriptor, sourceContent);
        if (equivalent != null) {
            let closed = typeof tabbedPane.closeContext === "function"
                ? tabbedPane.closeContext(contextId, {force: true})
                : false;
            if (closed) {
                this.removeEmptyGroup(tabbedPane, sourcePaneId);
            }
            return closed ? {
                group: targetGroup,
                sourceGroup: tabbedPane,
                contextId: contextId,
                sourcePaneId: sourcePaneId,
                paneId: targetPaneId,
                closed: true,
                duplicateContextId: equivalent.contextId
            } : null;
        }

        let detached = typeof tabbedPane.detachContext === "function"
            ? tabbedPane.detachContext(contextId, {
                force: true,
                preserveContent: true
            })
            : null;
        if (detached == null) {
            return null;
        }

        let openInput = createOpenContextInput(descriptor, detached.content, options);
        let opened = openInput != null ? targetGroup.openContext(openInput) : null;
        if (opened == null || opened.contextId == null) {
            this.restoreDetachedGroup(tabbedPane, sourcePaneId, sourcePaneIndex, sourcePaneDescriptor);
            this.restoreDetachedContext(tabbedPane, detached);
            return null;
        }

        this.removeEmptyGroup(tabbedPane, sourcePaneId);

        return {
            group: targetGroup,
            sourceGroup: tabbedPane,
            contextId: opened.contextId,
            sourcePaneId: sourcePaneId,
            paneId: targetPaneId
        };
    }

    resolveAdjacentGroup(tabbedPane, options = {}) {
        if (!(tabbedPane instanceof TabbedPane)) {
            return null;
        }

        let explicitTarget = options != null && options.targetTabbedPane instanceof TabbedPane
            ? options.targetTabbedPane
            : null;
        if (explicitTarget != null) {
            return explicitTarget !== tabbedPane
                && explicitTarget.getParent() === this.splitPane
                && this.isSameSplitTree(tabbedPane, explicitTarget)
                ? explicitTarget
                : null;
        }

        if (tabbedPane.getParent() !== this.splitPane) {
            return null;
        }

        let sourcePaneId = this.resolvePaneId(tabbedPane);
        let paneIds = this.splitPane.getPaneIds();
        let sourcePaneIndex = paneIds.indexOf(sourcePaneId);
        if (sourcePaneId == null || sourcePaneIndex === -1) {
            return null;
        }

        let targetPaneId = normalizeSplitPanePaneId(options != null ? options.paneId : null);
        if (typeof targetPaneId === "undefined") {
            let offset = normalizePosition(options != null ? options.position : null) === "before" ? -1 : 1;
            targetPaneId = paneIds[sourcePaneIndex + offset];
        }
        if (typeof targetPaneId !== "string" || targetPaneId === sourcePaneId || !this.splitPane.hasPane(targetPaneId)) {
            return null;
        }

        let paneComponents = this.splitPane.getPaneComponents(targetPaneId);
        let groups = paneComponents.filter((component) => component instanceof TabbedPane);
        return groups.length === 1 && groups[0].getParent() === this.splitPane
            ? groups[0]
            : null;
    }

    isSplitPaneComponent(component) {
        return component != null
            && typeof component.getPaneIds === "function"
            && typeof component.getPaneComponents === "function"
            && typeof component.moveTabbedPaneContextToAdjacentGroup === "function";
    }

    resolveTopSplitPane(component) {
        let cursor = component;
        let topSplitPane = null;
        while (cursor != null) {
            if (this.isSplitPaneComponent(cursor)) {
                topSplitPane = cursor;
            }
            cursor = typeof cursor.getParent === "function"
                ? cursor.getParent()
                : null;
        }
        return topSplitPane;
    }

    isSameSplitTree(sourceTabbedPane, targetTabbedPane) {
        let sourceRoot = this.resolveTopSplitPane(sourceTabbedPane);
        let targetRoot = this.resolveTopSplitPane(targetTabbedPane);
        return sourceRoot != null && sourceRoot === targetRoot;
    }

    canUseGroupAnchor(sourceTabbedPane, anchorTabbedPane) {
        return sourceTabbedPane instanceof TabbedPane
            && anchorTabbedPane instanceof TabbedPane
            && anchorTabbedPane.getParent() === this.splitPane
            && this.isSameSplitTree(sourceTabbedPane, anchorTabbedPane);
    }

    restoreDetachedGroup(tabbedPane, paneId, paneIndex, paneDescriptor = null) {
        if (!(tabbedPane instanceof TabbedPane) || typeof paneId !== "string") {
            return false;
        }
        if (!this.splitPane.hasPane(paneId)) {
            let options = paneDescriptor != null && typeof paneDescriptor === "object"
                ? {
                    sizePx: paneDescriptor.sizePx,
                    minSizePx: paneDescriptor.minSizePx,
                    maxSizePx: paneDescriptor.maxSizePx
                }
                : {};
            if (!this.splitPane.insertPane(paneId, paneIndex, options)) {
                return false;
            }
        }
        if (tabbedPane.getParent() !== this.splitPane) {
            this.splitPane.addTo(toSplitPanePaneRole(paneId), tabbedPane);
        }
        return true;
    }

    rollbackEmptyGroup(group) {
        let paneId = this.resolvePaneId(group);
        if (paneId == null) {
            return false;
        }
        if (group.getParent() === this.splitPane) {
            this.splitPane.removeComponent(group);
        }
        return this.splitPane.removePane(paneId);
    }

    shouldApplyEvenSplitPaneSizes(options = {}) {
        if (options == null || typeof options !== "object" || options.splitEvenly === false) {
            return false;
        }
        let paneOptions = options.pane != null && typeof options.pane === "object"
            ? options.pane
            : {};
        return !(hasOwn(paneOptions, "sizePx") && paneOptions.sizePx != null);
    }

    resolveVisiblePaneSizePx(paneId, orientation = null) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || !this.splitPane.hasPane(normalizedPaneId)) {
            return null;
        }
        let root = resolveComponentRootElement(this.splitPane);
        let resolvedOrientation = normalizeSplitPaneOrientation(orientation) || this.splitPane.getOrientation();
        if (isDomElement(root)) {
            let paneElement = resolveDirectSplitPaneElement(root, normalizedPaneId);
            let measuredSize = resolveElementPrimarySize(paneElement, resolvedOrientation);
            if (Number.isFinite(measuredSize)) {
                return measuredSize;
            }
        }
        let configuredSize = this.splitPane.getPaneSizePx(normalizedPaneId);
        return Number.isFinite(configuredSize) && configuredSize > 0 ? configuredSize : null;
    }

    resolveEvenSplitPaneSizePx(sourcePaneId, options = {}) {
        let visibleSize = Number.isFinite(options.sourceVisibleSizePx) && options.sourceVisibleSizePx > 0
            ? options.sourceVisibleSizePx
            : this.resolveVisiblePaneSizePx(sourcePaneId);
        if (!Number.isFinite(visibleSize) || visibleSize <= 1) {
            return null;
        }
        let dividerSize = resolveSplitPaneDividerSize(this.splitPane, this.splitPane.getOrientation());
        let availableSize = visibleSize - (Number.isFinite(dividerSize) ? dividerSize : 0);
        if (!Number.isFinite(availableSize) || availableSize <= 1) {
            availableSize = visibleSize;
        }
        return Math.max(1, Math.floor(availableSize / 2));
    }

    applyEvenSplitPaneSizes(sourcePaneId, targetPaneId, options = {}) {
        let normalizedSourcePaneId = normalizeSplitPanePaneId(sourcePaneId);
        let normalizedTargetPaneId = normalizeSplitPanePaneId(targetPaneId);
        if (!this.shouldApplyEvenSplitPaneSizes(options)
            || typeof normalizedSourcePaneId === "undefined"
            || typeof normalizedTargetPaneId === "undefined"
            || !this.splitPane.hasPane(normalizedSourcePaneId)
            || !this.splitPane.hasPane(normalizedTargetPaneId)) {
            return false;
        }

        let sizePx = this.resolveEvenSplitPaneSizePx(normalizedSourcePaneId, options);
        if (!Number.isFinite(sizePx)) {
            return false;
        }
        let sourceChanged = this.splitPane.setPaneSizePx(normalizedSourcePaneId, sizePx);
        let targetChanged = this.splitPane.setPaneSizePx(normalizedTargetPaneId, sizePx);
        return sourceChanged || targetChanged;
    }

    applyEvenSplitPaneSizesForCreatedGroup(sourcePaneId, group, options = {}) {
        if (!(group instanceof TabbedPane) || group.getParent() !== this.splitPane) {
            return false;
        }
        return this.applyEvenSplitPaneSizes(sourcePaneId, this.resolvePaneId(group), options);
    }

    restoreDetachedContext(tabbedPane, detached) {
        if (!(tabbedPane instanceof TabbedPane)
            || detached == null
            || detached.descriptor == null
            || typeof tabbedPane.openContext !== "function") {
            return null;
        }

        let input = createOpenContextInput(detached.descriptor, detached.content, {
            select: detached.descriptor.active === true
        });
        if (Number.isInteger(detached.index) && detached.index >= 0) {
            input.index = detached.index;
        }
        return tabbedPane.openContext(input);
    }

    resolveNewPaneId(requestedPaneId = null, sourcePaneId = "tab-group") {
        let normalizedRequested = normalizeSplitPanePaneId(requestedPaneId);
        if (typeof normalizedRequested !== "undefined" && !this.splitPane.hasPane(normalizedRequested)) {
            return normalizedRequested;
        }

        let base = normalizeSplitPanePaneId(sourcePaneId + "-split") || "tab-group";
        let index = 1;
        let paneId = base;
        while (this.splitPane.hasPane(paneId)) {
            paneId = base + "-" + index;
            index++;
        }
        return paneId;
    }

    resolveSplitContextId(group, sourceContextId, requestedContextId = null) {
        let requested = typeof requestedContextId === "string" && requestedContextId.length > 0
            ? requestedContextId
            : null;
        if (requested != null && !this.hasContextInAnyGroup(requested)) {
            return requested;
        }

        let base = typeof sourceContextId === "string" && sourceContextId.length > 0
            ? sourceContextId + "-split"
            : "split";
        let index = 1;
        let contextId = base;
        while (this.hasContextInAnyGroup(contextId)) {
            contextId = base + "-" + index;
            index++;
        }
        return contextId;
    }

    hasContextInAnyGroup(contextId) {
        if (typeof contextId !== "string" || contextId.length < 1) {
            return false;
        }

        let root = this.splitPane != null && typeof this.splitPane.getTopAncestor === "function"
            ? this.splitPane.getTopAncestor()
            : this.splitPane;
        let stack = root != null ? [root] : [];
        while (stack.length > 0) {
            let component = stack.pop();
            if (component instanceof TabbedPane &&
                typeof component.hasContext === "function" &&
                component.hasContext(contextId)) {
                return true;
            }

            let children = component != null && typeof component.getChildComponents === "function"
                ? component.getChildComponents()
                : [];
            for (let i = children.length - 1; i >= 0; i--) {
                stack.push(children[i]);
            }
        }

        return false;
    }

}
