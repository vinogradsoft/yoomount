import Component from "./Component";
import ContributionPanelCard from "./ContributionPanelCard";
import ContributionToolButton from "./ContributionToolButton";

function cloneValue(value) {
    if (typeof value === 'undefined') {
        return undefined;
    }

    if (typeof structuredClone === 'function') {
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

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function toPanelHostMap(input = {}) {
    let map = {};
    let entries = Object.entries(input);
    for (let i = 0; i < entries.length; i++) {
        let entry = entries[i];
        if (entry[1] != null) {
            map[entry[0]] = entry[1];
        }
    }
    return map;
}

function hasComponents(host) {
    return host != null && typeof host.getComponentCount === 'function' && host.getComponentCount() > 0;
}

export default class ActiveDocumentContributionBinder {

    constructor({
        tabbedPane = null,
        toolHost = null,
        panelHosts = {}
    } = {}) {
        this.tabbedPane = null;
        this.toolHost = toolHost;
        this.panelHosts = toPanelHostMap(panelHosts);
        this.installed = false;
        this.boundSelectedModel = null;
        this.renderedToolComponents = [];
        this.renderedPanelComponents = new Map();
        this.registryListener = {
            stateChanged: () => {
                this.refresh();
            }
        };
        this.selectedModelListener = {
            stateChanged: () => {
                this.refresh();
            }
        };
        this.setTabbedPane(tabbedPane);
    }

    setTabbedPane(tabbedPane) {
        if (this.tabbedPane === tabbedPane) {
            return;
        }

        if (this.installed) {
            this.unbindTabbedPane();
        }

        this.tabbedPane = tabbedPane;

        if (this.installed) {
            this.bindTabbedPane();
            this.refresh();
        }
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    setToolHost(toolHost) {
        this.toolHost = toolHost || null;
        if (this.installed) {
            this.refresh();
        }
    }

    getToolHost() {
        return this.toolHost;
    }

    setPanelHosts(panelHosts = {}) {
        this.panelHosts = toPanelHostMap(panelHosts);
        if (this.installed) {
            this.refresh();
        }
    }

    getPanelHosts() {
        return Object.assign({}, this.panelHosts);
    }

    install() {
        if (this.installed) {
            this.refresh();
            return true;
        }

        this.installed = true;
        this.bindTabbedPane();
        this.refresh();
        return true;
    }

    uninstall() {
        if (!this.installed) {
            return false;
        }

        this.installed = false;
        this.unbindTabbedPane();
        this.clearHosts();
        return true;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            this.rebindSelectedModel(propertyEvent.getOldValue(), propertyEvent.getNewValue());
            this.refresh();
            return;
        }

        if (name === 'COMPONENT_ADDED' || name === 'COMPONENT_REMOVED') {
            this.refresh();
        }
    }

    refresh() {
        if (!this.installed) {
            return false;
        }

        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null) {
            this.clearHosts();
            return false;
        }

        let route = this.getActiveContributionRoute();
        let session = route != null ? route.session : null;
        let panels = tabbedPane.getActiveDocumentContributions({
            category: 'panel'
        });
        let tools = tabbedPane.getActiveDocumentContributions({
            category: 'tool'
        });

        this.renderPanels(Array.isArray(panels) ? panels : [], route, session);
        this.renderTools(Array.isArray(tools) ? tools : [], route, session);
        return true;
    }

    bindTabbedPane() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null) {
            return;
        }

        tabbedPane.addPropertyChangeListener(this, 'SELECTED_MODEL_CHANGED');
        tabbedPane.addPropertyChangeListener(this, 'COMPONENT_ADDED');
        tabbedPane.addPropertyChangeListener(this, 'COMPONENT_REMOVED');

        let registry = typeof tabbedPane.getContributionRegistry === 'function'
            ? tabbedPane.getContributionRegistry()
            : null;
        if (registry != null && typeof registry.addChangeListener === 'function') {
            registry.addChangeListener(this.registryListener);
        }

        this.bindSelectedModel(tabbedPane.getSelectedModel());
    }

    unbindTabbedPane() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null) {
            return;
        }

        tabbedPane.removePropertyChangeListener(this);

        let registry = typeof tabbedPane.getContributionRegistry === 'function'
            ? tabbedPane.getContributionRegistry()
            : null;
        if (registry != null && typeof registry.removeChangeListener === 'function') {
            registry.removeChangeListener(this.registryListener);
        }

        this.bindSelectedModel(null);
    }

    bindSelectedModel(model) {
        if (this.boundSelectedModel != null && typeof this.boundSelectedModel.removeStateChangedListener === 'function') {
            this.boundSelectedModel.removeStateChangedListener(this.selectedModelListener);
        }

        this.boundSelectedModel = model || null;

        if (this.boundSelectedModel != null && typeof this.boundSelectedModel.addStateChangedListener === 'function') {
            this.boundSelectedModel.addStateChangedListener(this.selectedModelListener);
        }
    }

    rebindSelectedModel(oldModel, newModel) {
        if (oldModel === this.boundSelectedModel || newModel !== this.boundSelectedModel) {
            this.bindSelectedModel(newModel);
        }
    }

    getActiveContributionRoute() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.getActiveDocumentRouter !== 'function') {
            return null;
        }

        let router = tabbedPane.getActiveDocumentRouter();
        if (router == null || typeof router.getActiveRoute !== 'function') {
            return null;
        }

        return router.getActiveRoute('contribution');
    }

    renderPanels(descriptors, route, session) {
        let groups = {};
        let hostEntries = Object.entries(this.panelHosts);
        for (let i = 0; i < hostEntries.length; i++) {
            groups[hostEntries[i][0]] = [];
        }

        for (let i = 0; i < descriptors.length; i++) {
            let descriptor = descriptors[i];
            let hostKey = this.resolvePanelHostKey(descriptor);
            if (hostKey == null) {
                continue;
            }
            groups[hostKey].push(descriptor);
        }

        for (let i = 0; i < hostEntries.length; i++) {
            let entry = hostEntries[i];
            let hostKey = entry[0];
            let host = entry[1];
            let items = groups[hostKey] || [];
            let nextComponents = [];
            this.detachManagedComponents(host, this.renderedPanelComponents.get(hostKey) || []);

            for (let j = 0; j < items.length; j++) {
                let component = this.createContributionComponent(items[j], 'panel', route, session);
                if (component != null) {
                    host.add(component);
                    nextComponents.push(component);
                }
            }

            this.renderedPanelComponents.set(hostKey, nextComponents);

            if (typeof host.setVisible === 'function') {
                host.setVisible(hasComponents(host));
            }
        }
    }

    renderTools(descriptors, route, session) {
        let host = this.getToolHost();
        if (host == null) {
            return;
        }

        this.detachManagedComponents(host, this.renderedToolComponents);
        let nextComponents = [];

        for (let i = 0; i < descriptors.length; i++) {
            let component = this.createContributionComponent(descriptors[i], 'tool', route, session);
            if (component != null) {
                host.add(component);
                nextComponents.push(component);
            }
        }

        this.renderedToolComponents = nextComponents;

        if (typeof host.setVisible === 'function') {
            host.setVisible(hasComponents(host));
        }
    }

    clearHosts() {
        let hostEntries = Object.entries(this.panelHosts);
        for (let i = 0; i < hostEntries.length; i++) {
            let hostKey = hostEntries[i][0];
            let host = hostEntries[i][1];
            this.detachManagedComponents(host, this.renderedPanelComponents.get(hostKey) || []);
            this.renderedPanelComponents.set(hostKey, []);
            if (host != null && typeof host.setVisible === 'function') {
                host.setVisible(hasComponents(host));
            }
        }

        let toolHost = this.getToolHost();
        this.detachManagedComponents(toolHost, this.renderedToolComponents);
        this.renderedToolComponents = [];
        if (toolHost != null && typeof toolHost.setVisible === 'function') {
            toolHost.setVisible(hasComponents(toolHost));
        }
    }

    detachManagedComponents(host, components) {
        if (host == null || !Array.isArray(components)) {
            return;
        }

        for (let i = 0; i < components.length; i++) {
            let component = components[i];
            if (component != null && typeof component.getParent === 'function' && component.getParent() === host) {
                host.removeComponent(component);
            }
            this.disposeComponent(component);
        }
    }

    createContributionComponent(descriptor, kind, route, session) {
        let context = this.createDescriptorContext(descriptor, route, session);

        if (typeof descriptor.factory === 'function') {
            let created = descriptor.factory(context);
            if (created instanceof Component) {
                return created;
            }
        }

        if (descriptor.contribution instanceof Component) {
            return descriptor.contribution;
        }

        if (kind === 'tool') {
            return this.createFallbackToolButton(descriptor, context);
        }

        return this.createFallbackPanelCard(descriptor, context);
    }

    createDescriptorContext(descriptor, route, session) {
        return {
            descriptor: descriptor,
            route: route,
            session: session,
            sessionId: route != null ? normalizeNullableString(route.sessionId) : null,
            documentType: route != null ? normalizeNullableString(route.documentType) : null,
            activeContextId: route != null ? normalizeNullableString(route.activeContextId) : null,
            activeViewId: route != null ? normalizeNullableString(route.activeViewId) : null,
            tabbedPane: this.getTabbedPane()
        };
    }

    createFallbackPanelCard(descriptor, context) {
        let session = context.session;
        let sessionTitle = session != null && typeof session.getTitle === 'function'
            ? normalizeNullableString(session.getTitle())
            : null;
        let lifecycleState = session != null && typeof session.getLifecycleState === 'function'
            ? normalizeNullableString(session.getLifecycleState())
            : null;
        let targetSlot = Array.isArray(descriptor.targetSlots) && descriptor.targetSlots.length > 0
            ? descriptor.targetSlots[0]
            : 'default';

        return new ContributionPanelCard({
            title: descriptor.label,
            subtitle: sessionTitle || context.documentType || descriptor.scopeType,
            rows: [
                {
                    label: 'Target',
                    value: targetSlot
                },
                {
                    label: 'Session',
                    value: context.sessionId || 'none'
                },
                {
                    label: 'State',
                    value: lifecycleState || 'editing'
                }
            ]
        });
    }

    createFallbackToolButton(descriptor, context) {
        let actionHandler = this.createDefaultActionHandler(descriptor);
        let session = context.session;
        let description = session != null && typeof session.getTitle === 'function'
            ? normalizeNullableString(session.getTitle())
            : null;

        return new ContributionToolButton({
            label: descriptor.label,
            description: description || context.documentType || '',
            disabled: actionHandler == null,
            actionHandler: actionHandler
        });
    }

    createDefaultActionHandler(descriptor) {
        let tabbedPane = this.getTabbedPane();
        let execute = descriptor != null && descriptor.meta != null && typeof descriptor.meta === 'object'
            ? descriptor.meta.execute
            : null;

        if (tabbedPane == null || execute == null || typeof execute !== 'object') {
            return null;
        }

        let channel = normalizeNullableString(execute.channel);
        let actionName = normalizeNullableString(execute.actionName);
        if (channel == null || actionName == null) {
            return null;
        }

        return function () {
            return tabbedPane.routeActiveDocument(channel, actionName, cloneValue(execute.payload));
        };
    }

    resolvePanelHostKey(descriptor) {
        let targetSlots = Array.isArray(descriptor.targetSlots) && descriptor.targetSlots.length > 0
            ? descriptor.targetSlots
            : ['default'];

        for (let i = 0; i < targetSlots.length; i++) {
            if (this.panelHosts[targetSlots[i]] != null) {
                return targetSlots[i];
            }
        }

        if (this.panelHosts.default != null) {
            return 'default';
        }

        let keys = Object.keys(this.panelHosts);
        return keys.length > 0 ? keys[0] : null;
    }

    disposeComponent(component) {
        if (component != null && typeof component.dispose === 'function') {
            component.dispose();
        }
    }
}
