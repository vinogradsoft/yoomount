(function () {
    const SMOKE_RUNTIME_STYLE_HREF = '/src/themes/studio/style.css';

    function sleep(ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    }

    function ensureSmokeRuntimeStyles() {
        let selector = 'link[data-smoke-runtime-style="studio"]';
        let existing = document.querySelector(selector);
        if (existing instanceof HTMLLinkElement) {
            return Promise.resolve(existing);
        }

        return new Promise(function (resolve, reject) {
            let link = document.createElement('link');
            link.setAttribute('data-smoke-runtime-style', 'studio');
            link.rel = 'stylesheet';
            link.href = SMOKE_RUNTIME_STYLE_HREF;
            link.onload = function () {
                resolve(link);
            };
            link.onerror = function () {
                reject(new Error('Failed to load smoke runtime stylesheet: ' + SMOKE_RUNTIME_STYLE_HREF));
            };
            document.head.appendChild(link);
        });
    }

    function getActiveSmokeContextId(tabbedPane) {
        return tabbedPane != null && typeof tabbedPane.getActiveContextId === 'function'
            ? tabbedPane.getActiveContextId()
            : null;
    }

    function closeSmokeWorkspaceContext(tabbedPane, contextId) {
        return tabbedPane != null && typeof tabbedPane.closeContext === 'function'
            ? tabbedPane.closeContext(contextId)
            : false;
    }

    function getSmokeTabContainer(tabbedPane) {
        return tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
            ? tabbedPane.getTabContainer()
            : null;
    }

    function getSmokeTabDescriptors(tabbedPane) {
        return tabbedPane != null && typeof tabbedPane.getContextDescriptors === 'function'
            ? tabbedPane.getContextDescriptors()
            : [];
    }

    function getSmokeTabDescriptorByIndex(tabbedPane, index) {
        let descriptors = getSmokeTabDescriptors(tabbedPane);
        return Number.isInteger(index) && index >= 0 && index < descriptors.length
            ? descriptors[index]
            : null;
    }

    function resolveSmokeTabId(tabbedPane, reference) {
        if (typeof reference === 'string' && reference.length > 0) {
            return reference;
        }

        if (Number.isInteger(reference)) {
            let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, reference);
            return descriptor != null && typeof descriptor.contextId === 'string'
                ? descriptor.contextId
                : null;
        }

        if (reference != null && typeof reference === 'object') {
            if (typeof reference.tabId === 'string' && reference.tabId.length > 0) {
                return reference.tabId;
            }
            if (typeof reference.contextId === 'string' && reference.contextId.length > 0) {
                return reference.contextId;
            }
            if (Number.isInteger(reference.index)) {
                let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, reference.index);
                return descriptor != null && typeof descriptor.contextId === 'string'
                    ? descriptor.contextId
                    : null;
            }
        }

        return null;
    }

    function syncSmokeTabContentHost(tabbedPane) {
        if (tabbedPane != null && typeof tabbedPane.syncContentHost === 'function') {
            tabbedPane.syncContentHost();
        }
    }

    function getSmokeTabs(tabbedPane) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        return tabContainer != null && typeof tabContainer.getTabs === 'function'
            ? tabContainer.getTabs()
            : [];
    }

    function countSmokeTabs(tabbedPane) {
        return getSmokeTabDescriptors(tabbedPane).length;
    }

    function getSmokeTabById(tabbedPane, tabId) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        return tabContainer != null && typeof tabContainer.getTabById === 'function'
            ? tabContainer.getTabById(tabId)
            : null;
    }

    function getSelectedSmokeTabId(tabbedPane) {
        return getActiveSmokeContextId(tabbedPane);
    }

    function getSelectedSmokeTabIndex(tabbedPane) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        if (tabContainer != null && typeof tabContainer.getSelectedTabIndex === 'function') {
            return tabContainer.getSelectedTabIndex();
        }

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].active === true) {
                return i;
            }
        }

        return -1;
    }

    function addSmokeTab(tabbedPane, tab, options = {}) {
        if (tabbedPane == null || typeof tabbedPane.openContext !== 'function') {
            return null;
        }

        let openInput = {
            ...options
        };
        let tabId = tab != null && typeof tab.getId === 'function'
            ? tab.getId()
            : null;
        if (typeof tabId === 'string' && tabId.length > 0) {
            openInput.contextId = tabId;
        }

        let opened = tabbedPane.openContext(openInput);
        let contextId = opened != null ? opened.contextId : null;
        return {
            index: opened != null ? opened.index : -1,
            tabId: contextId,
            tab: getSmokeTabById(tabbedPane, contextId)
        };
    }

    function insertSmokeTab(tabbedPane, index, tab, options = {}) {
        if (tabbedPane == null || typeof tabbedPane.openContext !== 'function') {
            return {
                index: -1,
                tabId: null,
                tab: null
            };
        }

        let openInput = {
            ...options,
            index: index
        };
        let tabId = tab != null && typeof tab.getId === 'function'
            ? tab.getId()
            : null;
        if (typeof tabId === 'string' && tabId.length > 0) {
            openInput.contextId = tabId;
        }

        let opened = tabbedPane.openContext(openInput);
        let contextId = opened != null ? opened.contextId : null;
        return {
            index: opened != null ? opened.index : -1,
            tabId: contextId,
            tab: getSmokeTabById(tabbedPane, contextId)
        };
    }

    function selectSmokeTabById(tabbedPane, tabId) {
        return tabbedPane != null && typeof tabbedPane.selectContext === 'function'
            ? tabbedPane.selectContext(tabId)
            : false;
    }

    function removeSmokeTabById(tabbedPane, tabId) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        if (tabContainer == null || typeof tabContainer.removeTabById !== 'function') {
            return null;
        }

        let removed = tabContainer.removeTabById(tabId);
        if (removed == null) {
            return null;
        }

        let host = tabbedPane != null && typeof tabbedPane.getContentHost === 'function'
            ? tabbedPane.getContentHost()
            : null;
        if (host != null && typeof host.unregister === 'function') {
            host.unregister(tabId);
        }

        syncSmokeTabContentHost(tabbedPane);
        return removed;
    }

    function moveSmokeTabById(tabbedPane, sourceTabId, targetTabId, position = 'before') {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        if (tabContainer == null || typeof tabContainer.moveTabById !== 'function') {
            return false;
        }

        let moved = tabContainer.moveTabById(sourceTabId, targetTabId, position);
        if (moved) {
            syncSmokeTabContentHost(tabbedPane);
        }
        return moved;
    }

    function updateSmokeTab(tabbedPane, reference, patch) {
        if (tabbedPane == null || typeof tabbedPane.updateContext !== 'function') {
            return false;
        }

        let tabId = resolveSmokeTabId(tabbedPane, reference);
        return tabId != null ? tabbedPane.updateContext(tabId, patch) : false;
    }

    function setSmokeTabTitle(tabbedPane, index, title) {
        return updateSmokeTab(tabbedPane, index, {title: title});
    }

    function setSmokeTabIcon(tabbedPane, index, icon) {
        return updateSmokeTab(tabbedPane, index, {icon: icon});
    }

    function setSmokeTabClosable(tabbedPane, index, closable) {
        return updateSmokeTab(tabbedPane, index, {closable: closable});
    }

    function getSmokeTabIndexOfTitle(tabbedPane, title) {
        return getSmokeTabDescriptors(tabbedPane).findIndex(function (descriptor) {
            return descriptor != null && descriptor.label === title;
        });
    }

    function getSmokeTabTitle(tabbedPane, index) {
        let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, index);
        return descriptor != null ? descriptor.label : null;
    }

    function getSmokeTabIcon(tabbedPane, index) {
        let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, index);
        return descriptor != null ? descriptor.icon : null;
    }

    function isSmokeTabClosable(tabbedPane, index) {
        let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, index);
        return descriptor != null ? descriptor.closable === true : false;
    }

    function normalizeSmokeTabIntents(intents = {}) {
        return {
            select: typeof intents.SELECT_TAB === 'string'
                ? intents.SELECT_TAB
                : (typeof intents.select === 'string' ? intents.select : 'TABBED_PANE_SELECT_TAB'),
            close: typeof intents.CLOSE_TAB === 'string'
                ? intents.CLOSE_TAB
                : (typeof intents.close === 'string' ? intents.close : 'TABBED_PANE_CLOSE_TAB'),
            move: typeof intents.MOVE_TAB === 'string'
                ? intents.MOVE_TAB
                : (typeof intents.move === 'string' ? intents.move : 'TABBED_PANE_MOVE_TAB'),
            update: typeof intents.UPDATE_TAB === 'string'
                ? intents.UPDATE_TAB
                : (typeof intents.update === 'string' ? intents.update : 'TABBED_PANE_UPDATE_TAB')
        };
    }

    function applySmokeTabIntent(tabbedPane, intents, intent, payload = {}) {
        let normalizedIntents = normalizeSmokeTabIntents(intents);
        let intentName = typeof intent === 'string'
            ? intent
            : (intent != null && typeof intent === 'object' && typeof intent.name === 'string'
                ? intent.name
                : null);
        let meta = intent != null && typeof intent === 'object' && intent.meta != null && typeof intent.meta === 'object'
            ? intent.meta
            : payload;

        if (intentName === normalizedIntents.select) {
            let tabId = resolveSmokeTabId(tabbedPane, meta);
            return tabId != null ? selectSmokeTabById(tabbedPane, tabId) : false;
        }

        if (intentName === normalizedIntents.close) {
            let tabId = resolveSmokeTabId(tabbedPane, meta);
            return tabId != null ? closeSmokeWorkspaceContext(tabbedPane, tabId) : false;
        }

        if (intentName === normalizedIntents.move) {
            if (Number.isInteger(meta.toIndex)
                && tabbedPane != null
                && typeof tabbedPane.moveContextToIndex === 'function') {
                let contextId = resolveSmokeTabId(tabbedPane, meta) ||
                    resolveSmokeTabId(tabbedPane, {index: meta.fromIndex});
                return contextId != null
                    ? tabbedPane.moveContextToIndex(contextId, meta.toIndex)
                    : false;
            }

            let sourceTabId = typeof meta.sourceTabId === 'string'
                ? meta.sourceTabId
                : resolveSmokeTabId(tabbedPane, {index: meta.fromIndex});
            let targetTabId = typeof meta.targetTabId === 'string'
                ? meta.targetTabId
                : resolveSmokeTabId(tabbedPane, {index: meta.toIndex});
            return sourceTabId != null
                && targetTabId != null
                && tabbedPane != null
                && typeof tabbedPane.moveContext === 'function'
                ? tabbedPane.moveContext(sourceTabId, targetTabId, meta.position || 'before')
                : false;
        }

        if (intentName === normalizedIntents.update) {
            return meta != null && typeof meta.patch === 'object'
                ? updateSmokeTab(tabbedPane, meta, meta.patch)
                : false;
        }

        return false;
    }

    function requestSmokeSelectTab(tabbedPane, intents, payload = {}) {
        if (tabbedPane != null && typeof tabbedPane.requestSelectContext === 'function') {
            return tabbedPane.requestSelectContext(payload);
        }

        let normalizedIntents = normalizeSmokeTabIntents(intents);
        let sender = tabbedPane != null && typeof tabbedPane.getSender === 'function'
            ? tabbedPane.getSender()
            : null;
        if (sender != null && typeof sender.sendMessage === 'function') {
            return sender.sendMessage({
                head: 'job',
                body: {
                    name: normalizedIntents.select,
                    family: 'command',
                    room: 'workspace.host',
                    meta: payload,
                    priority: 1
                }
            });
        }

        let resolvedTabId = resolveSmokeTabId(tabbedPane, payload);
        if (resolvedTabId != null && getActiveSmokeContextId(tabbedPane) === resolvedTabId) {
            return true;
        }

        return applySmokeTabIntent(tabbedPane, normalizedIntents, normalizedIntents.select, payload);
    }

    function waitFor(predicate, options) {
        let settings = options || {};
        let timeoutMs = Number.isInteger(settings.timeoutMs) ? settings.timeoutMs : 8000;
        let intervalMs = Number.isInteger(settings.intervalMs) ? settings.intervalMs : 25;
        let label = typeof settings.label === 'string' && settings.label.length > 0
            ? settings.label
            : 'condition';
        let startedAt = Date.now();

        return new Promise(function (resolve, reject) {
            let check = function () {
                let value;
                try {
                    value = predicate();
                } catch (error) {
                    reject(error);
                    return;
                }

                if (value) {
                    resolve(value);
                    return;
                }

                if (Date.now() - startedAt >= timeoutMs) {
                    reject(new Error('Timeout while waiting for ' + label));
                    return;
                }

                setTimeout(check, intervalMs);
            };

            check();
        });
    }

    function getRawYoomount() {
        return waitFor(function () {
            return window.Yoomount;
        }, {
            label: 'window.Yoomount'
        });
    }

    function getYoomount() {
        return getRawYoomount().then(function (yoomount) {
            return yoomount;
        });
    }



    let smokeBootstrapPromise = null;

    function resolveRuntimeDebugBus() {
        let root = window.__CH_BOOTSTRAP_DEBUG__;
        let runtime = root && typeof root === 'object' ? root.runtime : null;
        return runtime && typeof runtime.getBus === 'function'
            ? runtime.getBus()
            : null;
    }

    async function ensureSmokeBootstrap() {
        let existingBus = resolveRuntimeDebugBus();
        if (existingBus) {
            return existingBus;
        }

        if (window.__CH_DEBUG_BUS__) {
            return window.__CH_DEBUG_BUS__;
        }

        if (smokeBootstrapPromise != null) {
            return smokeBootstrapPromise;
        }

        smokeBootstrapPromise = getYoomount()
            .then(function (yoomount) {
                return fetch('/examples/env/studio.json')
                    .then(function (response) {
                        if (!response.ok) {
                            throw new Error('Failed to load /examples/env/studio.json');
                        }
                        return response.json();
                    })
                    .then(function (jsonObject) {
                        let config = jsonObject != null && typeof jsonObject === 'object'
                            ? Object.assign({}, jsonObject)
                            : {};
                        return yoomount.startYoomountApp({
                            jsonObject: config,
                            queueTransport: '/dist/queue-worker.js'
                        });
                    });
            })
            .then(function () {
                return waitFor(function () {
                    return resolveRuntimeDebugBus() || window.__CH_DEBUG_BUS__;
                }, {
                    timeoutMs: 12000,
                    label: '__CH_BOOTSTRAP_DEBUG__.runtime.getBus()'
                });
            });

        return smokeBootstrapPromise;
    }

    function getDebugApi() {
        return waitFor(function () {
            return window.__CH_BOOTSTRAP_DEBUG__;
        }, {
            label: '__CH_BOOTSTRAP_DEBUG__'
        }).then(function (debug) {
            if (!debug || typeof debug !== 'object') {
                return debug;
            }
            return debug;
        });
    }

    function getDebugBus() {
        return ensureSmokeBootstrap();
    }

    function createSmokeReplayRecord(name, family, room, meta) {
        return {
            phase: 'send',
            normalizedName: name,
            family: family,
            room: room,
            raw: {
                head: 'job',
                body: {
                    name: name,
                    family: family,
                    room: room,
                    meta: meta != null && typeof meta === 'object' ? Object.assign({}, meta) : {}
                }
            }
        };
    }

    async function getPluginRuntimeDebugApi() {
        let debug = await getDebugApi();
        let plugins = debug && typeof debug === 'object' ? debug.plugins : null;

        if (!plugins || typeof plugins.resolvePluginInstance !== 'function') {
            throw new Error('__CH_BOOTSTRAP_DEBUG__.plugins not found');
        }

        return plugins;
    }

    async function getTabbedPanePlugin() {
        let plugins = await getPluginRuntimeDebugApi();
        let bus = await getDebugBus();
        let instanceRegistry = typeof plugins.getPluginInstanceRegistry === 'function'
            ? plugins.getPluginInstanceRegistry()
            : null;
        let tabbedPane = plugins.resolvePluginInstance({
            pluginId: 'TabbedPane'
        });

        if (!tabbedPane) {
            throw new Error('TabbedPane plugin not found');
        }

        return {
            bus: bus,
            instanceRegistry: instanceRegistry,
            tabbedPane: tabbedPane
        };
    }

    async function getSmokeRuntimeComponent(ref, label) {
        let plugins = await getPluginRuntimeDebugApi();
        let participant = plugins.resolvePluginInstance(ref);
        let component = participant && typeof participant.getComponent === 'function'
            ? participant.getComponent()
            : participant;

        if (!component) {
            throw new Error((label || 'runtime component') + ' not found');
        }

        return {
            participant: participant,
            component: component
        };
    }

    function dispatchMouse(target, type) {
        target.dispatchEvent(new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            view: window
        }));
    }

    function dispatchMouseAt(target, type, options = {}) {
        let event = new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            view: window,
            button: Number.isInteger(options.button) ? options.button : 0,
            clientX: Number.isFinite(options.clientX) ? options.clientX : 0,
            clientY: Number.isFinite(options.clientY) ? options.clientY : 0
        });
        target.dispatchEvent(event);
        return event;
    }

    function dispatchInput(target, value) {
        target.value = value;
        target.dispatchEvent(new Event('input', {
            bubbles: true,
            cancelable: true
        }));
    }

    function dispatchDrag(target, type, dataTransfer, options) {
        let event = new Event(type, {
            bubbles: true,
            cancelable: true
        });
        let settings = options || {};

        Object.defineProperty(event, 'dataTransfer', {
            value: dataTransfer,
            configurable: true
        });
        Object.defineProperty(event, 'clientX', {
            value: typeof settings.clientX === 'number' ? settings.clientX : 0,
            configurable: true
        });
        Object.defineProperty(event, 'clientY', {
            value: typeof settings.clientY === 'number' ? settings.clientY : 0,
            configurable: true
        });

        target.dispatchEvent(event);
        return event;
    }

    function getRectSnapshot(element) {
        if (!(element instanceof Element)) {
            return null;
        }

        let rect = element.getBoundingClientRect();
        return {
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
            centerX: rect.left + (rect.width / 2),
            centerY: rect.top + (rect.height / 2)
        };
    }

    function removePopupMenus() {
        Array.from(document.querySelectorAll('[data-ym-role="popup-menu-root"]')).forEach(function (element) {
            element.remove();
        });
    }

    function getVisiblePopupElements() {
        return Array.from(document.querySelectorAll('[data-ym-role="popup-menu-root"][data-ym-state-open]'));
    }

    function getVisiblePopupCount() {
        return getVisiblePopupElements().length;
    }

    function clearTabbedPane(tabbedPane) {
        let tabs = getSmokeTabs(tabbedPane).slice();
        for (let i = 0; i < tabs.length; i++) {
            let tabId = typeof tabs[i].getId === 'function' ? tabs[i].getId() : null;
            if (typeof tabId !== 'string' || tabId.length === 0) {
                continue;
            }
            if (typeof tabbedPane.closeContext === 'function') {
                closeSmokeWorkspaceContext(tabbedPane, tabId);
                continue;
            }
            if (typeof tabbedPane.removeTabById === 'function') {
                removeSmokeTabById(tabbedPane, tabId);
            }
        }
    }





    async function createStandaloneFrameRoot(yoomount, rootId) {
        await ensureSmokeRuntimeStyles();

        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let frame = new yoomount.components.Frame();

        return {
            root: root,
            frame: frame
        };
    }

    async function createStandaloneMenuBarFixture(yoomount, rootId) {
        let debug = await getDebugApi();
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let outsideButton = document.createElement('button');
        outsideButton.id = rootId + '-outside';
        outsideButton.textContent = 'outside';
        root.append(outsideButton);

        let menuBar = new debug.MenuBar();
        menuBar.setSender({
            sendMessage() {
                return true;
            }
        });

        let file = new debug.MenuBarItem();
        file.setLabel('File');
        let fileMenu = new debug.PopUpMenu();
        let fileOpen = new yoomount.components.MenuItem();
        fileOpen.setLabel('Open');
        let fileRecent = new yoomount.components.MenuItem();
        fileRecent.setLabel('Recent');
        let fileRecentMenu = new debug.PopUpMenu();
        let fileRecentProject = new yoomount.components.MenuItem();
        fileRecentProject.setLabel('Project A');
        fileRecentMenu.add(fileRecentProject);
        fileRecent.setMenu(fileRecentMenu);
        fileMenu.add(fileOpen);
        fileMenu.add(fileRecent);
        file.setMenu(fileMenu);

        let edit = new debug.MenuBarItem();
        edit.setLabel('Edit');
        let editMenu = new debug.PopUpMenu();
        let editCopy = new yoomount.components.MenuItem();
        editCopy.setLabel('Copy');
        editMenu.add(editCopy);
        edit.setMenu(editMenu);

        menuBar.add(file);
        menuBar.add(edit);
        frame.addTo('top', menuBar);
        frame.setVisible(true);

        await waitFor(function () {
            return document.getElementById(file.getId()) && document.getElementById(edit.getId());
        }, {
            timeoutMs: 4000,
            label: 'standalone menu bar roots'
        });

        return {
            root: root,
            frame: frame,
            menuBar: menuBar,
            roots: {
                file: file,
                edit: edit
            },
            menus: {
                file: fileMenu,
                edit: editMenu,
                fileRecent: fileRecentMenu
            },
            items: {
                fileOpen: fileOpen,
                fileRecent: fileRecent,
                fileRecentProject: fileRecentProject,
                editCopy: editCopy
            },
            outsideButton: outsideButton
        };
    }

    async function t11PublicApi() {
        let yoomount = await getRawYoomount();
        let debug = await getDebugApi();
        let report = {
            hasYoomountGlobal: !!window.Yoomount,
            hasDebugGlobal: !!debug,
            hasAppNamespace: typeof (yoomount && yoomount.app && yoomount.app.startYoomountApp) === 'function',
            hasBootstrapNamespace: typeof (yoomount && yoomount.bootstrap && yoomount.bootstrap.PlatformBootstrap) === 'function',
            hasDiagnoseRuntimeLayoutConfig: typeof (yoomount && yoomount.bootstrap && yoomount.bootstrap.diagnoseRuntimeLayoutConfig) === 'function',
            hasDiagnoseRuntimeThemeConfig: typeof (yoomount && yoomount.bootstrap && yoomount.bootstrap.diagnoseRuntimeThemeConfig) === 'function',
            hasBusNamespace: typeof (yoomount && yoomount.bus && yoomount.bus.classifyBusEnvelope) === 'function',
            hasSyncBusDispatchState: typeof (yoomount && yoomount.bus && yoomount.bus.syncBusDispatchState) === 'function',
            hasCreateBusMessageDiagnostics: typeof (yoomount && yoomount.bus && yoomount.bus.createBusMessageDiagnostics) === 'function',
            hasCausalityGraphWarningCodes: Array.isArray(yoomount && yoomount.bus && yoomount.bus.BUS_CAUSALITY_GRAPH_WARNING_CODES),
            hasCausalityReplayWarningCodes: Array.isArray(yoomount && yoomount.bus && yoomount.bus.BUS_CAUSALITY_REPLAY_WARNING_CODES),
            hasMergeBusCausalityPolicyConfig: typeof (yoomount && yoomount.bus && yoomount.bus.mergeBusCausalityPolicyConfig) === 'function',
            hasCreateBusRecorderSummary: typeof (yoomount && yoomount.bus && yoomount.bus.createBusRecorderSummary) === 'function',
            hasCreateBusReplayFilterSummary: typeof (yoomount && yoomount.bus && yoomount.bus.createBusReplayFilterSummary) === 'function',
            hasCreateBusReplayPolicyDiagnostics: typeof (yoomount && yoomount.bus && yoomount.bus.createBusReplayPolicyDiagnostics) === 'function',
            hasCreateBusReplayPreflightSummary: typeof (yoomount && yoomount.bus && yoomount.bus.createBusReplayPreflightSummary) === 'function',
            hasRoomPathMatcher: typeof (yoomount && yoomount.bus && yoomount.bus.matchRoomRule) === 'function',
            hasDomBoundExternalPlugin: typeof (yoomount && yoomount.bus && yoomount.bus.DomBoundExternalPlugin) === 'function',
            hasDomBoundExternalPluginInstanceId: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.getInstanceId
            ) === 'function',
            hasDomBoundExternalPluginRuntimeRoom: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.getRuntimeRoom
            ) === 'function',
            hasDomBoundExternalPluginDescriptorNormalizer: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.normalizeTransportDescriptors
            ) === 'function',
            hasDomBoundExternalPluginOwnerContextMeta: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.createOwnerContextMeta
            ) === 'function',
            hasDomBoundExternalPluginCommandMeta: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.createCommandMeta
            ) === 'function',
            hasDomBoundExternalPluginMessageMeta: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.getMessageMetaValue
            ) === 'function',
            hasDomBoundExternalPluginPublishFact: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.publishFact
            ) === 'function',
            hasDomBoundExternalPluginPublishOwnerContextFact: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.publishOwnerContextFact
            ) === 'function',
            hasDomBoundExternalPluginSendCommand: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.sendCommand
            ) === 'function',
            hasDomBoundExternalPluginSendCommandTo: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.DomBoundExternalPlugin &&
                yoomount.bus.DomBoundExternalPlugin.prototype.sendCommandTo
            ) === 'function',
            externalPluginHostShowIntent: yoomount && yoomount.bus
                ? yoomount.bus.EXTERNAL_PLUGIN_HOST_SHOW
                : null,
            externalPluginHostHideIntent: yoomount && yoomount.bus
                ? yoomount.bus.EXTERNAL_PLUGIN_HOST_HIDE
                : null,
            externalPluginHostToggleIntent: yoomount && yoomount.bus
                ? yoomount.bus.EXTERNAL_PLUGIN_HOST_TOGGLE
                : null,
            hasExternalPluginHostVisibilityClassifier: typeof (
                yoomount &&
                yoomount.bus &&
                yoomount.bus.isExternalPluginHostVisibilityMessageName
            ) === 'function',
            hasComponentsNamespace: typeof (yoomount && yoomount.components && yoomount.components.Frame) === 'function',
            hasDndTemplateDiagnostics: typeof (
                yoomount &&
                yoomount.components &&
                yoomount.components.createDndTemplateDiagnostics
            ) === 'function',
            hasFrameOperationNoticeNormalizer: typeof (
                yoomount &&
                yoomount.components &&
                yoomount.components.normalizeFrameOperationNotice
            ) === 'function',
            frameOperationNoticeChanged: yoomount && yoomount.components
                ? yoomount.components.FRAME_OPERATION_NOTICE_CHANGED
                : null,
            frameBeginOperationNoticeIntent: yoomount && yoomount.components
                ? yoomount.components.FRAME_BEGIN_OPERATION_NOTICE
                : null,
            frameOperationNoticeDescriptorTransient: yoomount
                && yoomount.components
                && typeof yoomount.components.resolveFrameIntentDescriptor === 'function'
                && yoomount.components.resolveFrameIntentDescriptor(yoomount.components.FRAME_BEGIN_OPERATION_NOTICE)
                ? yoomount.components.resolveFrameIntentDescriptor(yoomount.components.FRAME_BEGIN_OPERATION_NOTICE).transient
                : null,
            hasThemeNamespace: typeof (yoomount && yoomount.theme && yoomount.theme.ThemeManager) === 'function',
            hasThemeCreateRoleTemplate: typeof (yoomount && yoomount.theme && yoomount.theme.createRoleTemplate) === 'function',
            hasThemeDiagnostics: typeof (yoomount && yoomount.theme && yoomount.theme.diagnoseRuntimeThemeConfig) === 'function',
            hasThemePackResolver: typeof (yoomount && yoomount.theme && yoomount.theme.resolveRuntimeThemePackTemplateDescriptors) === 'function',
            studioThemeStyleHref: yoomount && yoomount.theme
                ? yoomount.theme.STUDIO_THEME_STYLE_HREF
                : null,
            hasNoComponentsThemeManagerAlias: typeof (yoomount && yoomount.components && yoomount.components.ThemeManager) === 'undefined',
            hasNoComponentsCreateRoleTemplateAlias: typeof (yoomount && yoomount.components && yoomount.components.createRoleTemplate) === 'undefined',
            hasActiveDocumentRouter: typeof (yoomount && yoomount.components && yoomount.components.ActiveDocumentRouter) === 'function',
            hasActiveDocumentContributionBinder: typeof (yoomount && yoomount.components && yoomount.components.ActiveDocumentContributionBinder) === 'function',
            hasActiveDocumentMenuBinder: typeof (yoomount && yoomount.components && yoomount.components.ActiveDocumentMenuBinder) === 'function',
            hasMenuBar: typeof (yoomount && yoomount.components && yoomount.components.MenuBar) === 'function',
            hasModalDialog: typeof (yoomount && yoomount.components && yoomount.components.ModalDialog) === 'function',
            hasDocumentSession: typeof (yoomount && yoomount.components && yoomount.components.DocumentSession) === 'function',
            hasDocumentSessionManager: typeof (yoomount && yoomount.components && yoomount.components.DocumentSessionManager) === 'function',
            hasEditorCommandRegistry: typeof (yoomount && yoomount.components && yoomount.components.EditorCommandRegistry) === 'function',
            hasEditorCommandRuntime: typeof (yoomount && yoomount.components && yoomount.components.EditorCommandRuntime) === 'function',
            hasEditorEventLogRuntime: typeof (yoomount && yoomount.components && yoomount.components.EditorEventLogRuntime) === 'function',
            hasEditorUndoRuntime: typeof (yoomount && yoomount.components && yoomount.components.EditorUndoRuntime) === 'function',
            hasTaskRuntime: typeof (yoomount && yoomount.components && yoomount.components.TaskRuntime) === 'function',
            hasPlanningNamespace: typeof (yoomount && yoomount.planning && yoomount.planning.PlanRequestBuilder) === 'function',
            hasPlanningValidator: typeof (yoomount && yoomount.planning && yoomount.planning.PlanValidator) === 'function',
            hasPlanningExecutor: typeof (yoomount && yoomount.planning && yoomount.planning.PlanExecutor) === 'function',
            hasPlanningRemoteAdapter: typeof (yoomount && yoomount.planning && yoomount.planning.PlanningRemoteAdapter) === 'function',
            hasFetchPlanningRemoteAdapter: typeof (yoomount && yoomount.planning && yoomount.planning.FetchPlanningRemoteAdapter) === 'function',
            hasWorkerPlanningRemoteAdapter: typeof (yoomount && yoomount.planning && yoomount.planning.WorkerPlanningRemoteAdapter) === 'function',
            hasPlanningPlugin: typeof (yoomount && yoomount.planning && yoomount.planning.PlanningPlugin) === 'function',
            hasNoLegacyNamespace: typeof (yoomount && yoomount.legacy) === 'undefined',
            debugHasNoLegacyNamespace: typeof (debug && debug.legacy) === 'undefined',
            hasNoLegacyBuiltinDocumentWorkbenchInstaller: typeof (yoomount && yoomount.bootstrap && yoomount.bootstrap.BuiltinDocumentWorkbenchInstaller) !== 'function',
            hasNoLegacyContributionPanelCard: typeof (yoomount && yoomount.components && yoomount.components.ContributionPanelCard) !== 'function',
            hasNoLegacyContributionPanelHost: typeof (yoomount && yoomount.components && yoomount.components.ContributionPanelHost) !== 'function',
            hasNoLegacyContributionRegistry: typeof (yoomount && yoomount.components && yoomount.components.ContributionRegistry) !== 'function',
            hasNoLegacyContributionToolButton: typeof (yoomount && yoomount.components && yoomount.components.ContributionToolButton) !== 'function',
            hasNoLegacyWorkspaceDocumentEditor: typeof (yoomount && yoomount.components && yoomount.components.WorkspaceDocumentEditor) !== 'function',
            hasNoLegacyTemplateHtmlWorkbench: typeof (yoomount && yoomount.components && yoomount.components.TemplateHtmlWorkbench) !== 'function',
            hasNoLegacyStudioTemplateEditor: typeof (yoomount && yoomount.components && yoomount.components.StudioTemplateEditor) !== 'function',
            hasNoLegacyWorkspaceIntents: typeof (yoomount && yoomount.components && yoomount.components.WORKSPACE_INTENTS) === 'undefined',
            flatStartAvailable: typeof (yoomount && yoomount.startYoomountApp) === 'function',
            debugBootstrapMirrorsYoomount: yoomount && debug && yoomount.bootstrap.PlatformBootstrap === debug.bootstrap.PlatformBootstrap,
            debugBusMirrorsYoomount: yoomount && debug && yoomount.bus.Bus === debug.bus.Bus,
            debugComponentsMirrorsYoomount: yoomount && debug && yoomount.components.TabbedPane === debug.components.TabbedPane,
            debugThemeMirrorsYoomount: yoomount && debug && yoomount.theme.ThemeManager === debug.theme.ThemeManager,
            debugContributionBinderMirrorsYoomount: yoomount && debug && yoomount.components.ActiveDocumentContributionBinder === debug.components.ActiveDocumentContributionBinder,
            debugMenuBinderMirrorsYoomount: yoomount && debug && yoomount.components.ActiveDocumentMenuBinder === debug.components.ActiveDocumentMenuBinder,
            debugPlanningMirrorsYoomount: yoomount && debug && yoomount.planning.PlanRequestBuilder === debug.planning.PlanRequestBuilder,
            debugPlanningValidatorMirrorsYoomount: yoomount && debug && yoomount.planning.PlanValidator === debug.planning.PlanValidator,
            debugPlanningExecutorMirrorsYoomount: yoomount && debug && yoomount.planning.PlanExecutor === debug.planning.PlanExecutor,
            debugPlanningRemoteAdapterMirrorsYoomount: yoomount && debug && yoomount.planning.PlanningRemoteAdapter === debug.planning.PlanningRemoteAdapter,
            debugFetchPlanningRemoteAdapterMirrorsYoomount: yoomount && debug && yoomount.planning.FetchPlanningRemoteAdapter === debug.planning.FetchPlanningRemoteAdapter,
            debugWorkerPlanningRemoteAdapterMirrorsYoomount: yoomount && debug && yoomount.planning.WorkerPlanningRemoteAdapter === debug.planning.WorkerPlanningRemoteAdapter,
            debugPlanningPluginMirrorsYoomount: yoomount && debug && yoomount.planning.PlanningPlugin === debug.planning.PlanningPlugin,
            planningActiveAlias: yoomount && yoomount.planning
                ? yoomount.planning.ACTIVE_CONTEXT_ALIAS
                : null,
            planningRunLocalMessage: yoomount && yoomount.planning && yoomount.planning.PLANNING_MESSAGE_NAMES
                ? yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_LOCAL
                : null,
            planningRunRemoteMessage: yoomount && yoomount.planning && yoomount.planning.PLANNING_MESSAGE_NAMES
                ? yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_REMOTE
                : null,
            hasNoPlanningRegisterEditorViewIntent: typeof (yoomount && yoomount.planning && yoomount.planning.WORKSPACE_REGISTER_EDITOR_VIEW) === 'undefined',
            hasNoPlanningUnregisterEditorViewIntent: typeof (yoomount && yoomount.planning && yoomount.planning.WORKSPACE_UNREGISTER_EDITOR_VIEW) === 'undefined',
            planningIntentKeys: yoomount && yoomount.planning && yoomount.planning.WORKSPACE_INTENTS
                ? Object.keys(yoomount.planning.WORKSPACE_INTENTS).sort()
                : [],
            taskQueuedStatus: yoomount && yoomount.components && yoomount.components.TASK_STATUSES
                ? yoomount.components.TASK_STATUSES.QUEUED
                : null,
            undoCaptureEntryType: yoomount && yoomount.components && yoomount.components.EDITOR_UNDO_ENTRY_TYPES
                ? yoomount.components.EDITOR_UNDO_ENTRY_TYPES.CAPTURE
                : null,
            palettesMoveSlotIntent: yoomount && yoomount.components
                ? yoomount.components.PALETTES_MOVE_SLOT
                : null,
            palettesSelectSlotIntent: yoomount && yoomount.components
                ? yoomount.components.PALETTES_SELECT_SLOT
                : null,
            palettesToggleSlotSelectionIntent: yoomount && yoomount.components
                ? yoomount.components.PALETTES_TOGGLE_SLOT_SELECTION
                : null,
            palettesSetSizeModeIntent: yoomount && yoomount.components
                ? yoomount.components.PALETTES_SET_SIZE_MODE
                : null,
            instrumentsSelectItemIntent: yoomount && yoomount.components
                ? yoomount.components.INSTRUMENTS_SELECT_ITEM
                : null,
            instrumentsMoveItemIntent: yoomount && yoomount.components
                ? yoomount.components.INSTRUMENTS_MOVE_ITEM
                : null,
            modalDialogOpenIntent: yoomount && yoomount.components
                ? yoomount.components.MODAL_DIALOG_OPEN
                : null,
            modalDialogSelectContentIntent: yoomount && yoomount.components
                ? yoomount.components.MODAL_DIALOG_SELECT_CONTENT
                : null,
            tabbedPaneActiveContextFact: yoomount && yoomount.components
                ? yoomount.components.TABBED_PANE_ACTIVE_CONTEXT_CHANGED
                : null,
            ok: false
        };

        report.ok =
            report.hasYoomountGlobal === true &&
            report.hasDebugGlobal === true &&
            report.hasAppNamespace === true &&
            report.hasBootstrapNamespace === true &&
            report.hasDiagnoseRuntimeLayoutConfig === true &&
            report.hasDiagnoseRuntimeThemeConfig === true &&
            report.hasBusNamespace === true &&
            report.hasSyncBusDispatchState === true &&
            report.hasCreateBusMessageDiagnostics === true &&
            report.hasCausalityGraphWarningCodes === true &&
            report.hasCausalityReplayWarningCodes === true &&
            report.hasMergeBusCausalityPolicyConfig === true &&
            report.hasCreateBusRecorderSummary === true &&
            report.hasCreateBusReplayFilterSummary === true &&
            report.hasCreateBusReplayPolicyDiagnostics === true &&
            report.hasCreateBusReplayPreflightSummary === true &&
            report.hasRoomPathMatcher === true &&
            report.hasDomBoundExternalPlugin === true &&
            report.hasDomBoundExternalPluginInstanceId === true &&
            report.hasDomBoundExternalPluginRuntimeRoom === true &&
            report.hasDomBoundExternalPluginDescriptorNormalizer === true &&
            report.hasDomBoundExternalPluginOwnerContextMeta === true &&
            report.hasDomBoundExternalPluginCommandMeta === true &&
            report.hasDomBoundExternalPluginMessageMeta === true &&
            report.hasDomBoundExternalPluginPublishFact === true &&
            report.hasDomBoundExternalPluginPublishOwnerContextFact === true &&
            report.hasDomBoundExternalPluginSendCommand === true &&
            report.hasDomBoundExternalPluginSendCommandTo === true &&
            report.externalPluginHostShowIntent === 'EXTERNAL_PLUGIN_HOST_SHOW' &&
            report.externalPluginHostHideIntent === 'EXTERNAL_PLUGIN_HOST_HIDE' &&
            report.externalPluginHostToggleIntent === 'EXTERNAL_PLUGIN_HOST_TOGGLE' &&
            report.hasExternalPluginHostVisibilityClassifier === true &&
            report.hasComponentsNamespace === true &&
            report.hasDndTemplateDiagnostics === true &&
            report.hasFrameOperationNoticeNormalizer === true &&
            report.frameOperationNoticeChanged === 'FRAME_OPERATION_NOTICE_CHANGED' &&
            report.frameBeginOperationNoticeIntent === 'FRAME_BEGIN_OPERATION_NOTICE' &&
            report.frameOperationNoticeDescriptorTransient === true &&
            report.hasThemeNamespace === true &&
            report.hasThemeCreateRoleTemplate === true &&
            report.hasThemeDiagnostics === true &&
            report.hasThemePackResolver === true &&
            report.studioThemeStyleHref === '/src/themes/studio/style.css' &&
            report.hasNoComponentsThemeManagerAlias === true &&
            report.hasNoComponentsCreateRoleTemplateAlias === true &&
            report.hasActiveDocumentRouter === false &&
            report.hasActiveDocumentContributionBinder === false &&
            report.hasActiveDocumentMenuBinder === false &&
            report.hasMenuBar === true &&
            report.hasDocumentSession === false &&
            report.hasDocumentSessionManager === false &&
            report.hasEditorCommandRegistry === false &&
            report.hasEditorCommandRuntime === false &&
            report.hasEditorEventLogRuntime === false &&
            report.hasEditorUndoRuntime === true &&
            report.hasTaskRuntime === true &&
            report.hasPlanningNamespace === true &&
            report.hasPlanningValidator === true &&
            report.hasPlanningExecutor === true &&
            report.hasPlanningRemoteAdapter === true &&
            report.hasFetchPlanningRemoteAdapter === true &&
            report.hasWorkerPlanningRemoteAdapter === true &&
            report.hasPlanningPlugin === true &&
            report.hasNoLegacyNamespace === true &&
            report.debugHasNoLegacyNamespace === true &&
            report.hasNoLegacyBuiltinDocumentWorkbenchInstaller === true &&
            report.hasNoLegacyContributionPanelCard === true &&
            report.hasNoLegacyContributionPanelHost === true &&
            report.hasNoLegacyContributionRegistry === true &&
            report.hasNoLegacyContributionToolButton === true &&
            report.hasNoLegacyWorkspaceDocumentEditor === true &&
            report.hasNoLegacyTemplateHtmlWorkbench === true &&
            report.hasNoLegacyStudioTemplateEditor === true &&
            report.hasNoLegacyWorkspaceIntents === true &&
            report.flatStartAvailable === true &&
            report.hasModalDialog === true &&
            report.debugBootstrapMirrorsYoomount === true &&
            report.debugBusMirrorsYoomount === true &&
            report.debugComponentsMirrorsYoomount === true &&
            report.debugThemeMirrorsYoomount === true &&
            report.debugContributionBinderMirrorsYoomount === true &&
            report.debugMenuBinderMirrorsYoomount === true &&
            report.debugPlanningMirrorsYoomount === true &&
            report.debugPlanningValidatorMirrorsYoomount === true &&
            report.debugPlanningExecutorMirrorsYoomount === true &&
            report.debugPlanningRemoteAdapterMirrorsYoomount === true &&
            report.debugFetchPlanningRemoteAdapterMirrorsYoomount === true &&
            report.debugWorkerPlanningRemoteAdapterMirrorsYoomount === true &&
            report.debugPlanningPluginMirrorsYoomount === true &&
            report.planningActiveAlias === '@active' &&
            report.planningRunLocalMessage === 'PLANNING_RUN_LOCAL' &&
            report.planningRunRemoteMessage === 'PLANNING_RUN_REMOTE' &&
            report.hasNoPlanningRegisterEditorViewIntent === true &&
            report.hasNoPlanningUnregisterEditorViewIntent === true &&
            report.planningIntentKeys.join(',') === 'CLOSE_ACTIVE_CONTEXT,CLOSE_CONTEXT,OPEN_CONTEXT,SELECT_CONTEXT,SET_ACTIVE_VIEW' &&
            report.taskQueuedStatus === 'queued' &&
            report.undoCaptureEntryType === 'undo:capture' &&
            report.palettesMoveSlotIntent === 'PALETTES_MOVE_SLOT' &&
            report.palettesSelectSlotIntent === 'PALETTES_SELECT_SLOT' &&
            report.palettesToggleSlotSelectionIntent === 'PALETTES_TOGGLE_SLOT_SELECTION' &&
            report.palettesSetSizeModeIntent === 'PALETTES_SET_SIZE_MODE' &&
            report.instrumentsSelectItemIntent === 'INSTRUMENTS_SELECT_ITEM' &&
            report.instrumentsMoveItemIntent === 'INSTRUMENTS_MOVE_ITEM' &&
            report.modalDialogOpenIntent === 'MODAL_DIALOG_OPEN' &&
            report.modalDialogSelectContentIntent === 'MODAL_DIALOG_SELECT_CONTENT' &&
            report.tabbedPaneActiveContextFact === 'TABBED_PANE_ACTIVE_CONTEXT_CHANGED';

        return report;
    }














    async function t5PlatformBootstrap() {
        let yoomount = await getYoomount();
        let previousDebugBus = window.__CH_DEBUG_BUS__;
        let rootId = 'ch-t5-bootstrap-smoke-root';
        let root = document.getElementById(rootId);
        if (root) {
            root.remove();
        }

        root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let bootstrap = new yoomount.bootstrap.PlatformBootstrap({
            frameFactory() {
                return new yoomount.components.Frame();
            }
        });

        let result = await bootstrap.start({
            jsonObject: {
                name: 'Probe',
                title: 'Probe',
                description: 'T5 smoke',
                theme: {
                    templatePack: 'studio'
                },
                layout: {
                    children: []
                },
                plugins: {
                    catalog: [],
                    assembly: []
                },
                styles: {}
            },
            queueTransport: '/dist/queue-worker.js'
        });

        let frame = result.frame;
        let runtimeConfig = frame.getRuntimeConfig();
        let pluginAssemblyConfig = runtimeConfig != null && typeof runtimeConfig.getPluginAssemblyConfig === 'function'
            ? runtimeConfig.getPluginAssemblyConfig()
            : null;
        let exported = frame != null && typeof frame.toConfig === 'function'
            ? frame.toConfig()
            : null;
        let report = {
            hasRuntimeConfig: !!runtimeConfig,
            queueTransport: runtimeConfig ? runtimeConfig.getQueueTransportConfig() : null,
            pluginsCount: Array.isArray(pluginAssemblyConfig != null ? pluginAssemblyConfig.assembly : null)
                ? pluginAssemblyConfig.assembly.length
                : null,
            rootRendered: document.getElementById(frame.getId()) != null,
            busAvailable: !!(frame.getUI() && frame.getUI().bus),
            exportedName: exported != null ? exported.name : null,
            exportedHasLayout: exported != null && exported.layout != null && typeof exported.layout === 'object',
            exportedHasNoTopLevelChildren: exported != null && !Object.prototype.hasOwnProperty.call(exported, 'children'),
            exportedThemePack: exported != null && exported.theme != null ? exported.theme.templatePack : null,
            exportedThemeHasNoTemplates: exported != null &&
                exported.theme != null &&
                !Object.prototype.hasOwnProperty.call(exported.theme, 'templates'),
            exportedPluginsCount: Array.isArray(
                exported != null &&
                exported.plugins != null &&
                exported.plugins.assembly != null
                    ? exported.plugins.assembly
                    : null
            )
                ? exported.plugins.assembly.length
                : null,
            ok: false
        };

        report.ok =
            report.hasRuntimeConfig === true &&
            report.queueTransport != null &&
            report.queueTransport.type === 'worker' &&
            report.queueTransport.url === '/dist/queue-worker.js' &&
            report.pluginsCount === 0 &&
            report.rootRendered === true &&
            report.busAvailable === true &&
            report.exportedName === 'Probe' &&
            report.exportedHasLayout === true &&
            report.exportedHasNoTopLevelChildren === true &&
            report.exportedThemePack === 'studio' &&
            report.exportedThemeHasNoTemplates === true &&
            report.exportedPluginsCount === 0;

        frame.setVisible(false);
        root.remove();
        window.__CH_DEBUG_BUS__ = previousDebugBus;
        return report;
    }

    async function t5AlternateProductShellLayout() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        let previousDebugBus = window.__CH_DEBUG_BUS__;
        let rootId = 'ch-t5-alternate-shell-smoke-root';
        let root = document.getElementById(rootId);
        if (root) {
            root.remove();
        }

        root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let bootstrap = new yoomount.bootstrap.PlatformBootstrap({
            frameFactory() {
                return new yoomount.components.Frame();
            },
            queueTransportFactory() {
                return new yoomount.bus.LocalAsyncQueueTransport();
            }
        });

        let runtime = null;

        function collectConfigComponents(node, output) {
            if (node == null || typeof node !== 'object') {
                return;
            }

            if (typeof node.component === 'string') {
                output.push(node.component);
            }

            if (node.layout != null && typeof node.layout === 'object') {
                collectConfigComponents(node.layout, output);
            }

            if (Array.isArray(node.children)) {
                for (let i = 0; i < node.children.length; i++) {
                    collectConfigComponents(node.children[i], output);
                }
            }
        }

        function hasTreeRow(rows, expected) {
            if (!Array.isArray(rows)) {
                return false;
            }

            return rows.some(function (row) {
                if (row == null || typeof row !== 'object') {
                    return false;
                }

                return Object.keys(expected).every(function (key) {
                    return row[key] === expected[key];
                });
            });
        }

        try {
            runtime = await bootstrap.start({
                jsonObject: {
                    name: 'alternate-shell-smoke',
                    title: 'Alternate Shell Smoke',
                    mountSelector: '#' + rootId,
                    theme: {
                        templatePack: 'studio'
                    },
                    platform: {
                        builtinDocumentWorkbench: {
                            enabled: false
                        }
                    },
                    plugins: {
                        catalog: [],
                        assembly: []
                    },
                    layout: {
                        runtime: {
                            pluginId: 'AltRootFrame',
                            instanceId: 'altRootFrame',
                            room: 'alt.frame'
                        },
                        children: [{
                            component: 'SplitPane',
                            role: 'center',
                            runtime: {
                                pluginId: 'AltWorkspaceSplit',
                                instanceId: 'altWorkspaceSplit',
                                room: 'alt.workspace.layout'
                            },
                            state: {
                                panes: [{
                                    id: 'preview',
                                    sizePx: 520,
                                    minSizePx: 240
                                }, {
                                    id: 'inspector',
                                    minSizePx: 160
                                }]
                            },
                            children: [{
                                component: 'TabbedPane',
                                role: 'pane:preview',
                                runtime: {
                                    pluginId: 'PreviewTabs',
                                    instanceId: 'previewTabs',
                                    room: 'alt.preview.tabs'
                                },
                                state: {
                                    activeContextId: 'page',
                                    contexts: [{
                                        contextId: 'page',
                                        title: 'Page'
                                    }, {
                                        contextId: 'data',
                                        title: 'Data'
                                    }]
                                }
                            }, {
                                component: 'Palettes',
                                role: 'pane:inspector',
                                runtime: {
                                    pluginId: 'InspectorPalettes',
                                    instanceId: 'inspectorPalettes',
                                    room: 'alt.inspector.panels'
                                },
                                state: {
                                    position: 'right',
                                    slots: [{
                                        id: 'selection',
                                        target: {
                                            pluginId: 'SelectionInspector',
                                            instanceId: 'selectionInspector'
                                        }
                                    }]
                                }
                            }]
                        }, {
                            component: 'TabbedPane',
                            role: 'bottom',
                            runtime: {
                                pluginId: 'FooterTabs',
                                instanceId: 'footerTabs',
                                room: 'alt.footer.tabs'
                            },
                            state: {
                                activeContextId: 'log',
                                contexts: [{
                                    contextId: 'log',
                                    title: 'Log'
                                }]
                            }
                        }]
                    },
                    styles: {}
                }
            });

            let frame = runtime != null ? runtime.frame : null;
            await waitFor(function () {
                return frame != null && document.getElementById(frame.getId());
            }, {
                timeoutMs: 8000,
                label: 'alternate product shell smoke frame'
            });

            let rootSplit = frame != null && typeof frame.getChildByRuntimeTarget === 'function'
                ? frame.getChildByRuntimeTarget({
                    pluginId: 'AltWorkspaceSplit',
                    instanceId: 'altWorkspaceSplit'
                }, 'center')
                : null;
            let previewTabs = rootSplit != null && typeof rootSplit.getChildByRuntimeTarget === 'function'
                ? rootSplit.getChildByRuntimeTarget({
                    pluginId: 'PreviewTabs',
                    instanceId: 'previewTabs'
                }, 'preview')
                : null;
            let inspectorPalettes = rootSplit != null && typeof rootSplit.getChildByRuntimeTarget === 'function'
                ? rootSplit.getChildByRuntimeTarget({
                    pluginId: 'InspectorPalettes',
                    instanceId: 'inspectorPalettes'
                }, 'inspector')
                : null;
            let footerTabs = frame != null && typeof frame.getChildByRuntimeTarget === 'function'
                ? frame.getChildByRuntimeTarget({
                    pluginId: 'FooterTabs',
                    instanceId: 'footerTabs'
                }, 'bottom')
                : null;
            let exported = frame != null && typeof frame.toConfig === 'function'
                ? frame.toConfig()
                : null;
            let exportedComponents = [];
            collectConfigComponents(exported, exportedComponents);

            let bootstrapDebug = window.__CH_BOOTSTRAP_DEBUG__;
            let createRuntimeDebugApi = bootstrapDebug != null &&
                bootstrapDebug.app != null &&
                typeof bootstrapDebug.app.createRuntimeDebugApi === 'function'
                ? bootstrapDebug.app.createRuntimeDebugApi
                : null;
            let debugApi = typeof createRuntimeDebugApi === 'function'
                ? createRuntimeDebugApi(function () {
                    return runtime;
                })
                : null;
            let componentTreeRows = debugApi != null && typeof debugApi.getComponentTreeRows === 'function'
                ? debugApi.getComponentTreeRows()
                : [];
            let roomMapRows = debugApi != null && typeof debugApi.getRoomMapRows === 'function'
                ? debugApi.getRoomMapRows()
                : [];
            let roomRows = {};
            for (let i = 0; i < roomMapRows.length; i++) {
                let row = roomMapRows[i];
                if (row != null && typeof row.roomKey === 'string') {
                    roomRows[row.roomKey] = row;
                }
            }

            let previewContextIds = previewTabs != null && typeof previewTabs.getContextDescriptors === 'function'
                ? previewTabs.getContextDescriptors().map(function (descriptor) {
                    return descriptor.contextId;
                })
                : [];
            let inspectorSlotIds = inspectorPalettes != null &&
                typeof inspectorPalettes.getSlotDescriptors === 'function'
                ? inspectorPalettes.getSlotDescriptors().map(function (descriptor) {
                    return descriptor.id;
                })
                : [];
            let footerContextIds = footerTabs != null && typeof footerTabs.getContextDescriptors === 'function'
                ? footerTabs.getContextDescriptors().map(function (descriptor) {
                    return descriptor.contextId;
                })
                : [];
            let componentNames = Array.isArray(componentTreeRows)
                ? componentTreeRows.map(function (row) {
                    return row != null ? row.configName : null;
                }).filter(Boolean)
                : [];

            let report = {
                hasFrame: frame != null,
                hasRootSplit: rootSplit != null,
                rootPaneIds: rootSplit != null && typeof rootSplit.getPaneIds === 'function'
                    ? rootSplit.getPaneIds()
                    : [],
                hasPreviewTabs: previewTabs != null,
                previewContextIds: previewContextIds,
                previewActiveContextId: previewTabs != null && typeof previewTabs.getActiveContextId === 'function'
                    ? previewTabs.getActiveContextId()
                    : null,
                hasInspectorPalettes: inspectorPalettes != null,
                inspectorSlotIds: inspectorSlotIds,
                hasFooterTabs: footerTabs != null,
                footerContextIds: footerContextIds,
                topChildrenCount: frame != null && typeof frame.getChildrenInRole === 'function'
                    ? frame.getChildrenInRole('top').length
                    : null,
                componentTreeRowCount: Array.isArray(componentTreeRows) ? componentTreeRows.length : null,
                componentTreeHasMenuBar: componentNames.includes('MenuBar'),
                componentTreeHasExpectedTargets:
                    hasTreeRow(componentTreeRows, {
                        path: 'frame',
                        pluginId: 'AltRootFrame',
                        instanceId: 'altRootFrame',
                        room: 'alt.frame'
                    }) &&
                    hasTreeRow(componentTreeRows, {
                        path: 'frame/center[0]',
                        pluginId: 'AltWorkspaceSplit',
                        instanceId: 'altWorkspaceSplit',
                        room: 'alt.workspace.layout'
                    }) &&
                    hasTreeRow(componentTreeRows, {
                        path: 'frame/center[0]/pane:preview[0]',
                        pluginId: 'PreviewTabs',
                        instanceId: 'previewTabs',
                        room: 'alt.preview.tabs'
                    }) &&
                    hasTreeRow(componentTreeRows, {
                        path: 'frame/center[0]/pane:inspector[0]',
                        pluginId: 'InspectorPalettes',
                        instanceId: 'inspectorPalettes',
                        room: 'alt.inspector.panels'
                    }) &&
                    hasTreeRow(componentTreeRows, {
                        path: 'frame/bottom[0]',
                        pluginId: 'FooterTabs',
                        instanceId: 'footerTabs',
                        room: 'alt.footer.tabs'
                    }),
                exportedHasNoTopLevelChildren: exported != null &&
                    !Object.prototype.hasOwnProperty.call(exported, 'children'),
                exportedHasNoTopLevelRuntime: exported != null &&
                    !Object.prototype.hasOwnProperty.call(exported, 'runtime'),
                exportedChildrenCount: exported != null &&
                    exported.layout != null &&
                    Array.isArray(exported.layout.children)
                    ? exported.layout.children.length
                    : null,
                exportedHasNoMenuBar: !exportedComponents.includes('MenuBar'),
                previewRoomComponents: roomRows['alt.preview.tabs'] != null
                    ? roomRows['alt.preview.tabs'].components
                    : null,
                inspectorRoomComponents: roomRows['alt.inspector.panels'] != null
                    ? roomRows['alt.inspector.panels'].components
                    : null,
                footerRoomComponents: roomRows['alt.footer.tabs'] != null
                    ? roomRows['alt.footer.tabs'].components
                    : null,
                ok: false
            };

            report.ok =
                report.hasFrame === true &&
                report.hasRootSplit === true &&
                report.rootPaneIds.join(',') === 'preview,inspector' &&
                report.hasPreviewTabs === true &&
                report.previewContextIds.join(',') === 'page,data' &&
                report.previewActiveContextId === 'page' &&
                report.hasInspectorPalettes === true &&
                report.inspectorSlotIds.join(',') === 'selection' &&
                report.hasFooterTabs === true &&
                report.footerContextIds.join(',') === 'log' &&
                report.topChildrenCount === 0 &&
                report.componentTreeRowCount >= 6 &&
                report.componentTreeHasMenuBar === false &&
                report.componentTreeHasExpectedTargets === true &&
                report.exportedHasNoTopLevelChildren === true &&
                report.exportedHasNoTopLevelRuntime === true &&
                report.exportedChildrenCount === 2 &&
                report.exportedHasNoMenuBar === true &&
                Number.isInteger(report.previewRoomComponents) &&
                report.previewRoomComponents >= 1 &&
                Number.isInteger(report.inspectorRoomComponents) &&
                report.inspectorRoomComponents >= 1 &&
                Number.isInteger(report.footerRoomComponents) &&
                report.footerRoomComponents >= 1;

            return report;
        } finally {
            if (runtime != null && runtime.frame != null) {
                let frameElement = runtime.frame.getHtml && runtime.frame.getHtml().get
                    ? runtime.frame.getHtml().get()
                    : null;
                runtime.frame.setVisible(false);
                if (frameElement instanceof Element && frameElement.parentNode != null) {
                    frameElement.parentNode.removeChild(frameElement);
                }
            }
            root.remove();
            window.__CH_DEBUG_BUS__ = previousDebugBus;
        }
    }

    async function t18ExternalReactLikePluginLifecycle() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        const PLUGIN_ID = 'SmokeReactLikeEditor';
        const INSTANCE_ID = 'smokeReactEditor';
        const HOST_PLUGIN_ID = 'SmokeReactLikeHost';
        const HOST_INSTANCE_ID = 'smokeReactLikeHost';
        const UPDATE_MESSAGE = 'SMOKE_REACT_LIKE_SET_MARKDOWN';
        const READY_MESSAGE = 'SMOKE_REACT_LIKE_READY';
        const CONTENT_CHANGED_MESSAGE = 'SMOKE_REACT_LIKE_CONTENT_CHANGED';
        const ROOM = 'workspace.smoke.external.editor';
        const HOST_ROOM = 'workspace.smoke.external.host';
        const markdown = '# Desktop markdown smoke';
        const MONITOR_PLUGIN_ID = 'SmokeReactLikeMonitor';
        let target = {
            pluginId: PLUGIN_ID,
            instanceId: INSTANCE_ID
        };
        let previousDebugBus = window.__CH_DEBUG_BUS__;
        let previousProbe = window.__YM_SMOKE_EXTERNAL_REACT_LIKE__;
        window.__YM_SMOKE_EXTERNAL_REACT_LIKE__ = {
            events: []
        };

        let bootstrap = new yoomount.bootstrap.PlatformBootstrap({
            frameFactory() {
                return new yoomount.components.Frame();
            },
            queueTransportFactory() {
                return new yoomount.bus.LocalAsyncQueueTransport();
            }
        });

        let runtime = null;
        let monitorPlugin = null;
        let monitorEvents = [];
        let report = {
            ok: false
        };

        function cloneEvent(value) {
            try {
                return JSON.parse(JSON.stringify(value));
            } catch (error) {
                return value;
            }
        }

        function createMonitorPlugin() {
            function handleMessage(event) {
                monitorEvents.push(cloneEvent({
                    name: event != null ? event.name : null,
                    family: event != null ? event.family : null,
                    room: event != null ? event.room : null,
                    meta: event != null ? event.meta : null
                }));
                return true;
            }

            return {
                getName() {
                    return MONITOR_PLUGIN_ID;
                },
                getType() {
                    return 'system';
                },
                getDefinitionDescriptor() {
                    return {
                        transport: {
                            accept: {},
                            publish: {},
                            subscribe: {
                                [READY_MESSAGE]: {
                                    family: 'fact',
                                    room: ROOM
                                },
                                [CONTENT_CHANGED_MESSAGE]: {
                                    family: 'fact',
                                    room: ROOM
                                }
                            }
                        }
                    };
                },
                getTransportHandlers() {
                    return {
                        accept: {},
                        subscribe: {
                            [READY_MESSAGE]: handleMessage,
                            [CONTENT_CHANGED_MESSAGE]: handleMessage
                        }
                    };
                }
            };
        }

        try {
            runtime = await bootstrap.start({
                jsonObject: {
                    name: 'external-react-like-smoke',
                    title: 'External React-like Smoke',
                    theme: {
                        templatePack: 'studio'
                    },
                    plugins: {
                        catalog: [{
                            pluginId: PLUGIN_ID,
                            pluginType: 'visible',
                            runtime: {
                                lazyLoad: false,
                                supportedProfiles: [
                                    'dom-bound'
                                ],
                                defaultProfile: 'dom-bound'
                            },
                            self: {
                                src: '/smoke/external-react-like-plugin.js',
                                type: 'text/javascript'
                            },
                            transport: {
                                accept: {
                                    [UPDATE_MESSAGE]: {
                                        family: 'command',
                                        room: ROOM
                                    }
                                },
                                publish: {
                                    [READY_MESSAGE]: {
                                        family: 'fact',
                                        room: ROOM
                                    },
                                    [CONTENT_CHANGED_MESSAGE]: {
                                        family: 'fact',
                                        room: ROOM
                                    }
                                },
                                subscribe: {}
                            },
                            capabilities: [],
                            requires: {
                                capabilities: [],
                                optionalCapabilities: []
                            }
                        }],
                        assembly: [{
                            target: target,
                            activation: {
                                eager: true
                            },
                            overrides: {
                                runtime: {
                                    room: ROOM
                                }
                            }
                        }]
                    },
                    layout: {
                        children: [{
                            component: 'ExternalPluginHost',
                            role: 'center',
                            runtime: {
                                pluginId: HOST_PLUGIN_ID,
                                instanceId: HOST_INSTANCE_ID,
                                room: HOST_ROOM
                            },
                            state: {
                                visible: false,
                                runtimeProfile: 'dom-bound',
                                hiddenBindingMode: 'keep-bound',
                                target: target
                            }
                        }]
                    },
                    styles: {}
                }
            });

            let frame = runtime.frame;
            await waitFor(function () {
                return document.getElementById(frame.getId());
            }, {
                timeoutMs: 8000,
                label: 'external react-like smoke frame'
            });

            let host = frame.getChildByRuntimeTarget({
                pluginId: HOST_PLUGIN_ID,
                instanceId: HOST_INSTANCE_ID
            }, 'center');
            let hiddenDescriptor = host.getHostedPluginDescriptor();
            monitorPlugin = createMonitorPlugin();
            runtime.bus.registerPlugin(monitorPlugin);

            let pluginDescription = await waitFor(function () {
                let resolver = runtime.bus.getPluginReferenceResolver();
                let description = resolver.describe(target);
                return description != null && description.ready === true ? description : null;
            }, {
                timeoutMs: 12000,
                label: 'external react-like plugin registration'
            });

            let showResult = host.setVisible(true);
            let mountedElement = await waitFor(function () {
                let element = host.getHostedPluginElement();
                return element instanceof Element &&
                    element.getAttribute('data-smoke-mounted') === 'true'
                    ? element
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external react-like mount'
            });
            let mountedBeforeUpdate = mountedElement.getAttribute('data-smoke-mounted') === 'true';
            let initialPreview = mountedElement.querySelector('[data-smoke-role="markdown-preview"]');
            let firstMountText = initialPreview instanceof Element ? initialPreview.textContent : null;

            let pluginInstance = runtime.bus.getPluginInstanceResolver().resolve(target);
            await waitFor(function () {
                return runtime.bus.getPluginRuntimeCoordinator().isAcceptingMessages(pluginInstance) === true;
            }, {
                timeoutMs: 8000,
                label: 'external react-like accept policy'
            });

            runtime.bus.getSender().sendMessage({
                head: 'job',
                body: {
                    name: UPDATE_MESSAGE,
                    family: 'command',
                    room: ROOM,
                    meta: {
                        target: target,
                        markdown: markdown
                    },
                    priority: 1
                }
            });

            let updatedPreview = await waitFor(function () {
                let preview = mountedElement.querySelector('[data-smoke-role="markdown-preview"]');
                return preview instanceof Element && preview.textContent === markdown
                    ? preview
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external react-like markdown update'
            });
            await waitFor(function () {
                let readyEvent = monitorEvents.find(function (event) {
                    return event.name === READY_MESSAGE;
                });
                let contentChangedEvent = monitorEvents.find(function (event) {
                    return event.name === CONTENT_CHANGED_MESSAGE;
                });
                return readyEvent != null && contentChangedEvent != null
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external react-like published facts'
            });

            let contentElement = host.getHostedPluginContentElement();
            let internalInput = mountedElement.querySelector('[data-smoke-role="internal-input"]');
            let internalDndButton = mountedElement.querySelector('[data-smoke-role="internal-dnd-button"]');
            let opaqueDndSubtree = contentElement instanceof Element &&
                contentElement.hasAttribute('data-dnd-no-drag') &&
                internalInput instanceof Element &&
                internalInput.closest('[data-dnd-no-drag]') === contentElement &&
                internalDndButton instanceof Element &&
                internalDndButton.closest('[data-dnd-no-drag]') === contentElement;

            let hideResult = host.setVisible(false);
            await waitFor(function () {
                let events = window.__YM_SMOKE_EXTERNAL_REACT_LIKE__.events;
                return events.filter(function (event) {
                    return event.type === 'onHidden';
                }).length > 0 && host.getHostedPluginDescriptor().pluginBound === true;
            }, {
                timeoutMs: 8000,
                label: 'external react-like keep-bound hide'
            });

            let eventsAfterHide = window.__YM_SMOKE_EXTERNAL_REACT_LIKE__.events.slice();
            let retainedAfterHide = mountedElement.isConnected === true &&
                host.getHostedPluginElement() === mountedElement &&
                host.getHostedPluginDescriptor().pluginBound === true;

            let showAgainResult = host.setVisible(true);
            let retainedElement = await waitFor(function () {
                let element = host.getHostedPluginElement();
                return element instanceof Element &&
                    element === mountedElement &&
                    element.getAttribute('data-smoke-mounted') === 'true'
                    ? element
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external react-like keep-bound show'
            });
            let retainedPreviewBeforeDetach = retainedElement.querySelector('[data-smoke-role="markdown-preview"]');
            let retainedTextBeforeDetach = retainedPreviewBeforeDetach instanceof Element
                ? retainedPreviewBeforeDetach.textContent
                : null;

            let hideAgainResult = host.setVisible(false);
            let detachModeResult = host.setHiddenBindingMode('detach');
            await waitFor(function () {
                let events = window.__YM_SMOKE_EXTERNAL_REACT_LIKE__.events;
                return events.filter(function (event) {
                    return event.type === 'onTerminate';
                }).length > 0 && host.getHostedPluginDescriptor().pluginBound === false;
            }, {
                timeoutMs: 8000,
                label: 'external react-like detach cleanup'
            });

            let removedAfterDetach = mountedElement.isConnected === false;
            let events = window.__YM_SMOKE_EXTERNAL_REACT_LIKE__.events.slice();
            let initEvents = events.filter(function (event) {
                return event.type === 'onInit';
            });
            let createEvents = events.filter(function (event) {
                return event.type === 'createPlugin';
            });
            let mountEvents = events.filter(function (event) {
                return event.type === 'onMount';
            });
            let unmountEvents = events.filter(function (event) {
                return event.type === 'onUnmount';
            });
            let renderEvents = events.filter(function (event) {
                return event.type === 'render';
            });
            let updateEvents = events.filter(function (event) {
                return event.type === 'acceptMarkdownUpdate';
            });
            let readyEvents = events.filter(function (event) {
                return event.type === 'publishReady';
            });
            let contentChangedEvents = events.filter(function (event) {
                return event.type === 'publishContentChanged';
            });
            let hiddenEventsAfterHide = eventsAfterHide.filter(function (event) {
                return event.type === 'onHidden';
            });
            let terminateEventsAfterHide = eventsAfterHide.filter(function (event) {
                return event.type === 'onTerminate';
            });
            let terminateEvents = events.filter(function (event) {
                return event.type === 'onTerminate';
            });
            let firstInit = initEvents[0] || null;
            let createEvent = createEvents[0] || null;
            let readyEvent = readyEvents[0] || null;
            let contentChangedEvent = contentChangedEvents[0] || null;
            let deliveredReadyEvent = monitorEvents.find(function (event) {
                return event.name === READY_MESSAGE;
            }) || null;
            let deliveredContentChangedEvent = monitorEvents.find(function (event) {
                return event.name === CONTENT_CHANGED_MESSAGE;
            }) || null;
            let deliveredReadyMeta = deliveredReadyEvent != null && deliveredReadyEvent.meta != null
                ? deliveredReadyEvent.meta
                : null;
            let deliveredContentChangedMeta = deliveredContentChangedEvent != null && deliveredContentChangedEvent.meta != null
                ? deliveredContentChangedEvent.meta
                : null;
            let deliveredReadySource = deliveredReadyMeta != null && deliveredReadyMeta.source != null
                ? deliveredReadyMeta.source
                : null;
            let deliveredContentChangedSource = deliveredContentChangedMeta != null && deliveredContentChangedMeta.source != null
                ? deliveredContentChangedMeta.source
                : null;
            let deliveredReadyTarget = deliveredReadyMeta != null && deliveredReadyMeta.target != null
                ? deliveredReadyMeta.target
                : null;
            let deliveredContentChangedTarget = deliveredContentChangedMeta != null && deliveredContentChangedMeta.target != null
                ? deliveredContentChangedMeta.target
                : null;

            report = {
                hiddenInitially: hiddenDescriptor.visible === false,
                initiallyUnbound: hiddenDescriptor.pluginBound === false,
                hiddenMode: hiddenDescriptor.hiddenBindingMode,
                pluginReady: pluginDescription.ready === true,
                pluginInstanceId: pluginDescription.instanceId,
                usesDomBoundBase: createEvent != null && createEvent.usesDomBoundBase === true,
                showResult: showResult,
                mounted: mountedBeforeUpdate,
                firstMountText: firstMountText,
                commandUpdated: updatedPreview.textContent === markdown,
                readyPublished: readyEvent != null &&
                    readyEvent.sent === true &&
                    readyEvent.targetPluginId === PLUGIN_ID &&
                    readyEvent.targetInstanceId === INSTANCE_ID,
                contentChangedPublished: contentChangedEvent != null &&
                    contentChangedEvent.sent === true &&
                    contentChangedEvent.targetPluginId === PLUGIN_ID &&
                    contentChangedEvent.targetInstanceId === INSTANCE_ID,
                readyDelivered: deliveredReadyEvent != null,
                contentChangedDelivered: deliveredContentChangedEvent != null,
                readyDeliveryRouteOk: deliveredReadyEvent != null &&
                    deliveredReadyEvent.family === 'fact' &&
                    deliveredReadyEvent.room === ROOM,
                contentChangedDeliveryRouteOk: deliveredContentChangedEvent != null &&
                    deliveredContentChangedEvent.family === 'fact' &&
                    deliveredContentChangedEvent.room === ROOM,
                readyDeliverySourceOk: deliveredReadySource != null &&
                    deliveredReadySource.pluginId === PLUGIN_ID &&
                    deliveredReadySource.instanceId === INSTANCE_ID,
                contentChangedDeliverySourceOk: deliveredContentChangedSource != null &&
                    deliveredContentChangedSource.pluginId === PLUGIN_ID &&
                    deliveredContentChangedSource.instanceId === INSTANCE_ID,
                readyDeliveryTargetOk: deliveredReadyTarget != null &&
                    deliveredReadyTarget.pluginId === PLUGIN_ID &&
                    deliveredReadyTarget.instanceId === INSTANCE_ID,
                contentChangedDeliveryTargetOk: deliveredContentChangedTarget != null &&
                    deliveredContentChangedTarget.pluginId === PLUGIN_ID &&
                    deliveredContentChangedTarget.instanceId === INSTANCE_ID,
                opaqueDndSubtree: opaqueDndSubtree,
                hideResult: hideResult,
                retainedAfterHide: retainedAfterHide,
                hiddenCountAfterHide: hiddenEventsAfterHide.length,
                terminateCountAfterHide: terminateEventsAfterHide.length,
                showAgainResult: showAgainResult,
                retainedAfterShow: retainedElement === mountedElement,
                retainedText: retainedTextBeforeDetach,
                hideAgainResult: hideAgainResult,
                detachModeResult: detachModeResult,
                removedAfterDetach: removedAfterDetach,
                initCount: initEvents.length,
                mountCount: mountEvents.length,
                unmountCount: unmountEvents.length,
                renderCount: renderEvents.length,
                updateCount: updateEvents.length,
                terminateCount: terminateEvents.length,
                contextTargetOk: firstInit != null &&
                    firstInit.targetPluginId === PLUGIN_ID &&
                    firstInit.targetInstanceId === INSTANCE_ID &&
                    firstInit.hostPluginId === HOST_PLUGIN_ID &&
                    firstInit.hostInstanceId === HOST_INSTANCE_ID &&
                    firstInit.room === HOST_ROOM &&
                    firstInit.runtimeProfile === 'dom-bound' &&
                    firstInit.hasElement === true,
                ok: false
            };

            report.ok =
                report.hiddenInitially === true &&
                report.initiallyUnbound === true &&
                report.hiddenMode === 'keep-bound' &&
                report.pluginReady === true &&
                report.pluginInstanceId === INSTANCE_ID &&
                report.usesDomBoundBase === true &&
                report.showResult === true &&
                report.mounted === true &&
                report.firstMountText === 'initial markdown' &&
                report.commandUpdated === true &&
                report.readyPublished === true &&
                report.contentChangedPublished === true &&
                report.readyDelivered === true &&
                report.contentChangedDelivered === true &&
                report.readyDeliveryRouteOk === true &&
                report.contentChangedDeliveryRouteOk === true &&
                report.readyDeliverySourceOk === true &&
                report.contentChangedDeliverySourceOk === true &&
                report.readyDeliveryTargetOk === true &&
                report.contentChangedDeliveryTargetOk === true &&
                report.opaqueDndSubtree === true &&
                report.hideResult === true &&
                report.retainedAfterHide === true &&
                report.hiddenCountAfterHide === 1 &&
                report.terminateCountAfterHide === 0 &&
                report.showAgainResult === true &&
                report.retainedAfterShow === true &&
                report.retainedText === markdown &&
                report.hideAgainResult === true &&
                report.detachModeResult === true &&
                report.removedAfterDetach === true &&
                report.initCount === 1 &&
                report.mountCount === 1 &&
                report.unmountCount === 1 &&
                report.renderCount >= 2 &&
                report.updateCount === 1 &&
                report.terminateCount === 1 &&
                report.contextTargetOk === true;
        } finally {
            if (runtime != null && monitorPlugin != null) {
                runtime.bus.unregisterPlugin(monitorPlugin);
            }
            if (runtime != null && runtime.frame != null) {
                let host = runtime.frame.getChildByRuntimeTarget({
                    pluginId: HOST_PLUGIN_ID,
                    instanceId: HOST_INSTANCE_ID
                }, 'center');
                if (host != null && typeof host.setVisible === 'function' && host.isVisible()) {
                    host.setVisible(false);
                }
                runtime.frame.setVisible(false);
            }
            if (previousProbe === undefined) {
                delete window.__YM_SMOKE_EXTERNAL_REACT_LIKE__;
            } else {
                window.__YM_SMOKE_EXTERNAL_REACT_LIKE__ = previousProbe;
            }
            window.__CH_DEBUG_BUS__ = previousDebugBus;
        }

        return report;
    }

    async function t20ExternalPluginAuthoringContract() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        const PLUGIN_ID = 'SmokeExternalAuthoringPanel';
        const INSTANCE_ID = 'smokeExternalAuthoringPanel';
        const HOST_PLUGIN_ID = 'SmokeExternalAuthoringHost';
        const HOST_INSTANCE_ID = 'smokeExternalAuthoringHost';
        const APPLY_TARGET = {
            pluginId: 'SmokeExternalAuthoringApplyTarget',
            instanceId: 'smokeExternalAuthoringApplyTarget'
        };
        const APPLY_DECOY_TARGET = {
            pluginId: 'SmokeExternalAuthoringApplyTarget',
            instanceId: 'smokeExternalAuthoringApplyTargetDecoy'
        };
        const SET_VALUE = 'SMOKE_EXTERNAL_AUTHORING_SET_VALUE';
        const READY = 'SMOKE_EXTERNAL_AUTHORING_READY';
        const VALUE_CHANGED = 'SMOKE_EXTERNAL_AUTHORING_VALUE_CHANGED';
        const REQUEST_APPLY = 'SMOKE_EXTERNAL_AUTHORING_REQUEST_APPLY';
        const ROOM = 'workspace.smoke.external.authoring';
        const HOST_ROOM = 'workspace.smoke.external.authoring.host';
        const CONTEXT_ID = 'external-authoring-context';
        const RESOURCE_URI = 'dev://external-authoring/panel.md';
        const UPDATED_VALUE = 'updated through command meta';
        let target = {
            pluginId: PLUGIN_ID,
            instanceId: INSTANCE_ID
        };
        let previousDebug = window.__CH_BOOTSTRAP_DEBUG__;
        let previousDebugBus = window.__CH_DEBUG_BUS__;
        let previousProbe = window.__YM_SMOKE_EXTERNAL_AUTHORING__;
        window.__YM_SMOKE_EXTERNAL_AUTHORING__ = {
            events: []
        };

        let bootstrap = new yoomount.bootstrap.PlatformBootstrap({
            frameFactory() {
                return new yoomount.components.Frame();
            },
            queueTransportFactory() {
                return new yoomount.bus.LocalAsyncQueueTransport();
            }
        });
        let runtime = null;
        let monitorPlugin = null;
        let decoyMonitorPlugin = null;
        let monitorEvents = [];
        let report = {
            ok: false
        };

        function cloneEvent(value) {
            try {
                return JSON.parse(JSON.stringify(value));
            } catch (error) {
                return value;
            }
        }

        function recordMonitorEvent(event, kind) {
            monitorEvents.push(cloneEvent({
                kind: kind,
                name: event != null ? event.name : null,
                family: event != null ? event.family : null,
                room: event != null ? event.room : null,
                meta: event != null ? event.meta : null
            }));
            return true;
        }

        function createMonitorPlugin(routeTarget, kind, subscribeFacts = false) {
            return {
                getName() {
                    return routeTarget.pluginId;
                },
                getInstanceId() {
                    return routeTarget.instanceId;
                },
                getType() {
                    return 'system';
                },
                getDefinitionDescriptor() {
                    return {
                        transport: {
                            accept: {
                                [REQUEST_APPLY]: {
                                    family: 'command',
                                    room: ROOM
                                }
                            },
                            publish: {},
                            subscribe: subscribeFacts === true
                                ? {
                                    [READY]: {
                                        family: 'fact',
                                        room: ROOM
                                    },
                                    [VALUE_CHANGED]: {
                                        family: 'fact',
                                        room: ROOM
                                    }
                                }
                                : {}
                        }
                    };
                },
                getTransportHandlers() {
                    return {
                        accept: {
                            [REQUEST_APPLY]: (event) => recordMonitorEvent(event, kind)
                        },
                        subscribe: subscribeFacts === true
                            ? {
                                [READY]: (event) => recordMonitorEvent(event, 'subscribe'),
                                [VALUE_CHANGED]: (event) => recordMonitorEvent(event, 'subscribe')
                            }
                            : {}
                    };
                }
            };
        }

        try {
            runtime = await bootstrap.start({
                jsonObject: {
                    name: 'external-authoring-smoke',
                    title: 'External Authoring Smoke',
                    theme: {
                        templatePack: 'studio'
                    },
                    plugins: {
                        catalog: [{
                            pluginId: PLUGIN_ID,
                            pluginType: 'visible',
                            runtime: {
                                lazyLoad: false,
                                supportedProfiles: [
                                    'dom-bound'
                                ],
                                defaultProfile: 'dom-bound'
                            },
                            self: {
                                src: '/smoke/external-authoring-wrapper-plugin.js',
                                type: 'text/javascript'
                            },
                            transport: {
                                accept: {
                                    [SET_VALUE]: {
                                        family: 'command',
                                        room: ROOM
                                    }
                                },
                                publish: {
                                    [READY]: {
                                        family: 'fact',
                                        room: ROOM
                                    },
                                    [VALUE_CHANGED]: {
                                        family: 'fact',
                                        room: ROOM
                                    },
                                    [REQUEST_APPLY]: {
                                        family: 'command',
                                        room: ROOM
                                    }
                                },
                                subscribe: {}
                            },
                            capabilities: []
                        }],
                        assembly: [{
                            target: target,
                            activation: {
                                eager: true
                            },
                            overrides: {
                                runtime: {
                                    room: ROOM
                                }
                            }
                        }]
                    },
                    layout: {
                        children: [{
                            component: 'ExternalPluginHost',
                            role: 'center',
                            runtime: {
                                pluginId: HOST_PLUGIN_ID,
                                instanceId: HOST_INSTANCE_ID,
                                room: HOST_ROOM
                            },
                            state: {
                                visible: false,
                                runtimeProfile: 'dom-bound',
                                hiddenBindingMode: 'keep-bound',
                                target: target
                            }
                        }]
                    },
                    styles: {}
                }
            });

            let frame = runtime.frame;
            await waitFor(function () {
                return document.getElementById(frame.getId());
            }, {
                timeoutMs: 8000,
                label: 'external authoring smoke frame'
            });

            let host = frame.getChildByRuntimeTarget({
                pluginId: HOST_PLUGIN_ID,
                instanceId: HOST_INSTANCE_ID
            }, 'center');
            host.setOwnerContext({
                contextId: CONTEXT_ID,
                contextData: {
                    resourceUri: RESOURCE_URI,
                    language: 'markdown'
                }
            });

            monitorPlugin = createMonitorPlugin(APPLY_TARGET, 'target-accept', true);
            decoyMonitorPlugin = createMonitorPlugin(APPLY_DECOY_TARGET, 'decoy-accept', false);
            runtime.bus.registerPlugin(monitorPlugin);
            runtime.bus.registerPlugin(decoyMonitorPlugin);

            let pluginOnlyRouteDiagnostics = runtime.bus.getMessageRouter().getRouteDiagnostics({
                name: REQUEST_APPLY,
                family: 'command',
                room: ROOM,
                meta: {
                    target: {
                        pluginId: APPLY_TARGET.pluginId
                    }
                }
            });

            let pluginDescription = await waitFor(function () {
                let resolver = runtime.bus.getPluginReferenceResolver();
                let description = resolver.describe(target);
                return description != null && description.ready === true ? description : null;
            }, {
                timeoutMs: 12000,
                label: 'external authoring plugin registration'
            });

            let showResult = host.setVisible(true);
            let mountedElement = await waitFor(function () {
                let element = host.getHostedPluginElement();
                return element instanceof Element &&
                    element.getAttribute('data-smoke-mounted') === 'true'
                    ? element
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external authoring mount'
            });
            let initialValueElement = mountedElement.querySelector('[data-smoke-role="authoring-value"]');
            let initialValue = initialValueElement instanceof Element ? initialValueElement.textContent : null;

            runtime.bus.getSender().sendMessage({
                head: 'job',
                body: {
                    name: SET_VALUE,
                    family: 'command',
                    room: ROOM,
                    meta: {
                        target: target,
                        value: UPDATED_VALUE
                    },
                    priority: 1
                }
            });

            let updatedValueElement = await waitFor(function () {
                let value = mountedElement.querySelector('[data-smoke-role="authoring-value"]');
                return value instanceof Element && value.textContent === UPDATED_VALUE
                    ? value
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external authoring command update'
            });

            await waitFor(function () {
                let readyEvent = monitorEvents.find(function (event) {
                    return event.name === READY;
                });
                let changedEvent = monitorEvents.find(function (event) {
                    return event.name === VALUE_CHANGED;
                });
                let requestEvent = monitorEvents.find(function (event) {
                    return event.name === REQUEST_APPLY && event.kind === 'target-accept';
                });
                return readyEvent != null && changedEvent != null && requestEvent != null
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external authoring helper messages'
            });

            let hideResult = host.setVisible(false);
            await waitFor(function () {
                return window.__YM_SMOKE_EXTERNAL_AUTHORING__.events.some(function (event) {
                    return event.type === 'onHidden';
                })
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'external authoring keep-bound hide'
            });
            let retainedAfterHide = host.getHostedPluginElement() === mountedElement &&
                host.getHostedPluginDescriptor().pluginBound === true;

            let showAgainResult = host.setVisible(true);
            let retainedAfterShow = host.getHostedPluginElement() === mountedElement;

            let events = window.__YM_SMOKE_EXTERNAL_AUTHORING__.events.slice();
            let constructorEvent = events.find(function (event) {
                return event.type === 'constructor';
            }) || null;
            let mountEvent = events.find(function (event) {
                return event.type === 'onMount';
            }) || null;
            let updateEvent = events.find(function (event) {
                return event.type === 'acceptSetValue';
            }) || null;
            let readyEvent = monitorEvents.find(function (event) {
                return event.name === READY;
            }) || null;
            let changedEvent = monitorEvents.find(function (event) {
                return event.name === VALUE_CHANGED;
            }) || null;
            let requestEvent = monitorEvents.find(function (event) {
                return event.name === REQUEST_APPLY && event.kind === 'target-accept';
            }) || null;
            let decoyRequestEvent = monitorEvents.find(function (event) {
                return event.name === REQUEST_APPLY && event.kind === 'decoy-accept';
            }) || null;
            let readyMeta = readyEvent != null ? readyEvent.meta : null;
            let changedMeta = changedEvent != null ? changedEvent.meta : null;
            let requestMeta = requestEvent != null ? requestEvent.meta : null;

            report = {
                pluginReady: pluginDescription.ready === true,
                pluginInstanceId: pluginDescription.instanceId,
                showResult: showResult,
                initialValue: initialValue,
                updatedValue: updatedValueElement.textContent,
                constructorGotFactoryInstance: constructorEvent != null &&
                    constructorEvent.factoryInstanceId === INSTANCE_ID,
                constructorDidNotSetInstance: constructorEvent != null &&
                    constructorEvent.constructorInstanceId == null,
                mountSawAssignedInstance: mountEvent != null &&
                    mountEvent.instanceId === INSTANCE_ID &&
                    mountEvent.targetInstanceId === INSTANCE_ID,
                ownerContextRead: mountEvent != null &&
                    mountEvent.ownerContextId === CONTEXT_ID &&
                    mountEvent.resourceUri === RESOURCE_URI,
                updateReadCommandMeta: updateEvent != null &&
                    updateEvent.value === UPDATED_VALUE &&
                    updateEvent.instanceId === INSTANCE_ID,
                readyFactOk: readyMeta != null &&
                    readyEvent.family === 'fact' &&
                    readyEvent.room === ROOM &&
                    readyMeta.contextId === CONTEXT_ID &&
                    readyMeta.resourceUri === RESOURCE_URI &&
                    readyMeta.target != null &&
                    readyMeta.target.pluginId === PLUGIN_ID &&
                    readyMeta.target.instanceId === INSTANCE_ID,
                changedFactOk: changedMeta != null &&
                    changedEvent.family === 'fact' &&
                    changedEvent.room === ROOM &&
                    changedMeta.value === UPDATED_VALUE &&
                    changedMeta.contextId === CONTEXT_ID &&
                    changedMeta.target != null &&
                    changedMeta.target.pluginId === PLUGIN_ID &&
                    changedMeta.target.instanceId === INSTANCE_ID,
                requestCommandOk: requestMeta != null &&
                    requestEvent.kind === 'target-accept' &&
                    requestEvent.family === 'command' &&
                    requestEvent.room === ROOM &&
                    requestMeta.target != null &&
                    requestMeta.target.pluginId === APPLY_TARGET.pluginId &&
                    requestMeta.target.instanceId === APPLY_TARGET.instanceId &&
                    requestMeta.source != null &&
                    requestMeta.source.pluginId === PLUGIN_ID &&
                    requestMeta.source.instanceId === INSTANCE_ID,
                requestCommandSkippedDecoy: decoyRequestEvent == null,
                pluginOnlyRouteRejected: pluginOnlyRouteDiagnostics != null &&
                    pluginOnlyRouteDiagnostics.routeFound === false &&
                    pluginOnlyRouteDiagnostics.ownerRouting != null &&
                    pluginOnlyRouteDiagnostics.ownerRouting.ownerCount === 2 &&
                    pluginOnlyRouteDiagnostics.ownerRouting.error ===
                        'Message ' + REQUEST_APPLY +
                        ' target pluginId ' + APPLY_TARGET.pluginId +
                        ' is ambiguous; provide meta.target.instanceId',
                hideResult: hideResult,
                retainedAfterHide: retainedAfterHide,
                showAgainResult: showAgainResult,
                retainedAfterShow: retainedAfterShow,
                ok: false
            };

            report.ok =
                report.pluginReady === true &&
                report.pluginInstanceId === INSTANCE_ID &&
                report.showResult === true &&
                report.initialValue === 'initial authoring value' &&
                report.updatedValue === UPDATED_VALUE &&
                report.constructorGotFactoryInstance === true &&
                report.constructorDidNotSetInstance === true &&
                report.mountSawAssignedInstance === true &&
                report.ownerContextRead === true &&
                report.updateReadCommandMeta === true &&
                report.readyFactOk === true &&
                report.changedFactOk === true &&
                report.requestCommandOk === true &&
                report.requestCommandSkippedDecoy === true &&
                report.pluginOnlyRouteRejected === true &&
                report.hideResult === true &&
                report.retainedAfterHide === true &&
                report.showAgainResult === true &&
                report.retainedAfterShow === true;
        } finally {
            if (runtime != null && monitorPlugin != null) {
                runtime.bus.unregisterPlugin(monitorPlugin);
            }
            if (runtime != null && decoyMonitorPlugin != null) {
                runtime.bus.unregisterPlugin(decoyMonitorPlugin);
            }
            if (runtime != null && runtime.frame != null) {
                let host = runtime.frame.getChildByRuntimeTarget({
                    pluginId: HOST_PLUGIN_ID,
                    instanceId: HOST_INSTANCE_ID
                }, 'center');
                if (host != null && typeof host.setVisible === 'function' && host.isVisible()) {
                    host.setVisible(false);
                }
                if (host != null && typeof host.setHiddenBindingMode === 'function') {
                    host.setHiddenBindingMode('detach');
                }
                runtime.frame.setVisible(false);
            }
            if (previousDebug === undefined) {
                delete window.__CH_BOOTSTRAP_DEBUG__;
            } else {
                window.__CH_BOOTSTRAP_DEBUG__ = previousDebug;
            }
            if (previousDebugBus === undefined) {
                delete window.__CH_DEBUG_BUS__;
            } else {
                window.__CH_DEBUG_BUS__ = previousDebugBus;
            }
            if (previousProbe === undefined) {
                delete window.__YM_SMOKE_EXTERNAL_AUTHORING__;
            } else {
                window.__YM_SMOKE_EXTERNAL_AUTHORING__ = previousProbe;
            }
        }

        return report;
    }

    async function t19DesktopMarkdownWorkbenchReference() {
        let yoomount = await getYoomount();
        await ensureSmokeBootstrap();

        const SPLIT_TARGET = {
            pluginId: 'WorkspaceSplit',
            instanceId: 'workspaceSplit'
        };
        const WORKSPACE_TABS_TARGET = {
            pluginId: 'WorkspaceTabs',
            instanceId: 'workspaceTabs'
        };
        const PREVIEW_TABS_TARGET = {
            pluginId: 'PreviewTabs',
            instanceId: 'previewTabs'
        };
        const EDITOR_SHELL_TARGET = {
            pluginId: 'DevMarkdownEditorShell',
            instanceId: 'devMarkdownEditorShell'
        };
        const HOST_TARGET = {
            pluginId: 'DevMonacoHost',
            instanceId: 'devMonacoHost'
        };
        const MONACO_TARGET = {
            pluginId: 'DevMonacoMarkdownEditor',
            instanceId: 'devMonacoMarkdownEditor'
        };
        const SECOND_MONACO_TARGET = {
            pluginId: 'DevMonacoMarkdownEditor',
            instanceId: 'devMonacoMarkdownEditorSecond'
        };
        const SPLIT_MONACO_TARGET = {
            pluginId: 'DevMonacoMarkdownEditor',
            instanceId: 'devMonacoMarkdownEditorSplit'
        };
        const DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown-dynamic-split';
        const DYNAMIC_SPLIT_MARKDOWN_PANE_ID = 'markdown-dynamic-split';
        const DYNAMIC_SPLIT_MONACO_TARGET = {
            pluginId: 'DevMonacoMarkdownEditor',
            instanceId: 'devMonacoMarkdownEditor-' + DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID
        };
        const MONITOR_PLUGIN_ID = 'DevMonacoSmokeMonitor';
        const MONITOR_INSTANCE_ID = 'devMonacoSmokeMonitor';
        const MONITOR_TARGET = {
            pluginId: MONITOR_PLUGIN_ID,
            instanceId: MONITOR_INSTANCE_ID
        };
        const MONACO_ROOM = 'workspace.dev.monaco';
        const REQUEST_SAVE_MESSAGE = 'DEV_MONACO_REQUEST_SAVE';
        const SAVE_REQUESTED_MESSAGE = 'DEV_MARKDOWN_SAVE_REQUESTED';
        const READY_MESSAGE = 'DEV_MONACO_READY';
        const CONTENT_CHANGED_MESSAGE = 'DEV_MONACO_CONTENT_CHANGED';
        const MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown';
        const SECOND_MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown-second';
        const SPLIT_MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown-split';
        const SPLIT_MARKDOWN_PANE_ID = 'markdown-split';
        const MARKDOWN_RESOURCE_URI = 'dev://markdown/reference.md';
        const UPDATED_MARKDOWN_RESOURCE_URI = 'dev://markdown/renamed.md';
        const SECOND_MARKDOWN_RESOURCE_URI = 'dev://markdown/second.md';
        const SMOKE_CONTEXT_ID = 'smoke-reference-notes';
        const FIRST_MARKDOWN = '# Desktop markdown reference\n\nMonaco receives command through runtime bus.';
        const SECOND_MARKDOWN = '# Desktop markdown reference\n\nEditor survived tab switch and layout notify.';
        const THIRD_MARKDOWN = '# Desktop markdown reference\n\nEditor accepted command after resource context update.';
        const SECOND_INSTANCE_MARKDOWN = '# Second markdown reference\n\nA second Monaco wrapper keeps its own instance state.';
        const SPLIT_SHARED_MARKDOWN = '# Desktop markdown reference\n\nTwo split editors share one Monaco model.';
        const MENU_SPLIT_DIRECT_MARKDOWN = '# Desktop markdown reference\n\nDirect edit from menu split view reaches every shared editor.';

        let debug = await getDebugApi();
        let runtime = debug != null && typeof debug === 'object' ? debug.runtime : null;
        let bus = runtime != null && typeof runtime.getBus === 'function'
            ? runtime.getBus()
            : await getDebugBus();
        let splitPane = null;
        let workspaceTabs = null;
        let editorShell = null;
        let secondEditorShell = null;
        let secondHost = null;
        let secondPlugin = null;
        let splitTabs = null;
        let splitEditorShell = null;
        let splitHost = null;
        let splitPlugin = null;
        let menuSplitPaneId = null;
        let menuSplitContextId = null;
        let menuSplitGroup = null;
        let menuSplitHostTarget = null;
        let menuSplitPlugin = null;
        let menuSplitDomTabCount = 0;
        let menuSplitDomTabVisible = false;
        let monitorPlugin = null;
        let monitorEvents = [];
        let originalActiveContextId = null;
        let report = {
            ok: false
        };

        function sendMarkdown(markdown, target = MONACO_TARGET) {
            let sender = bus != null && typeof bus.getSender === 'function'
                ? bus.getSender()
                : null;
            if (sender == null || typeof sender.sendMessage !== 'function') {
                return false;
            }

            sender.sendMessage({
                head: 'job',
                body: {
                    name: 'DEV_MONACO_SET_MARKDOWN',
                    family: 'command',
                    room: MONACO_ROOM,
                    meta: {
                        target: target,
                        markdown: markdown
                    },
                    priority: 1
                }
            });
            return true;
        }

        function requestMarkdownSave(target = MONACO_TARGET, saveTarget = MONITOR_TARGET) {
            let sender = bus != null && typeof bus.getSender === 'function'
                ? bus.getSender()
                : null;
            if (sender == null || typeof sender.sendMessage !== 'function') {
                return false;
            }

            sender.sendMessage({
                head: 'job',
                body: {
                    name: REQUEST_SAVE_MESSAGE,
                    family: 'command',
                    room: MONACO_ROOM,
                    meta: {
                        target: target,
                        saveTarget: saveTarget
                    },
                    priority: 1
                }
            });
            return true;
        }

        function cloneValue(value) {
            if (Array.isArray(value)) {
                return value.map(function (item) {
                    return cloneValue(item);
                });
            }
            if (value != null && typeof value === 'object') {
                let result = {};
                Object.getOwnPropertyNames(value).forEach(function (key) {
                    result[key] = cloneValue(value[key]);
                });
                return result;
            }
            return value;
        }

        function createDefinitionForInstance(definition, target) {
            let cloned = cloneValue(definition);
            if (cloned == null || typeof cloned !== 'object') {
                return null;
            }
            cloned.pluginId = target.pluginId;
            cloned.runtime = cloned.runtime != null && typeof cloned.runtime === 'object'
                ? cloned.runtime
                : {};
            cloned.runtime.instanceId = target.instanceId;
            cloned.registerMeta = cloned.registerMeta != null && typeof cloned.registerMeta === 'object'
                ? cloned.registerMeta
                : {};
            cloned.registerMeta.target = cloned.registerMeta.target != null &&
                typeof cloned.registerMeta.target === 'object'
                ? cloned.registerMeta.target
                : {};
            cloned.registerMeta.target.pluginId = target.pluginId;
            cloned.registerMeta.target.instanceId = target.instanceId;
            return cloned;
        }

        function cloneEvent(value) {
            try {
                return JSON.parse(JSON.stringify(value));
            } catch (error) {
                return value;
            }
        }

        function createMonitorPlugin() {
            function handleMessage(event) {
                monitorEvents.push(cloneEvent({
                    name: event != null ? event.name : null,
                    family: event != null ? event.family : null,
                    room: event != null ? event.room : null,
                    meta: event != null ? event.meta : null
                }));
                return true;
            }

            return {
                getName() {
                    return MONITOR_PLUGIN_ID;
                },
                getPluginId() {
                    return MONITOR_PLUGIN_ID;
                },
                getInstanceId() {
                    return MONITOR_INSTANCE_ID;
                },
                getRuntimeRoom() {
                    return MONACO_ROOM;
                },
                getType() {
                    return 'system';
                },
                getDefinitionDescriptor() {
                    return {
                        transport: {
                            accept: {
                                [SAVE_REQUESTED_MESSAGE]: {
                                    family: 'command',
                                    room: MONACO_ROOM
                                }
                            },
                            publish: {},
                            subscribe: {
                                [READY_MESSAGE]: {
                                    family: 'fact',
                                    room: MONACO_ROOM
                                },
                                [CONTENT_CHANGED_MESSAGE]: {
                                    family: 'fact',
                                    room: MONACO_ROOM
                                }
                            }
                        }
                    };
                },
                getTransportHandlers() {
                    return {
                        accept: {
                            [SAVE_REQUESTED_MESSAGE]: handleMessage
                        },
                        subscribe: {
                            [READY_MESSAGE]: handleMessage,
                            [CONTENT_CHANGED_MESSAGE]: handleMessage
                        }
                    };
                }
            };
        }

        function resolveHostedPlugin(host) {
            let container = host != null && host.pluginContainer != null
                ? host.pluginContainer
                : null;
            return container != null && typeof container.getPlugin === 'function'
                ? container.getPlugin()
                : null;
        }

        function getRoomMapRows() {
            return runtime != null && typeof runtime.getRoomMapRows === 'function'
                ? runtime.getRoomMapRows()
                : [];
        }

        function getRoomRow(rows, roomKey) {
            return Array.isArray(rows)
                ? rows.find(function (row) {
                    return row != null && row.roomKey === roomKey;
                }) || null
                : null;
        }

        function isExpectedEditorContext(
            context,
            expectedResourceUri,
            expectedContextId = MARKDOWN_CONTEXT_ID,
            expectedContent = editorShell
        ) {
            return context != null &&
                context.tabId === expectedContextId &&
                context.contentComponent === expectedContent &&
                context.descriptor != null &&
                context.descriptor.contextId === expectedContextId &&
                context.contextData != null &&
                context.contextData.resourceUri === expectedResourceUri &&
                context.contextData.language === 'markdown' &&
                context.tabApi != null &&
                typeof context.tabApi.getContextId === 'function' &&
                context.tabApi.getContextId() === expectedContextId;
        }

        function isExpectedOwnerContext(context, expectedResourceUri, expectedContextId = MARKDOWN_CONTEXT_ID) {
            return context != null &&
                context.ownerContext != null &&
                context.ownerContext.tabId === expectedContextId &&
                context.ownerContext.contextData != null &&
                context.ownerContext.contextData.resourceUri === expectedResourceUri &&
                context.ownerContext.contextData.language === 'markdown';
        }

        function isExpectedPluginResourceDescriptor(
            descriptor,
            expectedResourceUri,
            target = MONACO_TARGET,
            expectedContextId = MARKDOWN_CONTEXT_ID
        ) {
            return descriptor != null &&
                descriptor.target != null &&
                descriptor.target.pluginId === target.pluginId &&
                descriptor.target.instanceId === target.instanceId &&
                descriptor.contextId === expectedContextId &&
                descriptor.resourceUri === expectedResourceUri &&
                descriptor.modelUri === expectedResourceUri &&
                descriptor.language === 'markdown' &&
                Number.isInteger(descriptor.valueLength) &&
                descriptor.valueLength > 0;
        }

        function findDeliveredMonacoFact(
            name,
            expectedResourceUri,
            target = MONACO_TARGET,
            expectedContextId = MARKDOWN_CONTEXT_ID
        ) {
            return monitorEvents.find(function (event) {
                return event.name === name &&
                    event.family === 'fact' &&
                    event.room === MONACO_ROOM &&
                    event.meta != null &&
                    event.meta.target != null &&
                    event.meta.target.pluginId === target.pluginId &&
                    event.meta.target.instanceId === target.instanceId &&
                    event.meta.source != null &&
                    event.meta.source.pluginId === target.pluginId &&
                    event.meta.source.instanceId === target.instanceId &&
                    event.meta.contextId === expectedContextId &&
                    event.meta.resourceUri === expectedResourceUri &&
                    event.meta.modelUri === expectedResourceUri &&
                    event.meta.language === 'markdown' &&
                    Number.isInteger(event.meta.valueLength) &&
                    event.meta.valueLength > 0;
            }) || null;
        }

        function countDeliveredMonacoFacts(
            name,
            expectedResourceUri,
            target = MONACO_TARGET,
            expectedContextId = MARKDOWN_CONTEXT_ID
        ) {
            return monitorEvents.filter(function (event) {
                return event.name === name &&
                    event.family === 'fact' &&
                    event.room === MONACO_ROOM &&
                    event.meta != null &&
                    event.meta.target != null &&
                    event.meta.target.pluginId === target.pluginId &&
                    event.meta.target.instanceId === target.instanceId &&
                    event.meta.source != null &&
                    event.meta.source.pluginId === target.pluginId &&
                    event.meta.source.instanceId === target.instanceId &&
                    event.meta.contextId === expectedContextId &&
                    event.meta.resourceUri === expectedResourceUri &&
                    event.meta.modelUri === expectedResourceUri &&
                    event.meta.language === 'markdown' &&
                    Number.isInteger(event.meta.valueLength) &&
                    event.meta.valueLength > 0;
            }).length;
        }

        function findDeliveredSaveRequest(expectedResourceUri, expectedMarkdown) {
            return monitorEvents.find(function (event) {
                return event.name === SAVE_REQUESTED_MESSAGE &&
                    event.family === 'command' &&
                    event.room === MONACO_ROOM &&
                    event.meta != null &&
                    event.meta.target != null &&
                    event.meta.target.pluginId === MONITOR_TARGET.pluginId &&
                    event.meta.target.instanceId === MONITOR_TARGET.instanceId &&
                    event.meta.source != null &&
                    event.meta.source.pluginId === MONACO_TARGET.pluginId &&
                    event.meta.source.instanceId === MONACO_TARGET.instanceId &&
                    event.meta.contextId === MARKDOWN_CONTEXT_ID &&
                    event.meta.resourceUri === expectedResourceUri &&
                    event.meta.modelUri === expectedResourceUri &&
                    event.meta.language === 'markdown' &&
                    event.meta.markdown === expectedMarkdown &&
                    Number.isInteger(event.meta.valueLength) &&
                    event.meta.valueLength === expectedMarkdown.length;
            }) || null;
        }

        function getRuntimeTabElement(tabbedPane, contextId) {
            let tabContainer = getSmokeTabContainer(tabbedPane);
            let rootElement = tabContainer != null && typeof tabContainer.getHtml === 'function'
                ? tabContainer.getHtml().get()
                : null;
            return rootElement instanceof Element
                ? rootElement.querySelector('[data-ym-role="tab-root"][data-ym-context-id="' + contextId + '"]')
                : null;
        }

        function getRuntimeTabContextMenuItem(command) {
            return document.querySelector('[data-ym-tab-context-menu-command="' + command + '"]');
        }

        function openRuntimeTabContextMenu(tabbedPane, contextId) {
            let tabElement = getRuntimeTabElement(tabbedPane, contextId);
            if (!(tabElement instanceof Element)) {
                throw new Error('Runtime tab element not found: ' + contextId);
            }
            let rect = getRectSnapshot(tabElement);
            dispatchMouseAt(tabElement, 'contextmenu', {
                clientX: rect.centerX,
                clientY: rect.centerY,
                button: 2
            });
            return tabElement;
        }

        function countRuntimeTabElements(contextId) {
            return Array.from(document.querySelectorAll('[data-ym-role="tab-root"][data-ym-context-id="' + contextId + '"]')).length;
        }

        function isModelDisposed(model) {
            return model != null &&
                typeof model.isDisposed === 'function' &&
                model.isDisposed() === true;
        }

        try {
            let splitRef = await getSmokeRuntimeComponent(SPLIT_TARGET, 'workspace split');
            let workspaceTabsRef = await getSmokeRuntimeComponent(WORKSPACE_TABS_TARGET, 'workspace tabs');
            let previewTabsRef = await getSmokeRuntimeComponent(PREVIEW_TABS_TARGET, 'preview tabs');
            let editorShellRef = await getSmokeRuntimeComponent(EDITOR_SHELL_TARGET, 'markdown editor shell');
            let hostRef = await getSmokeRuntimeComponent(HOST_TARGET, 'dev monaco host');
            splitPane = splitRef.component;
            workspaceTabs = workspaceTabsRef.component;
            let previewTabs = previewTabsRef.component;
            editorShell = editorShellRef.component;
            let host = hostRef.component;

            monitorPlugin = createMonitorPlugin();
            if (bus != null && typeof bus.registerPlugin === 'function') {
                bus.registerPlugin(monitorPlugin);
            }

            originalActiveContextId = typeof workspaceTabs.getActiveContextId === 'function'
                ? workspaceTabs.getActiveContextId()
                : null;

            if (typeof workspaceTabs.hasContext === 'function'
                && workspaceTabs.hasContext(SMOKE_CONTEXT_ID)
                && typeof workspaceTabs.closeContext === 'function') {
                workspaceTabs.closeContext(SMOKE_CONTEXT_ID);
            }
            if (typeof workspaceTabs.selectContext === 'function') {
                workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID);
            }

            let pluginDescription = await waitFor(function () {
                let resolver = bus != null && typeof bus.getPluginReferenceResolver === 'function'
                    ? bus.getPluginReferenceResolver()
                    : null;
                let description = resolver != null && typeof resolver.describe === 'function'
                    ? resolver.describe(MONACO_TARGET)
                    : null;
                return description != null && description.ready === true
                    ? description
                    : null;
            }, {
                timeoutMs: 16000,
                label: 'desktop markdown monaco plugin registration'
            });

            let hostDescriptor = await waitFor(function () {
                let descriptor = host != null && typeof host.getHostedPluginDescriptor === 'function'
                    ? host.getHostedPluginDescriptor()
                    : null;
                return descriptor != null &&
                    descriptor.pluginBound === true &&
                    descriptor.elementAvailable === true
                    ? descriptor
                    : null;
            }, {
                timeoutMs: 16000,
                label: 'desktop markdown external host binding'
            });

            let plugin = await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                return candidate != null &&
                    candidate.mounted === true &&
                    candidate.mountedElement instanceof Element
                    ? candidate
                    : null;
            }, {
                timeoutMs: 16000,
                label: 'desktop markdown monaco mount'
            });
            await waitFor(function () {
                return findDeliveredMonacoFact(READY_MESSAGE, MARKDOWN_RESOURCE_URI) != null
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown ready fact delivery'
            });
            let mountedElement = plugin.mountedElement;
            let hostElement = typeof host.getHostedPluginElement === 'function'
                ? host.getHostedPluginElement()
                : null;

            let sentFirstMarkdown = sendMarkdown(FIRST_MARKDOWN);
            await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                return candidate != null && candidate.value === FIRST_MARKDOWN
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown first command'
            });
            let firstCommandApplied = resolveHostedPlugin(host) != null &&
                resolveHostedPlugin(host).value === FIRST_MARKDOWN;
            await waitFor(function () {
                return findDeliveredMonacoFact(CONTENT_CHANGED_MESSAGE, MARKDOWN_RESOURCE_URI) != null
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown initial content fact delivery'
            });

            let smokeNotes = new yoomount.components.TopBar();
            if (typeof smokeNotes.setComponentConfigName === 'function') {
                smokeNotes.setComponentConfigName('DesktopMarkdownSmokeNotes');
            }
            if (typeof workspaceTabs.openContext === 'function') {
                workspaceTabs.openContext({
                    contextId: SMOKE_CONTEXT_ID,
                    title: 'Smoke notes',
                    content: smokeNotes,
                    select: false
                });
            }

            let selectedOther = typeof workspaceTabs.selectContext === 'function'
                ? workspaceTabs.selectContext(SMOKE_CONTEXT_ID)
                : false;
            await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                return editorShell.isVisible() === false &&
                    candidate === plugin &&
                    candidate.mounted === true &&
                    candidate.mountedElement === mountedElement &&
                    mountedElement.isConnected === true
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown retained while hidden'
            });
            let editorShellHiddenWhileOtherContext = editorShell.isVisible() === false;
            let retainedWhileHidden = plugin.mountedElement === mountedElement && mountedElement.isConnected === true;

            let selectedEditorAgain = typeof workspaceTabs.selectContext === 'function'
                ? workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID)
                : false;
            await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                return editorShell.isVisible() === true &&
                    candidate === plugin &&
                    candidate.mounted === true &&
                    candidate.mountedElement === mountedElement
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown restored after tab switch'
            });
            let editorShellVisibleAfterRestore = editorShell.isVisible() === true;
            let retainedAfterShow = resolveHostedPlugin(host) === plugin &&
                plugin.mountedElement === mountedElement;

            let sentSecondMarkdown = sendMarkdown(SECOND_MARKDOWN);
            await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                return candidate != null && candidate.value === SECOND_MARKDOWN
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown command after tab switch'
            });
            let secondCommandApplied = resolveHostedPlugin(host) != null &&
                resolveHostedPlugin(host).value === SECOND_MARKDOWN;

            let definitionRegistry = bus != null && typeof bus.getPluginDefinitionRegistry === 'function'
                ? bus.getPluginDefinitionRegistry()
                : null;
            let resolver = bus != null && typeof bus.getPluginReferenceResolver === 'function'
                ? bus.getPluginReferenceResolver()
                : null;
            let firstDefinition = definitionRegistry != null && typeof definitionRegistry.getDefinition === 'function'
                ? definitionRegistry.getDefinition(MONACO_TARGET)
                : null;
            let monacoEntryPoint = typeof window !== 'undefined'
                ? window[MONACO_TARGET.pluginId]
                : null;

            let secondDefinitionRegistered = false;
            let secondPluginRegistered = false;
            let secondContextOpened = false;
            let secondContextSelected = false;
            let secondHostDescriptor = null;
            let secondPluginDescription = null;
            let secondPluginMounted = false;
            let secondReadyFactDelivered = false;
            let sentSecondInstanceMarkdown = false;
            let secondInstanceCommandApplied = false;
            let firstInstanceIsolatedFromSecond = false;
            let selectedFirstAfterSecond = false;
            let secondRetainedWhileHidden = false;
            let pluginOnlyReferenceAmbiguous = false;
            let secondEditorShellContext = null;
            let secondPluginLifecycleContext = null;
            let secondPluginResourceDescriptor = null;
            let secondDefinition = createDefinitionForInstance(firstDefinition, SECOND_MONACO_TARGET);

            if (definitionRegistry != null &&
                secondDefinition != null &&
                typeof definitionRegistry.upsert === 'function') {
                definitionRegistry.upsert(secondDefinition);
                secondDefinitionRegistered = true;
            }
            if (secondDefinitionRegistered === true &&
                monacoEntryPoint != null &&
                typeof monacoEntryPoint.createPlugin === 'function' &&
                bus != null &&
                typeof bus.registerPlugin === 'function') {
                secondPlugin = monacoEntryPoint.createPlugin({
                    instanceId: SECOND_MONACO_TARGET.instanceId,
                    definition: secondDefinition
                });
                bus.registerPlugin(secondPlugin);
                secondPluginRegistered = true;
            }
            if (secondPluginRegistered === true &&
                yoomount.components != null &&
                typeof yoomount.components.EditorShell === 'function' &&
                typeof yoomount.components.ExternalPluginHost === 'function') {
                secondEditorShell = new yoomount.components.EditorShell();
                secondHost = new yoomount.components.ExternalPluginHost();
                if (typeof secondEditorShell.setComponentConfigName === 'function') {
                    secondEditorShell.setComponentConfigName('DesktopMarkdownSecondEditorShell');
                }
                if (typeof secondHost.setComponentConfigName === 'function') {
                    secondHost.setComponentConfigName('DesktopMarkdownSecondMonacoHost');
                }
                if (typeof secondEditorShell.setRuntimeContract === 'function') {
                    secondEditorShell.setRuntimeContract({
                        pluginId: 'DevMarkdownEditorShellSecond',
                        instanceId: 'devMarkdownEditorShellSecond',
                        room: 'workspace.dev.editor.second'
                    });
                }
                if (typeof secondHost.setRuntimeContract === 'function') {
                    secondHost.setRuntimeContract({
                        pluginId: 'DevMonacoHostSecond',
                        instanceId: 'devMonacoHostSecond',
                        room: 'workspace.dev.monaco.host.second'
                    });
                }
                if (typeof secondHost.setHiddenBindingMode === 'function') {
                    secondHost.setHiddenBindingMode('keep-bound');
                }
                if (typeof secondHost.setHostedRuntimeProfile === 'function') {
                    secondHost.setHostedRuntimeProfile('dom-bound');
                }
                if (typeof secondEditorShell.addTo === 'function') {
                    secondEditorShell.addTo('editor', secondHost);
                }
                if (typeof workspaceTabs.openContext === 'function') {
                    let openedSecond = workspaceTabs.openContext({
                        contextId: SECOND_MARKDOWN_CONTEXT_ID,
                        title: 'Second Markdown',
                        contextData: {
                            resourceUri: SECOND_MARKDOWN_RESOURCE_URI,
                            language: 'markdown'
                        },
                        content: secondEditorShell,
                        select: true
                    });
                    secondContextOpened = openedSecond != null &&
                        openedSecond.contextId === SECOND_MARKDOWN_CONTEXT_ID;
                }
                if (typeof secondHost.setTarget === 'function') {
                    secondHost.setTarget(SECOND_MONACO_TARGET);
                }
                secondContextSelected = typeof workspaceTabs.getActiveContextId === 'function' &&
                    workspaceTabs.getActiveContextId() === SECOND_MARKDOWN_CONTEXT_ID;
            }
            if (secondContextOpened === true) {
                secondHostDescriptor = await waitFor(function () {
                    let descriptor = secondHost != null &&
                        typeof secondHost.getHostedPluginDescriptor === 'function'
                        ? secondHost.getHostedPluginDescriptor()
                        : null;
                    return descriptor != null &&
                        descriptor.pluginBound === true &&
                        descriptor.elementAvailable === true
                        ? descriptor
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown second external host binding'
                });
                secondPluginDescription = resolver != null && typeof resolver.describe === 'function'
                    ? resolver.describe(SECOND_MONACO_TARGET)
                    : null;
                await waitFor(function () {
                    let candidate = resolveHostedPlugin(secondHost);
                    return candidate != null &&
                        candidate === secondPlugin &&
                        candidate.mounted === true &&
                        candidate.mountedElement instanceof Element
                        ? candidate
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown second monaco mount'
                });
                secondPluginMounted = resolveHostedPlugin(secondHost) === secondPlugin &&
                    secondPlugin.mounted === true;
                await waitFor(function () {
                    return findDeliveredMonacoFact(
                        READY_MESSAGE,
                        SECOND_MARKDOWN_RESOURCE_URI,
                        SECOND_MONACO_TARGET,
                        SECOND_MARKDOWN_CONTEXT_ID
                    ) != null
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown second ready fact delivery'
                });
                secondReadyFactDelivered = findDeliveredMonacoFact(
                    READY_MESSAGE,
                    SECOND_MARKDOWN_RESOURCE_URI,
                    SECOND_MONACO_TARGET,
                    SECOND_MARKDOWN_CONTEXT_ID
                ) != null;
                sentSecondInstanceMarkdown = sendMarkdown(SECOND_INSTANCE_MARKDOWN, SECOND_MONACO_TARGET);
                await waitFor(function () {
                    let candidate = resolveHostedPlugin(secondHost);
                    return candidate != null && candidate.value === SECOND_INSTANCE_MARKDOWN
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown second instance command'
                });
                secondInstanceCommandApplied = resolveHostedPlugin(secondHost) != null &&
                    resolveHostedPlugin(secondHost).value === SECOND_INSTANCE_MARKDOWN;
                firstInstanceIsolatedFromSecond = resolveHostedPlugin(host) != null &&
                    resolveHostedPlugin(host).value === SECOND_MARKDOWN;
                await waitFor(function () {
                    return findDeliveredMonacoFact(
                        CONTENT_CHANGED_MESSAGE,
                        SECOND_MARKDOWN_RESOURCE_URI,
                        SECOND_MONACO_TARGET,
                        SECOND_MARKDOWN_CONTEXT_ID
                    ) != null
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown second content fact delivery'
                });
                pluginOnlyReferenceAmbiguous = resolver != null && typeof resolver.describe === 'function' &&
                    resolver.describe({pluginId: MONACO_TARGET.pluginId}) == null;
                selectedFirstAfterSecond = typeof workspaceTabs.selectContext === 'function'
                    ? workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID)
                    : false;
                await waitFor(function () {
                    let candidate = resolveHostedPlugin(secondHost);
                    return editorShell.isVisible() === true &&
                        secondEditorShell.isVisible() === false &&
                        candidate === secondPlugin &&
                        candidate.mounted === true &&
                        candidate.mountedElement instanceof Element &&
                        candidate.mountedElement.isConnected === true
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown second retained while hidden'
                });
                secondRetainedWhileHidden = resolveHostedPlugin(secondHost) === secondPlugin &&
                    secondPlugin.mounted === true &&
                    secondPlugin.mountedElement instanceof Element &&
                    secondPlugin.mountedElement.isConnected === true;
                secondEditorShellContext = typeof secondEditorShell.getActiveContext === 'function'
                    ? secondEditorShell.getActiveContext()
                    : null;
                secondPluginLifecycleContext = secondPlugin != null ? secondPlugin.context : null;
                secondPluginResourceDescriptor = secondPlugin != null &&
                    typeof secondPlugin.getResourceDescriptor === 'function'
                    ? secondPlugin.getResourceDescriptor()
                    : null;
            }

            let splitDefinitionRegistered = false;
            let splitPluginRegistered = false;
            let splitPaneInserted = false;
            let splitContextOpened = false;
            let splitContextSelected = false;
            let splitHostDescriptor = null;
            let splitPluginDescription = null;
            let splitPluginMounted = false;
            let splitReadyFactDelivered = false;
            let splitPluginResourceDescriptor = null;
            let splitSharedModelWithPrimary = false;
            let splitModelRefCountAtShare = 0;
            let sentSplitSharedMarkdown = false;
            let splitCommandApplied = false;
            let primaryObservedSplitMarkdown = false;
            let splitContentFactDelivered = false;
            let splitContentFactCount = 0;
            let primarySplitCommandContentFactCount = 0;
            let splitContentFactSinglePublisher = false;
            let splitDefinition = createDefinitionForInstance(firstDefinition, SPLIT_MONACO_TARGET);

            if (definitionRegistry != null &&
                splitDefinition != null &&
                typeof definitionRegistry.upsert === 'function') {
                definitionRegistry.upsert(splitDefinition);
                splitDefinitionRegistered = true;
            }
            if (splitDefinitionRegistered === true &&
                monacoEntryPoint != null &&
                typeof monacoEntryPoint.createPlugin === 'function' &&
                bus != null &&
                typeof bus.registerPlugin === 'function') {
                splitPlugin = monacoEntryPoint.createPlugin({
                    instanceId: SPLIT_MONACO_TARGET.instanceId,
                    definition: splitDefinition
                });
                bus.registerPlugin(splitPlugin);
                splitPluginRegistered = true;
            }
            if (splitPluginRegistered === true &&
                splitPane != null &&
                yoomount.components != null &&
                typeof yoomount.components.TabbedPane === 'function' &&
                typeof yoomount.components.EditorShell === 'function' &&
                typeof yoomount.components.ExternalPluginHost === 'function') {
                splitTabs = new yoomount.components.TabbedPane();
                splitEditorShell = new yoomount.components.EditorShell();
                splitHost = new yoomount.components.ExternalPluginHost();
                if (typeof splitTabs.setComponentConfigName === 'function') {
                    splitTabs.setComponentConfigName('DesktopMarkdownSplitTabs');
                }
                if (typeof splitEditorShell.setComponentConfigName === 'function') {
                    splitEditorShell.setComponentConfigName('DesktopMarkdownSplitEditorShell');
                }
                if (typeof splitHost.setComponentConfigName === 'function') {
                    splitHost.setComponentConfigName('DesktopMarkdownSplitMonacoHost');
                }
                if (typeof splitEditorShell.setRuntimeContract === 'function') {
                    splitEditorShell.setRuntimeContract({
                        pluginId: 'DevMarkdownEditorShellSplit',
                        instanceId: 'devMarkdownEditorShellSplit',
                        room: 'workspace.dev.editor.split'
                    });
                }
                if (typeof splitHost.setRuntimeContract === 'function') {
                    splitHost.setRuntimeContract({
                        pluginId: 'DevMonacoHostSplit',
                        instanceId: 'devMonacoHostSplit',
                        room: 'workspace.dev.monaco.host.split'
                    });
                }
                if (typeof splitHost.setHiddenBindingMode === 'function') {
                    splitHost.setHiddenBindingMode('keep-bound');
                }
                if (typeof splitHost.setHostedRuntimeProfile === 'function') {
                    splitHost.setHostedRuntimeProfile('dom-bound');
                }
                if (typeof splitEditorShell.addTo === 'function') {
                    splitEditorShell.addTo('editor', splitHost);
                }
                let paneIds = typeof splitPane.getPaneIds === 'function'
                    ? splitPane.getPaneIds()
                    : [];
                let workspacePaneIndex = Array.isArray(paneIds)
                    ? paneIds.indexOf('workspace')
                    : -1;
                let splitPaneIndex = workspacePaneIndex === -1
                    ? Math.min(1, Array.isArray(paneIds) ? paneIds.length : 1)
                    : workspacePaneIndex + 1;
                splitPaneInserted = typeof splitPane.hasPane === 'function' &&
                    splitPane.hasPane(SPLIT_MARKDOWN_PANE_ID)
                    ? true
                    : typeof splitPane.insertPane === 'function' &&
                        splitPane.insertPane(SPLIT_MARKDOWN_PANE_ID, splitPaneIndex, {
                            sizePx: 420,
                            minSizePx: 180
                        });
                if (splitPaneInserted === true && typeof splitPane.addTo === 'function') {
                    splitPane.addTo(SPLIT_MARKDOWN_PANE_ID, splitTabs);
                }
                if (typeof splitTabs.openContext === 'function') {
                    let openedSplit = splitTabs.openContext({
                        contextId: SPLIT_MARKDOWN_CONTEXT_ID,
                        title: 'Markdown Split',
                        contextData: {
                            resourceUri: MARKDOWN_RESOURCE_URI,
                            language: 'markdown'
                        },
                        content: splitEditorShell,
                        select: true
                    });
                    splitContextOpened = openedSplit != null &&
                        openedSplit.contextId === SPLIT_MARKDOWN_CONTEXT_ID;
                }
                if (typeof splitHost.setTarget === 'function') {
                    splitHost.setTarget(SPLIT_MONACO_TARGET);
                }
                splitContextSelected = typeof splitTabs.getActiveContextId === 'function' &&
                    splitTabs.getActiveContextId() === SPLIT_MARKDOWN_CONTEXT_ID;
            }
            if (splitContextOpened === true) {
                splitHostDescriptor = await waitFor(function () {
                    let descriptor = splitHost != null &&
                        typeof splitHost.getHostedPluginDescriptor === 'function'
                        ? splitHost.getHostedPluginDescriptor()
                        : null;
                    return descriptor != null &&
                        descriptor.pluginBound === true &&
                        descriptor.elementAvailable === true
                        ? descriptor
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown split external host binding'
                });
                splitPluginDescription = resolver != null && typeof resolver.describe === 'function'
                    ? resolver.describe(SPLIT_MONACO_TARGET)
                    : null;
                await waitFor(function () {
                    let candidate = resolveHostedPlugin(splitHost);
                    return candidate != null &&
                        candidate === splitPlugin &&
                        candidate.mounted === true &&
                        candidate.mountedElement instanceof Element
                        ? candidate
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown split monaco mount'
                });
                splitPluginMounted = resolveHostedPlugin(splitHost) === splitPlugin &&
                    splitPlugin.mounted === true;
                await waitFor(function () {
                    return findDeliveredMonacoFact(
                        READY_MESSAGE,
                        MARKDOWN_RESOURCE_URI,
                        SPLIT_MONACO_TARGET,
                        SPLIT_MARKDOWN_CONTEXT_ID
                    ) != null
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown split ready fact delivery'
                });
                splitReadyFactDelivered = findDeliveredMonacoFact(
                    READY_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    SPLIT_MONACO_TARGET,
                    SPLIT_MARKDOWN_CONTEXT_ID
                ) != null;
                splitPluginResourceDescriptor = splitPlugin != null &&
                    typeof splitPlugin.getResourceDescriptor === 'function'
                    ? splitPlugin.getResourceDescriptor()
                    : null;
                splitSharedModelWithPrimary = splitPlugin != null &&
                    plugin != null &&
                    splitPlugin.model != null &&
                    splitPlugin.model === plugin.model;
                splitModelRefCountAtShare = splitPlugin != null &&
                    typeof splitPlugin.getModelRefCount === 'function'
                    ? splitPlugin.getModelRefCount()
                    : 0;
                let splitContentFactCountBefore = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    SPLIT_MONACO_TARGET,
                    SPLIT_MARKDOWN_CONTEXT_ID
                );
                let primaryContentFactCountBeforeSplitCommand = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    MONACO_TARGET,
                    MARKDOWN_CONTEXT_ID
                );
                sentSplitSharedMarkdown = sendMarkdown(SPLIT_SHARED_MARKDOWN, SPLIT_MONACO_TARGET);
                await waitFor(function () {
                    let primaryCandidate = resolveHostedPlugin(host);
                    let splitCandidate = resolveHostedPlugin(splitHost);
                    return primaryCandidate != null &&
                        splitCandidate != null &&
                        primaryCandidate.value === SPLIT_SHARED_MARKDOWN &&
                        splitCandidate.value === SPLIT_SHARED_MARKDOWN
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown split shared model command'
                });
                splitCommandApplied = resolveHostedPlugin(splitHost) != null &&
                    resolveHostedPlugin(splitHost).value === SPLIT_SHARED_MARKDOWN;
                primaryObservedSplitMarkdown = resolveHostedPlugin(host) != null &&
                    resolveHostedPlugin(host).value === SPLIT_SHARED_MARKDOWN;
                await waitFor(function () {
                    return findDeliveredMonacoFact(
                        CONTENT_CHANGED_MESSAGE,
                        MARKDOWN_RESOURCE_URI,
                        SPLIT_MONACO_TARGET,
                        SPLIT_MARKDOWN_CONTEXT_ID
                    ) != null
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown split content fact delivery'
                });
                splitContentFactDelivered = findDeliveredMonacoFact(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    SPLIT_MONACO_TARGET,
                    SPLIT_MARKDOWN_CONTEXT_ID
                ) != null;
                splitContentFactCount = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    SPLIT_MONACO_TARGET,
                    SPLIT_MARKDOWN_CONTEXT_ID
                ) - splitContentFactCountBefore;
                primarySplitCommandContentFactCount = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    MONACO_TARGET,
                    MARKDOWN_CONTEXT_ID
                ) - primaryContentFactCountBeforeSplitCommand;
                splitContentFactSinglePublisher = splitContentFactCount === 1 &&
                    primarySplitCommandContentFactCount === 0;
            }

            let dynamicSplitRequested = false;
            let dynamicSplitContextOpened = false;
            let dynamicSplitHostDescriptor = null;
            let dynamicSplitPluginDescription = null;
            let dynamicSplitPlugin = null;
            let dynamicSplitPluginMounted = false;
            let dynamicSplitReadyFactDelivered = false;
            let dynamicSplitSharedModelWithPrimary = false;
            let dynamicSplitEditorShellContext = null;
            let dynamicSplitPluginLifecycleContext = null;
            let dynamicSplitPluginResourceDescriptor = null;
            let dynamicSplitGroup = null;
            let dynamicSplitEditorShell = null;
            let dynamicSplitHost = null;
            let dynamicSplitHostTarget = null;
            let sharedMarkdownBeforeResourceUpdate = SPLIT_SHARED_MARKDOWN;
            let menuSplitItemDisabled = null;
            let menuSplitClicked = false;
            let menuSplitContextOpened = false;
            let menuSplitEditorShell = null;
            let menuSplitHost = null;
            let menuSplitHostDescriptor = null;
            let menuSplitPluginDescription = null;
            let menuSplitPluginMounted = false;
            let menuSplitReadyFactDelivered = false;
            let menuSplitSharedModelWithPrimary = false;
            let menuSplitDirectEditAttempted = false;
            let menuSplitDirectEditShared = false;
            let menuSplitDirectContentFactCount = 0;
            let menuSplitPrimaryDirectContentFactCount = 0;
            let menuSplitDirectSinglePublisher = false;
            let menuSplitCloseRequested = false;
            let menuSplitClosed = false;
            let menuSplitPaneRemoved = false;
            let menuSplitPrimaryModelAliveAfterClose = false;
            let menuSplitModelRefCountBeforeClose = 0;
            let menuSplitModelRefCountAfterClose = 0;

            if (workspaceTabs != null && typeof workspaceTabs.requestSplitContextView === 'function') {
                dynamicSplitRequested = workspaceTabs.requestSplitContextView(MARKDOWN_CONTEXT_ID, {
                    paneId: DYNAMIC_SPLIT_MARKDOWN_PANE_ID,
                    contextId: DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID,
                    position: 'after',
                    select: true,
                    pane: {
                        sizePx: 420,
                        minSizePx: 180
                    }
                });
            }
            if (dynamicSplitRequested === true &&
                splitPane != null &&
                typeof splitPane.getPaneComponents === 'function') {
                dynamicSplitGroup = splitPane.getPaneComponents(DYNAMIC_SPLIT_MARKDOWN_PANE_ID)[0] || null;
                dynamicSplitContextOpened = dynamicSplitGroup != null &&
                    typeof dynamicSplitGroup.hasContext === 'function' &&
                    dynamicSplitGroup.hasContext(DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID);
                dynamicSplitEditorShell = dynamicSplitContextOpened === true &&
                    typeof dynamicSplitGroup.getContextComponent === 'function'
                    ? dynamicSplitGroup.getContextComponent(DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID)
                    : null;
                dynamicSplitHost = dynamicSplitEditorShell != null &&
                    typeof dynamicSplitEditorShell.getChildInRole === 'function'
                    ? dynamicSplitEditorShell.getChildInRole('editor')
                    : null;
            }
            if (dynamicSplitContextOpened === true && dynamicSplitHost != null) {
                dynamicSplitHostDescriptor = await waitFor(function () {
                    let descriptor = typeof dynamicSplitHost.getHostedPluginDescriptor === 'function'
                        ? dynamicSplitHost.getHostedPluginDescriptor()
                        : null;
                    return descriptor != null &&
                        descriptor.pluginBound === true &&
                        descriptor.elementAvailable === true
                        ? descriptor
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown dynamic split external host binding'
                });
                dynamicSplitHostTarget = typeof dynamicSplitHost.getTarget === 'function'
                    ? dynamicSplitHost.getTarget()
                    : null;
                dynamicSplitPluginDescription = resolver != null && typeof resolver.describe === 'function'
                    ? resolver.describe(dynamicSplitHostTarget || DYNAMIC_SPLIT_MONACO_TARGET)
                    : null;
                await waitFor(function () {
                    let candidate = resolveHostedPlugin(dynamicSplitHost);
                    return candidate != null &&
                        candidate.mounted === true &&
                        candidate.mountedElement instanceof Element
                        ? candidate
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown dynamic split monaco mount'
                });
                dynamicSplitPlugin = resolveHostedPlugin(dynamicSplitHost);
                dynamicSplitPluginMounted = dynamicSplitPlugin != null &&
                    dynamicSplitPlugin.mounted === true;
                await waitFor(function () {
                    return findDeliveredMonacoFact(
                        READY_MESSAGE,
                        MARKDOWN_RESOURCE_URI,
                        dynamicSplitHostTarget || DYNAMIC_SPLIT_MONACO_TARGET,
                        DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID
                    ) != null
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown dynamic split ready fact delivery'
                });
                dynamicSplitReadyFactDelivered = findDeliveredMonacoFact(
                    READY_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    dynamicSplitHostTarget || DYNAMIC_SPLIT_MONACO_TARGET,
                    DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID
                ) != null;
                dynamicSplitSharedModelWithPrimary = dynamicSplitPlugin != null &&
                    plugin != null &&
                    dynamicSplitPlugin.model != null &&
                    dynamicSplitPlugin.model === plugin.model;
                dynamicSplitEditorShellContext = typeof dynamicSplitEditorShell.getActiveContext === 'function'
                    ? dynamicSplitEditorShell.getActiveContext()
                    : null;
                dynamicSplitPluginLifecycleContext = dynamicSplitPlugin != null
                    ? dynamicSplitPlugin.context
                    : null;
                dynamicSplitPluginResourceDescriptor = dynamicSplitPlugin != null &&
                    typeof dynamicSplitPlugin.getResourceDescriptor === 'function'
                    ? dynamicSplitPlugin.getResourceDescriptor()
                    : null;
            }

            if (workspaceTabs != null &&
                splitPane != null &&
                typeof splitPane.getPaneIds === 'function' &&
                typeof splitPane.getPaneComponents === 'function') {
                let paneIdsBeforeMenuSplit = splitPane.getPaneIds();
                openRuntimeTabContextMenu(workspaceTabs, MARKDOWN_CONTEXT_ID);
                let splitItem = await waitFor(function () {
                    return getRuntimeTabContextMenuItem('split');
                }, {
                    timeoutMs: 4000,
                    label: 'desktop markdown split view context menu item'
                });
                menuSplitItemDisabled = splitItem.getAttribute('data-ym-state-disabled');
                if (menuSplitItemDisabled == null) {
                    dispatchMouse(splitItem, 'click');
                    menuSplitClicked = true;

                    let menuSplitResult = await waitFor(function () {
                        let paneIds = splitPane.getPaneIds();
                        for (let i = 0; i < paneIds.length; i++) {
                            let paneId = paneIds[i];
                            if (paneIdsBeforeMenuSplit.indexOf(paneId) !== -1) {
                                continue;
                            }
                            let components = splitPane.getPaneComponents(paneId);
                            for (let j = 0; j < components.length; j++) {
                                let candidate = components[j];
                                if (candidate == null ||
                                    candidate === workspaceTabs ||
                                    candidate === splitTabs ||
                                    candidate === dynamicSplitGroup ||
                                    typeof candidate.getContextDescriptors !== 'function' ||
                                    typeof candidate.getContextComponent !== 'function') {
                                    continue;
                                }
                                let descriptor = candidate.getContextDescriptors().find(function (item) {
                                    return item != null &&
                                        typeof item.contextId === 'string' &&
                                        item.contextId.indexOf(MARKDOWN_CONTEXT_ID + '-split') === 0;
                                }) || null;
                                if (descriptor != null) {
                                    return {
                                        paneId: paneId,
                                        group: candidate,
                                        contextId: descriptor.contextId
                                    };
                                }
                            }
                        }
                        return null;
                    }, {
                        timeoutMs: 8000,
                        label: 'desktop markdown context menu split opened'
                    });

                    menuSplitPaneId = menuSplitResult.paneId;
                    menuSplitGroup = menuSplitResult.group;
                    menuSplitContextId = menuSplitResult.contextId;
                    menuSplitContextOpened = menuSplitGroup != null &&
                        typeof menuSplitGroup.hasContext === 'function' &&
                        menuSplitGroup.hasContext(menuSplitContextId);
                    menuSplitEditorShell = menuSplitContextOpened === true &&
                        typeof menuSplitGroup.getContextComponent === 'function'
                        ? menuSplitGroup.getContextComponent(menuSplitContextId)
                        : null;
                    menuSplitHost = menuSplitEditorShell != null &&
                        typeof menuSplitEditorShell.getChildInRole === 'function'
                        ? menuSplitEditorShell.getChildInRole('editor')
                        : null;
                    menuSplitDomTabCount = countRuntimeTabElements(menuSplitContextId);
                    menuSplitDomTabVisible = getRuntimeTabElement(menuSplitGroup, menuSplitContextId) instanceof Element;
                }
            }
            if (menuSplitContextOpened === true && menuSplitHost != null) {
                menuSplitHostDescriptor = await waitFor(function () {
                    let descriptor = typeof menuSplitHost.getHostedPluginDescriptor === 'function'
                        ? menuSplitHost.getHostedPluginDescriptor()
                        : null;
                    return descriptor != null &&
                        descriptor.pluginBound === true &&
                        descriptor.elementAvailable === true
                        ? descriptor
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown menu split external host binding'
                });
                menuSplitHostTarget = typeof menuSplitHost.getTarget === 'function'
                    ? menuSplitHost.getTarget()
                    : null;
                menuSplitPluginDescription = resolver != null && typeof resolver.describe === 'function'
                    ? resolver.describe(menuSplitHostTarget)
                    : null;
                await waitFor(function () {
                    let candidate = resolveHostedPlugin(menuSplitHost);
                    return candidate != null &&
                        candidate.mounted === true &&
                        candidate.mountedElement instanceof Element
                        ? candidate
                        : null;
                }, {
                    timeoutMs: 16000,
                    label: 'desktop markdown menu split monaco mount'
                });
                menuSplitPlugin = resolveHostedPlugin(menuSplitHost);
                menuSplitPluginMounted = menuSplitPlugin != null &&
                    menuSplitPlugin.mounted === true;
                await waitFor(function () {
                    return findDeliveredMonacoFact(
                        READY_MESSAGE,
                        MARKDOWN_RESOURCE_URI,
                        menuSplitHostTarget,
                        menuSplitContextId
                    ) != null
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown menu split ready fact delivery'
                });
                menuSplitReadyFactDelivered = findDeliveredMonacoFact(
                    READY_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    menuSplitHostTarget,
                    menuSplitContextId
                ) != null;
                menuSplitSharedModelWithPrimary = menuSplitPlugin != null &&
                    plugin != null &&
                    menuSplitPlugin.model != null &&
                    menuSplitPlugin.model === plugin.model;

                let menuSplitContentFactCountBeforeDirectEdit = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    menuSplitHostTarget,
                    menuSplitContextId
                );
                let primaryContentFactCountBeforeMenuDirectEdit = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    MONACO_TARGET,
                    MARKDOWN_CONTEXT_ID
                );
                menuSplitDirectEditAttempted = menuSplitPlugin != null &&
                    menuSplitPlugin.model != null &&
                    typeof menuSplitPlugin.model.setValue === 'function';
                if (menuSplitDirectEditAttempted === true) {
                    if (typeof menuSplitPlugin.markAsActiveModelPublisher === 'function') {
                        menuSplitPlugin.markAsActiveModelPublisher();
                    }
                    menuSplitPlugin.model.setValue(MENU_SPLIT_DIRECT_MARKDOWN);
                    sharedMarkdownBeforeResourceUpdate = MENU_SPLIT_DIRECT_MARKDOWN;
                }
                await waitFor(function () {
                    return plugin != null &&
                        splitPlugin != null &&
                        dynamicSplitPlugin != null &&
                        menuSplitPlugin != null &&
                        plugin.value === MENU_SPLIT_DIRECT_MARKDOWN &&
                        splitPlugin.value === MENU_SPLIT_DIRECT_MARKDOWN &&
                        dynamicSplitPlugin.value === MENU_SPLIT_DIRECT_MARKDOWN &&
                        menuSplitPlugin.value === MENU_SPLIT_DIRECT_MARKDOWN
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown menu split direct shared edit'
                });
                menuSplitDirectEditShared = plugin != null &&
                    splitPlugin != null &&
                    dynamicSplitPlugin != null &&
                    menuSplitPlugin != null &&
                    plugin.value === MENU_SPLIT_DIRECT_MARKDOWN &&
                    splitPlugin.value === MENU_SPLIT_DIRECT_MARKDOWN &&
                    dynamicSplitPlugin.value === MENU_SPLIT_DIRECT_MARKDOWN &&
                    menuSplitPlugin.value === MENU_SPLIT_DIRECT_MARKDOWN;
                await waitFor(function () {
                    return countDeliveredMonacoFacts(
                        CONTENT_CHANGED_MESSAGE,
                        MARKDOWN_RESOURCE_URI,
                        menuSplitHostTarget,
                        menuSplitContextId
                    ) > menuSplitContentFactCountBeforeDirectEdit
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown menu split direct content fact delivery'
                });
                menuSplitDirectContentFactCount = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    menuSplitHostTarget,
                    menuSplitContextId
                ) - menuSplitContentFactCountBeforeDirectEdit;
                menuSplitPrimaryDirectContentFactCount = countDeliveredMonacoFacts(
                    CONTENT_CHANGED_MESSAGE,
                    MARKDOWN_RESOURCE_URI,
                    MONACO_TARGET,
                    MARKDOWN_CONTEXT_ID
                ) - primaryContentFactCountBeforeMenuDirectEdit;
                menuSplitDirectSinglePublisher = menuSplitDirectContentFactCount === 1 &&
                    menuSplitPrimaryDirectContentFactCount === 0;

                let primaryModelBeforeMenuClose = plugin != null ? plugin.model : null;
                menuSplitModelRefCountBeforeClose = plugin != null &&
                    typeof plugin.getModelRefCount === 'function'
                    ? plugin.getModelRefCount()
                    : 0;
                menuSplitCloseRequested = typeof menuSplitGroup.requestCloseContext === 'function'
                    ? menuSplitGroup.requestCloseContext(menuSplitContextId)
                    : typeof menuSplitGroup.closeContext === 'function' &&
                        menuSplitGroup.closeContext(menuSplitContextId);
                await waitFor(function () {
                    let contextClosed = menuSplitGroup != null &&
                        typeof menuSplitGroup.hasContext === 'function' &&
                        menuSplitGroup.hasContext(menuSplitContextId) === false;
                    let modelAlive = plugin != null &&
                        plugin.model === primaryModelBeforeMenuClose &&
                        isModelDisposed(primaryModelBeforeMenuClose) === false;
                    return contextClosed === true && modelAlive === true
                        ? true
                        : null;
                }, {
                    timeoutMs: 8000,
                    label: 'desktop markdown menu split close keeps shared model alive'
                });
                menuSplitClosed = menuSplitGroup != null &&
                    typeof menuSplitGroup.hasContext === 'function' &&
                    menuSplitGroup.hasContext(menuSplitContextId) === false;
                menuSplitPaneRemoved = splitPane != null &&
                    typeof splitPane.hasPane === 'function' &&
                    splitPane.hasPane(menuSplitPaneId) === false;
                menuSplitPrimaryModelAliveAfterClose = plugin != null &&
                    plugin.model === primaryModelBeforeMenuClose &&
                    isModelDisposed(primaryModelBeforeMenuClose) === false &&
                    plugin.value === MENU_SPLIT_DIRECT_MARKDOWN;
                menuSplitModelRefCountAfterClose = plugin != null &&
                    typeof plugin.getModelRefCount === 'function'
                    ? plugin.getModelRefCount()
                    : 0;
            }

            let initialPluginResourceDescriptor = plugin != null && typeof plugin.getResourceDescriptor === 'function'
                ? plugin.getResourceDescriptor()
                : null;
            let initialPluginResourceDescriptorOk = isExpectedPluginResourceDescriptor(
                initialPluginResourceDescriptor,
                MARKDOWN_RESOURCE_URI
            );
            let contextUpdateResult = typeof workspaceTabs.updateContext === 'function'
                ? workspaceTabs.updateContext(MARKDOWN_CONTEXT_ID, {
                    contextData: {
                        resourceUri: UPDATED_MARKDOWN_RESOURCE_URI,
                        language: 'markdown'
                    }
                })
                : false;
            await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                let descriptor = candidate != null && typeof candidate.getResourceDescriptor === 'function'
                    ? candidate.getResourceDescriptor()
                    : null;
                return isExpectedPluginResourceDescriptor(descriptor, UPDATED_MARKDOWN_RESOURCE_URI)
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown resource context update'
            });
            let updatedPluginResourceDescriptor = plugin != null && typeof plugin.getResourceDescriptor === 'function'
                ? plugin.getResourceDescriptor()
                : null;
            let resourceContextUpdated = isExpectedPluginResourceDescriptor(
                updatedPluginResourceDescriptor,
                UPDATED_MARKDOWN_RESOURCE_URI
            );
            let splitModelSurvivedOriginalResourceChange = splitPlugin != null &&
                splitPlugin.model != null &&
                (typeof splitPlugin.model.isDisposed !== 'function' || splitPlugin.model.isDisposed() === false) &&
                splitPlugin.value === sharedMarkdownBeforeResourceUpdate &&
                splitPlugin.resourceUri === MARKDOWN_RESOURCE_URI;
            let sentThirdMarkdown = sendMarkdown(THIRD_MARKDOWN);
            await waitFor(function () {
                let candidate = resolveHostedPlugin(host);
                return candidate != null && candidate.value === THIRD_MARKDOWN
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown command after resource context update'
            });
            let thirdCommandApplied = resolveHostedPlugin(host) != null &&
                resolveHostedPlugin(host).value === THIRD_MARKDOWN;
            let splitIsolatedAfterOriginalResourceChange = splitPlugin != null &&
                splitPlugin.value === sharedMarkdownBeforeResourceUpdate;
            await waitFor(function () {
                return findDeliveredMonacoFact(CONTENT_CHANGED_MESSAGE, UPDATED_MARKDOWN_RESOURCE_URI) != null
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown updated content fact delivery'
            });

            let sentSaveRequest = requestMarkdownSave();
            await waitFor(function () {
                return findDeliveredSaveRequest(UPDATED_MARKDOWN_RESOURCE_URI, THIRD_MARKDOWN) != null
                    ? true
                    : null;
            }, {
                timeoutMs: 8000,
                label: 'desktop markdown save command delivery'
            });
            let deliveredSaveRequest = findDeliveredSaveRequest(UPDATED_MARKDOWN_RESOURCE_URI, THIRD_MARKDOWN);

            let layoutNotified = typeof editorShell.notifyLayoutChanged === 'function'
                ? editorShell.notifyLayoutChanged()
                : false;
            let editorShellContext = typeof editorShell.getActiveContext === 'function'
                ? editorShell.getActiveContext()
                : null;
            let pluginLifecycleContext = plugin != null ? plugin.context : null;
            let pluginResourceDescriptor = plugin != null && typeof plugin.getResourceDescriptor === 'function'
                ? plugin.getResourceDescriptor()
                : null;
            let deliveredReadyEvent = findDeliveredMonacoFact(READY_MESSAGE, MARKDOWN_RESOURCE_URI);
            let deliveredInitialContentEvent = findDeliveredMonacoFact(CONTENT_CHANGED_MESSAGE, MARKDOWN_RESOURCE_URI);
            let deliveredUpdatedContentEvent = findDeliveredMonacoFact(
                CONTENT_CHANGED_MESSAGE,
                UPDATED_MARKDOWN_RESOURCE_URI
            );
            let rows = getRoomMapRows();
            let monacoRoomRow = getRoomRow(rows, MONACO_ROOM);
            let expectedRooms = [
                'workspace.layout.split',
                'workspace.host',
                'workspace.preview.tabs',
                'workspace.dev.editor',
                'workspace.dev.monaco.host',
                MONACO_ROOM
            ];
            let expectedRoomsPresent = expectedRooms.every(function (room) {
                return getRoomRow(rows, room) != null;
            });
            let panes = splitPane != null && typeof splitPane.getPaneDescriptors === 'function'
                ? splitPane.getPaneDescriptors()
                : [];
            let hostTarget = typeof host.getTarget === 'function' ? host.getTarget() : null;
            let secondHostTarget = secondHost != null && typeof secondHost.getTarget === 'function'
                ? secondHost.getTarget()
                : null;
            let splitHostTarget = splitHost != null && typeof splitHost.getTarget === 'function'
                ? splitHost.getTarget()
                : null;
            let deliveredSecondContentEvent = findDeliveredMonacoFact(
                CONTENT_CHANGED_MESSAGE,
                SECOND_MARKDOWN_RESOURCE_URI,
                SECOND_MONACO_TARGET,
                SECOND_MARKDOWN_CONTEXT_ID
            );
            let previewContexts = typeof previewTabs.getContextDescriptors === 'function'
                    ? previewTabs.getContextDescriptors()
                    : [];

            report = {
                hasRuntime: runtime != null,
                splitPaneCount: Array.isArray(panes) ? panes.length : null,
                workspaceTabsStrategy: typeof workspaceTabs.getContentSwitchStrategy === 'function'
                    ? workspaceTabs.getContentSwitchStrategy()
                    : null,
                workspaceHasMarkdownContext: typeof workspaceTabs.hasContext === 'function'
                    ? workspaceTabs.hasContext(MARKDOWN_CONTEXT_ID)
                    : false,
                previewContextCount: Array.isArray(previewContexts) ? previewContexts.length : null,
                editorShellFound: editorShell != null,
                hostTargetOk: hostTarget != null &&
                    hostTarget.pluginId === MONACO_TARGET.pluginId &&
                    hostTarget.instanceId === MONACO_TARGET.instanceId,
                hostHiddenBindingMode: hostDescriptor.hiddenBindingMode,
                hostRuntimeProfile: hostDescriptor.runtimeProfile || hostDescriptor.requiredRuntimeProfile,
                hostElementAvailable: hostElement instanceof Element,
                pluginReady: pluginDescription.ready === true,
                pluginInstanceId: pluginDescription.instanceId,
                pluginMounted: plugin.mounted === true,
                readyPublished: plugin.readyPublished === true,
                readyFactDelivered: deliveredReadyEvent != null,
                sentFirstMarkdown: sentFirstMarkdown,
                firstCommandApplied: firstCommandApplied,
                initialContentFactDelivered: deliveredInitialContentEvent != null,
                selectedOther: selectedOther,
                editorShellHiddenWhileOtherContext: editorShellHiddenWhileOtherContext,
                retainedWhileHidden: retainedWhileHidden,
                selectedEditorAgain: selectedEditorAgain,
                editorShellVisibleAfterRestore: editorShellVisibleAfterRestore,
                retainedAfterShow: retainedAfterShow,
                sentSecondMarkdown: sentSecondMarkdown,
                secondCommandApplied: secondCommandApplied,
                secondDefinitionRegistered: secondDefinitionRegistered,
                secondPluginRegistered: secondPluginRegistered,
                secondContextOpened: secondContextOpened,
                secondContextSelected: secondContextSelected,
                secondHostTargetOk: secondHostTarget != null &&
                    secondHostTarget.pluginId === SECOND_MONACO_TARGET.pluginId &&
                    secondHostTarget.instanceId === SECOND_MONACO_TARGET.instanceId,
                secondHostHiddenBindingMode: secondHostDescriptor != null
                    ? secondHostDescriptor.hiddenBindingMode
                    : null,
                secondHostRuntimeProfile: secondHostDescriptor != null
                    ? secondHostDescriptor.runtimeProfile || secondHostDescriptor.requiredRuntimeProfile
                    : null,
                secondHostElementAvailable: secondHostDescriptor != null &&
                    secondHostDescriptor.elementAvailable === true,
                secondPluginReady: secondPluginDescription != null && secondPluginDescription.ready === true,
                secondPluginInstanceId: secondPluginDescription != null
                    ? secondPluginDescription.instanceId
                    : null,
                secondPluginMounted: secondPluginMounted,
                secondReadyFactDelivered: secondReadyFactDelivered,
                sentSecondInstanceMarkdown: sentSecondInstanceMarkdown,
                secondInstanceCommandApplied: secondInstanceCommandApplied,
                secondInstanceContentFactDelivered: deliveredSecondContentEvent != null,
                firstInstanceIsolatedFromSecond: firstInstanceIsolatedFromSecond,
                pluginOnlyReferenceAmbiguous: pluginOnlyReferenceAmbiguous,
                selectedFirstAfterSecond: selectedFirstAfterSecond,
                secondRetainedWhileHidden: secondRetainedWhileHidden,
                secondEditorShellContextOk: isExpectedEditorContext(
                    secondEditorShellContext,
                    SECOND_MARKDOWN_RESOURCE_URI,
                    SECOND_MARKDOWN_CONTEXT_ID,
                    secondEditorShell
                ),
                secondPluginOwnerContextOk: isExpectedOwnerContext(
                    secondPluginLifecycleContext,
                    SECOND_MARKDOWN_RESOURCE_URI,
                    SECOND_MARKDOWN_CONTEXT_ID
                ),
                secondPluginResourceDescriptorOk: isExpectedPluginResourceDescriptor(
                    secondPluginResourceDescriptor,
                    SECOND_MARKDOWN_RESOURCE_URI,
                    SECOND_MONACO_TARGET,
                    SECOND_MARKDOWN_CONTEXT_ID
                ),
                splitDefinitionRegistered: splitDefinitionRegistered,
                splitPluginRegistered: splitPluginRegistered,
                splitPaneInserted: splitPaneInserted,
                splitContextOpened: splitContextOpened,
                splitContextSelected: splitContextSelected,
                splitHostTargetOk: splitHostTarget != null &&
                    splitHostTarget.pluginId === SPLIT_MONACO_TARGET.pluginId &&
                    splitHostTarget.instanceId === SPLIT_MONACO_TARGET.instanceId,
                splitHostHiddenBindingMode: splitHostDescriptor != null
                    ? splitHostDescriptor.hiddenBindingMode
                    : null,
                splitHostRuntimeProfile: splitHostDescriptor != null
                    ? splitHostDescriptor.runtimeProfile || splitHostDescriptor.requiredRuntimeProfile
                    : null,
                splitHostElementAvailable: splitHostDescriptor != null &&
                    splitHostDescriptor.elementAvailable === true,
                splitPluginReady: splitPluginDescription != null && splitPluginDescription.ready === true,
                splitPluginInstanceId: splitPluginDescription != null
                    ? splitPluginDescription.instanceId
                    : null,
                splitPluginMounted: splitPluginMounted,
                splitReadyFactDelivered: splitReadyFactDelivered,
                splitPluginResourceDescriptorOk: isExpectedPluginResourceDescriptor(
                    splitPluginResourceDescriptor,
                    MARKDOWN_RESOURCE_URI,
                    SPLIT_MONACO_TARGET,
                    SPLIT_MARKDOWN_CONTEXT_ID
                ),
                splitSharedModelWithPrimary: splitSharedModelWithPrimary,
                splitModelRefCountAtShare: splitModelRefCountAtShare,
                sentSplitSharedMarkdown: sentSplitSharedMarkdown,
                splitCommandApplied: splitCommandApplied,
                primaryObservedSplitMarkdown: primaryObservedSplitMarkdown,
                splitContentFactDelivered: splitContentFactDelivered,
                splitContentFactCount: splitContentFactCount,
                primarySplitCommandContentFactCount: primarySplitCommandContentFactCount,
                splitContentFactSinglePublisher: splitContentFactSinglePublisher,
                dynamicSplitRequested: dynamicSplitRequested,
                dynamicSplitContextOpened: dynamicSplitContextOpened,
                dynamicSplitHostTargetOk: dynamicSplitHostTarget != null &&
                    dynamicSplitHostTarget.pluginId === DYNAMIC_SPLIT_MONACO_TARGET.pluginId &&
                    dynamicSplitHostTarget.instanceId === DYNAMIC_SPLIT_MONACO_TARGET.instanceId,
                dynamicSplitHostHiddenBindingMode: dynamicSplitHostDescriptor != null
                    ? dynamicSplitHostDescriptor.hiddenBindingMode
                    : null,
                dynamicSplitHostRuntimeProfile: dynamicSplitHostDescriptor != null
                    ? dynamicSplitHostDescriptor.runtimeProfile || dynamicSplitHostDescriptor.requiredRuntimeProfile
                    : null,
                dynamicSplitHostElementAvailable: dynamicSplitHostDescriptor != null &&
                    dynamicSplitHostDescriptor.elementAvailable === true,
                dynamicSplitPluginReady: dynamicSplitPluginDescription != null &&
                    dynamicSplitPluginDescription.ready === true,
                dynamicSplitPluginInstanceId: dynamicSplitPluginDescription != null
                    ? dynamicSplitPluginDescription.instanceId
                    : null,
                dynamicSplitPluginMounted: dynamicSplitPluginMounted,
                dynamicSplitReadyFactDelivered: dynamicSplitReadyFactDelivered,
                dynamicSplitSharedModelWithPrimary: dynamicSplitSharedModelWithPrimary,
                dynamicSplitEditorShellContextOk: isExpectedEditorContext(
                    dynamicSplitEditorShellContext,
                    MARKDOWN_RESOURCE_URI,
                    DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID,
                    dynamicSplitEditorShell
                ),
                dynamicSplitPluginOwnerContextOk: isExpectedOwnerContext(
                    dynamicSplitPluginLifecycleContext,
                    MARKDOWN_RESOURCE_URI,
                    DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID
                ),
                dynamicSplitPluginResourceDescriptorOk: isExpectedPluginResourceDescriptor(
                    dynamicSplitPluginResourceDescriptor,
                    MARKDOWN_RESOURCE_URI,
                    DYNAMIC_SPLIT_MONACO_TARGET,
                    DYNAMIC_SPLIT_MARKDOWN_CONTEXT_ID
                ),
                menuSplitItemEnabled: menuSplitItemDisabled == null,
                menuSplitClicked: menuSplitClicked,
                menuSplitContextOpened: menuSplitContextOpened,
                menuSplitContextId: menuSplitContextId,
                menuSplitPaneId: menuSplitPaneId,
                menuSplitDomTabCount: menuSplitDomTabCount,
                menuSplitDomTabVisible: menuSplitDomTabVisible,
                menuSplitHostTargetOk: menuSplitHostTarget != null &&
                    menuSplitHostTarget.pluginId === MONACO_TARGET.pluginId &&
                    typeof menuSplitHostTarget.instanceId === 'string' &&
                    menuSplitHostTarget.instanceId.indexOf(MONACO_TARGET.instanceId + '-') === 0,
                menuSplitHostHiddenBindingMode: menuSplitHostDescriptor != null
                    ? menuSplitHostDescriptor.hiddenBindingMode
                    : null,
                menuSplitHostRuntimeProfile: menuSplitHostDescriptor != null
                    ? menuSplitHostDescriptor.runtimeProfile || menuSplitHostDescriptor.requiredRuntimeProfile
                    : null,
                menuSplitHostElementAvailable: menuSplitHostDescriptor != null &&
                    menuSplitHostDescriptor.elementAvailable === true,
                menuSplitPluginReady: menuSplitPluginDescription != null &&
                    menuSplitPluginDescription.ready === true,
                menuSplitPluginMounted: menuSplitPluginMounted,
                menuSplitReadyFactDelivered: menuSplitReadyFactDelivered,
                menuSplitSharedModelWithPrimary: menuSplitSharedModelWithPrimary,
                menuSplitDirectEditAttempted: menuSplitDirectEditAttempted,
                menuSplitDirectEditShared: menuSplitDirectEditShared,
                menuSplitDirectContentFactCount: menuSplitDirectContentFactCount,
                menuSplitPrimaryDirectContentFactCount: menuSplitPrimaryDirectContentFactCount,
                menuSplitDirectSinglePublisher: menuSplitDirectSinglePublisher,
                menuSplitCloseRequested: menuSplitCloseRequested,
                menuSplitClosed: menuSplitClosed,
                menuSplitPaneRemoved: menuSplitPaneRemoved,
                menuSplitPrimaryModelAliveAfterClose: menuSplitPrimaryModelAliveAfterClose,
                menuSplitModelRefCountBeforeClose: menuSplitModelRefCountBeforeClose,
                menuSplitModelRefCountAfterClose: menuSplitModelRefCountAfterClose,
                splitModelSurvivedOriginalResourceChange: splitModelSurvivedOriginalResourceChange,
                splitIsolatedAfterOriginalResourceChange: splitIsolatedAfterOriginalResourceChange,
                initialPluginResourceDescriptorOk: initialPluginResourceDescriptorOk,
                contextUpdateResult: contextUpdateResult,
                resourceContextUpdated: resourceContextUpdated,
                sentThirdMarkdown: sentThirdMarkdown,
                thirdCommandApplied: thirdCommandApplied,
                updatedContentFactDelivered: deliveredUpdatedContentEvent != null,
                sentSaveRequest: sentSaveRequest,
                saveRequestDelivered: deliveredSaveRequest != null,
                layoutNotified: layoutNotified,
                editorShellContextOk: isExpectedEditorContext(editorShellContext, UPDATED_MARKDOWN_RESOURCE_URI),
                editorShellContextResourceUri: editorShellContext != null && editorShellContext.contextData != null
                    ? editorShellContext.contextData.resourceUri
                    : null,
                pluginOwnerContextOk: isExpectedOwnerContext(pluginLifecycleContext, UPDATED_MARKDOWN_RESOURCE_URI),
                pluginOwnerContextResourceUri: pluginLifecycleContext != null &&
                    pluginLifecycleContext.ownerContext != null &&
                    pluginLifecycleContext.ownerContext.contextData != null
                    ? pluginLifecycleContext.ownerContext.contextData.resourceUri
                    : null,
                pluginResourceDescriptorOk: isExpectedPluginResourceDescriptor(
                    pluginResourceDescriptor,
                    UPDATED_MARKDOWN_RESOURCE_URI
                ),
                pluginResourceContextId: pluginResourceDescriptor != null
                    ? pluginResourceDescriptor.contextId
                    : null,
                pluginResourceUri: pluginResourceDescriptor != null
                    ? pluginResourceDescriptor.resourceUri
                    : null,
                pluginModelUri: pluginResourceDescriptor != null
                    ? pluginResourceDescriptor.modelUri
                    : null,
                pluginLanguage: pluginResourceDescriptor != null
                    ? pluginResourceDescriptor.language
                    : null,
                roomMapRows: Array.isArray(rows) ? rows.length : null,
                expectedRoomsPresent: expectedRoomsPresent,
                monacoRoomRoutes: monacoRoomRow != null ? monacoRoomRow.routes : null,
                monacoRoomPlugins: monacoRoomRow != null ? monacoRoomRow.plugins : null,
                monacoRoomDeferred: monacoRoomRow != null ? monacoRoomRow.deferred : null,
                monacoRoomPublishDeclarations: monacoRoomRow != null ? monacoRoomRow.publishDeclarations : null,
                monacoRoomOwnerPublishDeclarations: monacoRoomRow != null
                    ? monacoRoomRow.ownerPublishDeclarations
                    : null,
                ok: false
            };

            report.ok =
                report.hasRuntime === true &&
                report.splitPaneCount >= 2 &&
                report.workspaceTabsStrategy === 'retain-mounted' &&
                report.workspaceHasMarkdownContext === true &&
                report.previewContextCount >= 2 &&
                report.editorShellFound === true &&
                report.hostTargetOk === true &&
                report.hostHiddenBindingMode === 'keep-bound' &&
                report.hostRuntimeProfile === 'dom-bound' &&
                report.hostElementAvailable === true &&
                report.pluginReady === true &&
                report.pluginInstanceId === MONACO_TARGET.instanceId &&
                report.pluginMounted === true &&
                report.readyPublished === true &&
                report.readyFactDelivered === true &&
                report.sentFirstMarkdown === true &&
                report.firstCommandApplied === true &&
                report.initialContentFactDelivered === true &&
                report.selectedOther === true &&
                report.editorShellHiddenWhileOtherContext === true &&
                report.retainedWhileHidden === true &&
                report.selectedEditorAgain === true &&
                report.editorShellVisibleAfterRestore === true &&
                report.retainedAfterShow === true &&
                report.sentSecondMarkdown === true &&
                report.secondCommandApplied === true &&
                report.secondDefinitionRegistered === true &&
                report.secondPluginRegistered === true &&
                report.secondContextOpened === true &&
                report.secondContextSelected === true &&
                report.secondHostTargetOk === true &&
                report.secondHostHiddenBindingMode === 'keep-bound' &&
                report.secondHostRuntimeProfile === 'dom-bound' &&
                report.secondHostElementAvailable === true &&
                report.secondPluginReady === true &&
                report.secondPluginInstanceId === SECOND_MONACO_TARGET.instanceId &&
                report.secondPluginMounted === true &&
                report.secondReadyFactDelivered === true &&
                report.sentSecondInstanceMarkdown === true &&
                report.secondInstanceCommandApplied === true &&
                report.secondInstanceContentFactDelivered === true &&
                report.firstInstanceIsolatedFromSecond === true &&
                report.pluginOnlyReferenceAmbiguous === true &&
                report.selectedFirstAfterSecond === true &&
                report.secondRetainedWhileHidden === true &&
                report.secondEditorShellContextOk === true &&
                report.secondPluginOwnerContextOk === true &&
                report.secondPluginResourceDescriptorOk === true &&
                report.splitDefinitionRegistered === true &&
                report.splitPluginRegistered === true &&
                report.splitPaneInserted === true &&
                report.splitContextOpened === true &&
                report.splitContextSelected === true &&
                report.splitHostTargetOk === true &&
                report.splitHostHiddenBindingMode === 'keep-bound' &&
                report.splitHostRuntimeProfile === 'dom-bound' &&
                report.splitHostElementAvailable === true &&
                report.splitPluginReady === true &&
                report.splitPluginInstanceId === SPLIT_MONACO_TARGET.instanceId &&
                report.splitPluginMounted === true &&
                report.splitReadyFactDelivered === true &&
                report.splitPluginResourceDescriptorOk === true &&
                report.splitSharedModelWithPrimary === true &&
                report.splitModelRefCountAtShare >= 2 &&
                report.sentSplitSharedMarkdown === true &&
                report.splitCommandApplied === true &&
                report.primaryObservedSplitMarkdown === true &&
                report.splitContentFactDelivered === true &&
                report.splitContentFactSinglePublisher === true &&
                report.dynamicSplitRequested === true &&
                report.dynamicSplitContextOpened === true &&
                report.dynamicSplitHostTargetOk === true &&
                report.dynamicSplitHostHiddenBindingMode === 'keep-bound' &&
                report.dynamicSplitHostRuntimeProfile === 'dom-bound' &&
                report.dynamicSplitHostElementAvailable === true &&
                report.dynamicSplitPluginReady === true &&
                report.dynamicSplitPluginInstanceId === DYNAMIC_SPLIT_MONACO_TARGET.instanceId &&
                report.dynamicSplitPluginMounted === true &&
                report.dynamicSplitReadyFactDelivered === true &&
                report.dynamicSplitSharedModelWithPrimary === true &&
                report.dynamicSplitEditorShellContextOk === true &&
                report.dynamicSplitPluginOwnerContextOk === true &&
                report.dynamicSplitPluginResourceDescriptorOk === true &&
                report.menuSplitItemEnabled === true &&
                report.menuSplitClicked === true &&
                report.menuSplitContextOpened === true &&
                typeof report.menuSplitContextId === 'string' &&
                report.menuSplitContextId.indexOf(MARKDOWN_CONTEXT_ID + '-split') === 0 &&
                typeof report.menuSplitPaneId === 'string' &&
                report.menuSplitDomTabCount === 1 &&
                report.menuSplitDomTabVisible === true &&
                report.menuSplitHostTargetOk === true &&
                report.menuSplitHostHiddenBindingMode === 'keep-bound' &&
                report.menuSplitHostRuntimeProfile === 'dom-bound' &&
                report.menuSplitHostElementAvailable === true &&
                report.menuSplitPluginReady === true &&
                report.menuSplitPluginMounted === true &&
                report.menuSplitReadyFactDelivered === true &&
                report.menuSplitSharedModelWithPrimary === true &&
                report.menuSplitDirectEditAttempted === true &&
                report.menuSplitDirectEditShared === true &&
                report.menuSplitDirectSinglePublisher === true &&
                report.menuSplitCloseRequested === true &&
                report.menuSplitClosed === true &&
                report.menuSplitPaneRemoved === true &&
                report.menuSplitPrimaryModelAliveAfterClose === true &&
                report.menuSplitModelRefCountBeforeClose >= 4 &&
                report.menuSplitModelRefCountAfterClose === report.menuSplitModelRefCountBeforeClose - 1 &&
                report.splitModelSurvivedOriginalResourceChange === true &&
                report.splitIsolatedAfterOriginalResourceChange === true &&
                report.initialPluginResourceDescriptorOk === true &&
                report.contextUpdateResult === true &&
                report.resourceContextUpdated === true &&
                report.sentThirdMarkdown === true &&
                report.thirdCommandApplied === true &&
                report.updatedContentFactDelivered === true &&
                report.sentSaveRequest === true &&
                report.saveRequestDelivered === true &&
                report.layoutNotified === true &&
                report.editorShellContextOk === true &&
                report.pluginOwnerContextOk === true &&
                report.pluginResourceDescriptorOk === true &&
                report.expectedRoomsPresent === true &&
                Number.isInteger(report.monacoRoomRoutes) &&
                report.monacoRoomRoutes > 0 &&
                Number.isInteger(report.monacoRoomPublishDeclarations) &&
                report.monacoRoomPublishDeclarations > 0 &&
                Number.isInteger(report.monacoRoomOwnerPublishDeclarations) &&
                report.monacoRoomOwnerPublishDeclarations > 0 &&
                (
                    (Number.isInteger(report.monacoRoomPlugins) && report.monacoRoomPlugins > 0) ||
                    (Number.isInteger(report.monacoRoomDeferred) && report.monacoRoomDeferred > 0)
                );
        } finally {
            if (bus != null && monitorPlugin != null && typeof bus.unregisterPlugin === 'function') {
                bus.unregisterPlugin(monitorPlugin);
            }
            if (workspaceTabs != null) {
                if (typeof workspaceTabs.hasContext === 'function'
                    && workspaceTabs.hasContext(MARKDOWN_CONTEXT_ID)
                    && typeof workspaceTabs.updateContext === 'function') {
                    workspaceTabs.updateContext(MARKDOWN_CONTEXT_ID, {
                        contextData: {
                            resourceUri: MARKDOWN_RESOURCE_URI,
                            language: 'markdown'
                        }
                    });
                }
                if (typeof workspaceTabs.hasContext === 'function'
                    && workspaceTabs.hasContext(MARKDOWN_CONTEXT_ID)
                    && typeof workspaceTabs.selectContext === 'function') {
                    workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID);
                }
                if (typeof workspaceTabs.hasContext === 'function'
                    && workspaceTabs.hasContext(SECOND_MARKDOWN_CONTEXT_ID)
                    && typeof workspaceTabs.closeContext === 'function') {
                    workspaceTabs.closeContext(SECOND_MARKDOWN_CONTEXT_ID);
                }
                if (typeof workspaceTabs.hasContext === 'function'
                    && workspaceTabs.hasContext(SMOKE_CONTEXT_ID)
                    && typeof workspaceTabs.closeContext === 'function') {
                    workspaceTabs.closeContext(SMOKE_CONTEXT_ID);
                }
                if (originalActiveContextId != null &&
                    originalActiveContextId !== MARKDOWN_CONTEXT_ID &&
                    typeof workspaceTabs.hasContext === 'function' &&
                    workspaceTabs.hasContext(originalActiveContextId) &&
                    typeof workspaceTabs.selectContext === 'function') {
                    workspaceTabs.selectContext(originalActiveContextId);
                }
            }
            if (menuSplitGroup != null) {
                if (menuSplitContextId != null &&
                    typeof menuSplitGroup.hasContext === 'function' &&
                    menuSplitGroup.hasContext(menuSplitContextId) &&
                    typeof menuSplitGroup.closeContext === 'function') {
                    menuSplitGroup.closeContext(menuSplitContextId, {force: true});
                }
                if (splitPane != null && typeof splitPane.removeComponent === 'function') {
                    splitPane.removeComponent(menuSplitGroup);
                }
            }
            if (splitPane != null &&
                typeof splitPane.hasPane === 'function' &&
                menuSplitPaneId != null &&
                splitPane.hasPane(menuSplitPaneId) &&
                typeof splitPane.removePane === 'function') {
                splitPane.removePane(menuSplitPaneId);
            }
            if (splitTabs != null) {
                if (typeof splitTabs.hasContext === 'function'
                    && splitTabs.hasContext(SPLIT_MARKDOWN_CONTEXT_ID)
                    && typeof splitTabs.closeContext === 'function') {
                    splitTabs.closeContext(SPLIT_MARKDOWN_CONTEXT_ID);
                }
            }
            if (splitPane != null && splitTabs != null && typeof splitPane.removeComponent === 'function') {
                splitPane.removeComponent(splitTabs);
            }
            if (splitPane != null &&
                typeof splitPane.hasPane === 'function' &&
                splitPane.hasPane(SPLIT_MARKDOWN_PANE_ID) &&
                typeof splitPane.removePane === 'function') {
                splitPane.removePane(SPLIT_MARKDOWN_PANE_ID);
            }
            if (bus != null && splitPlugin != null && typeof bus.unregisterPlugin === 'function') {
                bus.unregisterPlugin(splitPlugin);
            }
            if (bus != null && secondPlugin != null && typeof bus.unregisterPlugin === 'function') {
                bus.unregisterPlugin(secondPlugin);
            }
            if (bus != null && menuSplitPlugin != null && typeof bus.unregisterPlugin === 'function') {
                bus.unregisterPlugin(menuSplitPlugin);
            }
            let cleanupDefinitionRegistry = bus != null && typeof bus.getPluginDefinitionRegistry === 'function'
                ? bus.getPluginDefinitionRegistry()
                : null;
            if (cleanupDefinitionRegistry != null && typeof cleanupDefinitionRegistry.remove === 'function') {
                cleanupDefinitionRegistry.remove(SECOND_MONACO_TARGET);
                cleanupDefinitionRegistry.remove(SPLIT_MONACO_TARGET);
                if (menuSplitHostTarget != null) {
                    cleanupDefinitionRegistry.remove(menuSplitHostTarget);
                }
            }
        }

        return report;
    }

    async function t19DesktopMarkdownCloseUpperSplitRegression() {
        let yoomount = await getYoomount();
        await ensureSmokeBootstrap();

        const SPLIT_TARGET = {
            pluginId: 'WorkspaceSplit',
            instanceId: 'workspaceSplit'
        };
        const WORKSPACE_TABS_TARGET = {
            pluginId: 'WorkspaceTabs',
            instanceId: 'workspaceTabs'
        };
        const HOST_TARGET = {
            pluginId: 'DevMonacoHost',
            instanceId: 'devMonacoHost'
        };
        const MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown';
        const UPPER_PLACEHOLDER_CONTEXT_ID = 'markdown-close-upper-placeholder';
        const SPLIT_PANE_ID = 'markdown-close-upper-split';
        const EDIT_MARKDOWN = '# close upper split smoke\n\nMonaco stayed alive.';

        let splitPane = (await getSmokeRuntimeComponent(SPLIT_TARGET, 'workspace split')).component;
        let workspaceTabs = (await getSmokeRuntimeComponent(WORKSPACE_TABS_TARGET, 'workspace tabs')).component;
        let sourceHost = (await getSmokeRuntimeComponent(HOST_TARGET, 'dev monaco host')).component;
        let monacoContent = null;
        let monacoPlugin = null;
        let monacoContentElement = null;
        let monacoHostElement = null;
        let originalParent = null;
        let moved = null;
        let lowerGroup = null;
        let closeResults = [];

        function resolveHostedPlugin(host) {
            let container = host != null && host.pluginContainer != null
                ? host.pluginContainer
                : null;
            return container != null && typeof container.getPlugin === 'function'
                ? container.getPlugin()
                : null;
        }

        function isModelDisposed(model) {
            return model != null &&
                typeof model.isDisposed === 'function' &&
                model.isDisposed() === true;
        }

        function countMonacoEditors(element) {
            return element instanceof Element
                ? element.querySelectorAll('.monaco-editor').length
                : null;
        }

        function countMarkdownTabElements() {
            return Array.from(document.querySelectorAll(
                '[data-ym-role="tab-root"][data-ym-context-id="' + MARKDOWN_CONTEXT_ID + '"]'
            )).length;
        }

        function getCurrentContentElement() {
            return monacoContent != null && typeof monacoContent.getHtml === 'function'
                ? monacoContent.getHtml().get()
                : null;
        }

        function getCurrentHostElement() {
            return sourceHost != null && typeof sourceHost.getHtml === 'function'
                ? sourceHost.getHtml().get()
                : null;
        }

        function createReport(editAttempted = false, editApplied = false, finalWaitError = null) {
            let finalUpperParent = typeof workspaceTabs.getParent === 'function'
                ? workspaceTabs.getParent()
                : null;
            let finalPluginElement = monacoPlugin != null ? monacoPlugin.mountedElement : null;
            let finalContentElement = getCurrentContentElement();
            let finalHostElement = getCurrentHostElement();
            let finalLowerHasMarkdown = lowerGroup instanceof yoomount.components.TabbedPane &&
                typeof lowerGroup.hasContext === 'function' &&
                lowerGroup.hasContext(MARKDOWN_CONTEXT_ID);
            let report = {
                moved: moved != null,
                originalParentWasSplitPane: originalParent === splitPane,
                upperClosed: closeResults.length > 0 && closeResults.every(function (item) {
                    return item.closed === true;
                }),
                upperGroupRemoved: finalUpperParent == null,
                upperParentClass: finalUpperParent != null && finalUpperParent.constructor != null
                    ? finalUpperParent.constructor.name
                    : null,
                lowerHasMarkdown: finalLowerHasMarkdown,
                lowerContentPreserved: lowerGroup instanceof yoomount.components.TabbedPane &&
                    typeof lowerGroup.getContextComponent === 'function' &&
                    lowerGroup.getContextComponent(MARKDOWN_CONTEXT_ID) === monacoContent,
                contentConnected: finalContentElement instanceof Element &&
                    finalContentElement.isConnected === true,
                hostConnected: finalHostElement instanceof Element &&
                    finalHostElement.isConnected === true,
                originalContentConnected: monacoContentElement instanceof Element &&
                    monacoContentElement.isConnected === true,
                originalHostConnected: monacoHostElement instanceof Element &&
                    monacoHostElement.isConnected === true,
                pluginMounted: monacoPlugin != null &&
                    monacoPlugin.mounted === true &&
                    finalPluginElement instanceof Element &&
                    finalPluginElement.isConnected === true,
                modelAlive: monacoPlugin != null &&
                    monacoPlugin.model != null &&
                    !isModelDisposed(monacoPlugin.model),
                hostMonacoEditorCount: countMonacoEditors(finalHostElement),
                pluginMonacoEditorCount: countMonacoEditors(finalPluginElement),
                markdownTabCount: countMarkdownTabElements(),
                lowerDescriptorCount: lowerGroup instanceof yoomount.components.TabbedPane
                    ? getSmokeTabDescriptors(lowerGroup).length
                    : null,
                upperDescriptorCount: getSmokeTabDescriptors(workspaceTabs).length,
                finalWaitError: finalWaitError,
                editAttempted: editAttempted,
                editApplied: editApplied,
                closeResults: closeResults
            };
            report.ok = finalWaitError == null &&
                report.moved === true &&
                report.originalParentWasSplitPane === true &&
                report.upperClosed === true &&
                report.upperGroupRemoved === true &&
                report.lowerHasMarkdown === true &&
                report.lowerContentPreserved === true &&
                report.contentConnected === true &&
                report.hostConnected === true &&
                report.pluginMounted === true &&
                report.modelAlive === true &&
                report.hostMonacoEditorCount === 1 &&
                report.pluginMonacoEditorCount === 1 &&
                report.markdownTabCount === 1 &&
                report.editAttempted === true &&
                report.editApplied === true;

            return report;
        }

        await waitFor(function () {
            monacoContent = workspaceTabs != null &&
                typeof workspaceTabs.getContextComponent === 'function'
                ? workspaceTabs.getContextComponent(MARKDOWN_CONTEXT_ID)
                : null;
            monacoPlugin = resolveHostedPlugin(sourceHost);
            return monacoContent != null &&
                monacoPlugin != null &&
                monacoPlugin.mounted === true &&
                monacoPlugin.mountedElement instanceof Element &&
                monacoPlugin.model != null &&
                !isModelDisposed(monacoPlugin.model)
                ? true
                : null;
        }, {
            timeoutMs: 16000,
            label: 'markdown close upper split source ready'
        });

        let upperSiblingExists = getSmokeTabDescriptors(workspaceTabs).some(function (descriptor) {
            return descriptor != null &&
                typeof descriptor.contextId === 'string' &&
                descriptor.contextId !== MARKDOWN_CONTEXT_ID;
        });
        if (!upperSiblingExists && typeof workspaceTabs.openContext === 'function') {
            workspaceTabs.openContext({
                contextId: UPPER_PLACEHOLDER_CONTEXT_ID,
                title: 'Notes',
                content: new yoomount.components.TopBar(),
                select: false
            });
            if (typeof workspaceTabs.selectContext === 'function') {
                workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID);
            }
        }

        await waitFor(function () {
            return getSmokeTabDescriptors(workspaceTabs).some(function (descriptor) {
                return descriptor != null &&
                    typeof descriptor.contextId === 'string' &&
                    descriptor.contextId !== MARKDOWN_CONTEXT_ID;
            });
        }, {
            timeoutMs: 4000,
            label: 'markdown close upper split sibling tab'
        });

        monacoContentElement = monacoContent != null && typeof monacoContent.getHtml === 'function'
            ? monacoContent.getHtml().get()
            : null;
        monacoHostElement = sourceHost != null && typeof sourceHost.getHtml === 'function'
            ? sourceHost.getHtml().get()
            : null;
        originalParent = typeof workspaceTabs.getParent === 'function'
            ? workspaceTabs.getParent()
            : null;

        moved = splitPane != null && typeof splitPane.moveTabbedPaneContextToNewGroup === 'function'
            ? splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, MARKDOWN_CONTEXT_ID, {
                paneId: SPLIT_PANE_ID,
                orientation: 'vertical',
                position: 'after',
                select: true,
                pane: {
                    sizePx: 260,
                    minSizePx: 80
                }
            })
            : null;
        lowerGroup = moved != null ? moved.group : null;

        await waitFor(function () {
            let currentContentElement = getCurrentContentElement();
            return lowerGroup instanceof yoomount.components.TabbedPane &&
                typeof lowerGroup.hasContext === 'function' &&
                lowerGroup.hasContext(MARKDOWN_CONTEXT_ID) &&
                lowerGroup.getContextComponent(MARKDOWN_CONTEXT_ID) === monacoContent &&
                currentContentElement instanceof Element &&
                currentContentElement.isConnected === true &&
                monacoPlugin != null &&
                monacoPlugin.mounted === true &&
                monacoPlugin.mountedElement instanceof Element &&
                monacoPlugin.mountedElement.isConnected === true
                ? true
                : null;
        }, {
            timeoutMs: 8000,
            label: 'markdown moved to lower split group'
        });

        let upperDescriptors = getSmokeTabDescriptors(workspaceTabs).slice();
        for (let i = 0; i < upperDescriptors.length; i++) {
            let descriptor = upperDescriptors[i];
            if (descriptor == null || typeof descriptor.contextId !== 'string') {
                continue;
            }
            closeResults.push({
                contextId: descriptor.contextId,
                closed: typeof workspaceTabs.closeContext === 'function'
                    ? workspaceTabs.closeContext(descriptor.contextId, {force: true})
                    : false
            });
        }

        let finalWaitError = null;
        try {
            await waitFor(function () {
                let upperParent = typeof workspaceTabs.getParent === 'function'
                    ? workspaceTabs.getParent()
                    : null;
                let lowerHasMarkdown = lowerGroup instanceof yoomount.components.TabbedPane &&
                    typeof lowerGroup.hasContext === 'function' &&
                    lowerGroup.hasContext(MARKDOWN_CONTEXT_ID);
                let pluginElement = monacoPlugin != null ? monacoPlugin.mountedElement : null;
                let currentContentElement = getCurrentContentElement();
                let currentHostElement = getCurrentHostElement();
                return upperParent == null &&
                    lowerHasMarkdown &&
                    currentContentElement instanceof Element &&
                    currentContentElement.isConnected === true &&
                    currentHostElement instanceof Element &&
                    currentHostElement.isConnected === true &&
                    pluginElement instanceof Element &&
                    pluginElement.isConnected === true &&
                    countMonacoEditors(currentHostElement) === 1 &&
                    countMonacoEditors(pluginElement) === 1 &&
                    countMarkdownTabElements() === 1
                    ? true
                    : null;
            }, {
                timeoutMs: 10000,
                label: 'markdown upper group closed without duplicate monaco editor'
            });
        } catch (error) {
            finalWaitError = String(error && error.message ? error.message : error);
        }

        if (finalWaitError != null) {
            return createReport(false, false, finalWaitError);
        }

        let editAttempted = monacoPlugin != null &&
            monacoPlugin.model != null &&
            typeof monacoPlugin.model.setValue === 'function';
        if (editAttempted) {
            monacoPlugin.model.setValue(EDIT_MARKDOWN);
            await waitFor(function () {
                return monacoPlugin.value === EDIT_MARKDOWN;
            }, {
                timeoutMs: 4000,
                label: 'markdown lower split model edit'
            });
        }

        return createReport(editAttempted, editAttempted && monacoPlugin.value === EDIT_MARKDOWN, null);
    }

    async function t21HtmlSurfaceRuntimeStand() {
        await ensureSmokeBootstrap();

        const SURFACE_TARGET = {
            pluginId: 'PagePreviewSurface',
            instanceId: 'pagePreviewSurface'
        };
        const PREVIEW_TABS_TARGET = {
            pluginId: 'PreviewTabs',
            instanceId: 'previewTabs'
        };
        const INSPECTOR_TARGET = {
            pluginId: 'HtmlSelectionInspector',
            instanceId: 'pageSelectionInspector'
        };

        let debug = await getDebugApi();
        let runtime = debug && typeof debug === 'object' ? debug.runtime : null;
        let surfaceRuntime = await getSmokeRuntimeComponent(SURFACE_TARGET, 'PagePreviewSurface');
        let previewRuntime = await getSmokeRuntimeComponent(PREVIEW_TABS_TARGET, 'PreviewTabs');
        let inspectorRuntime = await getSmokeRuntimeComponent(INSPECTOR_TARGET, 'HtmlSelectionInspector');
        let surface = surfaceRuntime.component;
        let previewTabs = previewRuntime.component;
        let inspector = inspectorRuntime.component;
        let dispatchErrorsBefore = runtime && typeof runtime.getDispatchErrorLog === 'function'
            ? runtime.getDispatchErrorLog()
            : null;
        let dispatchErrorCountBefore = Array.isArray(dispatchErrorsBefore) ? dispatchErrorsBefore.length : null;
        function getPageRoomRow() {
            let roomRows = runtime && typeof runtime.getRoomMapRows === 'function'
                ? runtime.getRoomMapRows()
                : [];
            return Array.isArray(roomRows)
                ? roomRows.find(function (row) {
                    return row != null && row.room === 'workspace.page.surface';
                }) || null
                : null;
        }

        let pageRoomRow = await waitFor(function () {
            let row = getPageRoomRow();
            return row != null && Number.isInteger(row.subscribers) && row.subscribers > 0
                ? row
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface inspector subscription'
        });
        let requestSelectCount = 0;
        let requestClearCount = 0;
        let originalRequestSelectNode = surface != null && typeof surface.requestSelectNode === 'function'
            ? surface.requestSelectNode
            : null;
        let originalRequestClearSelection = surface != null && typeof surface.requestClearSelection === 'function'
            ? surface.requestClearSelection
            : null;
        if (originalRequestSelectNode != null) {
            surface.requestSelectNode = function (nodeId) {
                requestSelectCount += 1;
                return originalRequestSelectNode.call(surface, nodeId);
            };
        }
        if (originalRequestClearSelection != null) {
            surface.requestClearSelection = function () {
                requestClearCount += 1;
                return originalRequestClearSelection.call(surface);
            };
        }

        let selectedPreview = previewTabs != null && typeof previewTabs.selectContext === 'function'
            ? previewTabs.selectContext('preview')
            : false;
        let root = surface != null && typeof surface.getHtml === 'function'
            ? surface.getHtml().get()
            : null;
        let frame = root instanceof Element
            ? root.querySelector('[data-ym-role="html-surface-frame"]')
            : null;
        let frameNode = await waitFor(function () {
            let frameDocument = frame instanceof HTMLIFrameElement ? frame.contentDocument : null;
            return frameDocument != null
                ? frameDocument.querySelector('[data-ym-node-id="features"]')
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface iframe node'
        });

        let selectedBeforeClick = surface != null && typeof surface.getSelectedNodeId === 'function'
            ? surface.getSelectedNodeId()
            : null;
        let frameWindow = frame instanceof HTMLIFrameElement ? frame.contentWindow : null;
        let MouseCtor = frameWindow != null && typeof frameWindow.MouseEvent === 'function'
            ? frameWindow.MouseEvent
            : MouseEvent;
        frameNode.dispatchEvent(new MouseCtor('click', {
            bubbles: true,
            cancelable: true,
            view: frameWindow || window
        }));

        let selectedAfterClick = await waitFor(function () {
            return surface != null &&
                typeof surface.getSelectedNodeId === 'function' &&
                surface.getSelectedNodeId() === 'features'
                ? surface.getSelectedNodeId()
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface runtime iframe selection'
        });
        let rootSelectionAfterClick = root instanceof Element
            ? root.getAttribute('data-ym-selected-node-id')
            : null;
        let overlaySelection = root instanceof Element
            ? root.querySelector('[data-ym-role="html-surface-selection"]')
            : null;
        let overlaySelectionNodeId = overlaySelection instanceof Element
            ? overlaySelection.getAttribute('data-ym-selected-node-id')
            : null;
        let selectionDescriptorAfterClick = surface != null && typeof surface.getSelectionDescriptor === 'function'
            ? surface.getSelectionDescriptor()
            : null;
        let inspectorSelectionAfterClick = await waitFor(function () {
            let descriptor = inspector != null && typeof inspector.getSelectionDescriptor === 'function'
                ? inspector.getSelectionDescriptor()
                : null;
            return descriptor != null && descriptor.nodeId === 'features'
                ? descriptor
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface inspector selection fact'
        });
        let inspectorRoot = inspector != null && typeof inspector.getHtml === 'function'
            ? inspector.getHtml().get()
            : null;
        let patchForm = inspectorRoot instanceof Element
            ? inspectorRoot.querySelector('[data-ym-role="html-selection-inspector-patch"]')
            : null;
        let componentPatchInput = inspectorRoot instanceof Element
            ? inspectorRoot.querySelector('[data-ym-role="html-selection-inspector-attribute-value"][data-ym-attribute-name="data-component"]')
            : null;
        let sourcePatchInput = inspectorRoot instanceof Element
            ? inspectorRoot.querySelector('[data-ym-role="html-selection-inspector-attribute-value"][data-ym-attribute-name="data-source"]')
            : null;
        let patchApply = inspectorRoot instanceof Element
            ? inspectorRoot.querySelector('[data-ym-role="html-selection-inspector-apply"]')
            : null;
        let patchControlAvailable = patchForm instanceof HTMLFormElement &&
            componentPatchInput instanceof HTMLInputElement &&
            sourcePatchInput instanceof HTMLInputElement &&
            patchApply instanceof HTMLButtonElement &&
            componentPatchInput.disabled === false &&
            sourcePatchInput.disabled === false &&
            patchApply.disabled === false;
        let patchControlSubmitted = false;
        if (patchControlAvailable === true) {
            componentPatchInput.value = 'feature-list';
            sourcePatchInput.value = 'home-feed';
            componentPatchInput.dispatchEvent(new Event('input', {
                bubbles: true
            }));
            sourcePatchInput.dispatchEvent(new Event('input', {
                bubbles: true
            }));
            patchForm.dispatchEvent(new Event('submit', {
                bubbles: true,
                cancelable: true
            }));
            patchControlSubmitted = true;
        }
        let patchedDescriptorAfterPatch = await waitFor(function () {
            let descriptor = surface != null && typeof surface.getNodeDescriptorById === 'function'
                ? surface.getNodeDescriptorById('features')
                : null;
            return descriptor != null &&
                descriptor.attributes != null &&
                descriptor.attributes['data-component'] === 'feature-list' &&
                descriptor.attributes['data-source'] === 'home-feed'
                ? descriptor
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface attribute patch descriptor'
        });
        let patchedFrameState = await waitFor(function () {
            let frameDocumentRef = frame instanceof HTMLIFrameElement ? frame.contentDocument : null;
            let node = frameDocumentRef != null
                ? frameDocumentRef.querySelector('[data-ym-node-id="features"]')
                : null;
            let frameAttribute = node instanceof Element
                ? node.getAttribute('data-component')
                : null;
            let frameSourceAttribute = node instanceof Element
                ? node.getAttribute('data-source')
                : null;
            let srcdoc = frame instanceof HTMLIFrameElement
                ? frame.getAttribute('srcdoc')
                : null;
            let srcdocContainsPatch = typeof srcdoc === 'string' &&
                srcdoc.indexOf('data-component="feature-list"') !== -1 &&
                srcdoc.indexOf('data-source="home-feed"') !== -1;
            return (frameAttribute === 'feature-list' && frameSourceAttribute === 'home-feed') ||
                srcdocContainsPatch === true
                ? {
                    frameAttribute: frameAttribute,
                    frameSourceAttribute: frameSourceAttribute,
                    srcdocContainsPatch: srcdocContainsPatch
                }
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface attribute patch iframe'
        });
        let inspectorSelectionAfterPatch = await waitFor(function () {
            let descriptor = inspector != null && typeof inspector.getSelectionDescriptor === 'function'
                ? inspector.getSelectionDescriptor()
                : null;
            return descriptor != null &&
                descriptor.nodeId === 'features' &&
                descriptor.nodeDescriptor != null &&
                descriptor.nodeDescriptor.attributes != null &&
                descriptor.nodeDescriptor.attributes['data-component'] === 'feature-list' &&
                descriptor.nodeDescriptor.attributes['data-source'] === 'home-feed'
                ? descriptor
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface inspector attribute patch fact'
        });
        let sourceRemoveInput = inspectorRoot instanceof Element
            ? inspectorRoot.querySelector('[data-ym-role="html-selection-inspector-attribute-value"][data-ym-attribute-name="data-source"]')
            : null;
        let removePatchControlSubmitted = false;
        if (patchForm instanceof HTMLFormElement && sourceRemoveInput instanceof HTMLInputElement) {
            sourceRemoveInput.value = '';
            sourceRemoveInput.dispatchEvent(new Event('input', {
                bubbles: true
            }));
            patchForm.dispatchEvent(new Event('submit', {
                bubbles: true,
                cancelable: true
            }));
            removePatchControlSubmitted = true;
        }
        let sourceRemovedDescriptorAfterPatch = await waitFor(function () {
            let descriptor = surface != null && typeof surface.getNodeDescriptorById === 'function'
                ? surface.getNodeDescriptorById('features')
                : null;
            return descriptor != null &&
                descriptor.attributes != null &&
                descriptor.attributes['data-component'] === 'feature-list' &&
                typeof descriptor.attributes['data-source'] === 'undefined'
                ? descriptor
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface attribute remove descriptor'
        });
        let inspectorSelectionAfterSourceRemove = await waitFor(function () {
            let descriptor = inspector != null && typeof inspector.getSelectionDescriptor === 'function'
                ? inspector.getSelectionDescriptor()
                : null;
            return descriptor != null &&
                descriptor.nodeId === 'features' &&
                descriptor.nodeDescriptor != null &&
                descriptor.nodeDescriptor.attributes != null &&
                descriptor.nodeDescriptor.attributes['data-component'] === 'feature-list' &&
                typeof descriptor.nodeDescriptor.attributes['data-source'] === 'undefined'
                ? descriptor
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface inspector attribute remove fact'
        });
        let frameDocument = frame instanceof HTMLIFrameElement ? frame.contentDocument : null;
        let emptyTarget = frameDocument != null
            ? frameDocument.querySelector('main') || frameDocument.body || frameDocument
            : null;
        if (emptyTarget != null && typeof emptyTarget.dispatchEvent === 'function') {
            emptyTarget.dispatchEvent(new MouseCtor('click', {
                bubbles: true,
                cancelable: true,
                view: frameWindow || window
            }));
        }

        let clearRequestObserved = await waitFor(function () {
            return requestClearCount > 0 ? true : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface iframe clear request'
        });
        let selectedAfterClear = await waitFor(function () {
            return surface != null &&
                typeof surface.getSelectedNodeId === 'function' &&
                surface.getSelectedNodeId() == null
                ? '__cleared__'
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface runtime iframe clear selection'
        });
        let inspectorSelectionAfterClear = await waitFor(function () {
            let descriptor = inspector != null && typeof inspector.getSelectionDescriptor === 'function'
                ? inspector.getSelectionDescriptor()
                : null;
            return descriptor != null && descriptor.nodeId == null && descriptor.previousNodeId === 'features'
                ? descriptor
                : null;
        }, {
            timeoutMs: 6000,
            label: 'HtmlSurface inspector clear fact'
        });
        let dispatchErrorsAfter = runtime && typeof runtime.getDispatchErrorLog === 'function'
            ? runtime.getDispatchErrorLog()
            : null;
        let dispatchErrorCountAfter = Array.isArray(dispatchErrorsAfter) ? dispatchErrorsAfter.length : null;
        if (originalRequestSelectNode != null) {
            surface.requestSelectNode = originalRequestSelectNode;
        }
        if (originalRequestClearSelection != null) {
            surface.requestClearSelection = originalRequestClearSelection;
        }
        let report = {
            hasRuntime: !!runtime,
            hasSurface: !!surface,
            hasPreviewTabs: !!previewTabs,
            hasInspector: !!inspector,
            selectedPreview: selectedPreview === true ||
                (previewTabs != null &&
                    typeof previewTabs.getActiveContextId === 'function' &&
                    previewTabs.getActiveContextId() === 'preview'),
            surfaceTargetPluginId: surfaceRuntime.participant &&
                typeof surfaceRuntime.participant.getPluginId === 'function'
                ? surfaceRuntime.participant.getPluginId()
                : null,
            surfaceTargetInstanceId: surfaceRuntime.participant &&
                typeof surfaceRuntime.participant.getInstanceId === 'function'
                ? surfaceRuntime.participant.getInstanceId()
                : null,
            surfaceRoom: surface != null && typeof surface.getRuntimeRoom === 'function'
                ? surface.getRuntimeRoom()
                : null,
            pageRoomRoutes: pageRoomRow != null ? pageRoomRow.routes : null,
            pageRoomComponents: pageRoomRow != null ? pageRoomRow.components : null,
            pageRoomSubscribers: pageRoomRow != null ? pageRoomRow.subscribers : null,
            selectedBeforeClick: selectedBeforeClick,
            selectedAfterClick: selectedAfterClick,
            requestSelectCount: requestSelectCount,
            requestClearCount: requestClearCount,
            clearRequestObserved: clearRequestObserved,
            rootSelectionAfterClick: rootSelectionAfterClick,
            overlaySelectionNodeId: overlaySelectionNodeId,
            frameSandbox: frame instanceof HTMLIFrameElement
                ? frame.getAttribute('sandbox')
                : null,
            descriptorNodeId: selectionDescriptorAfterClick != null
                ? selectionDescriptorAfterClick.nodeId
                : null,
            descriptorNodeTagName: selectionDescriptorAfterClick != null &&
                selectionDescriptorAfterClick.nodeDescriptor != null
                ? selectionDescriptorAfterClick.nodeDescriptor.tagName
                : null,
            descriptorNodePath: selectionDescriptorAfterClick != null &&
                selectionDescriptorAfterClick.nodeDescriptor != null
                ? selectionDescriptorAfterClick.nodeDescriptor.path
                : null,
            descriptorNodeText: selectionDescriptorAfterClick != null &&
                selectionDescriptorAfterClick.nodeDescriptor != null
                ? selectionDescriptorAfterClick.nodeDescriptor.textContent
                : null,
            inspectorNodeId: inspectorSelectionAfterClick != null
                ? inspectorSelectionAfterClick.nodeId
                : null,
            inspectorNodeTagName: inspectorSelectionAfterClick != null &&
                inspectorSelectionAfterClick.nodeDescriptor != null
                ? inspectorSelectionAfterClick.nodeDescriptor.tagName
                : null,
            inspectorNodePath: inspectorSelectionAfterClick != null &&
                inspectorSelectionAfterClick.nodeDescriptor != null
                ? inspectorSelectionAfterClick.nodeDescriptor.path
                : null,
            patchControlAvailable: patchControlAvailable === true,
            patchControlSubmitted: patchControlSubmitted === true,
            patchedDescriptorAttribute: patchedDescriptorAfterPatch != null &&
                patchedDescriptorAfterPatch.attributes != null
                ? patchedDescriptorAfterPatch.attributes['data-component']
                : null,
            patchedDescriptorSource: patchedDescriptorAfterPatch != null &&
                patchedDescriptorAfterPatch.attributes != null
                ? patchedDescriptorAfterPatch.attributes['data-source']
                : null,
            patchedFrameAttribute: patchedFrameState != null
                ? patchedFrameState.frameAttribute
                : null,
            patchedFrameSourceAttribute: patchedFrameState != null
                ? patchedFrameState.frameSourceAttribute
                : null,
            patchedFrameSrcdocContainsPatch: patchedFrameState != null
                ? patchedFrameState.srcdocContainsPatch
                : false,
            inspectorPatchedAttribute: inspectorSelectionAfterPatch != null &&
                inspectorSelectionAfterPatch.nodeDescriptor != null &&
                inspectorSelectionAfterPatch.nodeDescriptor.attributes != null
                ? inspectorSelectionAfterPatch.nodeDescriptor.attributes['data-component']
                : null,
            inspectorPatchedSource: inspectorSelectionAfterPatch != null &&
                inspectorSelectionAfterPatch.nodeDescriptor != null &&
                inspectorSelectionAfterPatch.nodeDescriptor.attributes != null
                ? inspectorSelectionAfterPatch.nodeDescriptor.attributes['data-source']
                : null,
            removePatchControlSubmitted: removePatchControlSubmitted === true,
            sourceRemovedDescriptor: sourceRemovedDescriptorAfterPatch != null &&
                sourceRemovedDescriptorAfterPatch.attributes != null &&
                !Object.prototype.hasOwnProperty.call(sourceRemovedDescriptorAfterPatch.attributes, 'data-source'),
            inspectorSourceRemoved: inspectorSelectionAfterSourceRemove != null &&
                inspectorSelectionAfterSourceRemove.nodeDescriptor != null &&
                inspectorSelectionAfterSourceRemove.nodeDescriptor.attributes != null &&
                !Object.prototype.hasOwnProperty.call(inspectorSelectionAfterSourceRemove.nodeDescriptor.attributes, 'data-source'),
            selectedAfterClear: selectedAfterClear === '__cleared__' ? null : selectedAfterClear,
            inspectorNodeIdAfterClear: inspectorSelectionAfterClear != null
                ? inspectorSelectionAfterClear.nodeId
                : undefined,
            inspectorPreviousNodeIdAfterClear: inspectorSelectionAfterClear != null
                ? inspectorSelectionAfterClear.previousNodeId
                : null,
            viewportId: surface != null && typeof surface.getViewportId === 'function'
                ? surface.getViewportId()
                : null,
            resourceUri: surface != null && typeof surface.getResourceUri === 'function'
                ? surface.getResourceUri()
                : null,
            dispatchErrorCountBefore: dispatchErrorCountBefore,
            dispatchErrorCountAfter: dispatchErrorCountAfter,
            dispatchErrorDelta: Number.isInteger(dispatchErrorCountBefore) && Number.isInteger(dispatchErrorCountAfter)
                ? dispatchErrorCountAfter - dispatchErrorCountBefore
                : null,
            ok: false
        };

        report.ok =
            report.hasRuntime === true &&
            report.hasSurface === true &&
            report.hasPreviewTabs === true &&
            report.hasInspector === true &&
            report.selectedPreview === true &&
            report.surfaceTargetPluginId === SURFACE_TARGET.pluginId &&
            report.surfaceTargetInstanceId === SURFACE_TARGET.instanceId &&
            report.surfaceRoom === 'workspace.page.surface' &&
            Number.isInteger(report.pageRoomRoutes) &&
            report.pageRoomRoutes > 0 &&
            Number.isInteger(report.pageRoomComponents) &&
            report.pageRoomComponents > 0 &&
            Number.isInteger(report.pageRoomSubscribers) &&
            report.pageRoomSubscribers > 0 &&
            report.selectedBeforeClick === 'hero' &&
            report.selectedAfterClick === 'features' &&
            report.requestSelectCount > 0 &&
            report.requestClearCount > 0 &&
            report.clearRequestObserved === true &&
            report.rootSelectionAfterClick === 'features' &&
            report.overlaySelectionNodeId === 'features' &&
            report.frameSandbox === 'allow-same-origin allow-scripts' &&
            report.descriptorNodeId === 'features' &&
            report.descriptorNodeTagName === 'section' &&
            Array.isArray(report.descriptorNodePath) &&
            report.descriptorNodePath.join('/') === 'features' &&
            typeof report.descriptorNodeText === 'string' &&
            report.descriptorNodeText.indexOf('Feature A') !== -1 &&
            report.inspectorNodeId === 'features' &&
            report.inspectorNodeTagName === 'section' &&
            Array.isArray(report.inspectorNodePath) &&
            report.inspectorNodePath.join('/') === 'features' &&
            report.patchControlAvailable === true &&
            report.patchControlSubmitted === true &&
            report.patchedDescriptorAttribute === 'feature-list' &&
            report.patchedDescriptorSource === 'home-feed' &&
            ((report.patchedFrameAttribute === 'feature-list' &&
                    report.patchedFrameSourceAttribute === 'home-feed') ||
                report.patchedFrameSrcdocContainsPatch === true) &&
            report.inspectorPatchedAttribute === 'feature-list' &&
            report.inspectorPatchedSource === 'home-feed' &&
            report.removePatchControlSubmitted === true &&
            report.sourceRemovedDescriptor === true &&
            report.inspectorSourceRemoved === true &&
            report.selectedAfterClear == null &&
            report.inspectorNodeIdAfterClear == null &&
            report.inspectorPreviousNodeIdAfterClear === 'features' &&
            report.viewportId === 'desktop-preview' &&
            report.resourceUri === 'page://studio/home' &&
            report.dispatchErrorDelta === 0;

        return report;
    }

    async function t12RuntimeComponentTreeDebugSurface() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let runtime = debug && typeof debug === 'object' ? debug.runtime : null;
        let componentTree = runtime && typeof runtime.getComponentTree === 'function'
            ? runtime.getComponentTree()
            : null;
        let componentTreeRows = runtime && typeof runtime.getComponentTreeRows === 'function'
            ? runtime.getComponentTreeRows()
            : null;
        let roomMap = runtime && typeof runtime.getRoomMap === 'function'
            ? runtime.getRoomMap()
            : null;
        let frameRow = Array.isArray(componentTreeRows)
            ? componentTreeRows.find(function (row) {
                return row != null && row.path === 'frame';
            }) || null
            : null;
        let componentNames = Array.isArray(componentTreeRows)
            ? componentTreeRows.map(function (row) {
                return row != null ? row.configName : null;
            }).filter(Boolean)
            : [];
        let runtimeTargetRows = Array.isArray(componentTreeRows)
            ? componentTreeRows.filter(function (row) {
                return row != null &&
                    typeof row.pluginId === 'string' &&
                    row.pluginId.length > 0 &&
                    typeof row.instanceId === 'string' &&
                    row.instanceId.length > 0;
            })
            : [];
        let report = {
            hasRuntimeDebugApi: !!runtime,
            hasGetComponentTree: !!(runtime && typeof runtime.getComponentTree === 'function'),
            hasGetComponentTreeRows: !!(runtime && typeof runtime.getComponentTreeRows === 'function'),
            componentTreeCount: componentTree && Number.isInteger(componentTree.componentCount)
                ? componentTree.componentCount
                : null,
            componentTreeRowCount: Array.isArray(componentTreeRows) ? componentTreeRows.length : null,
            roomMapComponentCount: roomMap && Number.isInteger(roomMap.componentCount) ? roomMap.componentCount : null,
            frameConfigName: frameRow != null ? frameRow.configName : null,
            frameName: frameRow != null ? frameRow.name : null,
            framePluginId: frameRow != null ? frameRow.pluginId : null,
            frameInstanceId: frameRow != null ? frameRow.instanceId : null,
            hasFrameRow: !!frameRow,
            hasTabbedPane: componentNames.includes('TabbedPane'),
            hasPalettes: componentNames.includes('Palettes'),
            hasInstruments: componentNames.includes('Instruments'),
            hasFileDropZone: componentNames.includes('FileDropZone'),
            hasHtmlSnippet: componentNames.includes('HtmlSnippet'),
            runtimeTargetRowCount: runtimeTargetRows.length,
            rowsHavePaths: Array.isArray(componentTreeRows)
                ? componentTreeRows.every(function (row) {
                    return row != null && typeof row.path === 'string' && row.path.length > 0;
                })
                : false,
            rowsHaveRoles: Array.isArray(componentTreeRows)
                ? componentTreeRows.every(function (row) {
                    return row != null && Object.prototype.hasOwnProperty.call(row, 'role');
                })
                : false,
            ok: false
        };

        report.ok =
            report.hasRuntimeDebugApi === true &&
            report.hasGetComponentTree === true &&
            report.hasGetComponentTreeRows === true &&
            Number.isInteger(report.componentTreeCount) &&
            report.componentTreeCount > 0 &&
            report.componentTreeRowCount === report.componentTreeCount &&
            report.roomMapComponentCount === report.componentTreeCount &&
            report.hasFrameRow === true &&
            report.framePluginId === 'RootFrame' &&
            report.frameInstanceId === 'rootFrame' &&
            report.hasTabbedPane === true &&
            report.hasPalettes === true &&
            report.hasInstruments === true &&
            report.hasFileDropZone === true &&
            report.hasHtmlSnippet === true &&
            report.runtimeTargetRowCount >= 3 &&
            report.rowsHavePaths === true &&
            report.rowsHaveRoles === true;

        return report;
    }

    async function t12RuntimeHealth() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let runtime = debug && typeof debug === 'object' ? debug.runtime : null;
        let health = runtime && typeof runtime.getHealth === 'function'
            ? runtime.getHealth()
            : null;
        let summary = health && typeof health === 'object' ? health.summary : null;
        let checks = health && typeof health === 'object' ? health.checks : null;
        let routingCheck = checks && checks.routing ? checks.routing : null;
        let routingSummary = routingCheck && routingCheck.summary ? routingCheck.summary : null;
        let routeTable = routingCheck && routingCheck.diagnostics ? routingCheck.diagnostics : null;
        let routeCoverage = routeTable && routeTable.coverage ? routeTable.coverage : null;
        let issues = health && typeof health === 'object' ? health.issues : null;
        let roomMap = runtime && typeof runtime.getRoomMap === 'function'
            ? runtime.getRoomMap()
            : null;
        let roomMapRows = runtime && typeof runtime.getRoomMapRows === 'function'
            ? runtime.getRoomMapRows()
            : null;
        let replayPolicyDiagnostics = runtime && typeof runtime.getReplayPolicyDiagnostics === 'function'
            ? runtime.getReplayPolicyDiagnostics()
            : null;
        let replayPolicyPackIds = replayPolicyDiagnostics && Array.isArray(replayPolicyDiagnostics.policyPackIds)
            ? replayPolicyDiagnostics.policyPackIds
            : [];
        let replayPolicyAllowlist = replayPolicyDiagnostics && Array.isArray(replayPolicyDiagnostics.allowlist)
            ? replayPolicyDiagnostics.allowlist
            : [];
        let replayPolicyAllowRooms = replayPolicyDiagnostics &&
            replayPolicyDiagnostics.filter &&
            Array.isArray(replayPolicyDiagnostics.filter.allowRooms)
            ? replayPolicyDiagnostics.filter.allowRooms
            : [];
        let replayPolicyContributionAllow = replayPolicyDiagnostics &&
            replayPolicyDiagnostics.contributionPolicy &&
            Array.isArray(replayPolicyDiagnostics.contributionPolicy.allow)
            ? replayPolicyDiagnostics.contributionPolicy.allow
            : [];
        let report = {
            hasRuntimeDebugApi: !!runtime,
            hasGetHealth: !!(runtime && typeof runtime.getHealth === 'function'),
            hasGetRoomMap: !!(runtime && typeof runtime.getRoomMap === 'function'),
            hasGetRoomMapRows: !!(runtime && typeof runtime.getRoomMapRows === 'function'),
            hasGetThemeDiagnostics: !!(runtime && typeof runtime.getThemeDiagnostics === 'function'),
            hasGetReplayPolicyDiagnostics: !!(runtime && typeof runtime.getReplayPolicyDiagnostics === 'function'),
            hasDispatchErrorLog: !!(runtime && typeof runtime.getDispatchErrorLog === 'function'),
            hasClearDispatchErrorLog: !!(runtime && typeof runtime.clearDispatchErrorLog === 'function'),
            healthHealthy: health && typeof health === 'object' ? health.healthy : null,
            healthStatus: health && typeof health === 'object' ? health.status : null,
            hasSummary: !!summary,
            hasChecks: !!checks,
            hasIssues: Array.isArray(issues),
            assemblyHealthy: checks && checks.assembly ? checks.assembly.healthy : null,
            layoutHealthy: checks && checks.layout ? checks.layout.healthy : null,
            themeHealthy: checks && checks.theme ? checks.theme.healthy : null,
            deferredHealthy: checks && checks.deferred ? checks.deferred.healthy : null,
            dispatchHealthy: checks && checks.dispatch ? checks.dispatch.healthy : null,
            causalityPolicyHealthy: checks && checks.causalityPolicy ? checks.causalityPolicy.healthy : null,
            replayPolicyHealthy: checks && checks.replayPolicy ? checks.replayPolicy.healthy : null,
            issues: summary && Number.isInteger(summary.issues) ? summary.issues : null,
            issueCount: Array.isArray(issues) ? issues.length : null,
            issueDetails: issues,
            layoutIssues: summary && Number.isInteger(summary.layoutIssues) ? summary.layoutIssues : null,
            themeIssues: summary && Number.isInteger(summary.themeIssues) ? summary.themeIssues : null,
            dispatchErrors: summary && Number.isInteger(summary.dispatchErrors) ? summary.dispatchErrors : null,
            diagnosticErrors: summary && Number.isInteger(summary.diagnosticErrors) ? summary.diagnosticErrors : null,
            routeCount: summary && Number.isInteger(summary.routeCount) ? summary.routeCount : null,
            routeRoomCount: summary && Number.isInteger(summary.routeRoomCount) ? summary.routeRoomCount : null,
            subscriptionRouteCount: summary && Number.isInteger(summary.subscriptionRouteCount)
                ? summary.subscriptionRouteCount
                : null,
            unscopedRouteCount: summary && Number.isInteger(summary.unscopedRouteCount)
                ? summary.unscopedRouteCount
                : null,
            unscopedSubscriptionRouteCount: summary && Number.isInteger(summary.unscopedSubscriptionRouteCount)
                ? summary.unscopedSubscriptionRouteCount
                : null,
            globalSubscriptionRouteCount: summary && Number.isInteger(summary.globalSubscriptionRouteCount)
                ? summary.globalSubscriptionRouteCount
                : null,
            routingRouteCount: routingSummary && Number.isInteger(routingSummary.routeCount)
                ? routingSummary.routeCount
                : null,
            routingUnscopedRouteCount: routingSummary && Number.isInteger(routingSummary.unscopedRouteCount)
                ? routingSummary.unscopedRouteCount
                : null,
            routingGlobalSubscriptionRouteCount:
                routingSummary && Number.isInteger(routingSummary.globalSubscriptionRouteCount)
                    ? routingSummary.globalSubscriptionRouteCount
                    : null,
            hasRouteCoverage: !!routeCoverage,
            routeCoverageUnscopedRouteCount: routeCoverage && Array.isArray(routeCoverage.unscopedRoutes)
                ? routeCoverage.unscopedRoutes.length
                : null,
            routeCoverageGlobalSubscriptionRouteCount:
                routeCoverage && Array.isArray(routeCoverage.globalSubscriptionRoutes)
                    ? routeCoverage.globalSubscriptionRoutes.length
                    : null,
            roomMapRoomCount: roomMap && Number.isInteger(roomMap.roomCount) ? roomMap.roomCount : null,
            roomMapComponentCount: roomMap && Number.isInteger(roomMap.componentCount) ? roomMap.componentCount : null,
            roomMapRouteCount: roomMap && Number.isInteger(roomMap.routeCount) ? roomMap.routeCount : null,
            roomMapSubscriptionRouteCount:
                roomMap && Number.isInteger(roomMap.subscriptionRouteCount)
                    ? roomMap.subscriptionRouteCount
                    : null,
            roomMapBroadSubscriptionCount:
                roomMap && Number.isInteger(roomMap.broadSubscriptionCount)
                    ? roomMap.broadSubscriptionCount
                    : null,
            roomMapRowCount: Array.isArray(roomMapRows) ? roomMapRows.length : null,
            roomMapRowsHaveRouteCounts: Array.isArray(roomMapRows)
                ? roomMapRows.every((row) => Number.isInteger(row.routes))
                : false,
            replayPolicyPackCount: summary && Number.isInteger(summary.replayPolicyPackCount) ? summary.replayPolicyPackCount : null,
            replayAllowlistCount: summary && Number.isInteger(summary.replayAllowlistCount) ? summary.replayAllowlistCount : null,
            replayCausalityPolicyPolicyPack: summary ? summary.replayCausalityPolicyPolicyPack : null,
            replayCausalityBlockGraphWarningCount: summary && Number.isInteger(summary.replayCausalityBlockGraphWarningCount)
                ? summary.replayCausalityBlockGraphWarningCount
                : null,
            replayPolicyPackIds: replayPolicyPackIds,
            replayPolicyHasPlatformPack: replayPolicyPackIds.includes('platform-ui'),
            replayPolicyHasRuntimeDefinitionPack: replayPolicyPackIds.includes('runtime-plugin-definitions'),
            replayPolicyHasWorkspacePack: replayPolicyPackIds.includes('workspace'),
            replayPolicyHasInspectorPack: replayPolicyPackIds.includes('studio-inspector-tabs'),
            replayPolicyAllowlistHasTabbedSelect: replayPolicyAllowlist.includes('TABBED_PANE_SELECT_TAB'),
            replayPolicyAllowlistHasTabbedMove: replayPolicyAllowlist.includes('TABBED_PANE_MOVE_TAB'),
            replayPolicyAllowRoomsHasWorkspace: replayPolicyAllowRooms.includes('workspace.host'),
            replayPolicyAllowRoomsHasInspector: replayPolicyAllowRooms.includes('workspace.inspector.tabs'),
            replayPolicyContributionAllowsTabbedSelect: replayPolicyContributionAllow.includes('TABBED_PANE_SELECT_TAB'),
            ok: false
        };

        report.ok =
            report.hasRuntimeDebugApi === true &&
            report.hasGetHealth === true &&
            report.hasGetRoomMap === true &&
            report.hasGetRoomMapRows === true &&
            report.hasGetThemeDiagnostics === true &&
            report.hasGetReplayPolicyDiagnostics === true &&
            report.hasDispatchErrorLog === true &&
            report.hasClearDispatchErrorLog === true &&
            report.healthHealthy === true &&
            report.healthStatus === 'healthy' &&
            report.hasSummary === true &&
            report.hasChecks === true &&
            report.hasIssues === true &&
            report.assemblyHealthy === true &&
            report.layoutHealthy === true &&
            report.themeHealthy === true &&
            report.deferredHealthy === true &&
            report.dispatchHealthy === true &&
            report.causalityPolicyHealthy === true &&
            report.replayPolicyHealthy === true &&
            report.issues === 0 &&
            report.issueCount === 0 &&
            report.layoutIssues === 0 &&
            report.themeIssues === 0 &&
            report.dispatchErrors === 0 &&
            report.diagnosticErrors === 0 &&
            Number.isInteger(report.routeCount) &&
            Number.isInteger(report.routeRoomCount) &&
            Number.isInteger(report.subscriptionRouteCount) &&
            Number.isInteger(report.unscopedRouteCount) &&
            Number.isInteger(report.unscopedSubscriptionRouteCount) &&
            Number.isInteger(report.globalSubscriptionRouteCount) &&
            report.routingRouteCount === report.routeCount &&
            report.routingUnscopedRouteCount === report.unscopedRouteCount &&
            report.routingGlobalSubscriptionRouteCount === report.globalSubscriptionRouteCount &&
            report.hasRouteCoverage === true &&
            Number.isInteger(report.routeCoverageUnscopedRouteCount) &&
            Number.isInteger(report.routeCoverageGlobalSubscriptionRouteCount) &&
            Number.isInteger(report.roomMapRoomCount) &&
            report.roomMapComponentCount > 0 &&
            report.roomMapRouteCount === report.routeCount &&
            report.roomMapSubscriptionRouteCount === report.subscriptionRouteCount &&
            Number.isInteger(report.roomMapBroadSubscriptionCount) &&
            report.roomMapRowCount === report.roomMapRoomCount &&
            report.roomMapRowsHaveRouteCounts === true &&
            report.replayPolicyPackCount >= 4 &&
            report.replayAllowlistCount >= 4 &&
            report.replayCausalityPolicyPolicyPack === true &&
            report.replayCausalityBlockGraphWarningCount >= 1 &&
            report.replayPolicyHasPlatformPack === true &&
            report.replayPolicyHasRuntimeDefinitionPack === true &&
            report.replayPolicyHasWorkspacePack === true &&
            report.replayPolicyHasInspectorPack === true &&
            report.replayPolicyAllowlistHasTabbedSelect === true &&
            report.replayPolicyAllowlistHasTabbedMove === true &&
            report.replayPolicyAllowRoomsHasWorkspace === true &&
            report.replayPolicyAllowRoomsHasInspector === true &&
            report.replayPolicyContributionAllowsTabbedSelect === true;

        return report;
    }

    async function t13ReplayInspectorTabsPreflight() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let recordReplay = debug && typeof debug === 'object' ? debug.recordReplay : null;
        let target = {
            pluginId: 'InspectorTabs',
            instanceId: 'inspectorTabs'
        };
        let records = [
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.inspector.tabs', {
                tabId: 'panel',
                target: target,
                messageId: 'smoke-inspector-select',
                correlationId: 'smoke-inspector-tabs'
            }),
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.left.tabs', {
                tabId: 'panel',
                target: target,
                messageId: 'smoke-left-select',
                correlationId: 'smoke-inspector-tabs'
            })
        ];
        let preflight = recordReplay && typeof recordReplay.createPreflight === 'function'
            ? recordReplay.createPreflight(records)
            : null;
        let summary = recordReplay && typeof recordReplay.createPreflightSummary === 'function'
            ? recordReplay.createPreflightSummary(records)
            : null;
        let skipped = preflight && Array.isArray(preflight.skipped) ? preflight.skipped : [];
        let skippedEntry = skipped[0] || null;
        let routeDiagnostics = preflight && Array.isArray(preflight.routeDiagnostics) ? preflight.routeDiagnostics : [];
        let routeEntry = routeDiagnostics[0] || null;
        let routeSummary = routeEntry && routeEntry.routeSummary ? routeEntry.routeSummary : null;
        let owner = routeSummary && routeSummary.owner ? routeSummary.owner : null;
        let rooms = summary && summary.rooms ? summary.rooms : null;
        let replayableRooms = rooms && rooms.replayable && Array.isArray(rooms.replayable.rooms)
            ? rooms.replayable.rooms
            : [];
        let skippedRooms = rooms && rooms.skipped && Array.isArray(rooms.skipped.rooms)
            ? rooms.skipped.rooms
            : [];
        let filter = summary && summary.filter ? summary.filter : null;
        let allowRoomRules = filter &&
            filter.roomMatches &&
            filter.roomMatches.allow &&
            Array.isArray(filter.roomMatches.allow.rules)
            ? filter.roomMatches.allow.rules
            : [];
        let report = {
            hasRecordReplayDebugApi: !!recordReplay,
            hasCreatePreflight: !!(recordReplay && typeof recordReplay.createPreflight === 'function'),
            hasCreatePreflightSummary: !!(recordReplay && typeof recordReplay.createPreflightSummary === 'function'),
            preflightOk: preflight && typeof preflight === 'object' ? preflight.ok : null,
            summaryOk: summary && typeof summary === 'object' ? summary.ok : null,
            summaryStatus: summary && typeof summary === 'object' ? summary.status : null,
            totalCount: summary && Number.isInteger(summary.totalCount) ? summary.totalCount : null,
            replayableCount: summary && Number.isInteger(summary.replayableCount) ? summary.replayableCount : null,
            skippedCount: summary && Number.isInteger(summary.skippedCount) ? summary.skippedCount : null,
            blockingIssueCount: summary && Number.isInteger(summary.blockingIssueCount) ? summary.blockingIssueCount : null,
            skippedReason: skippedEntry ? skippedEntry.reason : null,
            skippedFilterReason: skippedEntry && skippedEntry.filterDecision ? skippedEntry.filterDecision.reason : null,
            skippedRoom: skippedEntry ? skippedEntry.room : null,
            routeDiagnosticCount: routeDiagnostics.length,
            routeFound: routeSummary ? routeSummary.routeFound : null,
            routeType: routeSummary ? routeSummary.routeType : null,
            ownerPluginId: owner ? owner.pluginId : null,
            ownerInstanceId: owner ? owner.instanceId : null,
            replayableRoomCount: rooms && rooms.replayable ? rooms.replayable.roomCount : null,
            skippedRoomCount: rooms && rooms.skipped ? rooms.skipped.roomCount : null,
            replayableRooms: replayableRooms,
            skippedRooms: skippedRooms,
            allowRoomRules: allowRoomRules,
            filterAllowedByCount: filter && Number.isInteger(filter.allowedByFilterCount) ? filter.allowedByFilterCount : null,
            filterBlockedByCount: filter && Number.isInteger(filter.blockedByFilterCount) ? filter.blockedByFilterCount : null,
            causalityPolicyErrorCount: summary && Number.isInteger(summary.causalityPolicyErrorCount)
                ? summary.causalityPolicyErrorCount
                : null,
            ok: false
        };

        report.ok =
            report.hasRecordReplayDebugApi === true &&
            report.hasCreatePreflight === true &&
            report.hasCreatePreflightSummary === true &&
            report.preflightOk === true &&
            report.summaryOk === true &&
            report.summaryStatus === 'ready' &&
            report.totalCount === 2 &&
            report.replayableCount === 1 &&
            report.skippedCount === 1 &&
            report.blockingIssueCount === 0 &&
            report.skippedReason === 'not-allowlisted' &&
            report.skippedFilterReason === 'room-not-allowed' &&
            report.skippedRoom === 'workspace.left.tabs' &&
            report.routeDiagnosticCount === 1 &&
            report.routeFound === true &&
            report.routeType === 'owner' &&
            report.ownerPluginId === 'InspectorTabs' &&
            report.ownerInstanceId === 'inspectorTabs' &&
            report.replayableRoomCount === 1 &&
            report.skippedRoomCount === 1 &&
            report.replayableRooms.some(function (entry) {
                return entry && entry.room === 'workspace.inspector.tabs' && entry.count === 1;
            }) &&
            report.skippedRooms.some(function (entry) {
                return entry && entry.room === 'workspace.left.tabs' && entry.count === 1;
            }) &&
            report.allowRoomRules.some(function (entry) {
                return entry && entry.rule === 'workspace.inspector.tabs' && entry.count === 1;
            }) &&
            report.filterAllowedByCount === 1 &&
            report.filterBlockedByCount === 1 &&
            report.causalityPolicyErrorCount === 0;

        return report;
    }

    async function t14ReplayInspectorTabsExecution() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let recordReplay = debug && typeof debug === 'object' ? debug.recordReplay : null;
        let target = {
            pluginId: 'InspectorTabs',
            instanceId: 'inspectorTabs'
        };
        let runtimeComponent = await getSmokeRuntimeComponent(target, 'InspectorTabs');
        let inspectorTabs = runtimeComponent.component;
        let participant = runtimeComponent.participant;
        let hasPanel = inspectorTabs && typeof inspectorTabs.hasContext === 'function'
            ? inspectorTabs.hasContext('panel')
            : false;
        let hasData = inspectorTabs && typeof inspectorTabs.hasContext === 'function'
            ? inspectorTabs.hasContext('data')
            : false;
        let setupSelectPanel = inspectorTabs && typeof inspectorTabs.selectContext === 'function'
            ? inspectorTabs.selectContext('panel')
            : false;
        let selectedBeforeReplay = inspectorTabs && typeof inspectorTabs.getActiveContextId === 'function'
            ? inspectorTabs.getActiveContextId()
            : null;
        let records = [
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.inspector.tabs', {
                contextId: 'data',
                target: target,
                messageId: 'smoke-inspector-select-data',
                correlationId: 'smoke-inspector-tabs-execution'
            })
        ];
        let preflight = recordReplay && typeof recordReplay.createPreflight === 'function'
            ? recordReplay.createPreflight(records)
            : null;
        let replay = recordReplay && typeof recordReplay.replay === 'function'
            ? await recordReplay.replay(records)
            : null;
        let selectedAfterReplay = await waitFor(function () {
            return inspectorTabs && typeof inspectorTabs.getActiveContextId === 'function'
                && inspectorTabs.getActiveContextId() === 'data'
                ? inspectorTabs.getActiveContextId()
                : null;
        }, {
            timeoutMs: 4000,
            label: 'InspectorTabs replay selected data'
        });
        let restored = inspectorTabs && typeof inspectorTabs.selectContext === 'function'
            ? inspectorTabs.selectContext('panel')
            : false;
        let selectedAfterRestore = inspectorTabs && typeof inspectorTabs.getActiveContextId === 'function'
            ? inspectorTabs.getActiveContextId()
            : null;
        let report = {
            hasRecordReplayDebugApi: !!recordReplay,
            hasReplay: !!(recordReplay && typeof recordReplay.replay === 'function'),
            participantPluginId: participant && typeof participant.getPluginId === 'function' ? participant.getPluginId() : null,
            participantInstanceId: participant && typeof participant.getInstanceId === 'function' ? participant.getInstanceId() : null,
            hasPanel: hasPanel,
            hasData: hasData,
            setupSelectPanelResult: setupSelectPanel,
            selectedBeforeReplay: selectedBeforeReplay,
            preflightOk: preflight && typeof preflight === 'object' ? preflight.ok : null,
            replayOk: replay && typeof replay === 'object' ? replay.ok : null,
            replayedCount: replay && Number.isInteger(replay.replayedCount) ? replay.replayedCount : null,
            replayedNames: replay && Array.isArray(replay.replayedNames) ? replay.replayedNames : [],
            selectedAfterReplay: selectedAfterReplay,
            restored: restored,
            selectedAfterRestore: selectedAfterRestore,
            ok: false
        };

        report.ok =
            report.hasRecordReplayDebugApi === true &&
            report.hasReplay === true &&
            report.participantPluginId === 'InspectorTabs' &&
            report.participantInstanceId === 'inspectorTabs' &&
            report.hasPanel === true &&
            report.hasData === true &&
            report.selectedBeforeReplay === 'panel' &&
            report.preflightOk === true &&
            report.replayOk === true &&
            report.replayedCount === 1 &&
            report.replayedNames.join(',') === 'TABBED_PANE_SELECT_TAB' &&
            report.selectedAfterReplay === 'data' &&
            report.restored === true &&
            report.selectedAfterRestore === 'panel';

        return report;
    }

    async function t15RecorderInspectorTabsIntent() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let recordReplay = debug && typeof debug === 'object' ? debug.recordReplay : null;
        let target = {
            pluginId: 'InspectorTabs',
            instanceId: 'inspectorTabs'
        };
        let runtimeComponent = await getSmokeRuntimeComponent(target, 'InspectorTabs');
        let inspectorTabs = runtimeComponent.component;
        let participant = runtimeComponent.participant;
        let sender = participant && typeof participant.getSender === 'function'
            ? participant.getSender()
            : null;
        let bus = recordReplay && typeof recordReplay.getBus === 'function'
            ? recordReplay.getBus()
            : null;
        let log = bus && typeof bus.ensureRecordReplayLog === 'function'
            ? bus.ensureRecordReplayLog('__CH_BUS_RECORDER_LOG__')
            : recordReplay && typeof recordReplay.getRecorderLog === 'function'
                ? recordReplay.getRecorderLog('__CH_BUS_RECORDER_LOG__')
                : null;
        if (Array.isArray(log)) {
            log.length = 0;
        }

        let setupSelectPanel = inspectorTabs && typeof inspectorTabs.selectContext === 'function'
            ? inspectorTabs.selectContext('panel')
            : false;
        let selectedBeforeSend = inspectorTabs && typeof inspectorTabs.getActiveContextId === 'function'
            ? inspectorTabs.getActiveContextId()
            : null;

        if (sender && typeof sender.sendMessage === 'function') {
            sender.sendMessage({
                head: 'job',
                body: {
                    name: 'TABBED_PANE_SELECT_TAB',
                    family: 'command',
                    room: 'workspace.inspector.tabs',
                    meta: {
                        contextId: 'data',
                        target: target
                    }
                }
            });
        }

        let selectedAfterSend = await waitFor(function () {
            return inspectorTabs && typeof inspectorTabs.getActiveContextId === 'function'
                && inspectorTabs.getActiveContextId() === 'data'
                ? inspectorTabs.getActiveContextId()
                : null;
        }, {
            timeoutMs: 4000,
            label: 'InspectorTabs recorder send selected data'
        });
        let recordedLog = recordReplay && typeof recordReplay.getRecorderLog === 'function'
            ? recordReplay.getRecorderLog('__CH_BUS_RECORDER_LOG__')
            : log;
        let records = Array.isArray(recordedLog) ? recordedLog : [];
        let record = records[0] || null;
        let rawBody = record && record.raw && record.raw.body ? record.raw.body : null;
        let rawMeta = rawBody && rawBody.meta && typeof rawBody.meta === 'object' ? rawBody.meta : null;
        let summary = recordReplay && typeof recordReplay.getRecorderSummary === 'function'
            ? recordReplay.getRecorderSummary('__CH_BUS_RECORDER_LOG__')
            : null;
        let preflight = recordReplay && typeof recordReplay.getRecorderPreflight === 'function'
            ? recordReplay.getRecorderPreflight('__CH_BUS_RECORDER_LOG__')
            : null;
        let restored = inspectorTabs && typeof inspectorTabs.selectContext === 'function'
            ? inspectorTabs.selectContext('panel')
            : false;
        let selectedAfterRestore = inspectorTabs && typeof inspectorTabs.getActiveContextId === 'function'
            ? inspectorTabs.getActiveContextId()
            : null;
        let report = {
            hasRecordReplayDebugApi: !!recordReplay,
            hasAdapterSender: !!(sender && typeof sender.sendMessage === 'function'),
            participantPluginId: participant && typeof participant.getPluginId === 'function' ? participant.getPluginId() : null,
            participantInstanceId: participant && typeof participant.getInstanceId === 'function' ? participant.getInstanceId() : null,
            setupSelectPanelResult: setupSelectPanel,
            selectedBeforeSend: selectedBeforeSend,
            selectedAfterSend: selectedAfterSend,
            recordedCount: records.length,
            recordable: record ? record.recordable : null,
            replayable: record ? record.replayable : null,
            phase: record ? record.phase : null,
            normalizedName: record ? record.normalizedName : null,
            family: record ? record.family : null,
            room: record ? record.room : null,
            semanticKind: record ? record.semanticKind : null,
            rawName: rawBody ? rawBody.name : null,
            rawFamily: rawBody ? rawBody.family : null,
            rawRoom: rawBody ? rawBody.room : null,
            rawContextId: rawMeta ? rawMeta.contextId : null,
            rawTargetPluginId: rawMeta && rawMeta.target ? rawMeta.target.pluginId : null,
            rawTargetInstanceId: rawMeta && rawMeta.target ? rawMeta.target.instanceId : null,
            rawSourcePluginId: rawMeta && rawMeta.source ? rawMeta.source.pluginId : null,
            rawSourceInstanceId: rawMeta && rawMeta.source ? rawMeta.source.instanceId : null,
            rawMessageIdPresent: !!(rawMeta && typeof rawMeta.messageId === 'string' && rawMeta.messageId.length > 0),
            rawCorrelationIdPresent: !!(rawMeta && typeof rawMeta.correlationId === 'string' && rawMeta.correlationId.length > 0),
            causalityMessageIdMatchesRaw: !!(record && record.causality && rawMeta && record.causality.messageId === rawMeta.messageId),
            causalityTargetPluginId: record && record.causality && record.causality.target ? record.causality.target.pluginId : null,
            causalitySourcePluginId: record && record.causality && record.causality.source ? record.causality.source.pluginId : null,
            recordDecisionOk: record && record.recordDecision ? record.recordDecision.ok : null,
            recordDecisionReason: record && record.recordDecision ? record.recordDecision.reason : null,
            recordFilterReason: record && record.recordDecision && record.recordDecision.filterDecision
                ? record.recordDecision.filterDecision.reason
                : null,
            recordFilterAllowRoom: record &&
                record.recordDecision &&
                record.recordDecision.filterDecision &&
                record.recordDecision.filterDecision.roomMatches
                ? record.recordDecision.filterDecision.roomMatches.allow
                : null,
            summaryRecordedCount: summary && Number.isInteger(summary.recordedCount) ? summary.recordedCount : null,
            summaryReplayableCount: summary && Number.isInteger(summary.replayableCount) ? summary.replayableCount : null,
            summaryAllowRoomCount: summary &&
                summary.roomMatches &&
                summary.roomMatches.allow &&
                Number.isInteger(summary.roomMatches.allow.count)
                ? summary.roomMatches.allow.count
                : null,
            preflightOk: preflight && typeof preflight === 'object' ? preflight.ok : null,
            preflightReplayableCount: preflight && Number.isInteger(preflight.replayableCount) ? preflight.replayableCount : null,
            restored: restored,
            selectedAfterRestore: selectedAfterRestore,
            ok: false
        };

        report.ok =
            report.hasRecordReplayDebugApi === true &&
            report.hasAdapterSender === true &&
            report.participantPluginId === 'InspectorTabs' &&
            report.participantInstanceId === 'inspectorTabs' &&
            report.selectedBeforeSend === 'panel' &&
            report.selectedAfterSend === 'data' &&
            report.recordedCount === 1 &&
            report.recordable === true &&
            report.replayable === true &&
            report.phase === 'send' &&
            report.normalizedName === 'TABBED_PANE_SELECT_TAB' &&
            report.family === 'command' &&
            report.room === 'workspace.inspector.tabs' &&
            report.semanticKind === 'semantic' &&
            report.rawName === 'TABBED_PANE_SELECT_TAB' &&
            report.rawFamily === 'command' &&
            report.rawRoom === 'workspace.inspector.tabs' &&
            report.rawContextId === 'data' &&
            report.rawTargetPluginId === 'InspectorTabs' &&
            report.rawTargetInstanceId === 'inspectorTabs' &&
            report.rawSourcePluginId === 'InspectorTabs' &&
            report.rawSourceInstanceId === 'inspectorTabs' &&
            report.rawMessageIdPresent === true &&
            report.rawCorrelationIdPresent === true &&
            report.causalityMessageIdMatchesRaw === true &&
            report.causalityTargetPluginId === 'InspectorTabs' &&
            report.causalitySourcePluginId === 'InspectorTabs' &&
            report.recordDecisionOk === true &&
            report.recordDecisionReason === null &&
            report.recordFilterReason === null &&
            report.recordFilterAllowRoom === 'workspace.inspector.tabs' &&
            report.summaryRecordedCount === 1 &&
            report.summaryReplayableCount === 1 &&
            report.summaryAllowRoomCount === 1 &&
            report.preflightOk === true &&
            report.preflightReplayableCount === 1 &&
            report.restored === true &&
            report.selectedAfterRestore === 'panel';

        return report;
    }

    async function t16ReplayInspectorTabsTargetContract() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let recordReplay = debug && typeof debug === 'object' ? debug.recordReplay : null;
        let target = {
            pluginId: 'InspectorTabs',
            instanceId: 'inspectorTabs'
        };
        let records = [
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.inspector.tabs', {
                contextId: 'panel',
                target: target,
                messageId: 'smoke-inspector-target-canonical',
                correlationId: 'smoke-inspector-target-contract'
            }),
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.inspector.tabs', {
                contextId: 'panel',
                pluginId: 'InspectorTabs',
                instanceId: 'inspectorTabs',
                messageId: 'smoke-inspector-target-legacy',
                correlationId: 'smoke-inspector-target-contract'
            }),
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.inspector.tabs', {
                contextId: 'panel',
                pluginId: 'InspectorTabs',
                target: target,
                messageId: 'smoke-inspector-target-split',
                correlationId: 'smoke-inspector-target-contract'
            })
        ];
        let preflight = recordReplay && typeof recordReplay.createPreflight === 'function'
            ? recordReplay.createPreflight(records)
            : null;
        let summary = recordReplay && typeof recordReplay.createPreflightSummary === 'function'
            ? recordReplay.createPreflightSummary(records)
            : null;
        let missingHandlers = preflight && Array.isArray(preflight.missingHandlers)
            ? preflight.missingHandlers
            : [];
        let routeDiagnostics = preflight && Array.isArray(preflight.routeDiagnostics)
            ? preflight.routeDiagnostics
            : [];
        let canonicalRoute = routeDiagnostics[0] || null;
        let canonicalRouteSummary = canonicalRoute && canonicalRoute.routeSummary
            ? canonicalRoute.routeSummary
            : null;
        let canonicalOwner = canonicalRouteSummary && canonicalRouteSummary.owner
            ? canonicalRouteSummary.owner
            : null;
        let targetContractError = 'Bus message target identity must be declared in meta.target';
        let routeSummary = summary && summary.route ? summary.route : null;
        let report = {
            hasRecordReplayDebugApi: !!recordReplay,
            hasCreatePreflight: !!(recordReplay && typeof recordReplay.createPreflight === 'function'),
            hasCreatePreflightSummary: !!(recordReplay && typeof recordReplay.createPreflightSummary === 'function'),
            preflightOk: preflight && typeof preflight === 'object' ? preflight.ok : null,
            summaryOk: summary && typeof summary === 'object' ? summary.ok : null,
            summaryStatus: summary && typeof summary === 'object' ? summary.status : null,
            replayableCount: preflight && Number.isInteger(preflight.replayableCount) ? preflight.replayableCount : null,
            skippedCount: preflight && Array.isArray(preflight.skipped) ? preflight.skipped.length : null,
            missingHandlerCount: missingHandlers.length,
            missingHandlerErrors: missingHandlers.map(function (entry) {
                return entry != null ? entry.error : null;
            }),
            routeDiagnosticCount: routeDiagnostics.length,
            routeDiagnosticsUnavailableCount: routeDiagnostics.filter(function (entry) {
                return entry != null && entry.routeDiagnosticsAvailable === false;
            }).length,
            canonicalRouteFound: canonicalRouteSummary ? canonicalRouteSummary.routeFound : null,
            canonicalRouteType: canonicalRouteSummary ? canonicalRouteSummary.routeType : null,
            canonicalOwnerPluginId: canonicalOwner ? canonicalOwner.pluginId : null,
            canonicalOwnerInstanceId: canonicalOwner ? canonicalOwner.instanceId : null,
            summaryMissingHandlerCount: summary && Number.isInteger(summary.missingHandlerCount)
                ? summary.missingHandlerCount
                : null,
            summaryRouteDiagnosticCount: routeSummary && Number.isInteger(routeSummary.diagnosticCount)
                ? routeSummary.diagnosticCount
                : null,
            summaryRouteFoundCount: routeSummary && Number.isInteger(routeSummary.routeFoundCount)
                ? routeSummary.routeFoundCount
                : null,
            summaryRouteMissingCount: routeSummary && Number.isInteger(routeSummary.routeMissingCount)
                ? routeSummary.routeMissingCount
                : null,
            summaryRouteDiagnosticsErrorCount: routeSummary && Number.isInteger(routeSummary.routeDiagnosticsErrorCount)
                ? routeSummary.routeDiagnosticsErrorCount
                : null,
            ok: false
        };

        report.ok =
            report.hasRecordReplayDebugApi === true &&
            report.hasCreatePreflight === true &&
            report.hasCreatePreflightSummary === true &&
            report.preflightOk === false &&
            report.summaryOk === false &&
            report.summaryStatus === 'blocked' &&
            report.replayableCount === 3 &&
            report.skippedCount === 0 &&
            report.missingHandlerCount === 2 &&
            report.missingHandlerErrors.length === 2 &&
            report.missingHandlerErrors.every(function (error) {
                return error === targetContractError;
            }) &&
            report.routeDiagnosticCount === 3 &&
            report.routeDiagnosticsUnavailableCount === 2 &&
            report.canonicalRouteFound === true &&
            report.canonicalRouteType === 'owner' &&
            report.canonicalOwnerPluginId === 'InspectorTabs' &&
            report.canonicalOwnerInstanceId === 'inspectorTabs' &&
            report.summaryMissingHandlerCount === 2 &&
            report.summaryRouteDiagnosticCount === 3 &&
            report.summaryRouteFoundCount === 1 &&
            report.summaryRouteMissingCount === 0 &&
            report.summaryRouteDiagnosticsErrorCount === 2;

        return report;
    }

    async function t17ReplayPreviewTabsRoomBranch() {
        await ensureSmokeBootstrap();
        let debug = await getDebugApi();
        let recordReplay = debug && typeof debug === 'object' ? debug.recordReplay : null;
        let previewTarget = {
            pluginId: 'PreviewTabs',
            instanceId: 'previewTabs'
        };
        let splitTarget = {
            pluginId: 'WorkspaceSplit',
            instanceId: 'workspaceSplit'
        };
        let previewRuntime = await getSmokeRuntimeComponent(previewTarget, 'PreviewTabs');
        let splitRuntime = await getSmokeRuntimeComponent(splitTarget, 'WorkspaceSplit');
        let previewTabs = previewRuntime.component;
        let workspaceSplit = splitRuntime.component;
        let setupPreview = previewTabs && typeof previewTabs.selectContext === 'function'
            ? previewTabs.selectContext('preview')
            : false;
        let setupSplit = workspaceSplit && typeof workspaceSplit.setPrimarySizePx === 'function'
            ? workspaceSplit.setPrimarySizePx(760)
            : false;
        let selectedBeforeReplay = previewTabs && typeof previewTabs.getActiveContextId === 'function'
            ? previewTabs.getActiveContextId()
            : null;
        let splitBeforeReplay = workspaceSplit && typeof workspaceSplit.getPrimarySizePx === 'function'
            ? workspaceSplit.getPrimarySizePx()
            : null;
        let setupPreviewReady = setupPreview === true || selectedBeforeReplay === 'preview';
        let setupSplitReady = setupSplit === true || splitBeforeReplay === 760;
        let records = [
            createSmokeReplayRecord('SPLIT_PANE_RESIZE', 'command', 'workspace.layout.split', {
                primarySizePx: 420,
                target: splitTarget,
                messageId: 'smoke-workspace-split-resize',
                correlationId: 'smoke-preview-room-branch'
            }),
            createSmokeReplayRecord('TABBED_PANE_SELECT_TAB', 'command', 'workspace.preview.tabs', {
                contextId: 'notes',
                target: previewTarget,
                messageId: 'smoke-preview-select-notes',
                correlationId: 'smoke-preview-room-branch'
            })
        ];
        let replayOptions = {
            allow: [
                'SPLIT_PANE_RESIZE',
                'TABBED_PANE_SELECT_TAB'
            ],
            allowRooms: [
                'workspace.preview'
            ]
        };
        let preflight = recordReplay && typeof recordReplay.createPreflight === 'function'
            ? recordReplay.createPreflight(records, replayOptions)
            : null;
        let summary = recordReplay && typeof recordReplay.createPreflightSummary === 'function'
            ? recordReplay.createPreflightSummary(records, replayOptions)
            : null;
        let replay = recordReplay && typeof recordReplay.replay === 'function'
            ? await recordReplay.replay(records, replayOptions)
            : null;
        let selectedAfterReplay = await waitFor(function () {
            return previewTabs && typeof previewTabs.getActiveContextId === 'function'
                && previewTabs.getActiveContextId() === 'notes'
                ? previewTabs.getActiveContextId()
                : null;
        }, {
            timeoutMs: 4000,
            label: 'PreviewTabs room branch replay selected notes'
        });
        let splitAfterReplay = workspaceSplit && typeof workspaceSplit.getPrimarySizePx === 'function'
            ? workspaceSplit.getPrimarySizePx()
            : null;
        let skipped = preflight && Array.isArray(preflight.skipped) ? preflight.skipped : [];
        let skippedSplit = skipped.find(function (entry) {
            return entry != null && entry.normalizedName === 'SPLIT_PANE_RESIZE';
        }) || null;
        let routeDiagnostics = preflight && Array.isArray(preflight.routeDiagnostics)
            ? preflight.routeDiagnostics
            : [];
        let routeEntry = routeDiagnostics[0] || null;
        let routeSummary = routeEntry && routeEntry.routeSummary ? routeEntry.routeSummary : null;
        let owner = routeSummary && routeSummary.owner ? routeSummary.owner : null;
        let filter = summary && summary.filter ? summary.filter : null;
        let allowRules = filter &&
            filter.roomMatches &&
            filter.roomMatches.allow &&
            Array.isArray(filter.roomMatches.allow.rules)
            ? filter.roomMatches.allow.rules
            : [];
        let restoredPreview = previewTabs && typeof previewTabs.selectContext === 'function'
            ? previewTabs.selectContext('preview')
            : false;
        let restoredSplit = workspaceSplit && typeof workspaceSplit.setPrimarySizePx === 'function'
            ? workspaceSplit.setPrimarySizePx(760)
            : false;
        let selectedAfterRestore = previewTabs && typeof previewTabs.getActiveContextId === 'function'
            ? previewTabs.getActiveContextId()
            : null;
        let splitAfterRestore = workspaceSplit && typeof workspaceSplit.getPrimarySizePx === 'function'
            ? workspaceSplit.getPrimarySizePx()
            : null;
        let restoredPreviewReady = restoredPreview === true || selectedAfterRestore === 'preview';
        let restoredSplitReady = restoredSplit === true || splitAfterRestore === 760;
        let report = {
            hasRecordReplayDebugApi: !!recordReplay,
            hasPreviewReplayTarget: previewRuntime.participant &&
                typeof previewRuntime.participant.getInstanceId === 'function'
                ? previewRuntime.participant.getInstanceId()
                : null,
            hasSplitReplayTarget: splitRuntime.participant &&
                typeof splitRuntime.participant.getInstanceId === 'function'
                ? splitRuntime.participant.getInstanceId()
                : null,
            setupPreviewReady: setupPreviewReady,
            setupSplitReady: setupSplitReady,
            selectedBeforeReplay: selectedBeforeReplay,
            splitBeforeReplay: splitBeforeReplay,
            preflightOk: preflight && typeof preflight === 'object' ? preflight.ok : null,
            summaryOk: summary && typeof summary === 'object' ? summary.ok : null,
            summaryStatus: summary && typeof summary === 'object' ? summary.status : null,
            replayableCount: preflight && Number.isInteger(preflight.replayableCount) ? preflight.replayableCount : null,
            skippedCount: skipped.length,
            skippedSplitReason: skippedSplit ? skippedSplit.reason : null,
            skippedSplitFilterReason: skippedSplit && skippedSplit.filterDecision
                ? skippedSplit.filterDecision.reason
                : null,
            skippedSplitRoom: skippedSplit ? skippedSplit.room : null,
            routeDiagnosticCount: routeDiagnostics.length,
            routeFound: routeSummary ? routeSummary.routeFound : null,
            routeType: routeSummary ? routeSummary.routeType : null,
            routeOwnerPluginId: owner ? owner.pluginId : null,
            routeOwnerInstanceId: owner ? owner.instanceId : null,
            filterAllowedByCount: filter && Number.isInteger(filter.allowedByFilterCount)
                ? filter.allowedByFilterCount
                : null,
            filterBlockedByCount: filter && Number.isInteger(filter.blockedByFilterCount)
                ? filter.blockedByFilterCount
                : null,
            allowRules: allowRules,
            replayOk: replay && typeof replay === 'object' ? replay.ok : null,
            replayedCount: replay && Number.isInteger(replay.replayedCount) ? replay.replayedCount : null,
            replayedNames: replay && Array.isArray(replay.replayedNames) ? replay.replayedNames : [],
            selectedAfterReplay: selectedAfterReplay,
            splitAfterReplay: splitAfterReplay,
            restoredPreviewReady: restoredPreviewReady,
            restoredSplitReady: restoredSplitReady,
            selectedAfterRestore: selectedAfterRestore,
            splitAfterRestore: splitAfterRestore,
            ok: false
        };

        report.ok =
            report.hasRecordReplayDebugApi === true &&
            report.hasPreviewReplayTarget === 'previewTabs' &&
            report.hasSplitReplayTarget === 'workspaceSplit' &&
            report.setupPreviewReady === true &&
            report.setupSplitReady === true &&
            report.selectedBeforeReplay === 'preview' &&
            report.splitBeforeReplay === 760 &&
            report.preflightOk === true &&
            report.summaryOk === true &&
            report.summaryStatus === 'ready' &&
            report.replayableCount === 1 &&
            report.skippedCount === 1 &&
            report.skippedSplitReason === 'not-allowlisted' &&
            report.skippedSplitFilterReason === 'room-not-allowed' &&
            report.skippedSplitRoom === 'workspace.layout.split' &&
            report.routeDiagnosticCount === 1 &&
            report.routeFound === true &&
            report.routeType === 'owner' &&
            report.routeOwnerPluginId === 'PreviewTabs' &&
            report.routeOwnerInstanceId === 'previewTabs' &&
            report.filterAllowedByCount === 1 &&
            report.filterBlockedByCount === 1 &&
            report.allowRules.some(function (entry) {
                return entry && entry.rule === 'workspace.preview' && entry.count === 1;
            }) &&
            report.replayOk === true &&
            report.replayedCount === 1 &&
            report.replayedNames.join(',') === 'TABBED_PANE_SELECT_TAB' &&
            report.selectedAfterReplay === 'notes' &&
            report.splitAfterReplay === 760 &&
            report.restoredPreviewReady === true &&
            report.restoredSplitReady === true &&
            report.selectedAfterRestore === 'preview' &&
            report.splitAfterRestore === 760;

        return report;
    }

    async function t9BusClassifier() {
        let yoomount = await getYoomount();
        let provisioning = yoomount.bus.classifyBusEnvelope({
            head: 'job',
            body: {
                name: 'SESSION_INIT'
            }
        });
        let lifecycle = yoomount.bus.classifyBusEnvelope({
            head: 'job',
            body: {
                name: yoomount.bus.SET_PLUGIN_ACCEPTING_MESSAGES
            }
        });
        let domain = yoomount.bus.classifyBusEnvelope({
            head: 'job',
            body: {
                name: 'WORKSPACE_OPEN_CONTEXT'
            }
        });
        let transport = yoomount.bus.classifyBusEnvelope({
            head: 'remote',
            body: {
                cmd: 'removeFilter'
            }
        });

        let report = {
            provisioning: provisioning.classCode,
            lifecycle: lifecycle.classCode,
            domain: domain.classCode,
            transport: transport.classCode,
            ok: false
        };

        report.ok =
            report.provisioning === 'A' &&
            report.lifecycle === 'C' &&
            report.domain === 'G' &&
            report.transport === 'H';

        return report;
    }


    async function t4ListRendererRuntime() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        let rootId = 't4-list-renderer-runtime-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        root.style.width = '360px';
        root.style.height = '180px';
        document.body.append(root);

        let updateResults = [];
        let list = new yoomount.components.List({
            displayMode: 'dropdown',
            items: [{
                id: 'alpha',
                label: 'Alpha',
                data: {
                    checked: false
                }
            }, {
                id: 'bravo',
                label: 'Bravo',
                data: {
                    checked: false
                }
            }]
        });

        list.setItemRenderer(function (item, context) {
            let label = context.document.createElement('label');
            label.setAttribute('data-rendered-id', item.id);

            let checkbox = context.document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = item.data != null && item.data.checked === true;
            checkbox.addEventListener('change', function () {
                updateResults.push(context.updateItem({
                    data: {
                        checked: checkbox.checked
                    }
                }));
            });

            let text = context.document.createElement('span');
            text.setAttribute('data-rendered-state', item.id);
            text.textContent = checkbox.checked ? 'done' : 'pending';

            label.appendChild(checkbox);
            label.appendChild(text);
            return label;
        });

        root.append(list.getHtml().get());
        list.insertToDocument();

        await waitFor(function () {
            return root.querySelector("[data-rendered-id='alpha'] input") instanceof HTMLInputElement &&
                root.querySelectorAll('[data-ym-role="list-item"]').length === 2;
        }, {
            timeoutMs: 4000,
            label: 'list renderer runtime DOM'
        });

        let trigger = root.querySelector('[data-ym-role="list-trigger"]');
        if (trigger instanceof Element) {
            dispatchMouse(trigger, 'click');
        }
        let dropdownOpened = root
            .querySelector('[data-ym-role="list-root"]')
            .getAttribute('data-ym-state-open') === 'true';

        let alphaCheckbox = root.querySelector("[data-rendered-id='alpha'] input");
        alphaCheckbox.checked = true;
        alphaCheckbox.dispatchEvent(new Event('change', {
            bubbles: true,
            cancelable: true
        }));

        await waitFor(function () {
            let alpha = list.getItemDescriptorById('alpha');
            let renderedCheckbox = root.querySelector("[data-rendered-id='alpha'] input");
            let renderedState = root.querySelector("[data-rendered-state='alpha']");
            return alpha != null &&
                alpha.data != null &&
                alpha.data.checked === true &&
                renderedCheckbox instanceof HTMLInputElement &&
                renderedCheckbox.checked === true &&
                renderedState instanceof Element &&
                renderedState.textContent === 'done';
        }, {
            timeoutMs: 4000,
            label: 'list renderer runtime update'
        });

        let alphaElement = root.querySelector("[data-ym-list-item-id='alpha']");
        if (alphaElement instanceof Element) {
            dispatchMouse(alphaElement, 'click');
        }
        let dropdownClosedAfterSelect = root
            .querySelector('[data-ym-role="list-root"]')
            .getAttribute('data-ym-state-open') === 'false';

        let identityPatchRejected = list.updateItemById('alpha', {
            id: 'renamed-alpha'
        }) === false;

        let sentEnvelopes = [];
        list.setRuntimeContract({
            pluginId: 'List',
            instanceId: 'runtimeList',
            room: 'workspace.list'
        });
        list.setSender({
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                return true;
            }
        });

        let requestUpdateSent = list.requestUpdateItem('bravo', {
            data: {
                checked: true
            }
        });
        let invalidRequestRejected = list.requestUpdateItem('bravo', {
            id: 'renamed-bravo'
        }) === false;
        let sentEnvelope = sentEnvelopes[0];
        let sentBody = sentEnvelope != null ? sentEnvelope.body : null;

        let report = {
            hasListComponent: typeof (yoomount && yoomount.components && yoomount.components.List) === 'function',
            listUpdateIntent: yoomount && yoomount.components ? yoomount.components.LIST_UPDATE_ITEM : null,
            hasNormalizeListItemPatch: typeof (
                yoomount &&
                yoomount.components &&
                yoomount.components.normalizeListItemPatch
            ) === 'function',
            hasNormalizeListDisplayMode: typeof (
                yoomount &&
                yoomount.components &&
                yoomount.components.normalizeListDisplayMode
            ) === 'function',
            displayMode: list.getDisplayMode(),
            dropdownOpened: dropdownOpened,
            dropdownClosedAfterSelect: dropdownClosedAfterSelect,
            itemIds: list.getItemDescriptors().map(function (item) {
                return item.id;
            }),
            selectedItemId: list.getSelectedItemId(),
            alphaChecked: list.getItemDescriptorById('alpha').data.checked,
            alphaRenderedChecked: root.querySelector("[data-rendered-id='alpha'] input").checked,
            alphaRenderedState: root.querySelector("[data-rendered-state='alpha']").textContent,
            updateResults: updateResults,
            identityPatchRejected: identityPatchRejected,
            requestUpdateSent: requestUpdateSent,
            invalidRequestRejected: invalidRequestRejected,
            sentEnvelopeCount: sentEnvelopes.length,
            sentName: sentBody != null ? sentBody.name : null,
            sentRoom: sentBody != null ? sentBody.room : null,
            sentTarget: sentBody != null && sentBody.meta != null ? sentBody.meta.target : null,
            sentItemId: sentBody != null && sentBody.meta != null ? sentBody.meta.itemId : null,
            sentPatch: sentBody != null && sentBody.meta != null ? sentBody.meta.patch : null,
            ok: false
        };

        report.ok =
            report.hasListComponent === true &&
            report.listUpdateIntent === 'LIST_UPDATE_ITEM' &&
            report.hasNormalizeListItemPatch === true &&
            report.hasNormalizeListDisplayMode === true &&
            report.displayMode === 'dropdown' &&
            report.dropdownOpened === true &&
            report.dropdownClosedAfterSelect === true &&
            report.itemIds.join(',') === 'alpha,bravo' &&
            report.selectedItemId === 'alpha' &&
            report.alphaChecked === true &&
            report.alphaRenderedChecked === true &&
            report.alphaRenderedState === 'done' &&
            report.updateResults.length === 1 &&
            report.updateResults[0] === true &&
            report.identityPatchRejected === true &&
            report.requestUpdateSent === true &&
            report.invalidRequestRejected === true &&
            report.sentEnvelopeCount === 1 &&
            report.sentName === 'LIST_UPDATE_ITEM' &&
            report.sentRoom === 'workspace.list' &&
            report.sentTarget != null &&
            report.sentTarget.pluginId === 'List' &&
            report.sentTarget.instanceId === 'runtimeList' &&
            report.sentItemId === 'bravo' &&
            report.sentPatch != null &&
            report.sentPatch.data != null &&
            report.sentPatch.data.checked === true;

        list.removeFromDocument();
        root.remove();
        return report;
    }

    async function t4ModalDialogRuntime() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        let rootId = 't4-modal-dialog-runtime-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let dialog = new yoomount.components.ModalDialog({
            title: 'Initial',
            message: 'Initial message',
            actions: [{
                id: 'apply',
                label: 'Apply',
                kind: 'primary'
            }]
        });
        root.append(dialog.getHtml().get());
        dialog.insertToDocument();

        let actionEvents = [];
        dialog.addPropertyChangeListener({
            firePropertyChange(event) {
                if (event.getPropertyName && event.getPropertyName() === 'MODAL_DIALOG_ACTION_TRIGGERED') {
                    actionEvents.push(event.getNewValue());
                }
            }
        });

        let opened = dialog.open({
            title: 'Settings',
            message: 'Project settings',
            variant: 'info',
            size: 'large'
        });

        await waitFor(function () {
            return dialog.isOpen() === true &&
                root.querySelector('[data-ym-role="modal-root"]').getAttribute('data-ym-state-open') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'modal dialog open'
        });

        let requestSent = [];
        dialog.setRuntimeContract({
            pluginId: 'ModalDialog',
            instanceId: 'settingsDialog',
            room: 'workspace.dialogs'
        });
        dialog.setSender({
            sendMessage(envelope) {
                requestSent.push(envelope);
                return true;
            }
        });
        let requestOpenSent = dialog.requestOpen({
            title: 'Runtime settings'
        });

        let rootOpenStateBeforeAction = root.querySelector('[data-ym-role="modal-root"]').getAttribute('data-ym-state-open');
        let titleBeforeAction = root.querySelector('[data-ym-role="modal-title"]').textContent;
        let messageBeforeAction = root.querySelector('[data-ym-role="modal-message"]').textContent;
        let variantBeforeAction = root.querySelector('[data-ym-role="modal-root"]').getAttribute('data-ym-modal-variant');
        let sizeBeforeAction = root.querySelector('[data-ym-role="modal-root"]').getAttribute('data-ym-modal-size');
        dialog.triggerAction('apply');

        let sentBody = requestSent[0] != null ? requestSent[0].body : null;
        let report = {
            hasModalDialogComponent: typeof (yoomount && yoomount.components && yoomount.components.ModalDialog) === 'function',
            modalOpenIntent: yoomount && yoomount.components ? yoomount.components.MODAL_DIALOG_OPEN : null,
            opened: opened,
            rootOpenState: rootOpenStateBeforeAction,
            title: titleBeforeAction,
            message: messageBeforeAction,
            variant: variantBeforeAction,
            size: sizeBeforeAction,
            requestOpenSent: requestOpenSent,
            sentEnvelopeCount: requestSent.length,
            sentName: sentBody != null ? sentBody.name : null,
            sentRoom: sentBody != null ? sentBody.room : null,
            sentTarget: sentBody != null && sentBody.meta != null ? sentBody.meta.target : null,
            actionEvents: actionEvents.map(function (action) {
                return action.id;
            }),
            closedAfterAction: dialog.isOpen() === false,
            ok: false
        };

        report.ok =
            report.hasModalDialogComponent === true &&
            report.modalOpenIntent === 'MODAL_DIALOG_OPEN' &&
            report.opened === true &&
            report.rootOpenState === 'true' &&
            report.title === 'Settings' &&
            report.message === 'Project settings' &&
            report.variant === 'info' &&
            report.size === 'large' &&
            report.requestOpenSent === true &&
            report.sentEnvelopeCount === 1 &&
            report.sentName === 'MODAL_DIALOG_OPEN' &&
            report.sentRoom === 'workspace.dialogs' &&
            report.sentTarget != null &&
            report.sentTarget.pluginId === 'ModalDialog' &&
            report.sentTarget.instanceId === 'settingsDialog' &&
            report.actionEvents.join(',') === 'apply' &&
            report.closedAfterAction === true;

        dialog.removeFromDocument();
        root.remove();
        return report;
    }

    async function t4InstrumentsModalDialogCommand() {
        await getYoomount();
        await ensureSmokeRuntimeStyles();
        await ensureSmokeBootstrap();

        await waitFor(function () {
            return document.querySelector('#tool-dialog') instanceof Element
                && document.querySelector('[data-ym-role="modal-root"]') instanceof Element;
        }, {
            timeoutMs: 12000,
            label: 'stand instrument modal command fixture'
        });

        document.querySelector('#tool-dialog').click();

        await waitFor(function () {
            let modal = document.querySelector('[data-ym-role="modal-root"]');
            return modal instanceof Element
                && modal.getAttribute('data-ym-state-open') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'stand instrument command opens modal dialog'
        });

        let modal = document.querySelector('[data-ym-role="modal-root"]');
        let title = document.querySelector('[data-ym-role="modal-title"]');
        let message = document.querySelector('[data-ym-role="modal-message"]');
        let action = document.querySelector('[data-ym-modal-action-id="close"]');
        let report = {
            toolExists: document.querySelector('#tool-dialog') instanceof Element,
            modalOpen: modal != null ? modal.getAttribute('data-ym-state-open') : null,
            title: title != null ? title.textContent : null,
            message: message != null ? message.textContent : null,
            hasCloseAction: action instanceof Element,
            closedAfterAction: false,
            reopenedAfterClose: false,
            ok: false
        };

        if (action instanceof Element) {
            action.click();
        }

        await waitFor(function () {
            let modal = document.querySelector('[data-ym-role="modal-root"]');
            return modal instanceof Element
                && modal.getAttribute('data-ym-state-open') === 'false';
        }, {
            timeoutMs: 4000,
            label: 'stand instrument command closes modal dialog'
        });
        report.closedAfterAction = true;

        document.querySelector('#tool-dialog').click();

        await waitFor(function () {
            let modal = document.querySelector('[data-ym-role="modal-root"]');
            return modal instanceof Element
                && modal.getAttribute('data-ym-state-open') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'stand instrument command reopens modal dialog'
        });
        report.reopenedAfterClose = true;
        report.focusInsideReopenedDialog = document.querySelector('[data-ym-role="modal-root"]')
            .contains(document.activeElement);

        // The next UI scenarios must start with the modal focus guard released.
        document.querySelector('[data-ym-modal-action-id="close"]').click();
        await waitFor(function () {
            return document.querySelector('[data-ym-role="modal-root"]').getAttribute('data-ym-state-open') === 'false';
        }, {
            timeoutMs: 4000,
            label: 'stand modal dialog cleanup'
        });

        report.ok =
            report.toolExists === true &&
            report.modalOpen === 'true' &&
            report.title === 'Диалог стенда' &&
            report.message === 'ModalDialog открыт кнопкой Instruments.' &&
            report.hasCloseAction === true &&
            report.closedAfterAction === true &&
            report.reopenedAfterClose === true &&
            report.focusInsideReopenedDialog === true;

        return report;
    }

    async function t4InstrumentsFrameOperationNoticeCommand() {
        await getYoomount();
        await ensureSmokeRuntimeStyles();
        await ensureSmokeBootstrap();

        await waitFor(function () {
            return document.querySelector('#tool-frame-notice') instanceof Element
                && document.querySelector('#tool-frame-clear') instanceof Element
                && document.querySelector('[data-ym-role="frame-root"]') instanceof Element;
        }, {
            timeoutMs: 12000,
            label: 'stand instrument frame notice command fixture'
        });

        let frameRoot = document.querySelector('[data-ym-role="frame-root"]');
        document.querySelector('#tool-frame-notice').click();

        await waitFor(function () {
            return frameRoot.getAttribute('data-ym-state-operation-notice') === 'true'
                && frameRoot.classList.contains('blue-rotate')
                && frameRoot.style.getPropertyValue('--bg-main-accent').trim() === 'rgb(255 170 40 / 0.16)';
        }, {
            timeoutMs: 4000,
            label: 'stand instrument command starts frame operation notice'
        });

        let report = {
            noticeToolExists: document.querySelector('#tool-frame-notice') instanceof Element,
            clearToolExists: document.querySelector('#tool-frame-clear') instanceof Element,
            activeState: frameRoot.getAttribute('data-ym-state-operation-notice'),
            activeClass: frameRoot.classList.contains('blue-rotate'),
            accent: frameRoot.style.getPropertyValue('--bg-main-accent').trim(),
            clearedState: null,
            clearedClass: null,
            clearedAccent: null,
            ok: false
        };

        document.querySelector('#tool-frame-clear').click();

        await waitFor(function () {
            return frameRoot.getAttribute('data-ym-state-operation-notice') == null
                && frameRoot.classList.contains('blue-rotate') === false
                && frameRoot.style.getPropertyValue('--bg-main-accent').trim() === '';
        }, {
            timeoutMs: 4000,
            label: 'stand instrument command clears frame operation notice'
        });

        report.clearedState = frameRoot.getAttribute('data-ym-state-operation-notice');
        report.clearedClass = frameRoot.classList.contains('blue-rotate');
        report.clearedAccent = frameRoot.style.getPropertyValue('--bg-main-accent').trim();
        report.ok =
            report.noticeToolExists === true &&
            report.clearToolExists === true &&
            report.activeState === 'true' &&
            report.activeClass === true &&
            report.accent === 'rgb(255 170 40 / 0.16)' &&
            report.clearedState == null &&
            report.clearedClass === false &&
            report.clearedAccent === '';

        return report;
    }

    async function t4TreeRendererRuntime() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        let rootId = 't4-tree-renderer-runtime-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        root.style.width = '360px';
        root.style.height = '220px';
        document.body.append(root);

        let updateResults = [];
        let tree = new yoomount.components.Tree({
            nodes: [{
                id: 'root',
                label: 'Root',
                expanded: true,
                children: [{
                    id: 'child',
                    label: 'Child',
                    data: {
                        checked: false
                    }
                }]
            }, {
                id: 'disabled',
                label: 'Disabled',
                disabled: true
            }]
        });

        tree.setNodeRenderer(function (node, context) {
            let label = context.document.createElement('label');
            label.setAttribute('data-rendered-id', node.id);

            let checkbox = context.document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = node.data != null && node.data.checked === true;
            checkbox.addEventListener('change', function () {
                updateResults.push(context.updateNode({
                    data: {
                        checked: checkbox.checked
                    }
                }));
            });

            let text = context.document.createElement('span');
            text.setAttribute('data-rendered-state', node.id);
            text.textContent = checkbox.checked ? 'done' : 'pending';

            label.appendChild(checkbox);
            label.appendChild(text);
            return label;
        });

        root.append(tree.getHtml().get());
        tree.insertToDocument();

        await waitFor(function () {
            return root.querySelector("[data-rendered-id='child'] input") instanceof HTMLInputElement &&
                root.querySelectorAll('[data-ym-role="tree-node"]').length === 3;
        }, {
            timeoutMs: 4000,
            label: 'tree renderer runtime DOM'
        });

        let childCheckbox = root.querySelector("[data-rendered-id='child'] input");
        childCheckbox.checked = true;
        childCheckbox.dispatchEvent(new Event('change', {
            bubbles: true,
            cancelable: true
        }));

        await waitFor(function () {
            let child = tree.getNodeDescriptorById('child');
            let renderedCheckbox = root.querySelector("[data-rendered-id='child'] input");
            let renderedState = root.querySelector("[data-rendered-state='child']");
            return child != null &&
                child.data != null &&
                child.data.checked === true &&
                renderedCheckbox instanceof HTMLInputElement &&
                renderedCheckbox.checked === true &&
                renderedState instanceof Element &&
                renderedState.textContent === 'done';
        }, {
            timeoutMs: 4000,
            label: 'tree renderer runtime update'
        });

        let childElement = root.querySelector("[data-ym-tree-node-id='child']");
        if (childElement instanceof Element) {
            dispatchMouse(childElement, 'click');
        }
        let selectedNodeId = tree.getSelectedNodeId();
        let childRenderedChecked = root.querySelector("[data-rendered-id='child'] input").checked;
        let childRenderedState = root.querySelector("[data-rendered-state='child']").textContent;

        let toggleResult = tree.requestToggleNode('root');
        let collapsedNodeIds = tree.getVisibleNodeDescriptors().map(function (node) {
            return node.id;
        });

        let identityPatchRejected = tree.updateNodeById('child', {
            id: 'renamed-child'
        }) === false;

        let sentEnvelopes = [];
        tree.setRuntimeContract({
            pluginId: 'Tree',
            instanceId: 'runtimeTree',
            room: 'workspace.tree'
        });
        tree.setSender({
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                return true;
            }
        });

        let requestUpdateSent = tree.requestUpdateNode('root', {
            data: {
                checked: true
            }
        });
        let invalidRequestRejected = tree.requestUpdateNode('root', {
            id: 'renamed-root'
        }) === false;
        let sentEnvelope = sentEnvelopes[0];
        let sentBody = sentEnvelope != null ? sentEnvelope.body : null;

        let report = {
            hasTreeComponent: typeof (yoomount && yoomount.components && yoomount.components.Tree) === 'function',
            treeUpdateIntent: yoomount && yoomount.components ? yoomount.components.TREE_UPDATE_NODE : null,
            hasNormalizeTreeNodePatch: typeof (
                yoomount &&
                yoomount.components &&
                yoomount.components.normalizeTreeNodePatch
            ) === 'function',
            initialNodeIds: ['root', 'child', 'disabled'],
            collapsedNodeIds: collapsedNodeIds,
            selectedNodeId: selectedNodeId,
            childChecked: tree.getNodeDescriptorById('child').data.checked,
            childRenderedChecked: childRenderedChecked,
            childRenderedState: childRenderedState,
            childComponentsCount: tree.getChildComponents().length,
            toggleResult: toggleResult,
            updateResults: updateResults,
            identityPatchRejected: identityPatchRejected,
            requestUpdateSent: requestUpdateSent,
            invalidRequestRejected: invalidRequestRejected,
            sentEnvelopeCount: sentEnvelopes.length,
            sentName: sentBody != null ? sentBody.name : null,
            sentRoom: sentBody != null ? sentBody.room : null,
            sentTarget: sentBody != null && sentBody.meta != null ? sentBody.meta.target : null,
            sentNodeId: sentBody != null && sentBody.meta != null ? sentBody.meta.nodeId : null,
            sentPatch: sentBody != null && sentBody.meta != null ? sentBody.meta.patch : null,
            ok: false
        };

        report.ok =
            report.hasTreeComponent === true &&
            report.treeUpdateIntent === 'TREE_UPDATE_NODE' &&
            report.hasNormalizeTreeNodePatch === true &&
            report.collapsedNodeIds.join(',') === 'root,disabled' &&
            report.selectedNodeId === 'child' &&
            report.childChecked === true &&
            report.childRenderedChecked === true &&
            report.childRenderedState === 'done' &&
            report.childComponentsCount === 0 &&
            report.toggleResult === true &&
            report.updateResults.length === 1 &&
            report.updateResults[0] === true &&
            report.identityPatchRejected === true &&
            report.requestUpdateSent === true &&
            report.invalidRequestRejected === true &&
            report.sentEnvelopeCount === 1 &&
            report.sentName === 'TREE_UPDATE_NODE' &&
            report.sentRoom === 'workspace.tree' &&
            report.sentTarget != null &&
            report.sentTarget.pluginId === 'Tree' &&
            report.sentTarget.instanceId === 'runtimeTree' &&
            report.sentNodeId === 'root' &&
            report.sentPatch != null &&
            report.sentPatch.data != null &&
            report.sentPatch.data.checked === true;

        tree.removeFromDocument();
        root.remove();
        return report;
    }

    async function t4TableRendererRuntime() {
        let yoomount = await getYoomount();
        await ensureSmokeRuntimeStyles();

        let rootId = 't4-table-renderer-runtime-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        root.style.width = '420px';
        root.style.height = '220px';
        document.body.append(root);

        let updateResults = [];
        let table = new yoomount.components.Table({
            columns: ['name', 'done'],
            rows: [{
                id: 'alpha',
                cells: {
                    name: 'Alpha',
                    done: false
                }
            }, {
                id: 'bravo',
                cells: {
                    name: 'Bravo',
                    done: true
                }
            }]
        });

        table.setCellRenderer(function (cell, context) {
            if (cell.columnId !== 'done') {
                return String(cell.value);
            }

            let label = context.document.createElement('label');
            label.setAttribute('data-rendered-cell', cell.rowId + ':' + cell.columnId);

            let checkbox = context.document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = cell.value === true;
            checkbox.addEventListener('change', function () {
                updateResults.push(context.updateCell(checkbox.checked));
            });

            let text = context.document.createElement('span');
            text.setAttribute('data-rendered-state', cell.rowId + ':' + cell.columnId);
            text.textContent = checkbox.checked ? 'done' : 'pending';

            label.appendChild(checkbox);
            label.appendChild(text);
            return label;
        });

        root.append(table.getHtml().get());
        table.insertToDocument();

        await waitFor(function () {
            return root.querySelector("[data-rendered-cell='alpha:done'] input") instanceof HTMLInputElement &&
                root.querySelectorAll('[data-ym-role="table-cell"]').length === 4 &&
                root.querySelectorAll('[data-ym-role="table-column"]').length === 2;
        }, {
            timeoutMs: 4000,
            label: 'table renderer runtime DOM'
        });

        let alphaCheckbox = root.querySelector("[data-rendered-cell='alpha:done'] input");
        alphaCheckbox.checked = true;
        alphaCheckbox.dispatchEvent(new Event('change', {
            bubbles: true,
            cancelable: true
        }));

        await waitFor(function () {
            let alphaDone = table.getCellDescriptor('alpha', 'done');
            let renderedCheckbox = root.querySelector("[data-rendered-cell='alpha:done'] input");
            let renderedState = root.querySelector("[data-rendered-state='alpha:done']");
            return alphaDone != null &&
                alphaDone.value === true &&
                renderedCheckbox instanceof HTMLInputElement &&
                renderedCheckbox.checked === true &&
                renderedState instanceof Element &&
                renderedState.textContent === 'done';
        }, {
            timeoutMs: 4000,
            label: 'table renderer runtime update'
        });

        let alphaDoneCell = root.querySelector("[data-ym-table-row-id='alpha'][data-ym-table-column-id='done']");
        if (alphaDoneCell instanceof Element) {
            dispatchMouse(alphaDoneCell, 'click');
        }

        let inlineEditStarted = table.startCellEdit('alpha', 'name');
        let inlineEditorInput = root.querySelector('[data-ym-role="table-cell-editor-input"]');
        if (inlineEditorInput instanceof HTMLInputElement) {
            inlineEditorInput.value = 'Alpha edited';
            inlineEditorInput.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Enter',
                bubbles: true,
                cancelable: true
            }));
        }

        await waitFor(function () {
            let alphaName = table.getCellDescriptor('alpha', 'name');
            return alphaName != null &&
                alphaName.value === 'Alpha edited' &&
                table.getEditingCell() == null;
        }, {
            timeoutMs: 4000,
            label: 'table inline editor runtime update'
        });

        let sentEnvelopes = [];
        table.setRuntimeContract({
            pluginId: 'Table',
            instanceId: 'runtimeTable',
            room: 'workspace.table'
        });
        table.setSender({
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                return true;
            }
        });

        let requestUpdateSent = table.requestUpdateCell('bravo', 'done', false);
        let invalidRequestRejected = table.requestUpdateCell('missing', 'done', false) === false;
        let sentEnvelope = sentEnvelopes[0];
        let sentBody = sentEnvelope != null ? sentEnvelope.body : null;

        let selectedCell = table.getSelectedCell();
        let report = {
            hasTableComponent: typeof (yoomount && yoomount.components && yoomount.components.Table) === 'function',
            tableUpdateIntent: yoomount && yoomount.components ? yoomount.components.TABLE_UPDATE_CELL : null,
            hasNormalizeTableRow: typeof (
                yoomount &&
                yoomount.components &&
                yoomount.components.normalizeTableRow
            ) === 'function',
            cellCount: root.querySelectorAll('[data-ym-role="table-cell"]').length,
            columnElementCount: root.querySelectorAll('[data-ym-role="table-column"]').length,
            tableMinWidth: root.querySelector('[data-ym-role="table-grid"]') != null
                ? root.querySelector('[data-ym-role="table-grid"]').style.getPropertyValue('--studio-table-min-width')
                : null,
            childComponentsCount: table.getChildComponents().length,
            selectedCell: selectedCell,
            alphaDone: table.getCellDescriptor('alpha', 'done').value,
            alphaName: table.getCellDescriptor('alpha', 'name').value,
            alphaRenderedChecked: root.querySelector("[data-rendered-cell='alpha:done'] input").checked,
            alphaRenderedState: root.querySelector("[data-rendered-state='alpha:done']").textContent,
            inlineEditStarted: inlineEditStarted,
            inlineEditClosed: table.getEditingCell() == null,
            updateResults: updateResults,
            requestUpdateSent: requestUpdateSent,
            invalidRequestRejected: invalidRequestRejected,
            sentEnvelopeCount: sentEnvelopes.length,
            sentName: sentBody != null ? sentBody.name : null,
            sentRoom: sentBody != null ? sentBody.room : null,
            sentTarget: sentBody != null && sentBody.meta != null ? sentBody.meta.target : null,
            sentRowId: sentBody != null && sentBody.meta != null ? sentBody.meta.rowId : null,
            sentColumnId: sentBody != null && sentBody.meta != null ? sentBody.meta.columnId : null,
            sentValue: sentBody != null && sentBody.meta != null ? sentBody.meta.value : null,
            ok: false
        };

        report.ok =
            report.hasTableComponent === true &&
            report.tableUpdateIntent === 'TABLE_UPDATE_CELL' &&
            report.hasNormalizeTableRow === true &&
            report.cellCount === 4 &&
            report.columnElementCount === 2 &&
            report.tableMinWidth === '240px' &&
            report.childComponentsCount === 0 &&
            report.selectedCell != null &&
            report.selectedCell.rowId === 'alpha' &&
            report.selectedCell.columnId === 'done' &&
            report.alphaDone === true &&
            report.alphaName === 'Alpha edited' &&
            report.alphaRenderedChecked === true &&
            report.alphaRenderedState === 'done' &&
            report.inlineEditStarted === true &&
            report.inlineEditClosed === true &&
            report.updateResults.length === 1 &&
            report.updateResults[0] === true &&
            report.requestUpdateSent === true &&
            report.invalidRequestRejected === true &&
            report.sentEnvelopeCount === 1 &&
            report.sentName === 'TABLE_UPDATE_CELL' &&
            report.sentRoom === 'workspace.table' &&
            report.sentTarget != null &&
            report.sentTarget.pluginId === 'Table' &&
            report.sentTarget.instanceId === 'runtimeTable' &&
            report.sentRowId === 'bravo' &&
            report.sentColumnId === 'done' &&
            report.sentValue === false;

        table.removeFromDocument();
        root.remove();
        return report;
    }


    async function t4TabbedPaneCoreApi() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane();

        let tabA = new yoomount.components.Tab();
        let tabB = new yoomount.components.Tab();
        let tabC = new yoomount.components.Tab();

        let addA = addSmokeTab(tabbedPane, tabA, {
            title: 'A',
            closable: false,
            select: true
        });
        let addB = addSmokeTab(tabbedPane, tabB, {
            title: 'B',
            select: false
        });
        let insertC = insertSmokeTab(tabbedPane, 1, tabC, {
            title: 'C',
            icon: 'icon-c',
            closable: true,
            select: true
        });

        let labelsAfterInsert = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let selectedAfterInsert = getSelectedSmokeTabId(tabbedPane);
        let countAfterInsert = countSmokeTabs(tabbedPane);

        let moved = moveSmokeTabById(tabbedPane, addB.tabId, addA.tabId, 'before');
        let labelsAfterMove = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let indexAAfterMove = getSmokeTabDescriptors(tabbedPane).findIndex(function (descriptor) {
            return descriptor.contextId === addA.tabId;
        });
        let setTitleOk = setSmokeTabTitle(tabbedPane, indexAAfterMove, 'A*');
        let setIconOk = setSmokeTabIcon(tabbedPane, indexAAfterMove, 'icon-a');
        let setClosableOk = setSmokeTabClosable(tabbedPane, indexAAfterMove, false);
        let selectBOk = selectSmokeTabById(tabbedPane, addB.tabId);
        let selectedAfterSelectB = getSelectedSmokeTabId(tabbedPane);
        let removedB = removeSmokeTabById(tabbedPane, addB.tabId);

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let labelsFinal = descriptors.map(function (descriptor) {
            return descriptor.label;
        });
        let selectedFinalId = getSelectedSmokeTabId(tabbedPane);
        let selectedFinalLabel = descriptors.filter(function (descriptor) {
            return descriptor.contextId === selectedFinalId;
        }).map(function (descriptor) {
            return descriptor.label;
        })[0] || null;
        let titleAtA = getSmokeTabTitle(tabbedPane, getSmokeTabIndexOfTitle(tabbedPane, 'A*'));
        let iconAtA = getSmokeTabIcon(tabbedPane, getSmokeTabIndexOfTitle(tabbedPane, 'A*'));
        let closableAtA = isSmokeTabClosable(tabbedPane, getSmokeTabIndexOfTitle(tabbedPane, 'A*'));
        let lockedPane = new yoomount.components.TabbedPane();
        let lockedAdd = addSmokeTab(lockedPane, new yoomount.components.Tab(), {
            title: 'Locked',
            select: true
        });
        let closeModes = yoomount.components.TABBED_PANE_CLOSE_MODES || {};
        let closeModeLockedValue = closeModes.LOCKED || yoomount.components.TABBED_PANE_CLOSE_MODE_LOCKED || 'locked';
        let closeModeDefaultValue = yoomount.components.TABBED_PANE_DEFAULT_CLOSE_MODE || 'closable';
        let closeModeExportOk =
            yoomount.components.TABBED_PANE_CLOSE_MODE_CLOSABLE === closeModeDefaultValue &&
            closeModeLockedValue === 'locked' &&
            typeof yoomount.components.normalizeTabbedPaneCloseMode === 'function' &&
            yoomount.components.normalizeTabbedPaneCloseMode('unexpected') === closeModeDefaultValue;
        let setLockedCloseModeOk = lockedPane.setCloseMode(closeModeLockedValue);
        let lockedDescriptors = lockedPane.getContextDescriptors();
        let lockedRawDescriptors = lockedPane.getContextDescriptors({effectiveClosable: false});
        let lockedRequestClose = lockedPane.requestCloseContext(lockedAdd.tabId);
        let lockedDirectClose = lockedPane.closeContext(lockedAdd.tabId);
        let lockedStillHasContext = lockedPane.hasContext(lockedAdd.tabId);

        let report = {
            addA: {
                index: addA != null ? addA.index : -1,
                tabId: addA != null ? addA.tabId : null
            },
            addB: {
                index: addB != null ? addB.index : -1,
                tabId: addB != null ? addB.tabId : null
            },
            insertC: {
                index: insertC != null ? insertC.index : -1,
                tabId: insertC != null ? insertC.tabId : null
            },
            countAfterInsert: countAfterInsert,
            labelsAfterInsert: labelsAfterInsert,
            selectedAfterInsert: selectedAfterInsert,
            moved: moved,
            labelsAfterMove: labelsAfterMove,
            setTitleOk: setTitleOk,
            setIconOk: setIconOk,
            setClosableOk: setClosableOk,
            selectBOk: selectBOk,
            selectedAfterSelectB: selectedAfterSelectB,
            removedBIsTab: removedB instanceof yoomount.components.Tab,
            countFinal: countSmokeTabs(tabbedPane),
            labelsFinal: labelsFinal,
            selectedFinalId: selectedFinalId,
            selectedFinalLabel: selectedFinalLabel,
            indexOfATitle: getSmokeTabIndexOfTitle(tabbedPane, 'A*'),
            titleAtA: titleAtA,
            iconAtA: iconAtA,
            closableAtA: closableAtA,
            closeModeExportOk: closeModeExportOk,
            setLockedCloseModeOk: setLockedCloseModeOk,
            lockedDescriptorClosable: lockedDescriptors[0] ? lockedDescriptors[0].closable : null,
            lockedRawDescriptorClosable: lockedRawDescriptors[0] ? lockedRawDescriptors[0].closable : null,
            lockedRequestClose: lockedRequestClose,
            lockedDirectClose: lockedDirectClose,
            lockedStillHasContext: lockedStillHasContext,
            ok: false
        };

        report.ok =
            report.addA.index === 0 &&
            report.addB.index === 1 &&
            report.insertC.index === 1 &&
            report.countAfterInsert === 3 &&
            report.labelsAfterInsert.join(',') === 'A,C,B' &&
            report.selectedAfterInsert === report.insertC.tabId &&
            report.moved === true &&
            report.labelsAfterMove.join(',') === 'B,A,C' &&
            report.setTitleOk === true &&
            report.setIconOk === true &&
            report.setClosableOk === true &&
            report.selectBOk === true &&
            report.selectedAfterSelectB === report.addB.tabId &&
            report.removedBIsTab === true &&
            report.countFinal === 2 &&
            report.labelsFinal.join(',') === 'A*,C' &&
            report.selectedFinalLabel === 'A*' &&
            report.indexOfATitle === 0 &&
            report.titleAtA === 'A*' &&
            report.iconAtA === 'icon-a' &&
            report.closableAtA === false &&
            report.closeModeExportOk === true &&
            report.setLockedCloseModeOk === true &&
            report.lockedDescriptorClosable === false &&
            report.lockedRawDescriptorClosable === true &&
            report.lockedRequestClose === false &&
            report.lockedDirectClose === false &&
            report.lockedStillHasContext === true;

        return report;
    }

    async function t4TabbedPaneIntentApi() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane();
        let intents = yoomount.components.TABBED_PANE_INTENTS || {
            SELECT_TAB: yoomount.components.TABBED_PANE_SELECT_TAB || 'TABBED_PANE_SELECT_TAB',
            CLOSE_TAB: yoomount.components.TABBED_PANE_CLOSE_TAB || 'TABBED_PANE_CLOSE_TAB',
            MOVE_TAB: yoomount.components.TABBED_PANE_MOVE_TAB || 'TABBED_PANE_MOVE_TAB',
            UPDATE_TAB: yoomount.components.TABBED_PANE_UPDATE_TAB || 'TABBED_PANE_UPDATE_TAB'
        };

        let addA = addSmokeTab(tabbedPane, new yoomount.components.Tab(), {
            title: 'A',
            select: false
        });
        let addB = addSmokeTab(tabbedPane, new yoomount.components.Tab(), {
            title: 'B',
            select: false
        });
        let addC = addSmokeTab(tabbedPane, new yoomount.components.Tab(), {
            title: 'C',
            select: true
        });

        let selectByIndexOk = applySmokeTabIntent(tabbedPane, intents, intents.SELECT_TAB, {
            index: 0
        });
        let selectedAfterSelectIndex = getSelectedSmokeTabId(tabbedPane);

        let selectByIdOk = applySmokeTabIntent(tabbedPane, intents, {
            name: intents.SELECT_TAB,
            meta: {
                tabId: addB.tabId
            }
        });
        let selectedAfterSelectId = getSelectedSmokeTabId(tabbedPane);

        let moveByIndexOk = applySmokeTabIntent(tabbedPane, intents, intents.MOVE_TAB, {
            fromIndex: 2,
            toIndex: 0
        });
        let labelsAfterMoveByIndex = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let moveByIdOk = applySmokeTabIntent(tabbedPane, intents, intents.MOVE_TAB, {
            sourceTabId: addB.tabId,
            targetTabId: addA.tabId,
            position: 'after'
        });
        let labelsAfterMoveById = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let updateOk = applySmokeTabIntent(tabbedPane, intents, intents.UPDATE_TAB, {
            tabId: addA.tabId,
            patch: {
                title: 'A*',
                icon: 'icon-a*',
                closable: false
            }
        });

        let closeOk = applySmokeTabIntent(tabbedPane, intents, intents.CLOSE_TAB, {
            tabId: addC.tabId
        });
        let labelsAfterClose = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let sentEnvelopes = [];
        let selectedBeforeSenderRequest = getSelectedSmokeTabIndex(tabbedPane);
        tabbedPane.setSender({
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                return true;
            }
        });
        let requestWithSender = requestSmokeSelectTab(tabbedPane, intents, {
            index: 0
        });
        let selectedAfterSenderRequest = getSelectedSmokeTabIndex(tabbedPane);
        tabbedPane.setSender(null);

        let requestLocalFallback = requestSmokeSelectTab(tabbedPane, intents, {
            index: 1
        });
        let selectedAfterLocalRequest = getSelectedSmokeTabId(tabbedPane);

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let descriptorA = descriptors.find(function (descriptor) {
            return descriptor.contextId === addA.tabId;
        }) || null;

        let report = {
            selectByIndexOk: selectByIndexOk,
            selectedAfterSelectIndex: selectedAfterSelectIndex,
            selectByIdOk: selectByIdOk,
            selectedAfterSelectId: selectedAfterSelectId,
            moveByIndexOk: moveByIndexOk,
            labelsAfterMoveByIndex: labelsAfterMoveByIndex,
            moveByIdOk: moveByIdOk,
            labelsAfterMoveById: labelsAfterMoveById,
            updateOk: updateOk,
            closeOk: closeOk,
            labelsAfterClose: labelsAfterClose,
            hasRequestApi: typeof tabbedPane.requestSelectContext === 'function',
            requestWithSender: requestWithSender,
            sentIntentName: sentEnvelopes[0] && sentEnvelopes[0].body ? sentEnvelopes[0].body.name : null,
            selectedBeforeSenderRequest: selectedBeforeSenderRequest,
            selectedAfterSenderRequest: selectedAfterSenderRequest,
            requestLocalFallback: requestLocalFallback,
            selectedAfterLocalRequest: selectedAfterLocalRequest,
            descriptorA: descriptorA,
            countFinal: countSmokeTabs(tabbedPane),
            ok: false
        };

        report.ok =
            report.selectByIndexOk === true &&
            report.selectedAfterSelectIndex === addA.tabId &&
            report.selectByIdOk === true &&
            report.selectedAfterSelectId === addB.tabId &&
            report.moveByIndexOk === true &&
            report.labelsAfterMoveByIndex.join(',') === 'C,A,B' &&
            report.moveByIdOk === true &&
            report.labelsAfterMoveById.join(',') === 'C,A,B' &&
            report.updateOk === true &&
            report.closeOk === true &&
            report.labelsAfterClose.join(',') === 'A*,B' &&
            report.hasRequestApi === true &&
            report.requestWithSender === true &&
            report.sentIntentName === intents.SELECT_TAB &&
            report.selectedAfterSenderRequest === report.selectedBeforeSenderRequest &&
            report.requestLocalFallback === true &&
            report.selectedAfterLocalRequest === addB.tabId &&
            report.descriptorA != null &&
            report.descriptorA.label === 'A*' &&
            report.descriptorA.icon === 'icon-a*' &&
            report.descriptorA.closable === false &&
            report.countFinal === 2;

        return report;
    }






    async function t6TabListPopup() {
        let yoomount = await getYoomount();
        let rootId = 't6-tab-list-popup-smoke-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        root.style.width = '320px';

        let tabbedPane = new yoomount.components.TabbedPane();

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        let tabListTriggerSelector = '[data-ym-role="tabs-overflow-trigger"]';

        await waitFor(function () {
            return document.querySelector('#' + tabbedPane.getId() + ' ' + tabListTriggerSelector);
        }, {
            timeoutMs: 4000,
            label: 'standalone tabbed pane button'
        });

        let tabContainer = typeof tabbedPane.getTabContainer === 'function'
            ? tabbedPane.getTabContainer()
            : null;
        let buttonSelector = '#' + tabbedPane.getId() + ' ' + tabListTriggerSelector;
        let tabsListSelector = '#' + tabContainer.getId() + ' [data-ym-role="tabs-list"]';
        let outsideButton = document.createElement('button');
        outsideButton.type = 'button';
        outsideButton.textContent = 'outside';
        root.appendChild(outsideButton);

        clearTabbedPane(tabbedPane);

        for (let i = 1; i <= 8; i++) {
            addSmokeTab(tabbedPane, null, {title: 'Tab ' + i + ' document workspace'});
        }

        function isVisibleElement(element) {
            if (!(element instanceof Element)) {
                return false;
            }
            let style = window.getComputedStyle(element);
            return style.display !== 'none' && style.visibility !== 'hidden';
        }

        function getHiddenTabLabels() {
            let tabsList = document.querySelector(tabsListSelector);
            if (!(tabsList instanceof Element)) {
                return [];
            }

            let listRect = tabsList.getBoundingClientRect();
            return getSmokeTabDescriptors(tabbedPane).filter(function (descriptor) {
                let tabId = descriptor != null ? descriptor.contextId : null;
                let tabElement = typeof tabId === 'string'
                    ? document.getElementById(tabId)
                    : null;
                if (!(tabElement instanceof Element)) {
                    return false;
                }
                let rect = tabElement.getBoundingClientRect();
                return rect.left < listRect.left - 1 || rect.right > listRect.right + 1;
            }).map(function (descriptor) {
                return descriptor.label;
            });
        }

        function getOpenPopupElement() {
            let popups = getVisiblePopupElements();
            return popups.length > 0 ? popups[0] : null;
        }

        await waitFor(function () {
            let button = document.querySelector(buttonSelector);
            return isVisibleElement(button) && getHiddenTabLabels().length > 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list overflow visible'
        });

        let button = document.querySelector(buttonSelector);
        if (!button) {
            throw new Error('Tab list button not found');
        }

        let hiddenLabelsBefore = getHiddenTabLabels();
        dispatchMouse(button, 'click');

        let firstPopupElement = await waitFor(function () {
            return getOpenPopupElement();
        }, {
            timeoutMs: 4000,
            label: 'tab list popup open'
        });

        let firstVisibleCount = getVisiblePopupCount();
        let firstItemCount = firstPopupElement
            ? firstPopupElement.querySelectorAll('[data-ym-role="menu-item-root"]').length
            : 0;

        dispatchMouse(outsideButton, 'mousedown');
        dispatchMouse(outsideButton, 'click');
        outsideButton.focus();

        await waitFor(function () {
            return getVisiblePopupCount() === 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list popup outside close'
        });

        let visibleAfterOutsideClose = getVisiblePopupCount();

        dispatchMouse(button, 'click');

        let secondPopupElement = await waitFor(function () {
            return getOpenPopupElement();
        }, {
            timeoutMs: 4000,
            label: 'tab list popup reopen'
        });

        let secondVisibleCount = getVisiblePopupCount();
        let secondPopupItem = secondPopupElement
            ? secondPopupElement.querySelector('[data-ym-role="menu-item-root"]')
            : null;

        if (!secondPopupItem) {
            throw new Error('Popup item not found');
        }

        let selectedLabel = hiddenLabelsBefore[0] || null;
        dispatchMouse(secondPopupItem, 'click');

        await waitFor(function () {
            let activeLabel = getSmokeTabDescriptors(tabbedPane).find(function (descriptor) {
                return descriptor.active === true;
            });
            return selectedLabel != null
                && activeLabel != null
                && activeLabel.label === selectedLabel
                && getVisiblePopupCount() === 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list popup select action'
        });

        dispatchMouse(button, 'click');

        let closePopupElement = await waitFor(function () {
            return getOpenPopupElement();
        }, {
            timeoutMs: 4000,
            label: 'tab list popup close reopen'
        });
        let closeTrigger = closePopupElement
            ? closePopupElement.querySelector('[data-ym-role="tabs-overflow-close-trigger"]')
            : null;
        let closeTargetId = closeTrigger instanceof Element
            ? closeTrigger.getAttribute('data-ym-tab-id')
            : null;
        let closeTriggerCount = closePopupElement
            ? closePopupElement.querySelectorAll('[data-ym-role="tabs-overflow-close-trigger"]').length
            : 0;

        if (!(closeTrigger instanceof Element)) {
            throw new Error('Tab overflow close trigger not found');
        }

        if (closeTrigger instanceof Element) {
            dispatchMouse(closeTrigger, 'click');
        }

        await waitFor(function () {
            return typeof closeTargetId === 'string'
                && closeTargetId.length > 0
                && getSmokeTabDescriptors(tabbedPane).every(function (descriptor) {
                    return descriptor.contextId !== closeTargetId;
                })
                && getVisiblePopupCount() === 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list popup close trigger'
        });

        let visibleAfterCloseTrigger = getVisiblePopupCount();

        let report = {
            firstVisibleCount: firstVisibleCount,
            firstItemCount: firstItemCount,
            visibleAfterOutsideClose: visibleAfterOutsideClose,
            secondVisibleCount: secondVisibleCount,
            closeTriggerCount: closeTriggerCount,
            closeTargetRemoved: getSmokeTabDescriptors(tabbedPane).every(function (descriptor) {
                return descriptor.contextId !== closeTargetId;
            }),
            visibleAfterCloseTrigger: visibleAfterCloseTrigger,
            activeLabel: (getSmokeTabDescriptors(tabbedPane).find(function (descriptor) {
                return descriptor.active === true;
            }) || {}).label || null,
            remainingLabels: getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
                return descriptor.label;
            }),
            ok: false
        };

        report.ok =
            report.firstVisibleCount === 1 &&
            report.firstItemCount === hiddenLabelsBefore.length &&
            report.visibleAfterOutsideClose === 0 &&
            report.secondVisibleCount === 1 &&
            report.closeTriggerCount > 0 &&
            report.closeTargetRemoved === true &&
            report.visibleAfterCloseTrigger === 0 &&
            selectedLabel != null &&
            report.activeLabel === selectedLabel &&
            report.remainingLabels.length === 7;

        clearTabbedPane(tabbedPane);
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t6SplitPaneTabOverflowResize() {
        let yoomount = await getYoomount();
        let rootId = 't6-split-pane-tab-overflow-resize-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        let splitPane = new yoomount.components.SplitPane();
        let tabbedPane = new yoomount.components.TabbedPane();

        splitPane.setPrimarySizePx(520);
        splitPane.addTo('start', tabbedPane);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {
            width: '720px',
            height: '260px'
        });

        for (let i = 1; i <= 12; i++) {
            addSmokeTab(tabbedPane, null, {
                title: 'Workspace Tab ' + i,
                select: i === 1
            });
        }

        let tabContainer = getSmokeTabContainer(tabbedPane);
        let tabsListSelector = '#' + tabContainer.getId() + ' [data-ym-role="tabs-list"]';
        let tabListTriggerSelector = '#' + tabbedPane.getId() + ' [data-ym-role="tabs-overflow-trigger"]';

        function isElementVisible(element) {
            if (!(element instanceof Element)) {
                return false;
            }
            let style = window.getComputedStyle(element);
            return style.display !== 'none' && style.visibility !== 'hidden';
        }

        function getActiveTabElement(tabsList) {
            let activeContextId = getActiveSmokeContextId(tabbedPane);
            return Array.from(tabsList.querySelectorAll('[data-ym-role="tab-root"]')).find(function (element) {
                return element.getAttribute('data-ym-context-id') === activeContextId;
            }) || null;
        }

        function isTabFullyVisible(tabsList, tabElement) {
            if (!(tabsList instanceof Element) || !(tabElement instanceof Element)) {
                return false;
            }
            let listRect = tabsList.getBoundingClientRect();
            let tabRect = tabElement.getBoundingClientRect();
            return tabRect.left >= listRect.left - 1 && tabRect.right <= listRect.right + 1;
        }

        await waitFor(function () {
            let tabsList = document.querySelector(tabsListSelector);
            let trigger = document.querySelector(tabListTriggerSelector);
            return tabsList instanceof Element &&
                tabsList.scrollWidth > tabsList.clientWidth + 1 &&
                isElementVisible(trigger) &&
                getActiveSmokeContextId(tabbedPane) != null;
        }, {
            timeoutMs: 4000,
            label: 'split pane tab overflow ready'
        });

        await sleep(80);

        let tabsList = document.querySelector(tabsListSelector);
        let activeTab = getActiveTabElement(tabsList);
        let initialClientWidth = tabsList.clientWidth;
        let initialScrollWidth = tabsList.scrollWidth;
        let initialScrollLeft = tabsList.scrollLeft;
        let activeVisibleInitially = isTabFullyVisible(tabsList, activeTab);
        let maxScrollLeft = Math.max(0, tabsList.scrollWidth - tabsList.clientWidth);

        let manualWheelEvent = new WheelEvent('wheel', {
            bubbles: true,
            cancelable: true,
            deltaX: 0,
            deltaY: maxScrollLeft
        });
        tabsList.dispatchEvent(manualWheelEvent);
        await sleep(120);

        let manualScrollLeft = tabsList.scrollLeft;
        let activeVisibleAfterManualScroll = isTabFullyVisible(tabsList, getActiveTabElement(tabsList));
        let leftFadeAfterManualScroll = tabsList
            .closest('[data-ym-role="tabs-container"]')
            .getAttribute('data-ym-scroll-left');

        splitPane.requestSetPrimarySizePx(300);
        await sleep(80);
        tabContainer.transform(tabContainer);

        await waitFor(function () {
            let currentTabsList = document.querySelector(tabsListSelector);
            return currentTabsList instanceof Element &&
                isTabFullyVisible(currentTabsList, getActiveTabElement(currentTabsList));
        }, {
            timeoutMs: 4000,
            label: 'active tab visible after split resize'
        });

        tabsList = document.querySelector(tabsListSelector);
        let resizedClientWidth = tabsList.clientWidth;
        let resizedScrollWidth = tabsList.scrollWidth;
        let resizedScrollLeft = tabsList.scrollLeft;
        let activeVisibleAfterResize = isTabFullyVisible(tabsList, getActiveTabElement(tabsList));
        let rightFadeAfterResize = tabsList
            .closest('[data-ym-role="tabs-container"]')
            .getAttribute('data-ym-scroll-right');

        let report = {
            activeContextId: getActiveSmokeContextId(tabbedPane),
            tabCount: getSmokeTabDescriptors(tabbedPane).length,
            initialClientWidth: initialClientWidth,
            initialScrollWidth: initialScrollWidth,
            initialScrollLeft: initialScrollLeft,
            activeVisibleInitially: activeVisibleInitially,
            maxScrollLeft: maxScrollLeft,
            manualWheelDefaultPrevented: manualWheelEvent.defaultPrevented,
            manualScrollLeft: manualScrollLeft,
            activeVisibleAfterManualScroll: activeVisibleAfterManualScroll,
            leftFadeAfterManualScroll: leftFadeAfterManualScroll,
            splitPrimarySize: splitPane.getPrimarySizePx(),
            resizedClientWidth: resizedClientWidth,
            resizedScrollWidth: resizedScrollWidth,
            resizedScrollLeft: resizedScrollLeft,
            activeVisibleAfterResize: activeVisibleAfterResize,
            rightFadeAfterResize: rightFadeAfterResize,
            ok: false
        };

        report.ok =
            report.activeContextId != null &&
            report.tabCount === 12 &&
            report.initialScrollWidth > report.initialClientWidth &&
            report.activeVisibleInitially === true &&
            report.maxScrollLeft > 0 &&
            report.manualWheelDefaultPrevented === true &&
            report.manualScrollLeft > 0 &&
            report.activeVisibleAfterManualScroll === false &&
            report.leftFadeAfterManualScroll === 'true' &&
            report.splitPrimarySize === 300 &&
            report.resizedClientWidth < report.initialClientWidth &&
            report.resizedScrollWidth > report.resizedClientWidth &&
            report.resizedScrollLeft <= 1 &&
            report.activeVisibleAfterResize === true &&
            report.rightFadeAfterResize === 'true';

        clearTabbedPane(tabbedPane);
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t6SplitPaneStartsResizeFromVisiblePane() {
        let yoomount = await getYoomount();
        let rootId = 't6-split-pane-visible-resize-start-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        let splitPane = new yoomount.components.SplitPane({
            primarySizePx: 760,
            minStartSizePx: 120,
            minEndSizePx: 120
        });
        let componentFactory = new yoomount.bootstrap.ComponentFactory();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let palettes = componentFactory.create('Palettes');

        splitPane.addTo('start', workspaceTabs);
        splitPane.addTo('end', previewTabs);
        frame.addTo('center', splitPane);
        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDndFrame(frame, {
            width: '900px',
            height: '300px'
        });
        palettes.setSizeMode('max');
        palettes.setPanelWidthPx(520);

        let splitRoot = splitPane.getHtml().get();
        let startPane = splitRoot.querySelector('[data-ym-role="split-pane-pane"][data-ym-pane-id="start"]');
        let divider = splitRoot.querySelector('[data-ym-role="split-pane-divider"]');
        let endPane = splitRoot.querySelector('[data-ym-role="split-pane-pane"][data-ym-pane-id="end"]');

        await waitFor(function () {
            let splitRect = getRectSnapshot(splitRoot);
            let startRect = getRectSnapshot(startPane);
            let dividerRect = getRectSnapshot(divider);
            let endRect = getRectSnapshot(endPane);
            return splitRect != null &&
                startRect != null &&
                dividerRect != null &&
                endRect != null &&
                splitRect.width > 250 &&
                startRect.width > 160 &&
                endRect.width >= 118 &&
                splitPane.getPrimarySizePx() > startRect.width + 100;
        }, {
            timeoutMs: 4000,
            label: 'split pane visible resize start fixture'
        });

        await sleep(200);

        let splitRectBefore = getRectSnapshot(splitRoot);
        let startRectBefore = getRectSnapshot(startPane);
        let endRectBefore = getRectSnapshot(endPane);
        let dividerRectBefore = getRectSnapshot(divider);
        let modelSizeBefore = splitPane.getPrimarySizePx();
        let dragDelta = -28;

        dispatchMouseAt(divider, 'mousedown', {
            clientX: dividerRectBefore.centerX,
            clientY: dividerRectBefore.centerY
        });
        dispatchMouseAt(document, 'mousemove', {
            clientX: dividerRectBefore.centerX + dragDelta,
            clientY: dividerRectBefore.centerY
        });

        await sleep(80);

        let startRectAfterMove = getRectSnapshot(startPane);
        let endRectAfterMove = getRectSnapshot(endPane);
        let modelSizeAfterMove = splitPane.getPrimarySizePx();

        dispatchMouseAt(document, 'mouseup', {
            clientX: dividerRectBefore.centerX + dragDelta,
            clientY: dividerRectBefore.centerY
        });

        await sleep(40);

        let startDelta = startRectAfterMove.width - startRectBefore.width;
        let expectedSizeAfterMove = Math.round(startRectBefore.width + dragDelta);
        let modelTracksVisibleStart = Math.abs(modelSizeAfterMove - expectedSizeAfterMove) <= 2;
        let visibleMovedImmediately = startDelta <= dragDelta + 4;

        let report = {
            splitRootWidthBefore: Math.round(splitRectBefore.width),
            modelSizeBefore: modelSizeBefore,
            startWidthBefore: Math.round(startRectBefore.width),
            endWidthBefore: Math.round(endRectBefore.width),
            dragDelta: dragDelta,
            modelSizeAfterMove: modelSizeAfterMove,
            startWidthAfterMove: Math.round(startRectAfterMove.width),
            endWidthAfterMove: Math.round(endRectAfterMove.width),
            startDelta: Math.round(startDelta),
            expectedSizeAfterMove: expectedSizeAfterMove,
            modelWasClampedByLayout: modelSizeBefore > startRectBefore.width + 100,
            visibleMovedImmediately: visibleMovedImmediately,
            modelTracksVisibleStart: modelTracksVisibleStart,
            ok: false
        };

        report.ok =
            report.modelWasClampedByLayout === true &&
            report.visibleMovedImmediately === true &&
            report.modelTracksVisibleStart === true &&
            report.modelSizeAfterMove < report.modelSizeBefore &&
            report.startWidthAfterMove < report.startWidthBefore &&
            report.endWidthAfterMove > report.endWidthBefore;

        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t6SplitPaneDynamicTopology() {
        let yoomount = await getYoomount();
        let rootId = 't6-split-pane-dynamic-topology-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        let splitPane = new yoomount.components.SplitPane();
        let startTabs = new yoomount.components.TabbedPane();
        let endTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        addSmokeTab(startTabs, null, {title: 'Start'});
        addSmokeTab(endTabs, null, {title: 'End'});
        addSmokeTab(previewTabs, null, {title: 'Preview'});
        splitPane.addTo('start', startTabs);
        splitPane.addTo('end', endTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {
            width: '720px',
            height: '260px'
        });

        let splitRoot = splitPane.getHtml().get();

        function getPane(paneId) {
            return splitRoot.querySelector('[data-ym-role="split-pane-pane"][data-ym-pane-id="' + paneId + '"]');
        }

        function getPaneIds() {
            return Array.from(splitRoot.querySelectorAll('[data-ym-role="split-pane-pane"]'))
                .map(function (pane) {
                    return pane.getAttribute('data-ym-pane-id');
                });
        }

        function getDividerIndexes() {
            return Array.from(splitRoot.querySelectorAll('[data-ym-role="split-pane-divider"]'))
                .map(function (divider) {
                    return divider.getAttribute('data-ym-divider-index');
                });
        }

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' &&
                getPane('start') instanceof Element &&
                getPane('end') instanceof Element &&
                getPane('start').contains(startTabs.getHtml().get()) &&
                getPane('end').contains(endTabs.getHtml().get());
        }, {
            timeoutMs: 4000,
            label: 'split pane dynamic topology initial'
        });

        let initialPaneIds = getPaneIds();
        let initialDividerIndexes = getDividerIndexes();

        let inserted = splitPane.requestInsertPane('preview', 1, {
            sizePx: 240,
            minSizePx: 120,
            maxSizePx: 640
        });
        splitPane.addTo('preview', previewTabs);

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,preview,end' &&
                getPane('preview') instanceof Element &&
                getPane('preview').contains(previewTabs.getHtml().get());
        }, {
            timeoutMs: 4000,
            label: 'split pane dynamic topology insert'
        });

        let previewPane = getPane('preview');
        let afterInsertPaneIds = getPaneIds();
        let afterInsertDividerIndexes = getDividerIndexes();
        let previewSize = previewPane.style.getPropertyValue('--studio-split-pane-pane-size');
        let previewMinSize = previewPane.style.getPropertyValue('--studio-split-pane-pane-min-size');
        let previewMaxSize = previewPane.style.getPropertyValue('--studio-split-pane-pane-max-size');
        let startChildAfterInsert = getPane('start').contains(startTabs.getHtml().get());
        let endChildAfterInsert = getPane('end').contains(endTabs.getHtml().get());
        let previewChildAttached = previewPane.contains(previewTabs.getHtml().get());

        let removedPreviewChild = splitPane.removeComponent(previewTabs) === previewTabs;
        let previewPaneAutoRemoved = !splitPane.hasPane('preview');
        let removed = previewPaneAutoRemoved || splitPane.requestRemovePane('preview');

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' && getPane('preview') == null;
        }, {
            timeoutMs: 4000,
            label: 'split pane dynamic topology remove'
        });

        let afterRemovePaneIds = getPaneIds();
        let afterRemoveDividerIndexes = getDividerIndexes();
        let startChildAfterRemove = getPane('start').contains(startTabs.getHtml().get());
        let endChildAfterRemove = getPane('end').contains(endTabs.getHtml().get());
        let config = splitPane.toConfig();

        let report = {
            initialPaneIds: initialPaneIds,
            initialDividerIndexes: initialDividerIndexes,
            inserted: inserted,
            afterInsertPaneIds: afterInsertPaneIds,
            afterInsertDividerIndexes: afterInsertDividerIndexes,
            previewSize: previewSize,
            previewMinSize: previewMinSize,
            previewMaxSize: previewMaxSize,
            startChildAfterInsert: startChildAfterInsert,
            endChildAfterInsert: endChildAfterInsert,
            previewChildAttached: previewChildAttached,
            removedPreviewChild: removedPreviewChild,
            previewPaneAutoRemoved: previewPaneAutoRemoved,
            removed: removed,
            afterRemovePaneIds: afterRemovePaneIds,
            afterRemoveDividerIndexes: afterRemoveDividerIndexes,
            startChildAfterRemove: startChildAfterRemove,
            endChildAfterRemove: endChildAfterRemove,
            configHasDefaultPaneState: config.state == null,
            configPaneIds: config.state && Array.isArray(config.state.panes)
                ? config.state.panes.map(function (pane) {
                    return pane.id;
                })
                : null,
            ok: false
        };

        report.ok =
            report.initialPaneIds.join(',') === 'start,end' &&
            report.initialDividerIndexes.join(',') === '0' &&
            report.inserted === true &&
            report.afterInsertPaneIds.join(',') === 'start,preview,end' &&
            report.afterInsertDividerIndexes.join(',') === '0,1' &&
            report.previewSize === '240px' &&
            report.previewMinSize === '120px' &&
            report.previewMaxSize === '640px' &&
            report.startChildAfterInsert === true &&
            report.endChildAfterInsert === true &&
            report.previewChildAttached === true &&
            report.removedPreviewChild === true &&
            report.removed === true &&
            report.afterRemovePaneIds.join(',') === 'start,end' &&
            report.afterRemoveDividerIndexes.join(',') === '0' &&
            report.startChildAfterRemove === true &&
            report.endChildAfterRemove === true &&
            report.configHasDefaultPaneState === true &&
            report.configPaneIds == null;

        clearTabbedPane(startTabs);
        clearTabbedPane(endTabs);
        clearTabbedPane(previewTabs);
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t6SplitPaneTabGroupSizing() {
        let yoomount = await getYoomount();

        function getPaneElement(splitPane, paneId) {
            let root = splitPane != null && typeof splitPane.getHtml === 'function'
                ? splitPane.getHtml().get()
                : null;
            return root instanceof Element
                ? root.querySelector('[data-ym-role="split-pane-pane"][data-ym-pane-id="' + paneId + '"]')
                : null;
        }

        function getDividerSize(splitPane) {
            let root = splitPane != null && typeof splitPane.getHtml === 'function'
                ? splitPane.getHtml().get()
                : null;
            let divider = root instanceof Element
                ? root.querySelector('[data-ym-role="split-pane-divider"]')
                : null;
            let rect = getRectSnapshot(divider);
            if (rect == null) {
                return 0;
            }
            return splitPane.getOrientation() === 'vertical' ? rect.height : rect.width;
        }

        function getPrimarySize(splitPane, paneId) {
            let rect = getRectSnapshot(getPaneElement(splitPane, paneId));
            if (rect == null) {
                return null;
            }
            return splitPane.getOrientation() === 'vertical' ? rect.height : rect.width;
        }

        function closeEnough(a, b, tolerance = 3) {
            return Number.isFinite(a) &&
                Number.isFinite(b) &&
                Math.abs(a - b) <= tolerance;
        }

        function createTabs(alphaContextId, bravoContextId) {
            let tabs = new yoomount.components.TabbedPane();
            addSmokeTab(tabs, null, {
                contextId: alphaContextId,
                title: alphaContextId,
                select: true
            });
            addSmokeTab(tabs, null, {
                contextId: bravoContextId,
                title: bravoContextId,
                select: false
            });
            return tabs;
        }

        async function createFixture(rootId, alphaContextId, bravoContextId) {
            let host = await createStandaloneFrameRoot(yoomount, rootId);
            let root = host.root;
            let frame = host.frame;
            let splitPane = new yoomount.components.SplitPane({
                orientation: 'horizontal',
                panes: [{
                    id: 'workspace',
                    sizePx: 520,
                    minSizePx: 120
                }, {
                    id: 'preview',
                    sizePx: 260,
                    minSizePx: 120
                }]
            });
            let workspaceTabs = createTabs(alphaContextId, bravoContextId);
            let previewTabs = createTabs('preview-alpha', 'preview-bravo');

            splitPane.addTo('workspace', workspaceTabs);
            splitPane.addTo('preview', previewTabs);
            frame.addTo('center', splitPane);
            frame.setVisible(true);
            styleDndFrame(frame, {
                width: '920px',
                height: '340px'
            });

            await waitFor(function () {
                return getPaneElement(splitPane, 'workspace') instanceof Element &&
                    getPaneElement(splitPane, 'preview') instanceof Element &&
                    Number.isFinite(getPrimarySize(splitPane, 'workspace')) &&
                    getPrimarySize(splitPane, 'workspace') > 100;
            }, {
                timeoutMs: 4000,
                label: rootId + ' split pane sizing fixture'
            });

            return {
                root,
                frame,
                splitPane,
                workspaceTabs,
                previewTabs
            };
        }

        let horizontal = await createFixture(
            't6-split-pane-tab-group-sizing-horizontal-root',
            'horizontal-alpha',
            'horizontal-bravo'
        );
        let horizontalBeforeWorkspaceSize = getPrimarySize(horizontal.splitPane, 'workspace');
        let horizontalMoved = horizontal.splitPane.moveTabbedPaneContextToNewGroup(
            horizontal.workspaceTabs,
            'horizontal-alpha',
            {
                paneId: 'workspace-right',
                position: 'after',
                select: true
            }
        );
        let horizontalGroup = horizontalMoved != null ? horizontalMoved.group : null;

        await waitFor(function () {
            return horizontalGroup instanceof yoomount.components.TabbedPane &&
                horizontalGroup.hasContext('horizontal-alpha') &&
                horizontal.workspaceTabs.hasContext('horizontal-bravo') &&
                Number.isFinite(getPrimarySize(horizontal.splitPane, 'workspace')) &&
                Number.isFinite(getPrimarySize(horizontal.splitPane, 'workspace-right'));
        }, {
            timeoutMs: 4000,
            label: 'horizontal tab group split sizing'
        });

        let horizontalDividerSize = getDividerSize(horizontal.splitPane);
        let horizontalExpectedHalf = Math.floor((horizontalBeforeWorkspaceSize - horizontalDividerSize) / 2);
        let horizontalSourceModelSize = horizontal.splitPane.getPaneSizePx('workspace');
        let horizontalTargetModelSize = horizontal.splitPane.getPaneSizePx('workspace-right');
        let horizontalSourceDomSize = getPrimarySize(horizontal.splitPane, 'workspace');
        let horizontalTargetDomSize = getPrimarySize(horizontal.splitPane, 'workspace-right');

        let vertical = await createFixture(
            't6-split-pane-tab-group-sizing-vertical-root',
            'vertical-alpha',
            'vertical-bravo'
        );
        let verticalBeforeWorkspaceRect = getRectSnapshot(getPaneElement(vertical.splitPane, 'workspace'));
        let verticalMoved = vertical.splitPane.moveTabbedPaneContextToNewGroup(
            vertical.workspaceTabs,
            'vertical-alpha',
            {
                paneId: 'workspace-bottom',
                orientation: 'vertical',
                position: 'after',
                select: true
            }
        );
        let verticalGroup = verticalMoved != null ? verticalMoved.group : null;
        let nestedSplitPane = verticalGroup != null && typeof verticalGroup.getParent === 'function'
            ? verticalGroup.getParent()
            : null;

        await waitFor(function () {
            return nestedSplitPane instanceof yoomount.components.SplitPane &&
                nestedSplitPane.getOrientation() === 'vertical' &&
                vertical.workspaceTabs.getParent() === nestedSplitPane &&
                verticalGroup instanceof yoomount.components.TabbedPane &&
                verticalGroup.hasContext('vertical-alpha') &&
                vertical.workspaceTabs.hasContext('vertical-bravo') &&
                Number.isFinite(getPrimarySize(nestedSplitPane, 'workspace')) &&
                Number.isFinite(getPrimarySize(nestedSplitPane, 'workspace-bottom'));
        }, {
            timeoutMs: 4000,
            label: 'vertical nested tab group split sizing'
        });

        let verticalDividerSize = getDividerSize(nestedSplitPane);
        let verticalExpectedHalf = verticalBeforeWorkspaceRect != null
            ? Math.floor((verticalBeforeWorkspaceRect.height - verticalDividerSize) / 2)
            : null;
        let verticalSourceModelSize = nestedSplitPane.getPaneSizePx('workspace');
        let verticalTargetModelSize = nestedSplitPane.getPaneSizePx('workspace-bottom');
        let verticalSourceDomSize = getPrimarySize(nestedSplitPane, 'workspace');
        let verticalTargetDomSize = getPrimarySize(nestedSplitPane, 'workspace-bottom');
        let verticalOuterWorkspaceRect = getRectSnapshot(getPaneElement(vertical.splitPane, 'workspace'));

        let report = {
            horizontalMoved: horizontalMoved != null,
            horizontalSourceModelSize: horizontalSourceModelSize,
            horizontalTargetModelSize: horizontalTargetModelSize,
            horizontalSourceDomSize: horizontalSourceDomSize,
            horizontalTargetDomSize: horizontalTargetDomSize,
            horizontalExpectedHalf: horizontalExpectedHalf,
            horizontalModelEven: closeEnough(horizontalSourceModelSize, horizontalTargetModelSize, 0),
            horizontalModelMatchesExpected: closeEnough(horizontalSourceModelSize, horizontalExpectedHalf, 1) &&
                closeEnough(horizontalTargetModelSize, horizontalExpectedHalf, 1),
            horizontalDomEven: closeEnough(horizontalSourceDomSize, horizontalTargetDomSize, 3),
            horizontalDomMatchesModel: closeEnough(horizontalSourceDomSize, horizontalSourceModelSize, 3) &&
                closeEnough(horizontalTargetDomSize, horizontalTargetModelSize, 3),
            horizontalSourceStillHasSibling: horizontal.workspaceTabs.hasContext('horizontal-bravo'),
            horizontalTargetHasMoved: horizontalGroup.hasContext('horizontal-alpha'),

            verticalMoved: verticalMoved != null,
            verticalNestedSplit: nestedSplitPane instanceof yoomount.components.SplitPane,
            verticalNestedOrientation: nestedSplitPane instanceof yoomount.components.SplitPane
                ? nestedSplitPane.getOrientation()
                : null,
            verticalSourceModelSize: verticalSourceModelSize,
            verticalTargetModelSize: verticalTargetModelSize,
            verticalSourceDomSize: verticalSourceDomSize,
            verticalTargetDomSize: verticalTargetDomSize,
            verticalExpectedHalf: verticalExpectedHalf,
            verticalModelEven: closeEnough(verticalSourceModelSize, verticalTargetModelSize, 0),
            verticalModelMatchesExpected: closeEnough(verticalSourceModelSize, verticalExpectedHalf, 1) &&
                closeEnough(verticalTargetModelSize, verticalExpectedHalf, 1),
            verticalDomEven: closeEnough(verticalSourceDomSize, verticalTargetDomSize, 3),
            verticalDomMatchesModel: closeEnough(verticalSourceDomSize, verticalSourceModelSize, 3) &&
                closeEnough(verticalTargetDomSize, verticalTargetModelSize, 3),
            verticalOuterWorkspaceWidthStable: verticalBeforeWorkspaceRect != null &&
                verticalOuterWorkspaceRect != null &&
                closeEnough(verticalOuterWorkspaceRect.width, verticalBeforeWorkspaceRect.width, 3),
            verticalSourceStillHasSibling: vertical.workspaceTabs.hasContext('vertical-bravo'),
            verticalTargetHasMoved: verticalGroup.hasContext('vertical-alpha'),
            ok: false
        };

        report.ok =
            report.horizontalMoved === true &&
            report.horizontalModelEven === true &&
            report.horizontalModelMatchesExpected === true &&
            report.horizontalDomEven === true &&
            report.horizontalDomMatchesModel === true &&
            report.horizontalSourceStillHasSibling === true &&
            report.horizontalTargetHasMoved === true &&
            report.verticalMoved === true &&
            report.verticalNestedSplit === true &&
            report.verticalNestedOrientation === 'vertical' &&
            report.verticalModelEven === true &&
            report.verticalModelMatchesExpected === true &&
            report.verticalDomEven === true &&
            report.verticalDomMatchesModel === true &&
            report.verticalOuterWorkspaceWidthStable === true &&
            report.verticalSourceStillHasSibling === true &&
            report.verticalTargetHasMoved === true;

        clearTabbedPane(horizontal.workspaceTabs);
        clearTabbedPane(horizontal.previewTabs);
        clearTabbedPane(vertical.workspaceTabs);
        clearTabbedPane(vertical.previewTabs);
        horizontal.frame.setVisible(false);
        horizontal.root.remove();
        vertical.frame.setVisible(false);
        vertical.root.remove();
        return report;
    }

    async function t6SplitPaneNestedMixedResizeStability() {
        let yoomount = await getYoomount();
        let rootId = 't6-split-pane-nested-mixed-resize-stability-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        let splitPane = new yoomount.components.SplitPane({
            orientation: 'horizontal',
            panes: [{
                id: 'workspace',
                sizePx: 720,
                minSizePx: 120
            }, {
                id: 'preview',
                sizePx: 260,
                minSizePx: 120
            }]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        function getSplitRoot(targetSplitPane) {
            let html = targetSplitPane != null && typeof targetSplitPane.getHtml === 'function'
                ? targetSplitPane.getHtml()
                : null;
            let element = html != null && typeof html.get === 'function' ? html.get() : html;
            return element instanceof Element ? element : null;
        }

        function getDirectPane(targetSplitPane, paneId) {
            let splitRoot = getSplitRoot(targetSplitPane);
            if (!(splitRoot instanceof Element)) {
                return null;
            }
            return Array.from(splitRoot.children).find(function (element) {
                return element instanceof Element &&
                    element.getAttribute('data-ym-role') === 'split-pane-pane' &&
                    element.getAttribute('data-ym-pane-id') === paneId;
            }) || null;
        }

        function getDirectDivider(targetSplitPane, dividerIndex) {
            let splitRoot = getSplitRoot(targetSplitPane);
            if (!(splitRoot instanceof Element)) {
                return null;
            }
            return Array.from(splitRoot.children).find(function (element) {
                return element instanceof Element &&
                    element.getAttribute('data-ym-role') === 'split-pane-divider' &&
                    element.getAttribute('data-ym-divider-index') === String(dividerIndex);
            }) || null;
        }

        function getDirectPanePointerEvents(targetSplitPane, paneId) {
            let pane = getDirectPane(targetSplitPane, paneId);
            return pane instanceof Element ? getComputedStyle(pane).pointerEvents : null;
        }

        function getPrimarySize(targetSplitPane, paneId) {
            let rect = getRectSnapshot(getDirectPane(targetSplitPane, paneId));
            if (rect == null) {
                return null;
            }
            return targetSplitPane.getOrientation() === 'vertical' ? rect.height : rect.width;
        }

        function closeEnough(a, b, tolerance = 4) {
            return Number.isFinite(a) &&
                Number.isFinite(b) &&
                Math.abs(a - b) <= tolerance;
        }

        let htmlSurface = new yoomount.components.HtmlSurface({
            state: {
                documentHtml: '<!doctype html><html><head><meta charset="utf-8"><style>' +
                    'html,body{margin:0;padding:0;background:#f5f7f8;color:#202428;font:14px system-ui,sans-serif;}' +
                    'main{height:180px;box-sizing:border-box;padding:12px;}' +
                    'h1,p{margin:0;}' +
                    '.hero{height:156px;box-sizing:border-box;border:1px solid #cfd8dc;border-radius:8px;background:#e7f2f0;padding:12px;display:grid;align-content:center;gap:8px;}' +
                    '</style></head><body><main>' +
                    '<section class="hero" data-ym-node-id="hero"><h1>Studio preview</h1><p>Scroll transition fixture.</p></section>' +
                    '</main></body></html>'
            }
        });

        function getHtmlSurfaceFrame() {
            let rootElement = htmlSurface != null && typeof htmlSurface.getHtml === 'function'
                ? htmlSurface.getHtml().get()
                : null;
            return rootElement instanceof Element
                ? rootElement.querySelector('[data-ym-role="html-surface-frame"]')
                : null;
        }

        function getHtmlSurfaceScrollState() {
            let frameElement = getHtmlSurfaceFrame();
            let frameDocument = frameElement instanceof HTMLIFrameElement
                ? frameElement.contentDocument
                : null;
            if (frameDocument == null) {
                return null;
            }
            let scrollingElement = frameDocument.scrollingElement || frameDocument.documentElement || frameDocument.body;
            if (scrollingElement == null) {
                return null;
            }
            let frameClientHeight = frameElement.clientHeight;
            let scrollHeight = scrollingElement.scrollHeight;
            if (!Number.isFinite(frameClientHeight) || !Number.isFinite(scrollHeight)) {
                return null;
            }
            return {
                frameClientHeight: Math.round(frameClientHeight),
                scrollHeight: Math.round(scrollHeight),
                hasVerticalScroll: scrollHeight > frameClientHeight + 1
            };
        }

        function getHtmlSurfaceFramePointerEvents() {
            let frameElement = getHtmlSurfaceFrame();
            return frameElement instanceof Element
                ? getComputedStyle(frameElement).pointerEvents
                : null;
        }

        function waitAnimationFrame() {
            return sleep(16);
        }

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-charlie',
            title: 'Charlie',
            select: true,
            content: htmlSurface
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview',
            select: true
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {
            width: '1080px',
            height: '560px'
        });

        let movedDown = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-alpha', {
            paneId: 'workspace-bottom',
            orientation: 'vertical',
            position: 'after',
            select: true
        });
        let bottomGroup = movedDown != null ? movedDown.group : null;
        let verticalSplitPane = bottomGroup != null && typeof bottomGroup.getParent === 'function'
            ? bottomGroup.getParent()
            : null;
        let movedRight = verticalSplitPane != null && typeof verticalSplitPane.moveTabbedPaneContextToNewGroup === 'function'
            ? verticalSplitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-bravo', {
                paneId: 'workspace-right',
                orientation: 'horizontal',
                position: 'after',
                select: true
            })
            : null;
        let rightGroup = movedRight != null ? movedRight.group : null;
        let horizontalSplitPane = rightGroup != null && typeof rightGroup.getParent === 'function'
            ? rightGroup.getParent()
            : null;

        await waitFor(function () {
            return verticalSplitPane instanceof yoomount.components.SplitPane &&
                verticalSplitPane.getOrientation() === 'vertical' &&
                horizontalSplitPane instanceof yoomount.components.SplitPane &&
                horizontalSplitPane.getOrientation() === 'horizontal' &&
                workspaceTabs.getParent() === horizontalSplitPane &&
                rightGroup instanceof yoomount.components.TabbedPane &&
                rightGroup.getParent() === horizontalSplitPane &&
                bottomGroup instanceof yoomount.components.TabbedPane &&
                bottomGroup.getParent() === verticalSplitPane &&
                getDirectDivider(verticalSplitPane, 0) instanceof Element &&
                Number.isFinite(getPrimarySize(verticalSplitPane, 'workspace')) &&
                Number.isFinite(getPrimarySize(verticalSplitPane, 'workspace-bottom')) &&
                Number.isFinite(getPrimarySize(horizontalSplitPane, 'workspace')) &&
                Number.isFinite(getPrimarySize(horizontalSplitPane, 'workspace-right'));
        }, {
            timeoutMs: 4000,
            label: 'nested mixed split resize stability fixture'
        });

        verticalSplitPane.setPaneSizePx('workspace', 190);
        verticalSplitPane.setPaneSizePx('workspace-bottom', 140);
        await waitFor(function () {
            let topSize = getPrimarySize(verticalSplitPane, 'workspace');
            let bottomSize = getPrimarySize(verticalSplitPane, 'workspace-bottom');
            return closeEnough(topSize, 190, 3) &&
                Number.isFinite(bottomSize) &&
                bottomSize > 220;
        }, {
            timeoutMs: 4000,
            label: 'nested mixed split fill available fixture'
        });

        let htmlSurfaceScrollBefore = await waitFor(function () {
            let state = getHtmlSurfaceScrollState();
            return state != null && state.hasVerticalScroll === true ? state : null;
        }, {
            timeoutMs: 4000,
            label: 'nested mixed split iframe scroll fixture'
        });

        let debugWindow = typeof window !== 'undefined' ? window : null;
        let hadPreviousDebugFlag = debugWindow != null &&
            Object.prototype.hasOwnProperty.call(debugWindow, '__YM_SPLIT_PANE_RESIZE_DEBUG__');
        let previousDebugFlag = debugWindow != null ? debugWindow.__YM_SPLIT_PANE_RESIZE_DEBUG__ : undefined;
        let hadPreviousTrace = debugWindow != null &&
            Object.prototype.hasOwnProperty.call(debugWindow, '__YM_SPLIT_PANE_RESIZE_TRACE__');
        let previousTrace = debugWindow != null ? debugWindow.__YM_SPLIT_PANE_RESIZE_TRACE__ : undefined;
        if (debugWindow != null) {
            debugWindow.__YM_SPLIT_PANE_RESIZE_DEBUG__ = true;
            debugWindow.__YM_SPLIT_PANE_RESIZE_TRACE__ = [];
        }

        await sleep(120);

        let verticalDivider = getDirectDivider(verticalSplitPane, 0);
        let horizontalDivider = getDirectDivider(horizontalSplitPane, 0);
        let verticalDividerRect = getRectSnapshot(verticalDivider);
        let horizontalDividerRectBefore = getRectSnapshot(horizontalDivider);
        let verticalRootRectBefore = getRectSnapshot(getSplitRoot(verticalSplitPane));
        let horizontalRootRectBefore = getRectSnapshot(getSplitRoot(horizontalSplitPane));
        let outerWorkspaceRectBefore = getRectSnapshot(getDirectPane(splitPane, 'workspace'));
        let outerPreviewRectBefore = getRectSnapshot(getDirectPane(splitPane, 'preview'));
        let topHeightBefore = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightBefore = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthBefore = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthBefore = getPrimarySize(horizontalSplitPane, 'workspace-right');
        let horizontalDividerXBefore = horizontalDividerRectBefore != null
            ? horizontalDividerRectBefore.centerX
            : null;
        let dragDelta = 64;
        let midDragDelta = 32;

        dispatchMouseAt(verticalDivider, 'mousedown', {
            clientX: verticalDividerRect.centerX,
            clientY: verticalDividerRect.centerY
        });

        let iframePointerEventsAfterMouseDown = getHtmlSurfaceFramePointerEvents();
        let panePointerEventsAfterMouseDown = getDirectPanePointerEvents(verticalSplitPane, 'workspace');

        await sleep(60);

        let topHeightAfterMouseDown = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterMouseDown = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let horizontalDividerRectAfterMouseDown = getRectSnapshot(horizontalDivider);
        let horizontalDividerXAfterMouseDown = horizontalDividerRectAfterMouseDown != null
            ? horizontalDividerRectAfterMouseDown.centerX
            : null;

        dispatchMouseAt(document, 'mousemove', {
            clientX: verticalDividerRect.centerX,
            clientY: verticalDividerRect.centerY + midDragDelta
        });

        let topHeightAfterMidMoveImmediate = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterMidMoveImmediate = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let htmlSurfaceScrollAfterMidMoveImmediate = getHtmlSurfaceScrollState();

        await waitAnimationFrame();

        let topHeightAfterMidMoveFrame = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterMidMoveFrame = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let htmlSurfaceScrollAfterMidMoveFrame = getHtmlSurfaceScrollState();

        await sleep(60);

        let leftWidthAfterMidMove = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterMidMove = getPrimarySize(horizontalSplitPane, 'workspace-right');
        let horizontalDividerRectAfterMidMove = getRectSnapshot(horizontalDivider);
        let horizontalDividerXAfterMidMove = horizontalDividerRectAfterMidMove != null
            ? horizontalDividerRectAfterMidMove.centerX
            : null;
        let htmlSurfaceScrollAfterMidMove = getHtmlSurfaceScrollState();

        dispatchMouseAt(document, 'mousemove', {
            clientX: verticalDividerRect.centerX,
            clientY: verticalDividerRect.centerY + dragDelta
        });

        let topHeightAfterMoveImmediate = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterMoveImmediate = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let htmlSurfaceScrollAfterMoveImmediate = getHtmlSurfaceScrollState();

        await waitAnimationFrame();

        let topHeightAfterMoveFrame = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterMoveFrame = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let htmlSurfaceScrollAfterMoveFrame = getHtmlSurfaceScrollState();

        await sleep(100);

        let verticalRootRectAfterMove = getRectSnapshot(getSplitRoot(verticalSplitPane));
        let horizontalRootRectAfterMove = getRectSnapshot(getSplitRoot(horizontalSplitPane));
        let outerWorkspaceRectAfterMove = getRectSnapshot(getDirectPane(splitPane, 'workspace'));
        let outerPreviewRectAfterMove = getRectSnapshot(getDirectPane(splitPane, 'preview'));
        let topHeightAfterMove = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterMove = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthAfterMove = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterMove = getPrimarySize(horizontalSplitPane, 'workspace-right');
        let htmlSurfaceScrollAfterMove = getHtmlSurfaceScrollState();

        dispatchMouseAt(document, 'mouseup', {
            clientX: verticalDividerRect.centerX,
            clientY: verticalDividerRect.centerY + dragDelta
        });

        await sleep(80);

        let topHeightAfterRelease = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterRelease = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthAfterRelease = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterRelease = getPrimarySize(horizontalSplitPane, 'workspace-right');

        let verticalDividerRectAfterRelease = getRectSnapshot(verticalDivider);
        dispatchMouseAt(verticalDivider, 'mousedown', {
            clientX: verticalDividerRectAfterRelease.centerX,
            clientY: verticalDividerRectAfterRelease.centerY
        });

        await sleep(60);

        let topHeightAfterRegrab = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterRegrab = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthAfterRegrab = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterRegrab = getPrimarySize(horizontalSplitPane, 'workspace-right');

        dispatchMouseAt(document, 'mouseup', {
            clientX: verticalDividerRectAfterRelease.centerX,
            clientY: verticalDividerRectAfterRelease.centerY
        });

        let shortDragDelta = 8;
        let verticalDividerRectBeforeShortDrag = getRectSnapshot(verticalDivider);
        dispatchMouseAt(verticalDivider, 'mousedown', {
            clientX: verticalDividerRectBeforeShortDrag.centerX,
            clientY: verticalDividerRectBeforeShortDrag.centerY
        });

        await sleep(40);

        let topHeightBeforeShortDrag = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightBeforeShortDrag = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthBeforeShortDrag = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthBeforeShortDrag = getPrimarySize(horizontalSplitPane, 'workspace-right');

        dispatchMouseAt(document, 'mousemove', {
            clientX: verticalDividerRectBeforeShortDrag.centerX,
            clientY: verticalDividerRectBeforeShortDrag.centerY + shortDragDelta
        });

        let topHeightAfterShortMoveImmediate = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterShortMoveImmediate = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthAfterShortMoveImmediate = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterShortMoveImmediate = getPrimarySize(horizontalSplitPane, 'workspace-right');

        await waitAnimationFrame();

        let topHeightAfterShortMoveFrame = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterShortMoveFrame = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthAfterShortMoveFrame = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterShortMoveFrame = getPrimarySize(horizontalSplitPane, 'workspace-right');

        dispatchMouseAt(document, 'mouseup', {
            clientX: verticalDividerRectBeforeShortDrag.centerX,
            clientY: verticalDividerRectBeforeShortDrag.centerY + shortDragDelta
        });

        await sleep(80);

        let topHeightAfterShortRelease = getPrimarySize(verticalSplitPane, 'workspace');
        let bottomHeightAfterShortRelease = getPrimarySize(verticalSplitPane, 'workspace-bottom');
        let leftWidthAfterShortRelease = getPrimarySize(horizontalSplitPane, 'workspace');
        let rightWidthAfterShortRelease = getPrimarySize(horizontalSplitPane, 'workspace-right');

        let resizeTrace = debugWindow != null && Array.isArray(debugWindow.__YM_SPLIT_PANE_RESIZE_TRACE__)
            ? debugWindow.__YM_SPLIT_PANE_RESIZE_TRACE__.slice()
            : [];
        let lastResizeTrace = resizeTrace.length > 0 ? resizeTrace[resizeTrace.length - 1] : null;
        let moveAfterResizeTrace = resizeTrace.filter(function (entry) {
            return entry != null && entry.phase === 'move-after';
        });
        let lastDragResizeTrace = null;
        for (let i = moveAfterResizeTrace.length - 1; i >= 0; i--) {
            let entry = moveAfterResizeTrace[i];
            if (entry != null && closeEnough(entry.delta, dragDelta, 2)) {
                lastDragResizeTrace = entry;
                break;
            }
        }

        let report = {
            movedDown: movedDown != null,
            movedRight: movedRight != null,
            verticalOrientation: verticalSplitPane instanceof yoomount.components.SplitPane
                ? verticalSplitPane.getOrientation()
                : null,
            horizontalOrientation: horizontalSplitPane instanceof yoomount.components.SplitPane
                ? horizontalSplitPane.getOrientation()
                : null,
            dragDelta: dragDelta,
            midDragDelta: midDragDelta,
            shortDragDelta: shortDragDelta,
            topHeightBefore: Math.round(topHeightBefore),
            topHeightAfterMouseDown: Math.round(topHeightAfterMouseDown),
            topHeightAfterMidMoveImmediate: Math.round(topHeightAfterMidMoveImmediate),
            topHeightAfterMidMoveFrame: Math.round(topHeightAfterMidMoveFrame),
            topHeightAfterMove: Math.round(topHeightAfterMove),
            topHeightAfterMoveImmediate: Math.round(topHeightAfterMoveImmediate),
            topHeightAfterMoveFrame: Math.round(topHeightAfterMoveFrame),
            topHeightAfterRelease: Math.round(topHeightAfterRelease),
            topHeightAfterRegrab: Math.round(topHeightAfterRegrab),
            topHeightBeforeShortDrag: Math.round(topHeightBeforeShortDrag),
            topHeightAfterShortMoveImmediate: Math.round(topHeightAfterShortMoveImmediate),
            topHeightAfterShortMoveFrame: Math.round(topHeightAfterShortMoveFrame),
            topHeightAfterShortRelease: Math.round(topHeightAfterShortRelease),
            bottomHeightBefore: Math.round(bottomHeightBefore),
            bottomHeightAfterMouseDown: Math.round(bottomHeightAfterMouseDown),
            bottomHeightAfterMidMoveImmediate: Math.round(bottomHeightAfterMidMoveImmediate),
            bottomHeightAfterMidMoveFrame: Math.round(bottomHeightAfterMidMoveFrame),
            bottomHeightAfterMove: Math.round(bottomHeightAfterMove),
            bottomHeightAfterMoveImmediate: Math.round(bottomHeightAfterMoveImmediate),
            bottomHeightAfterMoveFrame: Math.round(bottomHeightAfterMoveFrame),
            bottomHeightAfterRelease: Math.round(bottomHeightAfterRelease),
            bottomHeightAfterRegrab: Math.round(bottomHeightAfterRegrab),
            bottomHeightBeforeShortDrag: Math.round(bottomHeightBeforeShortDrag),
            bottomHeightAfterShortMoveImmediate: Math.round(bottomHeightAfterShortMoveImmediate),
            bottomHeightAfterShortMoveFrame: Math.round(bottomHeightAfterShortMoveFrame),
            bottomHeightAfterShortRelease: Math.round(bottomHeightAfterShortRelease),
            topHeightMidMoveImmediateDelta: Math.round(topHeightAfterMidMoveImmediate - topHeightBefore),
            topHeightMidMoveFrameDelta: Math.round(topHeightAfterMidMoveFrame - topHeightBefore),
            topHeightDelta: Math.round(topHeightAfterMove - topHeightBefore),
            topHeightImmediateDelta: Math.round(topHeightAfterMoveImmediate - topHeightBefore),
            topHeightFrameDelta: Math.round(topHeightAfterMoveFrame - topHeightBefore),
            bottomHeightMidMoveImmediateDelta: Math.round(bottomHeightAfterMidMoveImmediate - bottomHeightBefore),
            bottomHeightMidMoveFrameDelta: Math.round(bottomHeightAfterMidMoveFrame - bottomHeightBefore),
            bottomHeightDelta: Math.round(bottomHeightAfterMove - bottomHeightBefore),
            bottomHeightImmediateDelta: Math.round(bottomHeightAfterMoveImmediate - bottomHeightBefore),
            bottomHeightFrameDelta: Math.round(bottomHeightAfterMoveFrame - bottomHeightBefore),
            leftWidthBefore: Math.round(leftWidthBefore),
            leftWidthAfterMidMove: Math.round(leftWidthAfterMidMove),
            leftWidthAfterMove: Math.round(leftWidthAfterMove),
            leftWidthAfterRelease: Math.round(leftWidthAfterRelease),
            leftWidthAfterRegrab: Math.round(leftWidthAfterRegrab),
            rightWidthBefore: Math.round(rightWidthBefore),
            rightWidthAfterMidMove: Math.round(rightWidthAfterMidMove),
            rightWidthAfterMove: Math.round(rightWidthAfterMove),
            rightWidthAfterRelease: Math.round(rightWidthAfterRelease),
            rightWidthAfterRegrab: Math.round(rightWidthAfterRegrab),
            leftWidthBeforeShortDrag: Math.round(leftWidthBeforeShortDrag),
            leftWidthAfterShortMoveImmediate: Math.round(leftWidthAfterShortMoveImmediate),
            leftWidthAfterShortMoveFrame: Math.round(leftWidthAfterShortMoveFrame),
            leftWidthAfterShortRelease: Math.round(leftWidthAfterShortRelease),
            rightWidthBeforeShortDrag: Math.round(rightWidthBeforeShortDrag),
            rightWidthAfterShortMoveImmediate: Math.round(rightWidthAfterShortMoveImmediate),
            rightWidthAfterShortMoveFrame: Math.round(rightWidthAfterShortMoveFrame),
            rightWidthAfterShortRelease: Math.round(rightWidthAfterShortRelease),
            horizontalDividerXBefore: Number.isFinite(horizontalDividerXBefore) ? Math.round(horizontalDividerXBefore) : null,
            horizontalDividerXAfterMouseDown: Number.isFinite(horizontalDividerXAfterMouseDown) ? Math.round(horizontalDividerXAfterMouseDown) : null,
            horizontalDividerXAfterMidMove: Number.isFinite(horizontalDividerXAfterMidMove) ? Math.round(horizontalDividerXAfterMidMove) : null,
            verticalRootWidthBefore: verticalRootRectBefore != null ? Math.round(verticalRootRectBefore.width) : null,
            verticalRootWidthAfterMove: verticalRootRectAfterMove != null ? Math.round(verticalRootRectAfterMove.width) : null,
            horizontalRootWidthBefore: horizontalRootRectBefore != null ? Math.round(horizontalRootRectBefore.width) : null,
            horizontalRootWidthAfterMove: horizontalRootRectAfterMove != null ? Math.round(horizontalRootRectAfterMove.width) : null,
            outerWorkspaceWidthBefore: outerWorkspaceRectBefore != null ? Math.round(outerWorkspaceRectBefore.width) : null,
            outerWorkspaceWidthAfterMove: outerWorkspaceRectAfterMove != null ? Math.round(outerWorkspaceRectAfterMove.width) : null,
            outerPreviewWidthBefore: outerPreviewRectBefore != null ? Math.round(outerPreviewRectBefore.width) : null,
            outerPreviewWidthAfterMove: outerPreviewRectAfterMove != null ? Math.round(outerPreviewRectAfterMove.width) : null,
            iframeScrollBefore: htmlSurfaceScrollBefore != null ? htmlSurfaceScrollBefore.hasVerticalScroll : null,
            iframePointerEventsAfterMouseDown: iframePointerEventsAfterMouseDown,
            panePointerEventsAfterMouseDown: panePointerEventsAfterMouseDown,
            iframeScrollAfterMidMoveImmediate: htmlSurfaceScrollAfterMidMoveImmediate != null
                ? htmlSurfaceScrollAfterMidMoveImmediate.hasVerticalScroll
                : null,
            iframeScrollAfterMidMoveFrame: htmlSurfaceScrollAfterMidMoveFrame != null
                ? htmlSurfaceScrollAfterMidMoveFrame.hasVerticalScroll
                : null,
            iframeScrollAfterMidMove: htmlSurfaceScrollAfterMidMove != null ? htmlSurfaceScrollAfterMidMove.hasVerticalScroll : null,
            iframeScrollAfterMoveImmediate: htmlSurfaceScrollAfterMoveImmediate != null
                ? htmlSurfaceScrollAfterMoveImmediate.hasVerticalScroll
                : null,
            iframeScrollAfterMoveFrame: htmlSurfaceScrollAfterMoveFrame != null
                ? htmlSurfaceScrollAfterMoveFrame.hasVerticalScroll
                : null,
            iframeScrollAfterMove: htmlSurfaceScrollAfterMove != null ? htmlSurfaceScrollAfterMove.hasVerticalScroll : null,
            iframeHeightBefore: htmlSurfaceScrollBefore != null ? htmlSurfaceScrollBefore.frameClientHeight : null,
            iframeHeightAfterMove: htmlSurfaceScrollAfterMove != null ? htmlSurfaceScrollAfterMove.frameClientHeight : null,
            iframeScrollHeight: htmlSurfaceScrollBefore != null ? htmlSurfaceScrollBefore.scrollHeight : null,
            resizeTraceLength: resizeTrace.length,
            resizeTraceMoveAfterCount: moveAfterResizeTrace.length,
            resizeTraceLastPhase: lastResizeTrace != null ? lastResizeTrace.phase : null,
            resizeTraceLastDragPhase: lastDragResizeTrace != null ? lastDragResizeTrace.phase : null,
            resizeTraceLastDragDelta: lastDragResizeTrace != null ? lastDragResizeTrace.delta : null,
            resizeTraceLastDragNextLeftSize: lastDragResizeTrace != null ? lastDragResizeTrace.nextLeftSize : null,
            resizeTraceLastDragLeftPrimarySize: lastDragResizeTrace != null && lastDragResizeTrace.leftPane != null
                ? lastDragResizeTrace.leftPane.primarySize
                : null,
            resizeTraceLastDragLeftScrollableCount: lastDragResizeTrace != null && Array.isArray(lastDragResizeTrace.leftScrollable)
                ? lastDragResizeTrace.leftScrollable.length
                : null,
            ok: false
        };

        if (debugWindow != null) {
            if (hadPreviousDebugFlag) {
                debugWindow.__YM_SPLIT_PANE_RESIZE_DEBUG__ = previousDebugFlag;
            } else {
                delete debugWindow.__YM_SPLIT_PANE_RESIZE_DEBUG__;
            }
            if (hadPreviousTrace) {
                debugWindow.__YM_SPLIT_PANE_RESIZE_TRACE__ = previousTrace;
            } else {
                delete debugWindow.__YM_SPLIT_PANE_RESIZE_TRACE__;
            }
        }

        report.ok =
            report.movedDown === true &&
            report.movedRight === true &&
            report.verticalOrientation === 'vertical' &&
            report.horizontalOrientation === 'horizontal' &&
            report.iframeScrollBefore === true &&
            report.iframePointerEventsAfterMouseDown === 'none' &&
            report.panePointerEventsAfterMouseDown === 'none' &&
            report.iframeScrollAfterMove === false &&
            report.resizeTraceLength >= 6 &&
            report.resizeTraceMoveAfterCount >= 2 &&
            report.resizeTraceLastDragPhase === 'move-after' &&
            closeEnough(report.resizeTraceLastDragDelta, dragDelta, 2) &&
            closeEnough(report.resizeTraceLastDragNextLeftSize, report.topHeightAfterMove, 3) &&
            closeEnough(report.resizeTraceLastDragLeftPrimarySize, report.topHeightAfterMove, 3) &&
            closeEnough(report.topHeightAfterMouseDown, report.topHeightBefore, 3) &&
            closeEnough(report.bottomHeightAfterMouseDown, report.bottomHeightBefore, 3) &&
            closeEnough(report.topHeightMidMoveImmediateDelta, midDragDelta, 5) &&
            closeEnough(report.topHeightMidMoveFrameDelta, midDragDelta, 5) &&
            closeEnough(report.bottomHeightMidMoveImmediateDelta, -midDragDelta, 5) &&
            closeEnough(report.bottomHeightMidMoveFrameDelta, -midDragDelta, 5) &&
            closeEnough(report.topHeightImmediateDelta, dragDelta, 5) &&
            closeEnough(report.topHeightFrameDelta, dragDelta, 5) &&
            closeEnough(report.topHeightDelta, dragDelta, 5) &&
            closeEnough(report.bottomHeightImmediateDelta, -dragDelta, 5) &&
            closeEnough(report.bottomHeightFrameDelta, -dragDelta, 5) &&
            closeEnough(report.bottomHeightDelta, -dragDelta, 5) &&
            closeEnough(report.topHeightAfterRelease, report.topHeightAfterMove, 3) &&
            closeEnough(report.bottomHeightAfterRelease, report.bottomHeightAfterMove, 3) &&
            closeEnough(report.topHeightAfterRegrab, report.topHeightAfterRelease, 3) &&
            closeEnough(report.bottomHeightAfterRegrab, report.bottomHeightAfterRelease, 3) &&
            closeEnough(report.topHeightAfterShortMoveImmediate - report.topHeightBeforeShortDrag, shortDragDelta, 5) &&
            closeEnough(report.topHeightAfterShortMoveFrame - report.topHeightBeforeShortDrag, shortDragDelta, 5) &&
            closeEnough(report.topHeightAfterShortRelease, report.topHeightAfterShortMoveFrame, 3) &&
            closeEnough(report.bottomHeightAfterShortMoveImmediate - report.bottomHeightBeforeShortDrag, -shortDragDelta, 5) &&
            closeEnough(report.bottomHeightAfterShortMoveFrame - report.bottomHeightBeforeShortDrag, -shortDragDelta, 5) &&
            closeEnough(report.bottomHeightAfterShortRelease, report.bottomHeightAfterShortMoveFrame, 3) &&
            closeEnough(report.leftWidthAfterMidMove, report.leftWidthBefore, 3) &&
            closeEnough(report.rightWidthAfterMidMove, report.rightWidthBefore, 3) &&
            closeEnough(report.leftWidthAfterMove, report.leftWidthBefore, 3) &&
            closeEnough(report.rightWidthAfterMove, report.rightWidthBefore, 3) &&
            closeEnough(report.leftWidthAfterRelease, report.leftWidthAfterMove, 3) &&
            closeEnough(report.rightWidthAfterRelease, report.rightWidthAfterMove, 3) &&
            closeEnough(report.leftWidthAfterRegrab, report.leftWidthAfterRelease, 3) &&
            closeEnough(report.rightWidthAfterRegrab, report.rightWidthAfterRelease, 3) &&
            closeEnough(report.leftWidthAfterShortMoveImmediate, report.leftWidthBeforeShortDrag, 3) &&
            closeEnough(report.rightWidthAfterShortMoveImmediate, report.rightWidthBeforeShortDrag, 3) &&
            closeEnough(report.leftWidthAfterShortMoveFrame, report.leftWidthBeforeShortDrag, 3) &&
            closeEnough(report.rightWidthAfterShortMoveFrame, report.rightWidthBeforeShortDrag, 3) &&
            closeEnough(report.leftWidthAfterShortRelease, report.leftWidthAfterShortMoveFrame, 3) &&
            closeEnough(report.rightWidthAfterShortRelease, report.rightWidthAfterShortMoveFrame, 3) &&
            closeEnough(report.horizontalDividerXAfterMouseDown, report.horizontalDividerXBefore, 3) &&
            closeEnough(report.horizontalDividerXAfterMidMove, report.horizontalDividerXBefore, 3) &&
            closeEnough(report.verticalRootWidthAfterMove, report.verticalRootWidthBefore, 3) &&
            closeEnough(report.horizontalRootWidthAfterMove, report.horizontalRootWidthBefore, 3) &&
            closeEnough(report.outerWorkspaceWidthAfterMove, report.outerWorkspaceWidthBefore, 3) &&
            closeEnough(report.outerPreviewWidthAfterMove, report.outerPreviewWidthBefore, 3);

        clearTabbedPane(workspaceTabs);
        clearTabbedPane(rightGroup);
        clearTabbedPane(bottomGroup);
        clearTabbedPane(previewTabs);
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t6SplitPaneTabGroupContextMenuFlow() {
        let yoomount = await getYoomount();
        removePopupMenus();
        let rootId = 't6-split-pane-tab-group-context-menu-flow-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        let splitPane = new yoomount.components.SplitPane();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        workspaceTabs.openContext({contextId: 'ctx-a', title: 'Alpha'});
        workspaceTabs.openContext({contextId: 'ctx-b', title: 'Beta', select: false});
        previewTabs.openContext({contextId: 'ctx-preview', title: 'Preview'});
        splitPane.addTo('start', workspaceTabs);
        splitPane.addTo('end', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {
            width: '760px',
            height: '260px'
        });

        let splitRoot = splitPane.getHtml().get();

        function getPane(paneId) {
            return splitRoot.querySelector('[data-ym-role="split-pane-pane"][data-ym-pane-id="' + paneId + '"]');
        }

        function getPaneIds() {
            return Array.from(splitRoot.querySelectorAll('[data-ym-role="split-pane-pane"]'))
                .map(function (pane) {
                    return pane.getAttribute('data-ym-pane-id');
                });
        }

        function getDividerIndexes() {
            return Array.from(splitRoot.querySelectorAll('[data-ym-role="split-pane-divider"]'))
                .map(function (divider) {
                    return divider.getAttribute('data-ym-divider-index');
                });
        }

        function getTabElement(tabbedPane, contextId) {
            let tabContainer = getSmokeTabContainer(tabbedPane);
            let rootElement = tabContainer != null && typeof tabContainer.getHtml === 'function'
                ? tabContainer.getHtml().get()
                : null;
            return rootElement instanceof Element
                ? rootElement.querySelector('[data-ym-role="tab-root"][data-ym-context-id="' + contextId + '"]')
                : null;
        }

        function getContextMenuItem(command) {
            return document.querySelector('[data-ym-tab-context-menu-command="' + command + '"]');
        }

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' &&
                getTabElement(workspaceTabs, 'ctx-a') instanceof Element &&
                getPane('start').contains(workspaceTabs.getHtml().get()) &&
                getPane('end').contains(previewTabs.getHtml().get());
        }, {
            timeoutMs: 4000,
            label: 'split pane tab group context menu fixture'
        });

        let initialPaneIds = getPaneIds();
        let initialDividerIndexes = getDividerIndexes();
        let initialWorkspaceContexts = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
            return descriptor.contextId;
        });

        let tabElement = getTabElement(workspaceTabs, 'ctx-a');
        let tabRect = getRectSnapshot(tabElement);
        dispatchMouseAt(tabElement, 'contextmenu', {
            clientX: tabRect.centerX,
            clientY: tabRect.centerY,
            button: 2
        });

        let splitRightItem = await waitFor(function () {
            return getContextMenuItem('split-right');
        }, {
            timeoutMs: 4000,
            label: 'tab group split context menu'
        });
        let splitRightDisabled = splitRightItem.getAttribute('data-ym-state-disabled');
        dispatchMouse(splitRightItem, 'click');

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,start-split,end' &&
                splitPane.getPaneComponents('start-split').length === 1;
        }, {
            timeoutMs: 4000,
            label: 'tab group split from context menu'
        });

        let splitPaneIds = getPaneIds();
        let splitDividerIndexes = getDividerIndexes();
        let splitGroup = splitPane.getPaneComponents('start-split')[0] || null;
        let splitGroupContexts = getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
            return descriptor.contextId;
        });
        let workspaceContextsAfterSplit = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
            return descriptor.contextId;
        });
        let splitGroupParentOk = splitGroup != null && splitGroup.getParent() === splitPane;
        let previewParentAfterSplitOk = previewTabs.getParent() === splitPane;

        let splitGroupTabElement = splitGroup instanceof yoomount.components.TabbedPane
            ? getTabElement(splitGroup, 'ctx-a')
            : null;
        if (!(splitGroupTabElement instanceof Element)) {
            throw new Error('Split group tab element not found');
        }
        let splitGroupTabRect = getRectSnapshot(splitGroupTabElement);
        dispatchMouseAt(splitGroupTabElement, 'contextmenu', {
            clientX: splitGroupTabRect.centerX,
            clientY: splitGroupTabRect.centerY,
            button: 2
        });

        let closeGroupItem = await waitFor(function () {
            return getContextMenuItem('close-group');
        }, {
            timeoutMs: 4000,
            label: 'tab group close context menu'
        });
        let closeGroupDisabled = closeGroupItem.getAttribute('data-ym-state-disabled');
        dispatchMouse(closeGroupItem, 'click');

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' &&
                splitPane.hasPane('start-split') === false &&
                splitGroup.getParent() == null &&
                getPane('start').contains(workspaceTabs.getHtml().get()) &&
                getPane('end').contains(previewTabs.getHtml().get());
        }, {
            timeoutMs: 4000,
            label: 'empty split tab group removed'
        });

        let finalPaneIds = getPaneIds();
        let finalDividerIndexes = getDividerIndexes();
        let finalWorkspaceContexts = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
            return descriptor.contextId;
        });
        let finalPreviewContexts = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
            return descriptor.contextId;
        });
        let report = {
            initialPaneIds: initialPaneIds,
            initialDividerIndexes: initialDividerIndexes,
            initialWorkspaceContexts: initialWorkspaceContexts,
            splitRightDisabled: splitRightDisabled,
            splitPaneIds: splitPaneIds,
            splitDividerIndexes: splitDividerIndexes,
            splitGroupContexts: splitGroupContexts,
            workspaceContextsAfterSplit: workspaceContextsAfterSplit,
            splitGroupParentOk: splitGroupParentOk,
            previewParentAfterSplitOk: previewParentAfterSplitOk,
            closeGroupDisabled: closeGroupDisabled,
            finalPaneIds: finalPaneIds,
            finalDividerIndexes: finalDividerIndexes,
            finalWorkspaceContexts: finalWorkspaceContexts,
            finalPreviewContexts: finalPreviewContexts,
            splitGroupRemoved: splitGroup != null && splitGroup.getParent() == null,
            startStillMounted: getPane('start').contains(workspaceTabs.getHtml().get()),
            endStillMounted: getPane('end').contains(previewTabs.getHtml().get()),
            popupClosed: getVisiblePopupCount() === 0,
            ok: false
        };

        report.ok =
            report.initialPaneIds.join(',') === 'start,end' &&
            report.initialDividerIndexes.join(',') === '0' &&
            report.initialWorkspaceContexts.join(',') === 'ctx-a,ctx-b' &&
            report.splitRightDisabled == null &&
            report.splitPaneIds.join(',') === 'start,start-split,end' &&
            report.splitDividerIndexes.join(',') === '0,1' &&
            report.splitGroupContexts.join(',') === 'ctx-a' &&
            report.workspaceContextsAfterSplit.join(',') === 'ctx-b' &&
            report.splitGroupParentOk === true &&
            report.previewParentAfterSplitOk === true &&
            report.closeGroupDisabled == null &&
            report.finalPaneIds.join(',') === 'start,end' &&
            report.finalDividerIndexes.join(',') === '0' &&
            report.finalWorkspaceContexts.join(',') === 'ctx-b' &&
            report.finalPreviewContexts.join(',') === 'ctx-preview' &&
            report.splitGroupRemoved === true &&
            report.startStillMounted === true &&
            report.endStillMounted === true &&
            report.popupClosed === true;

        clearTabbedPane(workspaceTabs);
        clearTabbedPane(previewTabs);
        frame.setVisible(false);
        removePopupMenus();
        root.remove();
        return report;
    }

    async function t6SplitPaneTabGroupAdjacentMoveFlow() {
        let yoomount = await getYoomount();
        removePopupMenus();
        let rootId = 't6-split-pane-tab-group-adjacent-move-flow-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        let splitPane = new yoomount.components.SplitPane();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        workspaceTabs.openContext({contextId: 'ctx-a', title: 'Alpha'});
        workspaceTabs.openContext({contextId: 'ctx-b', title: 'Beta', select: false});
        previewTabs.openContext({contextId: 'ctx-preview', title: 'Preview'});
        splitPane.addTo('start', workspaceTabs);
        splitPane.addTo('end', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {
            width: '760px',
            height: '260px'
        });

        let splitRoot = splitPane.getHtml().get();

        function getPaneIds() {
            return Array.from(splitRoot.querySelectorAll('[data-ym-role="split-pane-pane"]'))
                .map(function (pane) {
                    return pane.getAttribute('data-ym-pane-id');
                });
        }

        function getTabElement(tabbedPane, contextId) {
            let tabContainer = getSmokeTabContainer(tabbedPane);
            let rootElement = tabContainer != null && typeof tabContainer.getHtml === 'function'
                ? tabContainer.getHtml().get()
                : null;
            return rootElement instanceof Element
                ? rootElement.querySelector('[data-ym-role="tab-root"][data-ym-context-id="' + contextId + '"]')
                : null;
        }

        function getContextMenuItem(command) {
            return document.querySelector('[data-ym-tab-context-menu-command="' + command + '"]');
        }

        function getContextIds(tabbedPane) {
            return getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
                return descriptor.contextId;
            });
        }

        function openTabContextMenu(tabbedPane, contextId) {
            let tabElement = getTabElement(tabbedPane, contextId);
            if (!(tabElement instanceof Element)) {
                throw new Error('Tab element not found: ' + contextId);
            }
            let tabRect = getRectSnapshot(tabElement);
            dispatchMouseAt(tabElement, 'contextmenu', {
                clientX: tabRect.centerX,
                clientY: tabRect.centerY,
                button: 2
            });
        }

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' &&
                getTabElement(workspaceTabs, 'ctx-a') instanceof Element &&
                getTabElement(previewTabs, 'ctx-preview') instanceof Element;
        }, {
            timeoutMs: 4000,
            label: 'split pane adjacent tab move fixture'
        });

        openTabContextMenu(workspaceTabs, 'ctx-a');
        let moveRightItem = await waitFor(function () {
            return getContextMenuItem('move-to-right-group');
        }, {
            timeoutMs: 4000,
            label: 'adjacent right tab move menu item'
        });
        let moveLeftDisabledBefore = getContextMenuItem('move-to-left-group').getAttribute('data-ym-state-disabled');
        let moveRightDisabledBefore = moveRightItem.getAttribute('data-ym-state-disabled');
        dispatchMouse(moveRightItem, 'click');

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' &&
                getContextIds(workspaceTabs).join(',') === 'ctx-b' &&
                getContextIds(previewTabs).join(',') === 'ctx-preview,ctx-a';
        }, {
            timeoutMs: 4000,
            label: 'tab moved into right adjacent group'
        });

        let workspaceAfterRightMove = getContextIds(workspaceTabs);
        let previewAfterRightMove = getContextIds(previewTabs);
        openTabContextMenu(previewTabs, 'ctx-a');
        let moveLeftItem = await waitFor(function () {
            return getContextMenuItem('move-to-left-group');
        }, {
            timeoutMs: 4000,
            label: 'adjacent left tab move menu item'
        });
        let moveLeftDisabledAfterRightMove = moveLeftItem.getAttribute('data-ym-state-disabled');
        let moveRightDisabledAfterRightMove = getContextMenuItem('move-to-right-group').getAttribute('data-ym-state-disabled');
        dispatchMouse(moveLeftItem, 'click');

        await waitFor(function () {
            return getPaneIds().join(',') === 'start,end' &&
                getContextIds(workspaceTabs).join(',') === 'ctx-b,ctx-a' &&
                getContextIds(previewTabs).join(',') === 'ctx-preview';
        }, {
            timeoutMs: 4000,
            label: 'tab moved back into left adjacent group'
        });

        let finalWorkspaceContexts = getContextIds(workspaceTabs);
        let finalPreviewContexts = getContextIds(previewTabs);
        let report = {
            moveLeftDisabledBefore: moveLeftDisabledBefore,
            moveRightDisabledBefore: moveRightDisabledBefore,
            workspaceAfterRightMove: workspaceAfterRightMove,
            previewAfterRightMove: previewAfterRightMove,
            moveLeftDisabledAfterRightMove: moveLeftDisabledAfterRightMove,
            moveRightDisabledAfterRightMove: moveRightDisabledAfterRightMove,
            finalPaneIds: getPaneIds(),
            finalWorkspaceContexts: finalWorkspaceContexts,
            finalPreviewContexts: finalPreviewContexts,
            workspaceParentOk: workspaceTabs.getParent() === splitPane,
            previewParentOk: previewTabs.getParent() === splitPane,
            popupClosed: getVisiblePopupCount() === 0,
            ok: false
        };

        report.ok =
            report.moveLeftDisabledBefore === 'true' &&
            report.moveRightDisabledBefore == null &&
            report.workspaceAfterRightMove.join(',') === 'ctx-b' &&
            report.previewAfterRightMove.join(',') === 'ctx-preview,ctx-a' &&
            report.moveLeftDisabledAfterRightMove == null &&
            report.moveRightDisabledAfterRightMove === 'true' &&
            report.finalPaneIds.join(',') === 'start,end' &&
            report.finalWorkspaceContexts.join(',') === 'ctx-b,ctx-a' &&
            report.finalPreviewContexts.join(',') === 'ctx-preview' &&
            report.workspaceParentOk === true &&
            report.previewParentOk === true &&
            report.popupClosed === true;

        clearTabbedPane(workspaceTabs);
        clearTabbedPane(previewTabs);
        frame.setVisible(false);
        removePopupMenus();
        root.remove();
        return report;
    }

    async function t6MenuBarHoverBlur() {
        let yoomount = await getYoomount();
        removePopupMenus();
        let fixture = await createStandaloneMenuBarFixture(yoomount, 't6-menu-bar-hover-blur-root');
        let menuBar = fixture.menuBar;
        let fileRoot = document.getElementById(fixture.roots.file.getId());
        let editRoot = document.getElementById(fixture.roots.edit.getId());
        let outsideButton = fixture.outsideButton;

        if (!fileRoot || !editRoot) {
            throw new Error('Menu bar roots not found');
        }

        fileRoot.focus();
        dispatchMouse(fileRoot, 'click');

        await waitFor(function () {
            return fixture.menus.file.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'menu bar first root open'
        });

        let selectedAfterClick = menuBar.getSelectedModel().getSelectedIndex();
        let popupCountAfterClick = getVisiblePopupCount();

        editRoot.dispatchEvent(new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            view: window
        }));

        await waitFor(function () {
            return fixture.menus.file.isVisible() === false && fixture.menus.edit.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'menu bar root hover switch'
        });

        let selectedAfterHover = menuBar.getSelectedModel().getSelectedIndex();
        let popupCountAfterHover = getVisiblePopupCount();

        editRoot.focus();
        outsideButton.focus();

        await waitFor(function () {
            return fixture.menus.file.isVisible() === false &&
                fixture.menus.edit.isVisible() === false &&
                menuBar.getSelectedModel().isSelected() === false;
        }, {
            timeoutMs: 4000,
            label: 'menu bar outside blur close'
        });

        let report = {
            selectedAfterClick: selectedAfterClick,
            popupCountAfterClick: popupCountAfterClick,
            selectedAfterHover: selectedAfterHover,
            popupCountAfterHover: popupCountAfterHover,
            selectedAfterBlur: menuBar.getSelectedModel().isSelected(),
            popupCountAfterBlur: getVisiblePopupCount(),
            ok: false
        };

        report.ok =
            report.selectedAfterClick === 0 &&
            report.popupCountAfterClick === 1 &&
            report.selectedAfterHover === 1 &&
            report.popupCountAfterHover === 1 &&
            report.selectedAfterBlur === false &&
            report.popupCountAfterBlur === 0;

        fixture.frame.setVisible(false);
        removePopupMenus();
        fixture.root.remove();
        return report;
    }

    async function t6MenuNestedPopupChain() {
        let yoomount = await getYoomount();
        removePopupMenus();
        let fixture = await createStandaloneMenuBarFixture(yoomount, 't6-menu-nested-popup-chain-root');
        let menuBar = fixture.menuBar;
        let fileRoot = document.getElementById(fixture.roots.file.getId());
        let recentItem = document.getElementById(fixture.items.fileRecent.getId());
        let recentProjectItem = document.getElementById(fixture.items.fileRecentProject.getId());
        let outsideButton = fixture.outsideButton;

        if (!fileRoot) {
            throw new Error('File root menu item not found');
        }

        fileRoot.focus();
        dispatchMouse(fileRoot, 'click');

        await waitFor(function () {
            return fixture.menus.file.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'nested chain root popup open'
        });

        recentItem = document.getElementById(fixture.items.fileRecent.getId());
        if (!recentItem) {
            throw new Error('Recent submenu item not found');
        }

        recentItem.dispatchEvent(new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            view: window
        }));

        await waitFor(function () {
            return fixture.menus.fileRecent.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'nested submenu open'
        });

        let popupCountAfterNestedOpen = getVisiblePopupCount();

        recentProjectItem = document.getElementById(fixture.items.fileRecentProject.getId());
        if (!recentProjectItem) {
            throw new Error('Recent submenu leaf not found');
        }

        recentProjectItem.focus();

        await waitFor(function () {
            return fixture.menus.file.isVisible() === true &&
                fixture.menus.fileRecent.isVisible() === true &&
                menuBar.getSelectedModel().isSelected() === true;
        }, {
            timeoutMs: 4000,
            label: 'nested submenu chain stable'
        });

        let popupCountInsideChain = getVisiblePopupCount();
        let selectedIndexInsideChain = menuBar.getSelectedModel().getSelectedIndex();

        outsideButton.focus();

        await waitFor(function () {
            return fixture.menus.file.isVisible() === false &&
                fixture.menus.fileRecent.isVisible() === false &&
                menuBar.getSelectedModel().isSelected() === false;
        }, {
            timeoutMs: 4000,
            label: 'nested submenu outside blur close'
        });

        let report = {
            popupCountAfterNestedOpen: popupCountAfterNestedOpen,
            popupCountInsideChain: popupCountInsideChain,
            selectedIndexInsideChain: selectedIndexInsideChain,
            popupCountAfterBlur: getVisiblePopupCount(),
            selectedAfterBlur: menuBar.getSelectedModel().isSelected(),
            ok: false
        };

        report.ok =
            report.popupCountAfterNestedOpen === 2 &&
            report.popupCountInsideChain === 2 &&
            report.selectedIndexInsideChain === 0 &&
            report.popupCountAfterBlur === 0 &&
            report.selectedAfterBlur === false;

        fixture.frame.setVisible(false);
        removePopupMenus();
        fixture.root.remove();
        return report;
    }

    async function t6MenuRuntimeMutations() {
        let yoomount = await getYoomount();
        removePopupMenus();

        let fixture = await createStandaloneFrameRoot(yoomount, 't6-menu-runtime-mutations-root');
        let root = fixture.root;
        let frame = fixture.frame;
        let outsideButton = document.createElement('button');
        outsideButton.id = 't6-menu-runtime-mutations-root-outside';
        outsideButton.textContent = 'outside';
        root.append(outsideButton);

        let DEV_FAMILY = 'smoke-local-dev';
        let DEV_ROOM = 'smoke.local.dev.menu';
        let DEV_COMMANDS = Object.freeze({
            removeTargets: 'SMOKE_MENU_REMOVE_TARGETS',
            restoreTargets: 'SMOKE_MENU_RESTORE_TARGETS',
            updateTargets: 'SMOKE_MENU_UPDATE_TARGETS',
            alpha: 'SMOKE_MENU_TARGET_ALPHA',
            beta: 'SMOKE_MENU_TARGET_BETA'
        });

        function createFreeCommand(message) {
            return {
                message: message,
                family: DEV_FAMILY,
                room: DEV_ROOM
            };
        }

        function createActionMenus() {
            return [
                {
                    path: 'Dev/Remove Targets',
                    command: createFreeCommand(DEV_COMMANDS.removeTargets),
                    info: 'REMOVE_MENU_ITEMS'
                },
                {
                    path: 'Dev/Restore Targets',
                    command: createFreeCommand(DEV_COMMANDS.restoreTargets),
                    info: 'CREATE_MENU_ITEMS'
                },
                {
                    path: 'Dev/Update Targets',
                    command: createFreeCommand(DEV_COMMANDS.updateTargets),
                    info: 'UPDATE_MENU_ITEMS'
                }
            ];
        }

        function createTargetMenus(alphaInfo, betaInfo) {
            return [
                {
                    path: 'Dev/Targets/Alpha',
                    command: createFreeCommand(DEV_COMMANDS.alpha),
                    info: alphaInfo
                },
                {
                    path: 'Dev/Targets/Beta',
                    command: createFreeCommand(DEV_COMMANDS.beta),
                    info: betaInfo
                }
            ];
        }

        function createLocalParticipant() {
            return {
                sender: null,
                acceptedMessages: [],
                platformUiMessages: [],
                setSender(sender) {
                    this.sender = sender || null;
                },
                getTransportMessageDescriptors() {
                    return {
                        accept: {
                            [DEV_COMMANDS.removeTargets]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.restoreTargets]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.updateTargets]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.alpha]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.beta]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            }
                        },
                        publish: {},
                        subscribe: {}
                    };
                },
                getTransportHandlers() {
                    return {
                        accept: {
                            [DEV_COMMANDS.removeTargets]: this.removeTargets.bind(this),
                            [DEV_COMMANDS.restoreTargets]: this.restoreTargets.bind(this),
                            [DEV_COMMANDS.updateTargets]: this.updateTargets.bind(this),
                            [DEV_COMMANDS.alpha]: this.handleTargetAction.bind(this),
                            [DEV_COMMANDS.beta]: this.handleTargetAction.bind(this)
                        },
                        subscribe: {}
                    };
                },
                sendPlatformUiMessage(name, meta) {
                    if (this.sender == null || typeof this.sender.sendMessage !== 'function') {
                        return false;
                    }

                    this.platformUiMessages.push(name);
                    this.sender.sendMessage(yoomount.bus.createPlatformUiJobMessage(name, meta));
                    return true;
                },
                removeTargets() {
                    this.acceptedMessages.push(DEV_COMMANDS.removeTargets);
                    return this.sendPlatformUiMessage(yoomount.bus.REMOVE_MENU_ITEMS, {
                        menus: [
                            {path: 'Dev/Targets/Alpha'},
                            {path: 'Dev/Targets/Beta'}
                        ]
                    });
                },
                restoreTargets() {
                    this.acceptedMessages.push(DEV_COMMANDS.restoreTargets);
                    return this.sendPlatformUiMessage(yoomount.bus.CREATE_MENU_ITEMS, {
                        menus: createTargetMenus('seeded', 'seeded')
                    });
                },
                updateTargets() {
                    this.acceptedMessages.push(DEV_COMMANDS.updateTargets);
                    return this.sendPlatformUiMessage(yoomount.bus.UPDATE_MENU_ITEMS, {
                        menus: [
                            {
                                path: 'Dev/Targets/Alpha',
                                info: 'updated'
                            },
                            {
                                path: 'Dev/Targets/Beta',
                                info: 'patched'
                            }
                        ]
                    });
                },
                handleTargetAction() {
                    this.acceptedMessages.push('TARGET_ACTION');
                    return true;
                }
            };
        }

        function collectComponents(component, output) {
            if (component == null) {
                return;
            }

            output.push(component);

            if (typeof component.getChildComponents === 'function') {
                let children = component.getChildComponents() || [];
                for (let i = 0; i < children.length; i++) {
                    collectComponents(children[i], output);
                }
            }
        }

        function findFirstComponent(frameComponent, Constructor) {
            let components = [];
            collectComponents(frameComponent, components);
            for (let i = 0; i < components.length; i++) {
                if (components[i] instanceof Constructor) {
                    return components[i];
                }
            }
            return null;
        }

        function getMenuItemByPath(menuBar, path) {
            let parts = typeof path === 'string' && path.length > 0
                ? path.split('/')
                : [];
            if (parts.length === 0 || menuBar == null || typeof menuBar.getMenuBarItemByLabel !== 'function') {
                return null;
            }

            let current = menuBar.getMenuBarItemByLabel(parts[0]);
            for (let i = 1; i < parts.length; i++) {
                let menu = current != null && typeof current.getMenu === 'function'
                    ? current.getMenu()
                    : null;
                current = menu != null && typeof menu.getMenuItemByLabel === 'function'
                    ? menu.getMenuItemByLabel(parts[i])
                    : null;
            }

            return current;
        }

        function getCommandStorageSize(menuBar) {
            let handler = menuBar != null ? menuBar.menuHandler : null;
            let storage = handler != null ? handler.commandStorage : null;
            return storage instanceof Map ? storage.size : -1;
        }

        function getVisiblePopupLabels() {
            return getVisiblePopupElements().flatMap(function (popupElement) {
                return Array.from(popupElement.querySelectorAll('[data-ym-role="menu-item-title"]')).map(function (element) {
                    return element.textContent.trim();
                });
            });
        }

        function clickRoot(menuBar, label) {
            let rootItem = menuBar != null && typeof menuBar.getMenuBarItems === 'function'
                ? menuBar.getMenuBarItems().find(function (item) {
                    return item.getLabel() === label;
                })
                : null;

            if (rootItem == null) {
                return false;
            }

            let element = document.getElementById(rootItem.getId());
            if (element == null) {
                return false;
            }

            element.click();
            return true;
        }

        function findVisiblePopupItemElement(label) {
            let popups = getVisiblePopupElements();
            for (let i = popups.length - 1; i >= 0; i--) {
                let item = Array.from(popups[i].querySelectorAll('[data-ym-role="menu-item-root"]')).find(function (element) {
                    let text = element.querySelector('[data-ym-role="menu-item-title"]');
                    return text != null && text.textContent.trim() === label;
                });
                if (item != null) {
                    return item;
                }
            }
            return null;
        }

        function hoverVisiblePopupItem(label) {
            let item = findVisiblePopupItemElement(label);
            if (item == null) {
                return false;
            }

            item.dispatchEvent(new MouseEvent('mouseover', {
                bubbles: true,
                cancelable: true,
                view: window
            }));
            return true;
        }

        function clickVisiblePopupItem(label) {
            let item = findVisiblePopupItemElement(label);
            if (item == null) {
                return false;
            }

            item.click();
            return true;
        }

        async function closeMenus(menuBar, stageLabel = 'popup close') {
            if (menuBar != null && typeof menuBar.clearSelection === 'function') {
                menuBar.clearSelection();
            }
            return waitFor(function () {
                return getVisiblePopupCount() === 0 &&
                    menuBar.getSelectedModel().isSelected() === false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke ' + stageLabel
            });
        }

        let participant = null;
        let bus = null;

        try {
            let app = yoomount.app.createYoomountApp({
                bootstrap: new yoomount.bootstrap.PlatformBootstrap({
                    frameFactory() {
                        return frame;
                    }
                })
            });

            let started = await app.start({
                jsonObject: {
                    name: 'Smoke',
                    title: 'Smoke',
                    description: 'Menu mutation smoke',
                    layout: {
                        children: [
                            {
                                component: 'TopBar',
                                role: 'top',
                                children: [
                                    {
                                        component: 'MenuBar',
                                        role: 'default'
                                    }
                                ]
                            }
                        ]
                    },
                    plugins: {
                        catalog: [],
                        assembly: []
                    },
                    styles: {}
                },
                queueTransport: '/dist/queue-worker.js'
            });

            bus = started.bus;
            participant = createLocalParticipant();
            bus.registerPlugin(participant);

            let menuBar = await waitFor(function () {
                let resolved = findFirstComponent(started.frame, yoomount.components.MenuBar);
                return resolved instanceof yoomount.components.MenuBar
                    ? resolved
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke menu bar component'
            });

            if (!participant.sendPlatformUiMessage(yoomount.bus.CREATE_MENU_ITEMS, {
                menus: createActionMenus().concat(createTargetMenus('seeded', 'seeded'))
            })) {
                throw new Error('Failed to seed initial menu mutation smoke menus');
            }

            await waitFor(function () {
                let devRoot = menuBar.getMenuBarItemByLabel('Dev');
                let alpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
                let beta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
                return devRoot != null &&
                    alpha != null &&
                    beta != null &&
                    typeof alpha.getActionCommand() === 'string' &&
                    alpha.getActionCommand().length > 0 &&
                    typeof beta.getActionCommand() === 'string' &&
                    beta.getActionCommand().length > 0;
            }, {
                timeoutMs: 8000,
                label: 'menu mutation smoke initial menu creation'
            });

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to open Dev root menu');
            }

            let initialRootPopupLabels = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Remove Targets') !== -1 &&
                    labels.indexOf('Restore Targets') !== -1 &&
                    labels.indexOf('Update Targets') !== -1 &&
                    labels.indexOf('Targets') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke root popup labels'
            });

            if (!hoverVisiblePopupItem('Targets')) {
                throw new Error('Failed to open Targets submenu');
            }

            let initialNestedLabels = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Alpha') !== -1 && labels.indexOf('Beta') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke targets submenu labels'
            });

            let initialAlpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
            let initialBeta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
            let initialStorageSize = getCommandStorageSize(menuBar);
            let initialAlphaCommand = initialAlpha != null ? initialAlpha.getActionCommand() : null;
            let initialBetaCommand = initialBeta != null ? initialBeta.getActionCommand() : null;

            await closeMenus(menuBar, 'close after initial nested labels');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu for remove action');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Remove Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root before remove'
            });

            if (!clickVisiblePopupItem('Remove Targets')) {
                throw new Error('Failed to trigger Remove Targets menu action');
            }

            await waitFor(function () {
                return participant.acceptedMessages.indexOf(DEV_COMMANDS.removeTargets) !== -1 &&
                    participant.platformUiMessages.indexOf(yoomount.bus.REMOVE_MENU_ITEMS) !== -1;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke remove command dispatch'
            });

            await waitFor(function () {
                return getMenuItemByPath(menuBar, 'Dev/Targets/Alpha') == null &&
                    getMenuItemByPath(menuBar, 'Dev/Targets/Beta') == null &&
                    getMenuItemByPath(menuBar, 'Dev/Targets') == null;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke remove targets'
            });

            let storageAfterRemove = getCommandStorageSize(menuBar);
            await closeMenus(menuBar, 'close after remove');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu after remove');
            }

            let labelsAfterRemove = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Targets') === -1 &&
                    labels.indexOf('Restore Targets') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke labels after remove'
            });

            await closeMenus(menuBar, 'close after restore');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu for restore action');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Restore Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root before restore'
            });

            if (!clickVisiblePopupItem('Restore Targets')) {
                throw new Error('Failed to trigger Restore Targets menu action');
            }

            await waitFor(function () {
                return participant.acceptedMessages.indexOf(DEV_COMMANDS.restoreTargets) !== -1 &&
                    participant.platformUiMessages.indexOf(yoomount.bus.CREATE_MENU_ITEMS) !== -1;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke restore command dispatch'
            });

            await waitFor(function () {
                let alpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
                let beta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
                return alpha != null &&
                    beta != null &&
                    typeof alpha.getActionCommand() === 'string' &&
                    alpha.getActionCommand().length > 0 &&
                    typeof beta.getActionCommand() === 'string' &&
                    beta.getActionCommand().length > 0;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke restore targets'
            });

            let restoredAlpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
            let restoredBeta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
            let storageAfterRestore = getCommandStorageSize(menuBar);
            let restoredAlphaInfo = restoredAlpha != null ? restoredAlpha.getLabelInfo() : null;
            let restoredBetaInfo = restoredBeta != null ? restoredBeta.getLabelInfo() : null;

            await closeMenus(menuBar, 'close after update');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu for update action');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Update Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root before update'
            });

            if (!clickVisiblePopupItem('Update Targets')) {
                throw new Error('Failed to trigger Update Targets menu action');
            }

            await waitFor(function () {
                return participant.acceptedMessages.indexOf(DEV_COMMANDS.updateTargets) !== -1 &&
                    participant.platformUiMessages.indexOf(yoomount.bus.UPDATE_MENU_ITEMS) !== -1;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke update command dispatch'
            });

            let updatedTargets = await waitFor(function () {
                let alpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
                let beta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
                return alpha != null &&
                    beta != null &&
                    alpha.getLabelInfo() === 'updated' &&
                    beta.getLabelInfo() === 'patched'
                    ? {
                        alpha: alpha,
                        beta: beta
                    }
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke update targets'
            });

            let storageAfterUpdate = getCommandStorageSize(menuBar);
            await closeMenus(menuBar);

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu after update');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root after update'
            });

            if (!hoverVisiblePopupItem('Targets')) {
                throw new Error('Failed to reopen Targets submenu after update');
            }

            let visibleAfterUpdate = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Alpha') !== -1 && labels.indexOf('Beta') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke labels after update'
            });

            let report = {
                hasMenuBar: menuBar instanceof yoomount.components.MenuBar,
                initialRootPopupLabels: initialRootPopupLabels,
                initialNestedLabels: initialNestedLabels,
                initialStorageSize: initialStorageSize,
                initialAlphaCommand: initialAlphaCommand,
                initialBetaCommand: initialBetaCommand,
                storageAfterRemove: storageAfterRemove,
                labelsAfterRemove: labelsAfterRemove,
                storageAfterRestore: storageAfterRestore,
                restoredAlphaInfo: restoredAlphaInfo,
                restoredBetaInfo: restoredBetaInfo,
                storageAfterUpdate: storageAfterUpdate,
                updatedAlphaInfo: updatedTargets.alpha.getLabelInfo(),
                updatedBetaInfo: updatedTargets.beta.getLabelInfo(),
                visibleAfterUpdate: visibleAfterUpdate,
                ok: false
            };

            report.ok =
                report.hasMenuBar === true &&
                report.initialRootPopupLabels.indexOf('Remove Targets') !== -1 &&
                report.initialRootPopupLabels.indexOf('Targets') !== -1 &&
                report.initialNestedLabels.indexOf('Alpha') !== -1 &&
                report.initialNestedLabels.indexOf('Beta') !== -1 &&
                typeof report.initialAlphaCommand === 'string' &&
                report.initialAlphaCommand.length > 0 &&
                typeof report.initialBetaCommand === 'string' &&
                report.initialBetaCommand.length > 0 &&
                report.initialStorageSize === 5 &&
                report.storageAfterRemove === 3 &&
                report.labelsAfterRemove.indexOf('Targets') === -1 &&
                report.storageAfterRestore === 5 &&
                report.restoredAlphaInfo === 'seeded' &&
                report.restoredBetaInfo === 'seeded' &&
                report.storageAfterUpdate === 5 &&
                report.updatedAlphaInfo === 'updated' &&
                report.updatedBetaInfo === 'patched' &&
                report.visibleAfterUpdate.indexOf('Alpha') !== -1 &&
                report.visibleAfterUpdate.indexOf('Beta') !== -1;

            return report;
        } finally {
            if (bus != null && participant != null && typeof bus.unregisterPlugin === 'function') {
                bus.unregisterPlugin(participant);
            }
            frame.setVisible(false);
            removePopupMenus();
            root.remove();
        }
    }




    function createDndDataTransfer(effect = 'move') {
        let data = {};
        return {
            effectAllowed: effect,
            dropEffect: effect,
            types: ['text/plain'],
            setData(type, value) {
                data[type] = String(value);
                return true;
            },
            getData(type) {
                return Object.prototype.hasOwnProperty.call(data, type) ? data[type] : '';
            },
            setDragImage() {
                return true;
            }
        };
    }

    function createDndFileDataTransfer(files) {
        return {
            effectAllowed: 'copy',
            dropEffect: 'none',
            types: ['Files'],
            files: Array.isArray(files) ? files.slice() : []
        };
    }

    function getDndEngine(component) {
        let ui = component != null && typeof component.getUI === 'function'
            ? component.getUI()
            : null;
        return ui != null && ui.dragEngine != null ? ui.dragEngine : null;
    }

    function readDndEngineBody(engine, targetName) {
        let active = engine != null && engine.currentDragged != null;
        let ghostVisible = engine != null &&
            engine.demoFragment instanceof Element &&
            engine.demoFragment.parentElement instanceof Element;
        let previewIndex = engine != null && Number.isInteger(engine.demoFragmentIndex)
            ? engine.demoFragmentIndex
            : null;
        let rejected = engine != null &&
            (engine.prohibitedFeedbackContext != null ||
                document.querySelector('[data-dnd-dropzone][data-ym-dnd-state="rejected"]') instanceof Element);

        return {
            active: active,
            accept: active && ghostVisible && previewIndex !== null,
            reject: active && rejected,
            state: active ? 'active' : null,
            effect: active ? 'move' : null,
            target: active && (previewIndex !== null || rejected) ? targetName : null
        };
    }

    function readDndEngineOverlay(engine) {
        let active = engine != null && engine.currentDragged != null;
        let visible = engine != null &&
            engine.demoFragment instanceof Element &&
            engine.demoFragment.parentElement instanceof Element;
        let previewIndex = engine != null && Number.isInteger(engine.demoFragmentIndex)
            ? engine.demoFragmentIndex
            : null;
        let rejected = engine != null &&
            (engine.prohibitedFeedbackContext != null ||
                document.querySelector('[data-dnd-dropzone][data-ym-dnd-state="rejected"]') instanceof Element);

        return {
            present: active || visible || rejected,
            visible: visible || rejected,
            accept: active && visible && previewIndex !== null,
            reject: active && rejected,
            state: active ? 'active' : null,
            sourceType: engine != null && engine.currentDragged != null && typeof engine.currentDragged.getName === 'function'
                ? engine.currentDragged.getName()
                : null,
            targetId: active && previewIndex !== null
                ? 'dnd-preview'
                : active && rejected
                    ? 'dnd-rejected'
                    : null,
            effectValue: active ? 'move' : null,
            positionMode: active ? 'cursor' : null,
            left: null,
            top: null,
            statusText: null,
            sourceText: null,
            targetText: null,
            effectText: active && rejected ? 'Not allowed' : active ? 'Move' : null
        };
    }

    function getDndPreviewIndex(engine) {
        return engine != null && Number.isInteger(engine.demoFragmentIndex)
            ? engine.demoFragmentIndex
            : null;
    }

    function createDndReport(engine, labels, targetName, extra = {}) {
        let report = {
            tabCount: labels.length,
            labels: labels,
            body: readDndEngineBody(engine, targetName),
            overlay: readDndEngineOverlay(engine),
            previewIndex: getDndPreviewIndex(engine)
        };
        return Object.assign(report, extra);
    }

    function getDndBeforePoint(rect, direction) {
        if (rect == null) {
            return null;
        }

        if (direction === 'horizontal') {
            return {
                centerX: rect.left + Math.max(4, Math.min(12, rect.width / 4)),
                centerY: rect.centerY
            };
        }

        return {
            centerX: rect.centerX,
            centerY: rect.top + Math.max(4, Math.min(12, rect.height / 4))
        };
    }

    function getDndAfterPoint(rect, direction) {
        if (rect == null) {
            return null;
        }

        if (direction === 'horizontal') {
            return {
                centerX: rect.right - Math.max(4, Math.min(12, rect.width / 4)),
                centerY: rect.centerY
            };
        }

        return {
            centerX: rect.centerX,
            centerY: rect.bottom - Math.max(4, Math.min(12, rect.height / 4))
        };
    }

    function styleDndFrame(frame, options = {}) {
        let frameElement = document.getElementById(frame.getId());
        if (!(frameElement instanceof Element)) {
            return null;
        }

        frameElement.style.position = 'fixed';
        frameElement.style.left = options.left || '24px';
        frameElement.style.top = options.top || '24px';
        frameElement.style.width = options.width || '760px';
        frameElement.style.height = options.height || '420px';
        frameElement.style.minHeight = options.height || '420px';
        frameElement.style.zIndex = '1000';
        frameElement.style.background = '#2f3236';
        frameElement.style.overflow = 'hidden';

        let bottom = frameElement.querySelector('[data-ym-role="frame-bottom"]');
        if (bottom instanceof Element) {
            bottom.style.minHeight = options.bottomHeight || '64px';
        }

        return frameElement;
    }

    function completeDndDrop(fixture) {
        let elements = fixture.getElements();
        let target = elements.target;
        if (!(target instanceof Element)) {
            throw new Error('DnD target element not found');
        }

        let targetRect = getRectSnapshot(target);
        let targetPoint = fixture.resolveTargetPoint(targetRect);
        let dataTransfer = createDndDataTransfer('move');
        dispatchDrag(target, 'dragenter', dataTransfer, {
            clientX: targetPoint.centerX,
            clientY: targetPoint.centerY
        });
        dispatchDrag(target, 'dragover', dataTransfer, {
            clientX: targetPoint.centerX,
            clientY: targetPoint.centerY
        });

        let hover = fixture.getReport();

        dispatchDrag(target, 'drop', dataTransfer, {
            clientX: targetPoint.centerX,
            clientY: targetPoint.centerY
        });

        let afterDropElements = fixture.getElements();
        let afterDropElement = afterDropElements.dragendTarget || afterDropElements.source || elements.source;
        if (afterDropElement instanceof Element) {
            dispatchDrag(afterDropElement, 'dragend', dataTransfer, {
                clientX: targetPoint.centerX,
                clientY: targetPoint.centerY
            });
        }

        return {
            hover: hover,
            afterDrop: fixture.getReport()
        };
    }

    function resolveDndPoint(rect, direction, placement) {
        return placement === 'after'
            ? getDndAfterPoint(rect, direction)
            : getDndBeforePoint(rect, direction);
    }

    function completeDndForbiddenThenAllowedDrop(fixture, direction, targetErrorMessage, options = {}) {
        let elements = fixture.getElements();
        let forbiddenTarget = elements.forbiddenTarget;
        let allowedTarget = elements.allowedTarget;
        if (!(forbiddenTarget instanceof Element) || !(allowedTarget instanceof Element)) {
            throw new Error(targetErrorMessage || 'DnD restricted target element not found');
        }

        let forbiddenPlacement = options.forbiddenPlacement || 'before';
        let allowedPlacement = options.allowedPlacement || 'after';
        let dataTransfer = createDndDataTransfer('move');
        let forbiddenRect = getRectSnapshot(forbiddenTarget);
        let forbiddenPoint = resolveDndPoint(forbiddenRect, direction, forbiddenPlacement);
        dispatchDrag(forbiddenTarget, 'dragenter', dataTransfer, {
            clientX: forbiddenPoint.centerX,
            clientY: forbiddenPoint.centerY
        });
        dispatchDrag(forbiddenTarget, 'dragover', dataTransfer, {
            clientX: forbiddenPoint.centerX,
            clientY: forbiddenPoint.centerY
        });
        let forbidden = fixture.getReport();

        let allowedRect = getRectSnapshot(allowedTarget);
        let allowedPoint = resolveDndPoint(allowedRect, direction, allowedPlacement);
        dispatchDrag(allowedTarget, 'dragover', dataTransfer, {
            clientX: allowedPoint.centerX,
            clientY: allowedPoint.centerY
        });
        let hover = fixture.getReport();

        dispatchDrag(allowedTarget, 'drop', dataTransfer, {
            clientX: allowedPoint.centerX,
            clientY: allowedPoint.centerY
        });

        let afterDropElements = fixture.getElements();
        let afterDropElement = afterDropElements.dragendTarget || afterDropElements.source || elements.source;
        if (afterDropElement instanceof Element) {
            dispatchDrag(afterDropElement, 'dragend', dataTransfer, {
                clientX: allowedPoint.centerX,
                clientY: allowedPoint.centerY
            });
        }

        return {
            hover: hover,
            afterDrop: fixture.getReport(),
            extraReports: {
                forbidden: forbidden
            }
        };
    }

    function createRealDndFixtureApi({
        type,
        frame,
        root,
        engine,
        getElements,
        getLabels,
        targetName,
        direction,
        augmentReport,
        cleanup
    }) {
        let fixture = {
            ready: true,
            type: type,
            getElements: getElements,
            getGeometry() {
                let elements = getElements();
                let sourceRect = getRectSnapshot(elements.source);
                let targetRect = getRectSnapshot(elements.target);
                return {
                    sourceId: elements.source ? elements.source.id : null,
                    targetSelector: targetName,
                    source: sourceRect,
                    sourcePoint: this.resolveSourcePoint(sourceRect),
                    target: targetRect,
                    targetPoint: this.resolveTargetPoint(targetRect)
                };
            },
            resolveSourcePoint(sourceRect) {
                return {
                    centerX: sourceRect.centerX,
                    centerY: sourceRect.centerY
                };
            },
            resolveTargetPoint(targetRect) {
                return getDndBeforePoint(targetRect, direction);
            },
            getReport() {
                let report = createDndReport(engine, getLabels(), targetName, {
                    source: getRectSnapshot(getElements().source),
                    target: getRectSnapshot(getElements().target)
                });
                let extra = typeof augmentReport === 'function'
                    ? augmentReport(report)
                    : null;
                return extra != null && typeof extra === 'object'
                    ? Object.assign(report, extra)
                    : report;
            },
            completeDrop() {
                return completeDndDrop(this);
            },
            cleanup() {
                cleanup();
                if (frame != null && typeof frame.setVisible === 'function') {
                    frame.setVisible(false);
                }
                if (root instanceof Element) {
                    root.remove();
                }
                delete window.__CH_REAL_DRAG_FIXTURE__;
                return true;
            }
        };

        window.__CH_REAL_DRAG_FIXTURE__ = fixture;
        return fixture;
    }

    function createDndFixtureReadyResponse(fixture, engine) {
        let geometry = fixture.getGeometry();
        return {
            ready: true,
            sourceId: geometry.sourceId,
            targetSelector: geometry.targetSelector,
            source: geometry.source,
            target: geometry.target,
            targetPoint: geometry.targetPoint,
            ok: geometry.source != null && geometry.target != null && engine != null
        };
    }

    function getDndStripPairLabels(sourceStrip, targetStrip) {
        let sourceLabels = sourceStrip.getItems().map(function (item) {
            return 'source:' + item.getLabel();
        });
        let targetLabels = targetStrip.getItems().map(function (item) {
            return 'target:' + item.getLabel();
        });
        return sourceLabels.concat(targetLabels);
    }

    async function createDndHorizontalStripTransferFixture({
        rootId,
        type,
        sourceItems,
        targetItems,
        sourceId,
        targetName,
        resolveTargetElement,
        waitLabel
    }) {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let sourceStrip = new yoomount.components.HorizontalDndStrip({
            items: sourceItems
        });
        let targetStrip = new yoomount.components.HorizontalDndStrip({
            items: targetItems || []
        });

        frame.addTo('center', sourceStrip);
        frame.addTo('bottom', targetStrip);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '300px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById(sourceId);
            let target = resolveTargetElement(targetStrip);
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: waitLabel
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: type,
            frame: frame,
            root: root,
            engine: engine,
            targetName: targetName,
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById(sourceId),
                    target: resolveTargetElement(targetStrip)
                };
            },
            getLabels() {
                return getDndStripPairLabels(sourceStrip, targetStrip);
            },
            cleanup() {
                sourceStrip.clearItems();
                targetStrip.clearItems();
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndPalettesReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-palettes-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let palettes = factory.create('Palettes');
        let slots = [];

        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd-palette-slot-' + i);
            slot.setPluginId('PalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            slots.push(slot);
            palettes.add(slot);
        }

        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '360px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(slots[4].getId());
            let target = document.getElementById(slots[0].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd palettes reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-palettes-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes/default',
            direction: 'vertical',
            getElements() {
                return {
                    source: document.getElementById('dnd-palette-slot-5'),
                    target: document.getElementById('dnd-palette-slot-1')
                };
            },
            getLabels() {
                return palettes.getSlots().map(function (slot) {
                    return slot.getLabel();
                });
            },
            cleanup() {
                palettes.clearSlots();
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    function getDndPalettePairLabels(sourcePalettes, targetPalettes) {
        let sourceLabels = sourcePalettes.getSlots().map(function (slot) {
            return 'source:' + slot.getLabel();
        });
        let targetLabels = targetPalettes.getSlots().map(function (slot) {
            return 'target:' + slot.getLabel();
        });
        return sourceLabels.concat(targetLabels);
    }

    function getDndDockAreaPanelLabels(leftDockArea, rightDockArea) {
        let left = leftDockArea.getItems().map(function (component) {
            return 'left:' + component.getName();
        });
        let right = rightDockArea.getItems().map(function (component) {
            return 'right:' + component.getName();
        });
        return left.concat(right);
    }

    async function t10RealDndDockAreaTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-dock-area-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let leftDockArea = factory.create('DockArea');
        let rightDockArea = factory.create('DockArea');
        let instruments = factory.create('Instruments');
        let palettes = factory.create('Palettes');

        leftDockArea.setPosition('left');
        rightDockArea.setPosition('right');
        instruments.setPosition('left');
        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        leftDockArea.add(instruments);
        rightDockArea.add(palettes);
        frame.addTo('left', leftDockArea);
        frame.addTo('right', rightDockArea);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '420px'});

        let sourceHandle = palettes.getHtml().get().querySelector('[data-ym-role="panel-drag-handle"]');
        if (sourceHandle instanceof Element) {
            sourceHandle.id = 'dnd-dock-item-palettes-handle';
        }

        await waitFor(function () {
            let source = document.getElementById('dnd-dock-item-palettes-handle');
            let target = instruments.getHtml().get();
            let rootElement = palettes.getHtml().get();
            return source instanceof Element &&
                target instanceof Element &&
                rootElement instanceof Element &&
                rootElement.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd dock area transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-dock-area-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'dock-left/items',
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById('dnd-dock-item-palettes-handle'),
                    target: instruments.getHtml().get(),
                    dragendTarget: palettes.getHtml().get()
                };
            },
            getLabels() {
                return getDndDockAreaPanelLabels(leftDockArea, rightDockArea);
            },
            cleanup() {
            }
        });

        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndDockAreaEmptyTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-dock-area-empty-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let leftDockArea = factory.create('DockArea');
        let rightDockArea = factory.create('DockArea');
        let palettes = factory.create('Palettes');

        leftDockArea.setPosition('left');
        rightDockArea.setPosition('right');
        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        rightDockArea.add(palettes);
        frame.addTo('left', leftDockArea);
        frame.addTo('right', rightDockArea);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '420px'});

        let sourceHandle = palettes.getHtml().get().querySelector('[data-ym-role="panel-drag-handle"]');
        if (sourceHandle instanceof Element) {
            sourceHandle.id = 'dnd-dock-item-palettes-empty-handle';
        }

        await waitFor(function () {
            let source = document.getElementById('dnd-dock-item-palettes-empty-handle');
            let target = leftDockArea.getHtml().get().querySelector('[data-ym-role="dock-area-items"]');
            let rootElement = palettes.getHtml().get();
            return source instanceof Element &&
                target instanceof Element &&
                target.getBoundingClientRect().width > 0 &&
                rootElement instanceof Element &&
                rootElement.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd dock area empty transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-dock-area-empty-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'dock-left-empty/items',
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById('dnd-dock-item-palettes-empty-handle'),
                    target: leftDockArea.getHtml().get().querySelector('[data-ym-role="dock-area-items"]'),
                    dragendTarget: palettes.getHtml().get()
                };
            },
            getLabels() {
                return getDndDockAreaPanelLabels(leftDockArea, rightDockArea);
            },
            cleanup() {
            }
        });

        fixture.resolveTargetPoint = function (targetRect) {
            return {
                centerX: targetRect.left + Math.max(1, targetRect.width / 2),
                centerY: targetRect.top + targetRect.height / 2
            };
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndDockAreaEmptyRightTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-dock-area-empty-right-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let leftDockArea = factory.create('DockArea');
        let rightDockArea = factory.create('DockArea');
        let palettes = factory.create('Palettes');

        leftDockArea.setPosition('left');
        rightDockArea.setPosition('right');
        palettes.setSizeMode('normal');
        palettes.setPosition('left');

        leftDockArea.add(palettes);
        frame.addTo('left', leftDockArea);
        frame.addTo('right', rightDockArea);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '420px'});

        let sourceHandle = palettes.getHtml().get().querySelector('[data-ym-role="panel-drag-handle"]');
        if (sourceHandle instanceof Element) {
            sourceHandle.id = 'dnd-dock-item-palettes-empty-right-handle';
        }

        await waitFor(function () {
            let source = document.getElementById('dnd-dock-item-palettes-empty-right-handle');
            let target = rightDockArea.getHtml().get().querySelector('[data-ym-role="dock-area-items"]');
            let rootElement = palettes.getHtml().get();
            return source instanceof Element &&
                target instanceof Element &&
                target.getBoundingClientRect().width > 0 &&
                rootElement instanceof Element &&
                rootElement.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd dock area empty right transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-dock-area-empty-right-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'dock-right-empty/items',
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById('dnd-dock-item-palettes-empty-right-handle'),
                    target: rightDockArea.getHtml().get().querySelector('[data-ym-role="dock-area-items"]'),
                    dragendTarget: palettes.getHtml().get()
                };
            },
            getLabels() {
                return getDndDockAreaPanelLabels(leftDockArea, rightDockArea);
            },
            cleanup() {
            }
        });

        fixture.resolveTargetPoint = function (targetRect) {
            return {
                centerX: targetRect.left + Math.max(1, targetRect.width / 2),
                centerY: targetRect.top + targetRect.height / 2
            };
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndPalettesTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-palettes-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let sourcePalettes = factory.create('Palettes');
        let targetPalettes = factory.create('Palettes');
        let sourceSlots = [];
        let targetSlots = [];

        sourcePalettes.setSizeMode('normal');
        sourcePalettes.setPosition('left');
        targetPalettes.setSizeMode('normal');
        targetPalettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd-palette-transfer-source-' + i);
            slot.setPluginId('PalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            sourceSlots.push(slot);
            sourcePalettes.add(slot);
        }

        for (let i = 1; i <= 2; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd-palette-transfer-target-' + i);
            slot.setPluginId('TargetPalettePlugin' + i);
            slot.setLabel('Target Palette ' + i);
            targetSlots.push(slot);
            targetPalettes.add(slot);
        }

        frame.addTo('left', sourcePalettes);
        frame.addTo('right', targetPalettes);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(sourceSlots[4].getId());
            let target = document.getElementById(targetSlots[0].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd palettes transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-palettes-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes-transfer/default',
            direction: 'vertical',
            getElements() {
                return {
                    source: document.getElementById('dnd-palette-transfer-source-5'),
                    target: document.getElementById('dnd-palette-transfer-target-1')
                };
            },
            getLabels() {
                return getDndPalettePairLabels(sourcePalettes, targetPalettes);
            },
            cleanup() {
                sourcePalettes.clearSlots();
                targetPalettes.clearSlots();
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndPalettesRejectThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-palettes-reject-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let palettes = factory.create('Palettes');
        let slots = [];

        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd-palette-restricted-slot-' + i);
            slot.setPluginId('RestrictedPalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            slots.push(slot);
            palettes.add(slot);
        }

        let baseDropZone = palettes.getDropZoneProgram('slots');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 1) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        palettes.setDropZoneProgram('slots', restrictedDropZone);

        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '360px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(slots[4].getId());
            let target = document.getElementById(slots[0].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd palettes reject then reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-palettes-reject-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes/default',
            direction: 'vertical',
            getElements() {
                return {
                    source: document.getElementById('dnd-palette-restricted-slot-5'),
                    target: document.getElementById('dnd-palette-restricted-slot-2'),
                    forbiddenTarget: document.getElementById('dnd-palette-restricted-slot-1'),
                    allowedTarget: document.getElementById('dnd-palette-restricted-slot-2')
                };
            },
            getLabels() {
                return palettes.getSlots().map(function (slot) {
                    return slot.getLabel();
                });
            },
            cleanup() {
                palettes.clearSlots();
            }
        });

        fixture.completeDrop = function () {
            return completeDndForbiddenThenAllowedDrop(
                this,
                'vertical',
                'DnD restricted palette target element not found',
                {
                    forbiddenPlacement: 'after',
                    allowedPlacement: 'after'
                }
            );
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndPalettesRejectEndThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-palettes-reject-end-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let palettes = factory.create('Palettes');
        let slots = [];

        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd-palette-end-restricted-slot-' + i);
            slot.setPluginId('EndRestrictedPalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            slots.push(slot);
            palettes.add(slot);
        }

        let baseDropZone = palettes.getDropZoneProgram('slots');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 4) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        palettes.setDropZoneProgram('slots', restrictedDropZone);

        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '360px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(slots[0].getId());
            let target = document.getElementById(slots[4].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd palettes reject end then reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-palettes-reject-end-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes-end/default',
            direction: 'vertical',
            getElements() {
                let target = document.getElementById('dnd-palette-end-restricted-slot-5');
                return {
                    source: document.getElementById('dnd-palette-end-restricted-slot-1'),
                    target: target,
                    forbiddenTarget: target,
                    allowedTarget: target
                };
            },
            getLabels() {
                return palettes.getSlots().map(function (slot) {
                    return slot.getLabel();
                });
            },
            cleanup() {
                palettes.clearSlots();
            }
        });

        fixture.completeDrop = function () {
            return completeDndForbiddenThenAllowedDrop(
                this,
                'vertical',
                'DnD restricted palette end target element not found',
                {
                    forbiddenPlacement: 'after',
                    allowedPlacement: 'before'
                }
            );
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndHorizontalStripReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-horizontal-strip-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let strip = new yoomount.components.HorizontalDndStrip({
            items: [
                {id: 'dnd-strip-alpha', label: 'Alpha'},
                {id: 'dnd-strip-bravo', label: 'Bravo'},
                {id: 'dnd-strip-charlie', label: 'Charlie'},
                {id: 'dnd-strip-delta', label: 'Delta'},
                {id: 'dnd-strip-echo', label: 'Echo'}
            ]
        });

        frame.addTo('bottom', strip);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '240px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById('dnd-strip-echo');
            let target = document.getElementById('dnd-strip-alpha');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd horizontal strip reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-horizontal-strip-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'horizontal-strip/items',
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById('dnd-strip-echo'),
                    target: document.getElementById('dnd-strip-alpha')
                };
            },
            getLabels() {
                return strip.getItems().map(function (item) {
                    return item.getLabel();
                });
            },
            cleanup() {
                strip.clearItems();
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndHorizontalStripRejectThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-horizontal-strip-reject-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let strip = new yoomount.components.HorizontalDndStrip({
            items: [
                {id: 'dnd-strip-restricted-alpha', label: 'Alpha'},
                {id: 'dnd-strip-restricted-bravo', label: 'Bravo'},
                {id: 'dnd-strip-restricted-charlie', label: 'Charlie'},
                {id: 'dnd-strip-restricted-delta', label: 'Delta'},
                {id: 'dnd-strip-restricted-echo', label: 'Echo'}
            ]
        });

        let baseDropZone = strip.getDropZoneProgram('items');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 1) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        strip.setDropZoneProgram('items', restrictedDropZone);

        frame.addTo('bottom', strip);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '240px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById('dnd-strip-restricted-echo');
            let target = document.getElementById('dnd-strip-restricted-alpha');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd horizontal strip reject then reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-horizontal-strip-reject-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'horizontal-strip-reject/items',
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById('dnd-strip-restricted-echo'),
                    target: document.getElementById('dnd-strip-restricted-bravo'),
                    forbiddenTarget: document.getElementById('dnd-strip-restricted-alpha'),
                    allowedTarget: document.getElementById('dnd-strip-restricted-bravo')
                };
            },
            getLabels() {
                return strip.getItems().map(function (item) {
                    return item.getLabel();
                });
            },
            cleanup() {
                strip.clearItems();
            }
        });

        fixture.completeDrop = function () {
            return completeDndForbiddenThenAllowedDrop(
                this,
                'horizontal',
                'DnD restricted horizontal strip target element not found',
                {
                    forbiddenPlacement: 'after',
                    allowedPlacement: 'after'
                }
            );
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndHorizontalStripRejectEndThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-horizontal-strip-reject-end-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let strip = new yoomount.components.HorizontalDndStrip({
            items: [
                {id: 'dnd-strip-end-restricted-alpha', label: 'Alpha'},
                {id: 'dnd-strip-end-restricted-bravo', label: 'Bravo'},
                {id: 'dnd-strip-end-restricted-charlie', label: 'Charlie'},
                {id: 'dnd-strip-end-restricted-delta', label: 'Delta'},
                {id: 'dnd-strip-end-restricted-echo', label: 'Echo'}
            ]
        });

        let baseDropZone = strip.getDropZoneProgram('items');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 4) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        strip.setDropZoneProgram('items', restrictedDropZone);

        frame.addTo('bottom', strip);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '240px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById('dnd-strip-end-restricted-alpha');
            let target = document.getElementById('dnd-strip-end-restricted-echo');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd horizontal strip reject end then reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-horizontal-strip-reject-end-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'horizontal-strip-reject-end/items',
            direction: 'horizontal',
            getElements() {
                let target = document.getElementById('dnd-strip-end-restricted-echo');
                return {
                    source: document.getElementById('dnd-strip-end-restricted-alpha'),
                    target: target,
                    forbiddenTarget: target,
                    allowedTarget: target
                };
            },
            getLabels() {
                return strip.getItems().map(function (item) {
                    return item.getLabel();
                });
            },
            cleanup() {
                strip.clearItems();
            }
        });

        fixture.completeDrop = function () {
            return completeDndForbiddenThenAllowedDrop(
                this,
                'horizontal',
                'DnD restricted horizontal strip end target element not found',
                {
                    forbiddenPlacement: 'after',
                    allowedPlacement: 'before'
                }
            );
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndHorizontalStripTransferFixture() {
        return createDndHorizontalStripTransferFixture({
            rootId: 't10-real-dnd-horizontal-strip-transfer-root',
            type: 't10-real-dnd-horizontal-strip-transfer',
            sourceItems: [
                {id: 'dnd-transfer-source-alpha', label: 'Alpha'},
                {id: 'dnd-transfer-source-bravo', label: 'Bravo'},
                {id: 'dnd-transfer-source-charlie', label: 'Charlie'},
                {id: 'dnd-transfer-source-delta', label: 'Delta'},
                {id: 'dnd-transfer-source-echo', label: 'Echo'}
            ],
            targetItems: [
                {id: 'dnd-transfer-target-alpha', label: 'Target Alpha'},
                {id: 'dnd-transfer-target-bravo', label: 'Target Bravo'}
            ],
            sourceId: 'dnd-transfer-source-echo',
            targetName: 'horizontal-strip-transfer/items',
            resolveTargetElement() {
                return document.getElementById('dnd-transfer-target-alpha');
            },
            waitLabel: 'real dnd horizontal strip transfer fixture'
        });
    }

    async function t10RealDndHorizontalStripEmptyTransferFixture() {
        return createDndHorizontalStripTransferFixture({
            rootId: 't10-real-dnd-horizontal-strip-empty-transfer-root',
            type: 't10-real-dnd-horizontal-strip-empty-transfer',
            sourceItems: [
                {id: 'dnd-empty-transfer-source-alpha', label: 'Alpha'},
                {id: 'dnd-empty-transfer-source-bravo', label: 'Bravo'},
                {id: 'dnd-empty-transfer-source-charlie', label: 'Charlie'},
                {id: 'dnd-empty-transfer-source-delta', label: 'Delta'},
                {id: 'dnd-empty-transfer-source-echo', label: 'Echo'}
            ],
            targetItems: [],
            sourceId: 'dnd-empty-transfer-source-echo',
            targetName: 'horizontal-strip-empty-transfer/items',
            resolveTargetElement(targetStrip) {
                return targetStrip.getRoleTarget('items');
            },
            waitLabel: 'real dnd horizontal strip empty transfer fixture'
        });
    }

    async function t10RealDndTabReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane();

        tabbedPane.setSender({
            sendMessage(message) {
                let body = message != null && message.body != null ? message.body : null;
                return applySmokeTabIntent(tabbedPane, {}, body);
            }
        });

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '260px'});

        addSmokeTab(tabbedPane, null, {title: 'Tab 1'});
        addSmokeTab(tabbedPane, null, {title: 'Tab 2'});
        let third = addSmokeTab(tabbedPane, null, {title: 'Tab 3'});
        selectSmokeTabById(tabbedPane, third.tabId);

        await waitFor(function () {
            let tabs = getSmokeTabs(tabbedPane);
            let source = tabs[2] ? document.getElementById(tabs[2].getId()) : null;
            let target = tabs[0] ? document.getElementById(tabs[0].getId()) : null;
            return tabs.length === 3 &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab reorder fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-container/tabs',
            direction: 'horizontal',
            getElements() {
                let tabs = getSmokeTabs(tabbedPane);
                return {
                    source: tabs[2] ? document.getElementById(tabs[2].getId()) : null,
                    target: tabs[0] ? document.getElementById(tabs[0].getId()) : null
                };
            },
            getLabels() {
                return getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
                    return descriptor.label;
                });
            },
            cleanup() {
                clearTabbedPane(tabbedPane);
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '760px', height: '260px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let target = getTabElement(previewTabs, 'ctx-preview');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabElement(previewTabs, 'ctx-preview'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabGroupOverflowTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-group-overflow-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let previewOffsetLeft = null;

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '820px', height: '280px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });

        for (let i = 1; i <= 10; i++) {
            addSmokeTab(previewTabs, null, {
                contextId: 'ctx-target-' + i,
                title: 'Target ' + i,
                select: i === 1
            });
        }

        function getTabContainer(tabbedPane) {
            return tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
        }

        function getTabStripElement(tabbedPane) {
            let tabContainer = getTabContainer(tabbedPane);
            return tabContainer != null && typeof tabContainer.getRoleTarget === 'function'
                ? tabContainer.getRoleTarget('tabs')
                : null;
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getInlineOffset(tabbedPane, element) {
            let strip = getTabStripElement(tabbedPane);
            if (!(strip instanceof Element) || !(element instanceof Element) || !strip.contains(element)) {
                return null;
            }
            let stripRect = strip.getBoundingClientRect();
            let rect = element.getBoundingClientRect();
            return rect.left - stripRect.left;
        }

        function scrollTargetTabIntoMiddle() {
            let strip = getTabStripElement(previewTabs);
            let target = getTabElement(previewTabs, 'ctx-target-6');
            if (!(strip instanceof Element) || !(target instanceof Element)) {
                return false;
            }
            strip.scrollLeft = Math.max(0, target.offsetLeft - 120);
            return true;
        }

        function isTargetVisible() {
            let strip = getTabStripElement(previewTabs);
            let target = getTabElement(previewTabs, 'ctx-target-6');
            if (!(strip instanceof Element) || !(target instanceof Element)) {
                return false;
            }
            let stripRect = strip.getBoundingClientRect();
            let targetRect = target.getBoundingClientRect();
            return targetRect.left >= stripRect.left &&
                targetRect.right <= stripRect.right;
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let target = getTabElement(previewTabs, 'ctx-target-6');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                scrollTargetTabIntoMiddle() &&
                isTargetVisible();
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab group overflow transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-group-overflow-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-group-overflow-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabElement(previewTabs, 'ctx-target-6'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let ghost = engine != null && engine.demoFragment instanceof Element
                    ? engine.demoFragment
                    : null;
                if (ghost instanceof Element) {
                    previewOffsetLeft = getInlineOffset(previewTabs, ghost);
                }

                let moved = getTabElement(previewTabs, 'ctx-alpha');
                let movedOffsetLeft = getInlineOffset(previewTabs, moved);
                let anchorDelta = Number.isFinite(previewOffsetLeft) && Number.isFinite(movedOffsetLeft)
                    ? Math.abs(movedOffsetLeft - previewOffsetLeft)
                    : null;
                return {
                    previewOffsetLeft: previewOffsetLeft,
                    movedOffsetLeft: movedOffsetLeft,
                    tabGroupOverflowAnchorOk: anchorDelta == null ? null : anchorDelta <= 1
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNewGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-new-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-charlie',
            title: 'Charlie'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-alpha', {
            paneId: 'left',
            position: 'before'
        });
        let leftTabs = moved != null ? moved.group : null;

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-bravo');
            let target = getTabElement(leftTabs, 'ctx-alpha');
            return leftTabs instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab new group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-new-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-new-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-bravo'),
                    target: getTabElement(leftTabs, 'ctx-alpha'),
                    dragendTarget: getTabElement(leftTabs, 'ctx-bravo')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNestedGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-nested-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '420px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-notes',
            title: 'Notes',
            select: false
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-alpha', {
            orientation: 'vertical',
            position: 'after'
        });
        let lowerTabs = moved != null ? moved.group : null;
        let nestedSplitPane = splitPane.getPaneComponents('workspace')[0] || null;

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getRootPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getNestedPaneIds() {
            return nestedSplitPane != null && typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
        }

        function getTabDropzone(tabbedPane) {
            let tabContainer = tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
            return tabContainer != null && typeof tabContainer.getRoleTarget === 'function'
                ? tabContainer.getRoleTarget('tabs')
                : null;
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let lowerLabels = getSmokeTabDescriptors(lowerTabs).map(function (descriptor) {
                return 'lower:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(lowerLabels, previewLabels);
        }

        let engine = getDndEngine(frame);

        await waitFor(function () {
            let source = getTabDragHandleElement(previewTabs, 'ctx-notes');
            let target = getTabElement(lowerTabs, 'ctx-alpha');
            let lowerDropzone = getTabDropzone(lowerTabs);
            let previewDropzone = getTabDropzone(previewTabs);
            return lowerTabs instanceof yoomount.components.TabbedPane &&
                nestedSplitPane instanceof yoomount.components.SplitPane &&
                source instanceof Element &&
                target instanceof Element &&
                lowerDropzone instanceof Element &&
                previewDropzone instanceof Element &&
                engine.contexts.has(lowerDropzone) &&
                engine.contexts.has(previewDropzone) &&
                getTabElement(previewTabs, 'ctx-notes') instanceof Element &&
                getTabElement(previewTabs, 'ctx-notes').getAttribute('draggable') === 'true' &&
                workspaceTabs.getParent() === nestedSplitPane &&
                lowerTabs.getParent() === nestedSplitPane &&
                previewTabs.getParent() === splitPane &&
                getRootPaneIds().join(',') === 'workspace,preview' &&
                getNestedPaneIds().join(',') === 'workspace,workspace-split';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab nested group transfer fixture'
        });

        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-nested-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-nested-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabDragHandleElement(previewTabs, 'ctx-notes'),
                    target: getTabElement(lowerTabs, 'ctx-alpha'),
                    dragendTarget: getTabElement(lowerTabs, 'ctx-notes')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                return {
                    paneIds: getRootPaneIds(),
                    nestedPaneIds: getNestedPaneIds(),
                    workspaceParentOk: workspaceTabs.getParent() === nestedSplitPane,
                    lowerParentOk: lowerTabs.getParent() === nestedSplitPane,
                    previewParentOk: previewTabs.getParent() === splitPane
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(lowerTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabDndCreatedNestedGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(
            yoomount,
            't10-real-dnd-tab-dnd-created-nested-group-transfer-root'
        );
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let currentStep = 0;
        let completedSteps = 0;

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '520px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-charlie',
            title: 'Charlie',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getWorkspaceDropzone() {
            return typeof workspaceTabs.getRoleTarget === 'function'
                ? workspaceTabs.getRoleTarget('editor')
                : null;
        }

        function getNestedSplitPane() {
            let candidate = splitPane.getPaneComponents('workspace')[0] || null;
            return candidate instanceof yoomount.components.SplitPane ? candidate : null;
        }

        function getLowerGroup() {
            let nestedSplitPane = getNestedSplitPane();
            if (!(nestedSplitPane instanceof yoomount.components.SplitPane)) {
                return null;
            }
            let paneIds = typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
            for (let i = 0; i < paneIds.length; i++) {
                if (paneIds[i] === 'workspace') {
                    continue;
                }
                let candidate = nestedSplitPane.getPaneComponents(paneIds[i])[0] || null;
                if (candidate instanceof yoomount.components.TabbedPane) {
                    return candidate;
                }
            }
            return null;
        }

        function getRootPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getNestedPaneIds() {
            let nestedSplitPane = getNestedSplitPane();
            return nestedSplitPane != null && typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let lowerTabs = getLowerGroup();
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let lowerLabels = lowerTabs instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(lowerTabs).map(function (descriptor) {
                    return 'lower:' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(lowerLabels, previewLabels);
        }

        function getCurrentElements() {
            if (currentStep === 0) {
                return {
                    source: getTabDragHandleElement(workspaceTabs, 'ctx-alpha'),
                    target: getWorkspaceDropzone(),
                    dragendTarget: getTabElement(getLowerGroup(), 'ctx-alpha')
                };
            }

            let lowerTabs = getLowerGroup();
            return {
                source: getTabDragHandleElement(workspaceTabs, 'ctx-bravo'),
                target: getTabElement(lowerTabs, 'ctx-alpha'),
                dragendTarget: getTabElement(lowerTabs, 'ctx-bravo')
            };
        }

        let engine = getDndEngine(frame);

        await waitFor(function () {
            let source = getTabDragHandleElement(workspaceTabs, 'ctx-alpha');
            let target = getWorkspaceDropzone();
            return source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getTabElement(workspaceTabs, 'ctx-alpha') instanceof Element &&
                getTabElement(workspaceTabs, 'ctx-bravo') instanceof Element &&
                getTabElement(workspaceTabs, 'ctx-alpha').getAttribute('draggable') === 'true' &&
                engine != null;
        }, {
            timeoutMs: 4000,
            label: 'real dnd dnd-created nested group transfer fixture'
        });

        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-dnd-created-nested-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-dnd-created-nested-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let nestedSplitPane = getNestedSplitPane();
                let lowerTabs = getLowerGroup();
                return {
                    paneIds: getRootPaneIds(),
                    nestedPaneIds: getNestedPaneIds(),
                    workspaceParentOk: nestedSplitPane instanceof yoomount.components.SplitPane &&
                        workspaceTabs.getParent() === nestedSplitPane,
                    lowerParentOk: nestedSplitPane instanceof yoomount.components.SplitPane &&
                        lowerTabs instanceof yoomount.components.TabbedPane &&
                        lowerTabs.getParent() === nestedSplitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sequentialCompletedSteps: completedSteps
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(getLowerGroup());
                clearTabbedPane(previewTabs);
            }
        });
        fixture.useCdpDropSequence = true;
        fixture.getStepCount = function () {
            return 2;
        };
        fixture.completeStep = function () {
            completedSteps++;
            currentStep = Math.min(currentStep + 1, 1);
            return true;
        };
        fixture.resolveTargetPoint = function (targetRect) {
            return currentStep === 0
                ? getDndAfterPoint(targetRect, 'vertical')
                : getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabRuntimeDndCreatedNestedGroupTransferFixture(options) {
        let fixtureOptions = options != null && typeof options === 'object' ? options : {};
        let roundtrip = fixtureOptions.roundtrip === true;
        let yoomount = await getYoomount();
        await ensureSmokeBootstrap();

        const SPLIT_TARGET = {
            pluginId: 'WorkspaceSplit',
            instanceId: 'workspaceSplit'
        };
        const WORKSPACE_TABS_TARGET = {
            pluginId: 'WorkspaceTabs',
            instanceId: 'workspaceTabs'
        };
        const PREVIEW_TABS_TARGET = {
            pluginId: 'PreviewTabs',
            instanceId: 'previewTabs'
        };
        const ALPHA_CONTEXT_ID = 'dnd-runtime-alpha';
        const BRAVO_CONTEXT_ID = 'dnd-runtime-bravo';
        const CHARLIE_CONTEXT_ID = 'dnd-runtime-charlie';

        let debug = await getDebugApi();
        let frame = debug != null &&
            debug.runtime != null &&
            typeof debug.runtime.getFrame === 'function'
            ? debug.runtime.getFrame()
            : null;
        let splitPane = (await getSmokeRuntimeComponent(SPLIT_TARGET, 'workspace split')).component;
        let workspaceTabs = (await getSmokeRuntimeComponent(WORKSPACE_TABS_TARGET, 'workspace tabs')).component;
        let previewTabs = (await getSmokeRuntimeComponent(PREVIEW_TABS_TARGET, 'preview tabs')).component;
        let currentStep = 0;
        let completedSteps = 0;
        let lowerTabs = null;

        function closeContextIfExists(group, contextId) {
            if (group != null &&
                typeof group.hasContext === 'function' &&
                group.hasContext(contextId) &&
                typeof group.closeContext === 'function') {
                group.closeContext(contextId, {force: true});
            }
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getWorkspaceDropzone() {
            return typeof workspaceTabs.getRoleTarget === 'function'
                ? workspaceTabs.getRoleTarget('editor')
                : null;
        }

        function getPaneGroup(paneId) {
            return splitPane != null && typeof splitPane.getPaneComponents === 'function'
                ? splitPane.getPaneComponents(paneId)[0] || null
                : null;
        }

        function getNestedSplitPane() {
            let paneIds = splitPane != null && typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
            for (let i = 0; i < paneIds.length; i++) {
                let candidate = getPaneGroup(paneIds[i]);
                if (candidate instanceof yoomount.components.SplitPane &&
                    typeof candidate.getChildComponents === 'function' &&
                    candidate.getChildComponents().indexOf(workspaceTabs) !== -1) {
                    return candidate;
                }
            }
            return null;
        }

        function getLowerGroup() {
            let nestedSplitPane = getNestedSplitPane();
            if (!(nestedSplitPane instanceof yoomount.components.SplitPane)) {
                return null;
            }
            let paneIds = typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
            for (let i = 0; i < paneIds.length; i++) {
                let candidate = nestedSplitPane.getPaneComponents(paneIds[i])[0] || null;
                if (candidate instanceof yoomount.components.TabbedPane &&
                    candidate !== workspaceTabs &&
                    typeof candidate.hasContext === 'function' &&
                    (candidate.hasContext(ALPHA_CONTEXT_ID) || candidate.hasContext(BRAVO_CONTEXT_ID))) {
                    return candidate;
                }
            }
            return lowerTabs;
        }

        function getRootPaneIds() {
            return splitPane != null && typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getNestedPaneIds() {
            let nestedSplitPane = getNestedSplitPane();
            return nestedSplitPane != null && typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
        }

        function getRelevantGroupLabels() {
            let targetGroup = getLowerGroup();
            let labels = [];
            let relevantContextIds = [ALPHA_CONTEXT_ID, BRAVO_CONTEXT_ID, CHARLIE_CONTEXT_ID];
            collectRelevantGroupLabels(workspaceTabs, 'workspace', relevantContextIds, labels);
            collectRelevantGroupLabels(targetGroup, 'lower', relevantContextIds, labels);
            if (previewTabs != null) {
                labels.push('preview:present');
            }
            return labels;
        }

        function collectRelevantGroupLabels(tabbedPane, prefix, contextIds, labels) {
            if (!(tabbedPane instanceof yoomount.components.TabbedPane)) {
                return;
            }

            let descriptors = getSmokeTabDescriptors(tabbedPane);
            for (let i = 0; i < descriptors.length; i++) {
                let descriptor = descriptors[i];
                if (descriptor == null || contextIds.indexOf(descriptor.contextId) === -1) {
                    continue;
                }
                labels.push(prefix + ':' + descriptor.label);
            }
        }

        function getCurrentElements() {
            if (currentStep === 0) {
                return {
                    source: getTabDragHandleElement(workspaceTabs, ALPHA_CONTEXT_ID),
                    target: getWorkspaceDropzone(),
                    dragendTarget: getTabElement(getLowerGroup(), ALPHA_CONTEXT_ID)
                };
            }

            if (roundtrip && currentStep === 2) {
                lowerTabs = getLowerGroup();
                return {
                    source: getTabDragHandleElement(lowerTabs, ALPHA_CONTEXT_ID),
                    target: getTabElement(workspaceTabs, CHARLIE_CONTEXT_ID),
                    dragendTarget: getTabElement(workspaceTabs, ALPHA_CONTEXT_ID)
                };
            }

            lowerTabs = getLowerGroup();
            return {
                source: getTabDragHandleElement(workspaceTabs, BRAVO_CONTEXT_ID),
                target: getTabElement(lowerTabs, ALPHA_CONTEXT_ID),
                dragendTarget: getTabElement(lowerTabs, BRAVO_CONTEXT_ID)
            };
        }

        function describeTabDndState(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            let root = getTabElement(tabbedPane, contextId);
            let handle = getTabDragHandleElement(tabbedPane, contextId);
            let rootRect = root instanceof Element ? getRectSnapshot(root) : null;
            let handleRect = handle instanceof Element ? getRectSnapshot(handle) : null;
            let point = handleRect != null
                ? {
                    x: handleRect.centerX,
                    y: handleRect.centerY
                }
                : rootRect != null
                    ? {
                        x: rootRect.centerX,
                        y: rootRect.centerY
                    }
                    : null;
            let elementAtPoint = point != null
                ? document.elementFromPoint(point.x, point.y)
                : null;
            let draghandleElements = tab != null && Array.isArray(tab.draghandleElements)
                ? tab.draghandleElements
                : [];

            return {
                contextId: contextId,
                componentFound: tab != null,
                componentId: tab != null && typeof tab.getId === 'function' ? tab.getId() : null,
                rootId: root instanceof Element ? root.id : null,
                rootConnected: root instanceof Element ? root.isConnected : false,
                rootDraggable: root instanceof Element ? root.getAttribute('draggable') : null,
                runtimeRootMatchesDom: tab != null && root instanceof Element ? tab.draggableElement === root : false,
                runtimeRootConnected: tab != null && tab.draggableElement instanceof Element
                    ? tab.draggableElement.isConnected
                    : false,
                handleConnected: handle instanceof Element ? handle.isConnected : false,
                handleMatchesRuntime: draghandleElements.indexOf(handle) !== -1,
                runtimeHandleCount: draghandleElements.length,
                elementAtPointId: elementAtPoint instanceof Element ? elementAtPoint.id : null,
                elementAtPointRole: elementAtPoint instanceof Element &&
                    elementAtPoint.dataset != null &&
                    typeof elementAtPoint.dataset.ymRole === 'string'
                    ? elementAtPoint.dataset.ymRole
                    : null,
                elementAtPointInsideRoot: root instanceof Element &&
                    elementAtPoint instanceof Element &&
                    (elementAtPoint === root || root.contains(elementAtPoint)),
                elementAtPointInsideHandle: handle instanceof Element &&
                    elementAtPoint instanceof Element &&
                    (elementAtPoint === handle || handle.contains(elementAtPoint))
            };
        }

        function getRuntimeDndDiagnostics() {
            return {
                currentStep: currentStep,
                currentDragged: engine != null &&
                    engine.currentDragged != null &&
                    typeof engine.currentDragged.getId === 'function'
                    ? engine.currentDragged.getId()
                    : null,
                currentDataDragged: engine != null &&
                    engine.currentDataDragged != null &&
                    typeof engine.currentDataDragged.getId === 'function'
                    ? engine.currentDataDragged.getId()
                    : null,
                dragHandleComponent: engine != null &&
                    engine.dragHandleComponent != null &&
                    typeof engine.dragHandleComponent.getId === 'function'
                    ? engine.dragHandleComponent.getId()
                    : null,
                noDragComponent: engine != null &&
                    engine.noDragComponent != null &&
                    typeof engine.noDragComponent.getId === 'function'
                    ? engine.noDragComponent.getId()
                    : null,
                alpha: describeTabDndState(workspaceTabs, ALPHA_CONTEXT_ID),
                bravo: describeTabDndState(workspaceTabs, BRAVO_CONTEXT_ID),
                lowerAlpha: describeTabDndState(getLowerGroup(), ALPHA_CONTEXT_ID),
                lowerBravo: describeTabDndState(getLowerGroup(), BRAVO_CONTEXT_ID)
            };
        }

        function describeOverflowTriggerState(label, tabbedPane) {
            let tabContainer = tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
            let root = tabContainer != null && typeof tabContainer.getId === 'function'
                ? document.getElementById(tabContainer.getId())
                : null;
            let host = root instanceof Element
                ? root.querySelector('[data-ym-role="tabs-overflow-space"]')
                : null;
            let triggers = host instanceof Element
                ? host.querySelectorAll('[data-ym-role="tabs-overflow-trigger"]')
                : [];
            return {
                label: label,
                rootId: root instanceof Element ? root.id : null,
                hostFound: host instanceof Element,
                triggerCount: triggers.length
            };
        }

        function getOverflowTriggerStats() {
            let groups = [
                describeOverflowTriggerState('workspace', workspaceTabs),
                describeOverflowTriggerState('lower', getLowerGroup()),
                describeOverflowTriggerState('preview', previewTabs)
            ];
            let maxTriggerCount = 0;
            for (let i = 0; i < groups.length; i++) {
                if (Number.isInteger(groups[i].triggerCount) && groups[i].triggerCount > maxTriggerCount) {
                    maxTriggerCount = groups[i].triggerCount;
                }
            }
            return {
                maxOverflowTriggerCount: maxTriggerCount,
                overflowTriggerGroups: groups
            };
        }

        styleDndFrame(frame, {width: '1180px', height: '620px'});

        [ALPHA_CONTEXT_ID, BRAVO_CONTEXT_ID, CHARLIE_CONTEXT_ID].forEach(function (contextId) {
            closeContextIfExists(workspaceTabs, contextId);
        });
        if (typeof workspaceTabs.openContext === 'function') {
            workspaceTabs.openContext({
                contextId: ALPHA_CONTEXT_ID,
                title: 'Runtime Alpha',
                content: new yoomount.components.TopBar(),
                select: false
            });
            workspaceTabs.openContext({
                contextId: BRAVO_CONTEXT_ID,
                title: 'Runtime Bravo',
                content: new yoomount.components.TopBar(),
                select: false
            });
            workspaceTabs.openContext({
                contextId: CHARLIE_CONTEXT_ID,
                title: 'Runtime Charlie',
                content: new yoomount.components.TopBar(),
                select: true
            });
        }

        let engine = frame != null && typeof frame.getUI === 'function' && frame.getUI() != null
            ? frame.getUI().getDragEngine()
            : null;

        await waitFor(function () {
            let source = getTabDragHandleElement(workspaceTabs, ALPHA_CONTEXT_ID);
            let target = getWorkspaceDropzone();
            return source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getTabElement(workspaceTabs, ALPHA_CONTEXT_ID) instanceof Element &&
                getTabElement(workspaceTabs, BRAVO_CONTEXT_ID) instanceof Element &&
                getTabElement(workspaceTabs, ALPHA_CONTEXT_ID).getAttribute('draggable') === 'true' &&
                engine != null;
        }, {
            timeoutMs: 8000,
            label: 'real dnd runtime dnd-created nested group transfer fixture'
        });

        let fixture = createRealDndFixtureApi({
            type: fixtureOptions.type || 't10-real-dnd-tab-runtime-dnd-created-nested-group-transfer',
            frame: null,
            root: null,
            engine: engine,
            targetName: fixtureOptions.targetName || 'tab-runtime-dnd-created-nested-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getRelevantGroupLabels();
            },
            augmentReport() {
                let nestedSplitPane = getNestedSplitPane();
                let targetGroup = getLowerGroup();
                let overflowTriggerStats = getOverflowTriggerStats();
                return {
                    paneIds: getRootPaneIds(),
                    nestedPaneIds: getNestedPaneIds(),
                    workspaceParentOk: nestedSplitPane instanceof yoomount.components.SplitPane &&
                        workspaceTabs.getParent() === nestedSplitPane,
                    lowerParentOk: nestedSplitPane instanceof yoomount.components.SplitPane &&
                        targetGroup instanceof yoomount.components.TabbedPane &&
                        targetGroup.getParent() === nestedSplitPane,
                    previewParentOk: previewTabs != null,
                    sequentialCompletedSteps: completedSteps,
                    maxOverflowTriggerCount: overflowTriggerStats.maxOverflowTriggerCount,
                    overflowTriggerGroups: overflowTriggerStats.overflowTriggerGroups,
                    dndDiagnostics: getRuntimeDndDiagnostics()
                };
            },
            cleanup() {
                let targetGroup = getLowerGroup();
                [ALPHA_CONTEXT_ID, BRAVO_CONTEXT_ID, CHARLIE_CONTEXT_ID].forEach(function (contextId) {
                    closeContextIfExists(workspaceTabs, contextId);
                    closeContextIfExists(targetGroup, contextId);
                });
            }
        });
        fixture.useCdpDropSequence = true;
        fixture.getStepCount = function () {
            return roundtrip ? 3 : 2;
        };
        fixture.completeStep = function () {
            completedSteps++;
            currentStep = Math.min(currentStep + 1, roundtrip ? 2 : 1);
            lowerTabs = getLowerGroup();
            return true;
        };
        fixture.resolveTargetPoint = function (targetRect) {
            return currentStep === 0
                ? getDndAfterPoint(targetRect, 'vertical')
                : getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabRuntimeDndCreatedNestedGroupRoundtripFixture() {
        return t10RealDndTabRuntimeDndCreatedNestedGroupTransferFixture({
            roundtrip: true,
            type: 't10-real-dnd-tab-runtime-dnd-created-nested-group-roundtrip',
            targetName: 'tab-runtime-dnd-created-nested-group-roundtrip/tabs'
        });
    }

    async function t10RealDndTabNestedWorkspaceSplitDropFixture(options = {}) {
        let fixtureOptions = options != null && typeof options === 'object' ? options : {};
        let roundtrip = fixtureOptions.roundtrip === true;
        let currentStep = 0;
        let completedSteps = 0;
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(
            yoomount,
            fixtureOptions.rootId || 't10-real-dnd-tab-nested-workspace-split-drop-root'
        );
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '520px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-notes',
            title: 'Notes'
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-alpha', {
            orientation: 'vertical',
            position: 'after'
        });
        let lowerTabs = moved != null ? moved.group : null;
        let nestedSplitPane = splitPane.getPaneComponents('workspace')[0] || null;

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getLowerWorkspaceDropzone() {
            return lowerTabs != null && typeof lowerTabs.getRoleTarget === 'function'
                ? lowerTabs.getRoleTarget('editor')
                : null;
        }

        function getRootPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getNestedPaneIds() {
            return nestedSplitPane != null && typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
        }

        function getLowerSplitGroup() {
            let paneId = getNestedPaneIds().filter(function (id) {
                return id !== 'workspace' && id !== 'workspace-split';
            })[0];
            let candidate = paneId != null && nestedSplitPane != null
                ? nestedSplitPane.getPaneComponents(paneId)[0]
                : null;
            return candidate instanceof yoomount.components.TabbedPane ? candidate : null;
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let lowerLabels = getSmokeTabDescriptors(lowerTabs).map(function (descriptor) {
                return 'lower:' + descriptor.label;
            });
            let lowerSplitGroup = getLowerSplitGroup();
            let lowerSplitLabels = lowerSplitGroup instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(lowerSplitGroup).map(function (descriptor) {
                    return 'lower-split:' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(lowerLabels, lowerSplitLabels, previewLabels);
        }

        function getCurrentElements() {
            if (roundtrip && currentStep === 1) {
                let lowerSplitGroup = getLowerSplitGroup();
                return {
                    source: getTabDragHandleElement(lowerSplitGroup, 'ctx-notes'),
                    target: getTabElement(lowerTabs, 'ctx-alpha'),
                    dragendTarget: getTabElement(lowerTabs, 'ctx-notes')
                };
            }

            let lowerSplitGroup = getLowerSplitGroup();
            return {
                source: getTabDragHandleElement(previewTabs, 'ctx-notes'),
                target: getLowerWorkspaceDropzone(),
                dragendTarget: lowerSplitGroup instanceof yoomount.components.TabbedPane
                    ? getTabElement(lowerSplitGroup, 'ctx-notes')
                    : getTabElement(previewTabs, 'ctx-notes')
            };
        }

        let engine = getDndEngine(frame);

        await waitFor(function () {
            let source = getTabDragHandleElement(previewTabs, 'ctx-notes');
            let target = getLowerWorkspaceDropzone();
            return lowerTabs instanceof yoomount.components.TabbedPane &&
                nestedSplitPane instanceof yoomount.components.SplitPane &&
                source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getTabElement(previewTabs, 'ctx-notes') instanceof Element &&
                getTabElement(previewTabs, 'ctx-notes').getAttribute('draggable') === 'true' &&
                workspaceTabs.getParent() === nestedSplitPane &&
                lowerTabs.getParent() === nestedSplitPane &&
                previewTabs.getParent() === splitPane &&
                getRootPaneIds().join(',') === 'workspace,preview' &&
                getNestedPaneIds().join(',') === 'workspace,workspace-split';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab nested workspace split drop fixture'
        });

        let fixture = createRealDndFixtureApi({
            type: fixtureOptions.type || 't10-real-dnd-tab-nested-workspace-split-drop',
            frame: frame,
            root: root,
            engine: engine,
            targetName: fixtureOptions.targetName || 'tab-nested-workspace-split/lower-workspace',
            direction: 'vertical',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let lowerSplitGroup = getLowerSplitGroup();
                let roundtripCompleted = roundtrip && completedSteps >= 2;
                return {
                    paneIds: getRootPaneIds(),
                    nestedPaneIds: getNestedPaneIds(),
                    lowerSplitCreated: lowerSplitGroup instanceof yoomount.components.TabbedPane,
                    workspaceParentOk: workspaceTabs.getParent() === nestedSplitPane,
                    lowerParentOk: lowerTabs.getParent() === nestedSplitPane,
                    lowerSplitParentOk: lowerSplitGroup instanceof yoomount.components.TabbedPane &&
                        lowerSplitGroup.getParent() === nestedSplitPane,
                    lowerSplitRemoved: roundtrip
                        ? roundtripCompleted &&
                            !(lowerSplitGroup instanceof yoomount.components.TabbedPane) &&
                            lowerTabs.getParent() === nestedSplitPane
                        : undefined,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    nestedVerticalRoundtripCompletedSteps: roundtrip ? completedSteps : undefined
                };
            },
            cleanup() {
                let lowerSplitGroup = getLowerSplitGroup();
                if (lowerSplitGroup instanceof yoomount.components.TabbedPane) {
                    clearTabbedPane(lowerSplitGroup);
                }
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(lowerTabs);
                clearTabbedPane(previewTabs);
            }
        });
        if (roundtrip) {
            fixture.useCdpDropSequence = true;
            fixture.getStepCount = function () {
                return 2;
            };
            fixture.completeStep = function () {
                completedSteps++;
                currentStep = Math.min(currentStep + 1, 1);
                return true;
            };
        }
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, roundtrip && currentStep === 1
                ? 'horizontal'
                : 'vertical');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNestedWorkspaceSplitRoundtripFixture() {
        return t10RealDndTabNestedWorkspaceSplitDropFixture({
            roundtrip: true,
            rootId: 't10-real-dnd-tab-nested-workspace-split-roundtrip-root',
            type: 't10-real-dnd-tab-nested-workspace-split-roundtrip',
            targetName: 'tab-nested-workspace-split-roundtrip/lower-workspace'
        });
    }

    async function t10RealDndTabNestedWorkspaceSplitSizeCollisionFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(
            yoomount,
            't10-real-dnd-tab-nested-workspace-split-size-collision-root'
        );
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            orientation: 'horizontal',
            collapseSinglePane: false,
            panes: [
                {
                    id: 'start',
                    sizePx: 360,
                    minSizePx: 80
                },
                {
                    id: 'end',
                    sizePx: 320,
                    minSizePx: 80
                },
                {
                    id: 'end-split',
                    sizePx: 260,
                    minSizePx: 80
                }
            ]
        });
        let sourceTabs = new yoomount.components.TabbedPane();
        let targetTabs = new yoomount.components.TabbedPane();
        let siblingTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('start', sourceTabs);
        splitPane.addTo('end', targetTabs);
        splitPane.addTo('end-split', siblingTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '1180px', height: '520px'});

        addSmokeTab(sourceTabs, null, {
            contextId: 'ctx-markdown',
            title: 'Markdown',
            select: false
        });
        addSmokeTab(sourceTabs, null, {
            contextId: 'ctx-notes',
            title: 'Notes'
        });
        addSmokeTab(targetTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });
        addSmokeTab(siblingTabs, null, {
            contextId: 'ctx-overview',
            title: 'Overview'
        });

        let beforeOuterSizes = getOuterPaneSizes();

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getTargetWorkspaceDropzone() {
            return typeof targetTabs.getRoleTarget === 'function'
                ? targetTabs.getRoleTarget('editor')
                : null;
        }

        function getRootPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getNestedSplitPane() {
            let candidate = splitPane.getPaneComponents('end')[0] || null;
            return candidate instanceof yoomount.components.SplitPane ? candidate : null;
        }

        function getNestedPaneIds() {
            let nestedSplitPane = getNestedSplitPane();
            return nestedSplitPane != null && typeof nestedSplitPane.getPaneIds === 'function'
                ? nestedSplitPane.getPaneIds()
                : [];
        }

        function getMovedGroup() {
            let nestedSplitPane = getNestedSplitPane();
            let candidate = nestedSplitPane != null
                ? nestedSplitPane.getPaneComponents('end-split')[0] || null
                : null;
            return candidate instanceof yoomount.components.TabbedPane ? candidate : null;
        }

        function getOuterPaneSizes() {
            return {
                start: splitPane.getPaneSizePx('start'),
                end: splitPane.getPaneSizePx('end'),
                endSplit: splitPane.getPaneSizePx('end-split')
            };
        }

        function outerPaneSizesPreserved() {
            let after = getOuterPaneSizes();
            return after.start === beforeOuterSizes.start &&
                after.end === beforeOuterSizes.end &&
                after.endSplit === beforeOuterSizes.endSplit;
        }

        function getGroupLabels() {
            let sourceLabels = getSmokeTabDescriptors(sourceTabs).map(function (descriptor) {
                return 'source:' + descriptor.label;
            });
            let targetLabels = getSmokeTabDescriptors(targetTabs).map(function (descriptor) {
                return 'target:' + descriptor.label;
            });
            let movedGroup = getMovedGroup();
            let movedLabels = movedGroup instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(movedGroup).map(function (descriptor) {
                    return 'moved:' + descriptor.label;
                })
                : [];
            let siblingLabels = getSmokeTabDescriptors(siblingTabs).map(function (descriptor) {
                return 'sibling:' + descriptor.label;
            });
            return sourceLabels.concat(targetLabels, movedLabels, siblingLabels);
        }

        function getCurrentElements() {
            let movedGroup = getMovedGroup();
            return {
                source: getTabDragHandleElement(sourceTabs, 'ctx-notes'),
                target: getTargetWorkspaceDropzone(),
                dragendTarget: movedGroup instanceof yoomount.components.TabbedPane
                    ? getTabElement(movedGroup, 'ctx-notes')
                    : getTabElement(sourceTabs, 'ctx-notes')
            };
        }

        let engine = getDndEngine(frame);

        await waitFor(function () {
            let source = getTabDragHandleElement(sourceTabs, 'ctx-notes');
            let target = getTargetWorkspaceDropzone();
            return source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getRootPaneIds().join(',') === 'start,end,end-split' &&
                sourceTabs.getParent() === splitPane &&
                targetTabs.getParent() === splitPane &&
                siblingTabs.getParent() === splitPane;
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab nested workspace split size collision fixture'
        });

        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-nested-workspace-split-size-collision',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-nested-workspace-split-size-collision/target-workspace',
            direction: 'vertical',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let nestedSplitPane = getNestedSplitPane();
                let movedGroup = getMovedGroup();
                return {
                    paneIds: getRootPaneIds(),
                    nestedPaneIds: getNestedPaneIds(),
                    outerPaneSizesBefore: beforeOuterSizes,
                    outerPaneSizesAfter: getOuterPaneSizes(),
                    outerPaneSizesPreserved: outerPaneSizesPreserved(),
                    nestedSplitCreated: nestedSplitPane instanceof yoomount.components.SplitPane,
                    nestedSplitOrientation: nestedSplitPane instanceof yoomount.components.SplitPane
                        ? nestedSplitPane.getOrientation()
                        : null,
                    sourceParentOk: sourceTabs.getParent() === splitPane,
                    targetParentOk: targetTabs.getParent() === nestedSplitPane,
                    movedParentOk: movedGroup instanceof yoomount.components.TabbedPane &&
                        movedGroup.getParent() === nestedSplitPane,
                    siblingParentOk: siblingTabs.getParent() === splitPane
                };
            },
            cleanup() {
                let movedGroup = getMovedGroup();
                if (movedGroup instanceof yoomount.components.TabbedPane) {
                    clearTabbedPane(movedGroup);
                }
                clearTabbedPane(sourceTabs);
                clearTabbedPane(targetTabs);
                clearTabbedPane(siblingTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'vertical');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNestedWorkspaceHorizontalSplitDropFixture(options = {}) {
        let fixtureOptions = options != null && typeof options === 'object' ? options : {};
        let roundtrip = fixtureOptions.roundtrip === true;
        let mixedTransfer = fixtureOptions.mixedTransfer === true;
        let currentStep = 0;
        let completedSteps = 0;
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(
            yoomount,
            fixtureOptions.rootId || 't10-real-dnd-tab-nested-workspace-horizontal-split-drop-root'
        );
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '520px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-charlie',
            title: 'Charlie'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-alpha', {
            orientation: 'vertical',
            position: 'after'
        });
        let lowerTabs = moved != null ? moved.group : null;
        let verticalSplitPane = splitPane.getPaneComponents('workspace')[0] || null;

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getWorkspaceDropzone() {
            return typeof workspaceTabs.getRoleTarget === 'function'
                ? workspaceTabs.getRoleTarget('editor')
                : null;
        }

        function getRootPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getVerticalPaneIds() {
            return verticalSplitPane != null && typeof verticalSplitPane.getPaneIds === 'function'
                ? verticalSplitPane.getPaneIds()
                : [];
        }

        function getHorizontalSplitPane() {
            let candidate = verticalSplitPane instanceof yoomount.components.SplitPane &&
                verticalSplitPane.getParent() != null
                ? verticalSplitPane.getPaneComponents('workspace')[0] || null
                : null;
            if (candidate instanceof yoomount.components.SplitPane && candidate.getOrientation() === 'horizontal') {
                return candidate;
            }

            let rootWorkspace = splitPane.getPaneComponents('workspace')[0] || null;
            return rootWorkspace instanceof yoomount.components.SplitPane &&
                rootWorkspace.getOrientation() === 'horizontal'
                ? rootWorkspace
                : null;
        }

        function getHorizontalPaneIds() {
            let horizontalSplitPane = getHorizontalSplitPane();
            return horizontalSplitPane != null && typeof horizontalSplitPane.getPaneIds === 'function'
                ? horizontalSplitPane.getPaneIds()
                : [];
        }

        function getRightGroup() {
            let horizontalSplitPane = getHorizontalSplitPane();
            let candidate = horizontalSplitPane != null
                ? horizontalSplitPane.getPaneComponents('workspace-split')[0] || null
                : null;
            return candidate instanceof yoomount.components.TabbedPane ? candidate : null;
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let rightGroup = getRightGroup();
            let rightLabels = rightGroup instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(rightGroup).map(function (descriptor) {
                    return 'right:' + descriptor.label;
                })
                : [];
            let lowerLabels = getSmokeTabDescriptors(lowerTabs).map(function (descriptor) {
                return 'lower:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(rightLabels, lowerLabels, previewLabels);
        }

        function getCurrentElements() {
            if (mixedTransfer && currentStep === 1) {
                let rightGroup = getRightGroup();
                return {
                    source: getTabDragHandleElement(lowerTabs, 'ctx-alpha'),
                    target: getTabElement(rightGroup, 'ctx-bravo'),
                    dragendTarget: getTabElement(rightGroup, 'ctx-alpha')
                };
            }

            if (roundtrip && currentStep === 1) {
                let rightGroup = getRightGroup();
                return {
                    source: getTabDragHandleElement(rightGroup, 'ctx-bravo'),
                    target: getTabElement(workspaceTabs, 'ctx-charlie'),
                    dragendTarget: getTabElement(workspaceTabs, 'ctx-bravo')
                };
            }

            let rightGroup = getRightGroup();
            return {
                source: getTabDragHandleElement(workspaceTabs, 'ctx-bravo'),
                target: getWorkspaceDropzone(),
                dragendTarget: rightGroup instanceof yoomount.components.TabbedPane
                    ? getTabElement(rightGroup, 'ctx-bravo')
                    : getTabElement(workspaceTabs, 'ctx-bravo')
            };
        }

        let engine = getDndEngine(frame);

        await waitFor(function () {
            let source = getTabDragHandleElement(workspaceTabs, 'ctx-bravo');
            let target = getWorkspaceDropzone();
            return lowerTabs instanceof yoomount.components.TabbedPane &&
                verticalSplitPane instanceof yoomount.components.SplitPane &&
                verticalSplitPane.getOrientation() === 'vertical' &&
                source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getTabElement(workspaceTabs, 'ctx-bravo') instanceof Element &&
                getTabElement(workspaceTabs, 'ctx-bravo').getAttribute('draggable') === 'true' &&
                workspaceTabs.getParent() === verticalSplitPane &&
                lowerTabs.getParent() === verticalSplitPane &&
                previewTabs.getParent() === splitPane &&
                getRootPaneIds().join(',') === 'workspace,preview' &&
                getVerticalPaneIds().join(',') === 'workspace,workspace-split';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab nested workspace horizontal split drop fixture'
        });

        let fixture = createRealDndFixtureApi({
            type: fixtureOptions.type || 't10-real-dnd-tab-nested-workspace-horizontal-split-drop',
            frame: frame,
            root: root,
            engine: engine,
            targetName: fixtureOptions.targetName || 'tab-nested-workspace-horizontal-split/workspace',
            direction: 'horizontal',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let horizontalSplitPane = getHorizontalSplitPane();
                let rightGroup = getRightGroup();
                let roundtripCompleted = roundtrip && completedSteps >= 2;
                let mixedTransferCompleted = mixedTransfer && completedSteps >= 2;
                let verticalSplitAttached = verticalSplitPane instanceof yoomount.components.SplitPane &&
                    verticalSplitPane.getParent() != null;
                return {
                    paneIds: getRootPaneIds(),
                    nestedPaneIds: getVerticalPaneIds(),
                    horizontalPaneIds: getHorizontalPaneIds(),
                    horizontalSplitCreated: horizontalSplitPane instanceof yoomount.components.SplitPane,
                    horizontalSplitOrientation: horizontalSplitPane instanceof yoomount.components.SplitPane
                        ? horizontalSplitPane.getOrientation()
                        : null,
                    workspaceParentOk: mixedTransferCompleted
                        ? horizontalSplitPane instanceof yoomount.components.SplitPane &&
                            workspaceTabs.getParent() === horizontalSplitPane
                        : roundtripCompleted
                        ? workspaceTabs.getParent() === verticalSplitPane
                        : horizontalSplitPane instanceof yoomount.components.SplitPane &&
                            workspaceTabs.getParent() === horizontalSplitPane,
                    rightParentOk: horizontalSplitPane instanceof yoomount.components.SplitPane &&
                        rightGroup instanceof yoomount.components.TabbedPane &&
                        rightGroup.getParent() === horizontalSplitPane,
                    horizontalSplitRemoved: roundtrip
                        ? roundtripCompleted &&
                            !(horizontalSplitPane instanceof yoomount.components.SplitPane) &&
                            workspaceTabs.getParent() === verticalSplitPane
                        : undefined,
                    lowerParentOk: mixedTransferCompleted
                        ? lowerTabs.getParent() == null
                        : lowerTabs.getParent() === verticalSplitPane,
                    lowerParentRemoved: mixedTransfer ? lowerTabs.getParent() == null : undefined,
                    verticalSplitRemoved: mixedTransfer
                        ? mixedTransferCompleted &&
                            !verticalSplitAttached &&
                            horizontalSplitPane instanceof yoomount.components.SplitPane &&
                            horizontalSplitPane.getParent() === splitPane
                        : undefined,
                    rootWorkspaceIsHorizontalSplit: mixedTransfer
                        ? splitPane.getPaneComponents('workspace')[0] === horizontalSplitPane
                        : undefined,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    nestedHorizontalRoundtripCompletedSteps: roundtrip ? completedSteps : undefined,
                    nestedMixedTransferCompletedSteps: mixedTransfer ? completedSteps : undefined
                };
            },
            cleanup() {
                let rightGroup = getRightGroup();
                if (rightGroup instanceof yoomount.components.TabbedPane) {
                    clearTabbedPane(rightGroup);
                }
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(lowerTabs);
                clearTabbedPane(previewTabs);
            }
        });
        if (roundtrip || mixedTransfer) {
            fixture.useCdpDropSequence = true;
            fixture.getStepCount = function () {
                return 2;
            };
            fixture.completeStep = function () {
                completedSteps++;
                currentStep = Math.min(currentStep + 1, 1);
                return true;
            };
        }
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNestedWorkspaceMixedTransferFixture() {
        return t10RealDndTabNestedWorkspaceHorizontalSplitDropFixture({
            mixedTransfer: true,
            rootId: 't10-real-dnd-tab-nested-workspace-mixed-transfer-root',
            type: 't10-real-dnd-tab-nested-workspace-mixed-transfer',
            targetName: 'tab-nested-workspace-mixed-transfer/tabs'
        });
    }

    async function t10RealDndTabNestedWorkspaceHorizontalSplitRoundtripFixture() {
        return t10RealDndTabNestedWorkspaceHorizontalSplitDropFixture({
            roundtrip: true,
            rootId: 't10-real-dnd-tab-nested-workspace-horizontal-split-roundtrip-root',
            type: 't10-real-dnd-tab-nested-workspace-horizontal-split-roundtrip',
            targetName: 'tab-nested-workspace-horizontal-split-roundtrip/workspace'
        });
    }

    async function t10RealDndTabWorkspaceSplitDropFixture(options = {}) {
        let yoomount = await getYoomount();
        let orientation = options.orientation === 'vertical' ? 'vertical' : 'horizontal';
        let transferAfterSplit = options.transferAfterSplit === true;
        let currentStep = 0;
        let completedSteps = 0;
        let host = await createStandaloneFrameRoot(
            yoomount,
            options.rootId || 't10-real-dnd-tab-workspace-split-drop-root'
        );
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            orientation: orientation,
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, orientation === 'vertical'
            ? {width: '520px', height: '520px'}
            : {width: '860px', height: '260px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getWorkspaceDropzone() {
            return typeof workspaceTabs.getRoleTarget === 'function'
                ? workspaceTabs.getRoleTarget('editor')
                : null;
        }

        function getWorkspaceShield() {
            let dropzone = getWorkspaceDropzone();
            return dropzone instanceof Element
                ? dropzone.querySelector('[data-ym-role="workspace-dnd-shield"]')
                : null;
        }

        function installWorkspaceIframeProbe() {
            let dropzone = getWorkspaceDropzone();
            if (!(dropzone instanceof Element)) {
                return false;
            }

            let iframe = document.createElement('iframe');
            iframe.setAttribute('title', 'Workspace DnD shield probe');
            iframe.setAttribute('data-ym-role', 'workspace-iframe-probe');
            iframe.srcdoc = '<!doctype html><html><body><main style="min-height:100vh;background:#fff">iframe probe</main></body></html>';
            iframe.style.position = 'absolute';
            iframe.style.inset = '0';
            iframe.style.width = '100%';
            iframe.style.height = '100%';
            iframe.style.border = '0';
            iframe.style.display = 'block';
            dropzone.appendChild(iframe);
            return true;
        }

        function getWorkspacePointElementRole() {
            let dropzone = getWorkspaceDropzone();
            if (!(dropzone instanceof Element)) {
                return null;
            }
            let rect = dropzone.getBoundingClientRect();
            let element = document.elementFromPoint(
                rect.left + rect.width / 2,
                rect.top + rect.height / 2
            );
            return element instanceof Element
                ? element.getAttribute('data-ym-role')
                : null;
        }

        function getWorkspaceShieldStyle() {
            let shield = getWorkspaceShield();
            if (!(shield instanceof Element)) {
                return {
                    display: null,
                    pointerEvents: null
                };
            }

            let style = getComputedStyle(shield);
            return {
                display: style.display,
                pointerEvents: style.pointerEvents
            };
        }

        function getWorkspaceSplitGroup() {
            let splitGroup = splitPane.getPaneComponents('workspace-split')[0];
            return splitGroup instanceof yoomount.components.TabbedPane ? splitGroup : null;
        }

        function getGroupLabels() {
            let workspaceLabels = workspaceTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                    return 'workspace:' + descriptor.label;
                })
                : [];
            let splitGroup = getWorkspaceSplitGroup();
            let splitLabels = splitGroup instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'workspace-split:' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(splitLabels, previewLabels);
        }

        if (options.withWorkspaceShieldProbe === true) {
            installWorkspaceIframeProbe();
        }

        await waitFor(function () {
            let source = getTabDragHandleElement(workspaceTabs, 'ctx-alpha');
            let target = getWorkspaceDropzone();
            return source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getTabElement(workspaceTabs, 'ctx-alpha') instanceof Element;
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab workspace split drop fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: options.type || 't10-real-dnd-tab-workspace-split-drop',
            frame: frame,
            root: root,
            engine: engine,
            targetName: options.targetName || 'tab-workspace-split/workspace',
            direction: orientation,
            getElements() {
                let splitGroup = getWorkspaceSplitGroup();
                if (transferAfterSplit && currentStep === 1) {
                    return {
                        source: getTabDragHandleElement(workspaceTabs, 'ctx-bravo'),
                        target: getTabElement(splitGroup, 'ctx-alpha'),
                        dragendTarget: getTabElement(splitGroup, 'ctx-bravo')
                    };
                }

                return {
                    source: getTabDragHandleElement(workspaceTabs, 'ctx-alpha'),
                    target: getWorkspaceDropzone(),
                    dragendTarget: splitGroup instanceof yoomount.components.TabbedPane
                        ? getTabElement(splitGroup, 'ctx-alpha')
                        : getTabElement(workspaceTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let splitGroup = getWorkspaceSplitGroup();
                let shieldStyle = getWorkspaceShieldStyle();
                return {
                    paneIds: splitPane.getPaneIds(),
                    workspaceSplitPreviewPosition: getWorkspaceDropzone() instanceof Element
                        ? getWorkspaceDropzone().getAttribute('data-ym-dnd-split-position')
                        : null,
                    rootDndCurrentDraggable: document.documentElement.getAttribute('data-ym-dnd-current-draggable'),
                    workspaceShieldPresent: getWorkspaceShield() instanceof Element,
                    workspaceShieldDisplay: shieldStyle.display,
                    workspaceShieldPointerEvents: shieldStyle.pointerEvents,
                    workspaceShieldElementFromPoint: getWorkspacePointElementRole() === 'workspace-dnd-shield',
                    workspaceSplitGroupCreated: splitGroup instanceof yoomount.components.TabbedPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    workspaceParentRemoved: workspaceTabs.getParent() == null,
                    lowerParentOk: splitGroup instanceof yoomount.components.TabbedPane &&
                        splitGroup.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sequentialCompletedSteps: completedSteps
                };
            },
            cleanup() {
                let splitGroup = getWorkspaceSplitGroup();
                if (splitGroup instanceof yoomount.components.TabbedPane) {
                    clearTabbedPane(splitGroup);
                }
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        if (transferAfterSplit) {
            fixture.useCdpDropSequence = true;
            fixture.getStepCount = function () {
                return 2;
            };
            fixture.completeStep = function () {
                completedSteps++;
                currentStep = Math.min(currentStep + 1, 1);
                return true;
            };
        }
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, transferAfterSplit && currentStep === 1
                ? 'horizontal'
                : orientation);
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabWorkspaceShieldSplitDropFixture() {
        return t10RealDndTabWorkspaceSplitDropFixture({
            withWorkspaceShieldProbe: true,
            rootId: 't10-real-dnd-tab-workspace-shield-split-drop-root',
            type: 't10-real-dnd-tab-workspace-shield-split-drop',
            targetName: 'tab-workspace-shield-split/workspace'
        });
    }

    async function t10RealDndTabWorkspaceVerticalSplitDropFixture() {
        return t10RealDndTabWorkspaceSplitDropFixture({
            orientation: 'vertical',
            rootId: 't10-real-dnd-tab-workspace-vertical-split-drop-root',
            type: 't10-real-dnd-tab-workspace-vertical-split-drop',
            targetName: 'tab-workspace-vertical-split/workspace'
        });
    }

    async function t10RealDndTabWorkspaceVerticalSplitTransferFixture() {
        return t10RealDndTabWorkspaceSplitDropFixture({
            orientation: 'vertical',
            transferAfterSplit: true,
            rootId: 't10-real-dnd-tab-workspace-vertical-split-transfer-root',
            type: 't10-real-dnd-tab-workspace-vertical-split-transfer',
            targetName: 'tab-workspace-vertical-split-transfer/tabs'
        });
    }

    async function t10RealDndTabWorkspaceCrossGroupSplitDropFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-workspace-cross-group-split-drop-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getPreviewDropzone() {
            return typeof previewTabs.getRoleTarget === 'function'
                ? previewTabs.getRoleTarget('editor')
                : null;
        }

        function getGroupLabels() {
            let workspaceLabels = workspaceTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                    return 'workspace:' + descriptor.label;
                })
                : [];
            let previewLabels = previewTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                    return 'preview:' + descriptor.label;
                })
                : [];
            let splitGroup = splitPane.getPaneComponents('preview-split')[0];
            let splitLabels = splitGroup instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'preview-split:' + descriptor.label;
                })
                : [];
            return workspaceLabels.concat(previewLabels, splitLabels);
        }

        await waitFor(function () {
            let source = getTabDragHandleElement(workspaceTabs, 'ctx-alpha');
            let target = getPreviewDropzone();
            return source instanceof Element &&
                target instanceof Element &&
                target.getAttribute('data-dnd-dropzone') === 'workspace-split' &&
                getTabElement(workspaceTabs, 'ctx-alpha') instanceof Element;
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab workspace cross group split drop fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-workspace-cross-group-split-drop',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-workspace-cross-group-split/preview',
            direction: 'horizontal',
            getElements() {
                let splitGroup = splitPane.getPaneComponents('preview-split')[0];
                return {
                    source: getTabDragHandleElement(workspaceTabs, 'ctx-alpha'),
                    target: getPreviewDropzone(),
                    dragendTarget: splitGroup instanceof yoomount.components.TabbedPane
                        ? getTabElement(splitGroup, 'ctx-alpha')
                        : getTabElement(workspaceTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let splitGroup = splitPane.getPaneComponents('preview-split')[0];
                return {
                    paneIds: splitPane.getPaneIds(),
                    previewSplitPreviewPosition: getPreviewDropzone() instanceof Element
                        ? getPreviewDropzone().getAttribute('data-ym-dnd-split-position')
                        : null,
                    previewSplitGroupCreated: splitGroup instanceof yoomount.components.TabbedPane
                };
            },
            cleanup() {
                let splitGroup = splitPane.getPaneComponents('preview-split')[0];
                if (splitGroup instanceof yoomount.components.TabbedPane) {
                    clearTabbedPane(splitGroup);
                }
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNewGroupSequentialTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-new-group-sequential-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let completedSteps = 0;
        let currentStep = 0;

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-charlie',
            title: 'Charlie'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-alpha', {
            paneId: 'left',
            position: 'before'
        });
        let leftTabs = moved != null ? moved.group : null;
        let steps = [{
            sourceContextId: 'ctx-bravo',
            targetContextId: 'ctx-alpha',
            dragendContextId: 'ctx-bravo'
        }, {
            sourceContextId: 'ctx-charlie',
            targetContextId: 'ctx-bravo',
            dragendContextId: 'ctx-charlie'
        }];

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = workspaceTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                    return 'workspace:' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        function getCurrentStep() {
            return steps[Math.min(currentStep, steps.length - 1)];
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-bravo');
            let secondSource = getTabElement(workspaceTabs, 'ctx-charlie');
            let target = getTabElement(leftTabs, 'ctx-alpha');
            return leftTabs instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                secondSource instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                secondSource.getAttribute('draggable') === 'true' &&
                getPaneIds().join(',') === 'left,workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab new group sequential transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-new-group-sequential-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-new-group-sequential-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                let step = getCurrentStep();
                return {
                    source: getTabDragHandleElement(workspaceTabs, step.sourceContextId),
                    target: getTabElement(leftTabs, step.targetContextId),
                    dragendTarget: getTabElement(leftTabs, step.dragendContextId)
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                return {
                    paneIds: getPaneIds(),
                    leftParentOk: leftTabs.getParent() === splitPane,
                    workspaceParentRemoved: workspaceTabs.getParent() == null,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sequentialCompletedSteps: completedSteps
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.useCdpDropSequence = true;
        fixture.getStepCount = function () {
            return steps.length;
        };
        fixture.completeStep = function () {
            completedSteps++;
            currentStep = Math.min(currentStep + 1, steps.length - 1);
            return true;
        };
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabSplitCloneTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-split-clone-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let splitEditorShell = new yoomount.components.EditorShell();
        let splitHost = new yoomount.components.ExternalPluginHost();
        let splitContentElement = null;
        let splitHostElement = null;
        let splitContentInsertCount = 0;
        let splitContentRemoveCount = 0;
        let splitHostInsertCount = 0;
        let splitHostRemoveCount = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        splitEditorShell.addTo('editor', splitHost);
        sourceEditorShell.createSplitView = function (options = {}) {
            return {
                content: splitEditorShell,
                contextId: typeof options.targetContextId === 'string'
                    ? options.targetContextId
                    : 'ctx-alpha-split',
                title: 'Alpha',
                contextData: {
                    resourceUri: 'dev://smoke/split-alpha.md',
                    language: 'markdown'
                }
            };
        };

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/split-alpha.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        let splitRequested = workspaceTabs.requestSplitContextView('ctx-alpha', {
            paneId: 'workspace-split',
            position: 'after',
            contextId: 'ctx-alpha-split'
        });
        let splitGroup = splitRequested === true
            ? splitPane.getPaneComponents('workspace-split')[0] || null
            : null;
        if (splitGroup != null) {
            splitContentElement = splitEditorShell.getHtml().get();
            splitHostElement = splitHost.getHtml().get();
            splitEditorShell.addDocumentChangedListener({
                insert() {
                    splitContentInsertCount++;
                },
                remove() {
                    splitContentRemoveCount++;
                }
            });
            splitHost.addDocumentChangedListener({
                insert() {
                    splitHostInsertCount++;
                },
                remove() {
                    splitHostRemoveCount++;
                }
            });
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let splitLabels = splitGroup != null && splitGroup.getParent() === splitPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'split:' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(splitLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(splitGroup, 'ctx-alpha-split');
            let target = getTabElement(previewTabs, 'ctx-preview');
            return splitRequested === true &&
                splitGroup instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                splitContentElement instanceof Element &&
                splitHostElement instanceof Element &&
                splitContentElement.contains(splitHostElement) &&
                splitHostElement.isConnected === true &&
                getPaneIds().join(',') === 'workspace,workspace-split,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab split clone transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-split-clone-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-split-clone-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(splitGroup, 'ctx-alpha-split'),
                    target: getTabElement(previewTabs, 'ctx-preview'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha-split')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let movedContent = typeof previewTabs.getContextComponent === 'function'
                    ? previewTabs.getContextComponent('ctx-alpha-split')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    splitGroupRemoved: splitGroup != null && splitGroup.getParent() == null,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    splitContentMovedToPreview: movedContent === splitEditorShell,
                    splitContentElementPreserved: splitEditorShell.getHtml().get() === splitContentElement,
                    splitHostElementPreserved: splitHost.getHtml().get() === splitHostElement,
                    splitHostStillNested: splitContentElement instanceof Element &&
                        splitHostElement instanceof Element &&
                        splitContentElement.contains(splitHostElement),
                    splitContentConnected: splitContentElement instanceof Element &&
                        splitContentElement.isConnected === true,
                    splitHostConnected: splitHostElement instanceof Element &&
                        splitHostElement.isConnected === true,
                    splitContentInsertCount: splitContentInsertCount,
                    splitContentRemoveCount: splitContentRemoveCount,
                    splitHostInsertCount: splitHostInsertCount,
                    splitHostRemoveCount: splitHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
                clearTabbedPane(splitGroup);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabDuplicateSplitCloneTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-duplicate-split-clone-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let incomingSplitEditorShell = new yoomount.components.EditorShell();
        let incomingSplitHost = new yoomount.components.ExternalPluginHost();
        let existingSplitEditorShell = new yoomount.components.EditorShell();
        let existingSplitHost = new yoomount.components.ExternalPluginHost();
        let existingContentElement = null;
        let existingHostElement = null;
        let existingContentInsertCount = 0;
        let existingContentRemoveCount = 0;
        let existingHostInsertCount = 0;
        let existingHostRemoveCount = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        incomingSplitEditorShell.addTo('editor', incomingSplitHost);
        existingSplitEditorShell.addTo('editor', existingSplitHost);
        sourceEditorShell.createSplitView = function (options = {}) {
            return {
                content: incomingSplitEditorShell,
                contextId: typeof options.targetContextId === 'string'
                    ? options.targetContextId
                    : 'ctx-alpha-split',
                title: 'Alpha',
                contextData: {
                    resourceUri: 'dev://smoke/duplicate-split-alpha.md',
                    language: 'markdown'
                }
            };
        };

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/duplicate-split-alpha.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-alpha-existing-split',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/duplicate-split-alpha.md',
                language: 'markdown'
            },
            content: existingSplitEditorShell,
            select: false
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        let splitRequested = workspaceTabs.requestSplitContextView('ctx-alpha', {
            paneId: 'workspace-split',
            position: 'after',
            contextId: 'ctx-alpha-split'
        });
        let splitGroup = splitRequested === true
            ? splitPane.getPaneComponents('workspace-split')[0] || null
            : null;
        existingContentElement = existingSplitEditorShell.getHtml().get();
        existingHostElement = existingSplitHost.getHtml().get();
        existingSplitEditorShell.addDocumentChangedListener({
            insert() {
                existingContentInsertCount++;
            },
            remove() {
                existingContentRemoveCount++;
            }
        });
        existingSplitHost.addDocumentChangedListener({
            insert() {
                existingHostInsertCount++;
            },
            remove() {
                existingHostRemoveCount++;
            }
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let splitLabels = splitGroup != null && splitGroup.getParent() === splitPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'split:' + descriptor.contextId + ':' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.contextId + ':' + descriptor.label;
            });
            return workspaceLabels.concat(splitLabels, previewLabels);
        }

        function countPreviewAlphaContexts() {
            return getSmokeTabDescriptors(previewTabs).filter(function (descriptor) {
                return descriptor != null && descriptor.label === 'Alpha';
            }).length;
        }

        await waitFor(function () {
            let source = getTabElement(splitGroup, 'ctx-alpha-split');
            let target = getTabElement(previewTabs, 'ctx-alpha-existing-split');
            return splitRequested === true &&
                splitGroup instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                existingContentElement instanceof Element &&
                existingHostElement instanceof Element &&
                existingContentElement.contains(existingHostElement) &&
                existingHostElement.isConnected === true &&
                countPreviewAlphaContexts() === 1 &&
                getPaneIds().join(',') === 'workspace,workspace-split,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab duplicate split clone transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-duplicate-split-clone-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-duplicate-split-clone-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(splitGroup, 'ctx-alpha-split'),
                    target: getTabElement(previewTabs, 'ctx-alpha-existing-split'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha-existing-split')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let incomingContent = splitGroup != null && typeof splitGroup.getContextComponent === 'function'
                    ? splitGroup.getContextComponent('ctx-alpha-split')
                    : null;
                let existingContent = typeof previewTabs.getContextComponent === 'function'
                    ? previewTabs.getContextComponent('ctx-alpha-existing-split')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    splitGroupRemoved: splitGroup != null && splitGroup.getParent() == null,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    incomingSplitContextClosed: incomingContent == null,
                    previewAlphaContextCount: countPreviewAlphaContexts(),
                    existingSplitStillInPreview: existingContent === existingSplitEditorShell,
                    existingContentElementPreserved: existingSplitEditorShell.getHtml().get() === existingContentElement,
                    existingHostElementPreserved: existingSplitHost.getHtml().get() === existingHostElement,
                    existingHostStillNested: existingContentElement instanceof Element &&
                        existingHostElement instanceof Element &&
                        existingContentElement.contains(existingHostElement),
                    existingContentConnected: existingContentElement instanceof Element &&
                        existingContentElement.isConnected === true,
                    existingHostConnected: existingHostElement instanceof Element &&
                        existingHostElement.isConnected === true,
                    existingContentInsertCount: existingContentInsertCount,
                    existingContentRemoveCount: existingContentRemoveCount,
                    existingHostInsertCount: existingHostInsertCount,
                    existingHostRemoveCount: existingHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
                clearTabbedPane(splitGroup);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabSplitCloneNonEmptySourceTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-split-clone-non-empty-source-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let splitEditorShell = new yoomount.components.EditorShell();
        let splitHost = new yoomount.components.ExternalPluginHost();
        let splitContentElement = null;
        let splitHostElement = null;
        let splitContentInsertCount = 0;
        let splitContentRemoveCount = 0;
        let splitHostInsertCount = 0;
        let splitHostRemoveCount = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        splitEditorShell.addTo('editor', splitHost);
        sourceEditorShell.createSplitView = function (options = {}) {
            return {
                content: splitEditorShell,
                contextId: typeof options.targetContextId === 'string'
                    ? options.targetContextId
                    : 'ctx-alpha-split',
                title: 'Alpha',
                contextData: {
                    resourceUri: 'dev://smoke/split-alpha-non-empty-source.md',
                    language: 'markdown'
                }
            };
        };

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/split-alpha-non-empty-source.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        let splitRequested = workspaceTabs.requestSplitContextView('ctx-alpha', {
            paneId: 'workspace-split',
            position: 'after',
            contextId: 'ctx-alpha-split'
        });
        let splitGroup = splitRequested === true
            ? splitPane.getPaneComponents('workspace-split')[0] || null
            : null;
        if (splitGroup != null) {
            addSmokeTab(splitGroup, null, {
                contextId: 'ctx-delta',
                title: 'Delta',
                select: false
            });
            splitContentElement = splitEditorShell.getHtml().get();
            splitHostElement = splitHost.getHtml().get();
            splitEditorShell.addDocumentChangedListener({
                insert() {
                    splitContentInsertCount++;
                },
                remove() {
                    splitContentRemoveCount++;
                }
            });
            splitHost.addDocumentChangedListener({
                insert() {
                    splitHostInsertCount++;
                },
                remove() {
                    splitHostRemoveCount++;
                }
            });
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let splitLabels = splitGroup != null && splitGroup.getParent() === splitPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'split:' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return workspaceLabels.concat(splitLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(splitGroup, 'ctx-alpha-split');
            let sibling = getTabElement(splitGroup, 'ctx-delta');
            let target = getTabElement(previewTabs, 'ctx-preview');
            return splitRequested === true &&
                splitGroup instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                sibling instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                splitContentElement instanceof Element &&
                splitHostElement instanceof Element &&
                splitContentElement.contains(splitHostElement) &&
                splitHostElement.isConnected === true &&
                getPaneIds().join(',') === 'workspace,workspace-split,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab split clone non-empty source transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-split-clone-non-empty-source-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-split-clone-non-empty-source-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(splitGroup, 'ctx-alpha-split'),
                    target: getTabElement(previewTabs, 'ctx-preview'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha-split')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let movedContent = typeof previewTabs.getContextComponent === 'function'
                    ? previewTabs.getContextComponent('ctx-alpha-split')
                    : null;
                let siblingContext = getSmokeTabById(splitGroup, 'ctx-delta');
                return {
                    paneIds: getPaneIds(),
                    splitGroupParentOk: splitGroup != null && splitGroup.getParent() === splitPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    splitSiblingStillInSource: siblingContext != null,
                    splitContentMovedToPreview: movedContent === splitEditorShell,
                    splitContentElementPreserved: splitEditorShell.getHtml().get() === splitContentElement,
                    splitHostElementPreserved: splitHost.getHtml().get() === splitHostElement,
                    splitHostStillNested: splitContentElement instanceof Element &&
                        splitHostElement instanceof Element &&
                        splitContentElement.contains(splitHostElement),
                    splitContentConnected: splitContentElement instanceof Element &&
                        splitContentElement.isConnected === true,
                    splitHostConnected: splitHostElement instanceof Element &&
                        splitHostElement.isConnected === true,
                    splitContentInsertCount: splitContentInsertCount,
                    splitContentRemoveCount: splitContentRemoveCount,
                    splitHostInsertCount: splitHostInsertCount,
                    splitHostRemoveCount: splitHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
                clearTabbedPane(splitGroup);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabSplitCloneTransferThenNewGroupFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-split-clone-transfer-then-new-group-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let splitEditorShell = new yoomount.components.EditorShell();
        let splitHost = new yoomount.components.ExternalPluginHost();
        let splitContentElement = null;
        let splitHostElement = null;
        let splitContentInsertCount = 0;
        let splitContentRemoveCount = 0;
        let splitHostInsertCount = 0;
        let splitHostRemoveCount = 0;
        let currentStep = 0;
        let completedSteps = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        splitEditorShell.addTo('editor', splitHost);
        sourceEditorShell.createSplitView = function (options = {}) {
            return {
                content: splitEditorShell,
                contextId: typeof options.targetContextId === 'string'
                    ? options.targetContextId
                    : 'ctx-alpha-split',
                title: 'Alpha',
                contextData: {
                    resourceUri: 'dev://smoke/split-alpha-roundtrip.md',
                    language: 'markdown'
                }
            };
        };

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/split-alpha-roundtrip.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '940px', height: '280px'});

        let splitRequested = workspaceTabs.requestSplitContextView('ctx-alpha', {
            paneId: 'workspace-split',
            position: 'after',
            contextId: 'ctx-alpha-split'
        });
        let splitGroup = splitRequested === true
            ? splitPane.getPaneComponents('workspace-split')[0] || null
            : null;
        let movedToLeft = splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, 'ctx-bravo', {
            paneId: 'left',
            position: 'before'
        });
        let leftTabs = movedToLeft != null ? movedToLeft.group : null;
        if (splitGroup != null) {
            splitContentElement = splitEditorShell.getHtml().get();
            splitHostElement = splitHost.getHtml().get();
            splitEditorShell.addDocumentChangedListener({
                insert() {
                    splitContentInsertCount++;
                },
                remove() {
                    splitContentRemoveCount++;
                }
            });
            splitHost.addDocumentChangedListener({
                insert() {
                    splitHostInsertCount++;
                },
                remove() {
                    splitHostRemoveCount++;
                }
            });
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getTabListElement(tabbedPane) {
            let tabContainer = tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
            return tabContainer != null && typeof tabContainer.getRoleTarget === 'function'
                ? tabContainer.getRoleTarget('tabs')
                : null;
        }

        function getLeftSplitGroup() {
            return splitPane.getPaneComponents('left-split')[0] || null;
        }

        function getGroupLabels() {
            let leftLabels = leftTabs != null && leftTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                    return 'left:' + descriptor.label;
                })
                : [];
            let leftSplitGroup = getLeftSplitGroup();
            let leftSplitLabels = leftSplitGroup instanceof yoomount.components.TabbedPane
                ? getSmokeTabDescriptors(leftSplitGroup).map(function (descriptor) {
                    return 'left-split:' + descriptor.label;
                })
                : [];
            let workspaceLabels = workspaceTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                    return 'workspace:' + descriptor.label;
                })
                : [];
            let splitLabels = splitGroup != null && splitGroup.getParent() === splitPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'split:' + descriptor.label;
                })
                : [];
            let previewLabels = previewTabs.getParent() === splitPane
                ? getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                    return 'preview:' + descriptor.label;
                })
                : [];
            return leftLabels.concat(leftSplitLabels, workspaceLabels, splitLabels, previewLabels);
        }

        function getCurrentElements() {
            if (currentStep === 0) {
                return {
                    source: getTabElement(splitGroup, 'ctx-alpha-split'),
                    target: getTabListElement(leftTabs),
                    dragendTarget: getTabElement(leftTabs, 'ctx-alpha-split')
                };
            }

            let leftSplitGroup = getLeftSplitGroup();
            return {
                source: getTabElement(leftTabs, 'ctx-alpha-split'),
                target: leftTabs != null && typeof leftTabs.getRoleTarget === 'function'
                    ? leftTabs.getRoleTarget('editor')
                    : null,
                dragendTarget: leftSplitGroup instanceof yoomount.components.TabbedPane
                    ? getTabElement(leftSplitGroup, 'ctx-alpha-split')
                    : getTabElement(leftTabs, 'ctx-alpha-split')
            };
        }

        await waitFor(function () {
            let source = getTabElement(splitGroup, 'ctx-alpha-split');
            let target = getTabElement(leftTabs, 'ctx-bravo');
            return splitRequested === true &&
                splitGroup instanceof yoomount.components.TabbedPane &&
                leftTabs instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                splitContentElement instanceof Element &&
                splitHostElement instanceof Element &&
                splitContentElement.contains(splitHostElement) &&
                splitHostElement.isConnected === true &&
                getPaneIds().join(',') === 'left,workspace,workspace-split,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab split clone transfer then new group fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-split-clone-transfer-then-new-group',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-split-clone-transfer-then-new-group/tabs',
            direction: 'horizontal',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let leftSplitGroup = getLeftSplitGroup();
                let movedContent = leftSplitGroup instanceof yoomount.components.TabbedPane &&
                    typeof leftSplitGroup.getContextComponent === 'function'
                    ? leftSplitGroup.getContextComponent('ctx-alpha-split')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    leftParentOk: leftTabs != null && leftTabs.getParent() === splitPane,
                    leftSplitParentOk: leftSplitGroup instanceof yoomount.components.TabbedPane &&
                        leftSplitGroup.getParent() === splitPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    splitGroupRemoved: splitGroup != null && splitGroup.getParent() == null,
                    splitCloneRoundtripCompletedSteps: completedSteps,
                    splitContentMovedToNewGroup: movedContent === splitEditorShell,
                    splitContentElementPreserved: splitEditorShell.getHtml().get() === splitContentElement,
                    splitHostElementPreserved: splitHost.getHtml().get() === splitHostElement,
                    splitHostStillNested: splitContentElement instanceof Element &&
                        splitHostElement instanceof Element &&
                        splitContentElement.contains(splitHostElement),
                    splitContentConnected: splitContentElement instanceof Element &&
                        splitContentElement.isConnected === true,
                    splitHostConnected: splitHostElement instanceof Element &&
                        splitHostElement.isConnected === true,
                    splitContentInsertCount: splitContentInsertCount,
                    splitContentRemoveCount: splitContentRemoveCount,
                    splitHostInsertCount: splitHostInsertCount,
                    splitHostRemoveCount: splitHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(getLeftSplitGroup());
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
                clearTabbedPane(splitGroup);
            }
        });
        fixture.useCdpDropSequence = true;
        fixture.getStepCount = function () {
            return 2;
        };
        fixture.completeStep = function () {
            completedSteps++;
            currentStep = Math.min(currentStep + 1, 1);
            return true;
        };
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndMonacoSplitCloneTransferThenNewGroupFixture() {
        let yoomount = await getYoomount();
        await ensureSmokeBootstrap();

        const SPLIT_TARGET = {
            pluginId: 'WorkspaceSplit',
            instanceId: 'workspaceSplit'
        };
        const WORKSPACE_TABS_TARGET = {
            pluginId: 'WorkspaceTabs',
            instanceId: 'workspaceTabs'
        };
        const PREVIEW_TABS_TARGET = {
            pluginId: 'PreviewTabs',
            instanceId: 'previewTabs'
        };
        const HOST_TARGET = {
            pluginId: 'DevMonacoHost',
            instanceId: 'devMonacoHost'
        };
        const MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown';
        const SPLIT_CONTEXT_ID = 'dev-monaco-markdown-cdp-split';
        const SPLIT_PANE_ID = 'monaco-cdp-split';
        const BRAVO_CONTEXT_ID = 'dev-monaco-cdp-bravo';

        let debug = await getDebugApi();
        let frame = debug != null &&
            debug.runtime != null &&
            typeof debug.runtime.getFrame === 'function'
            ? debug.runtime.getFrame()
            : null;
        let splitPane = (await getSmokeRuntimeComponent(SPLIT_TARGET, 'workspace split')).component;
        let workspaceTabs = (await getSmokeRuntimeComponent(WORKSPACE_TABS_TARGET, 'workspace tabs')).component;
        let previewTabs = (await getSmokeRuntimeComponent(PREVIEW_TABS_TARGET, 'preview tabs')).component;
        let sourceHost = (await getSmokeRuntimeComponent(HOST_TARGET, 'dev monaco host')).component;
        let splitGroup = null;
        let leftTabs = null;
        let splitEditorShell = null;
        let splitHost = null;
        let splitPlugin = null;
        let splitContentElement = null;
        let splitHostElement = null;
        let splitPluginElement = null;
        let splitPluginModel = null;
        let splitContentInsertCount = 0;
        let splitContentRemoveCount = 0;
        let splitHostInsertCount = 0;
        let splitHostRemoveCount = 0;
        let splitPluginUnmountCount = 0;
        let originalSplitOnUnmount = null;
        let currentStep = 0;
        let completedSteps = 0;

        function resolveHostedPlugin(host) {
            let container = host != null && host.pluginContainer != null
                ? host.pluginContainer
                : null;
            return container != null && typeof container.getPlugin === 'function'
                ? container.getPlugin()
                : null;
        }

        function isModelDisposed(model) {
            return model != null &&
                typeof model.isDisposed === 'function' &&
                model.isDisposed() === true;
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getPaneIds() {
            return splitPane != null && typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getLeftSplitGroup() {
            return splitPane != null && typeof splitPane.getPaneComponents === 'function'
                ? splitPane.getPaneComponents('left-split')[0] || null
                : null;
        }

        function getPaneGroup(paneId) {
            return splitPane != null && typeof splitPane.getPaneComponents === 'function'
                ? splitPane.getPaneComponents(paneId)[0] || null
                : null;
        }

        function getGroupLabels() {
            let labels = [];
            let paneIds = getPaneIds();
            for (let i = 0; i < paneIds.length; i++) {
                let paneId = paneIds[i];
                let group = getPaneGroup(paneId);
                if (!(group instanceof yoomount.components.TabbedPane)) {
                    continue;
                }
                let descriptors = getSmokeTabDescriptors(group);
                for (let j = 0; j < descriptors.length; j++) {
                    labels.push(paneId + ':' + descriptors[j].label);
                }
            }
            return labels;
        }

        function getCurrentElements() {
            if (currentStep === 0) {
                return {
                    source: getTabDragHandleElement(splitGroup, SPLIT_CONTEXT_ID),
                    target: getTabElement(leftTabs, BRAVO_CONTEXT_ID),
                    dragendTarget: getTabElement(leftTabs, SPLIT_CONTEXT_ID)
                };
            }

            let leftSplitGroup = getLeftSplitGroup();
            return {
                source: getTabDragHandleElement(leftTabs, SPLIT_CONTEXT_ID),
                target: leftTabs != null && typeof leftTabs.getRoleTarget === 'function'
                    ? leftTabs.getRoleTarget('editor')
                    : null,
                dragendTarget: leftSplitGroup instanceof yoomount.components.TabbedPane
                    ? getTabElement(leftSplitGroup, SPLIT_CONTEXT_ID)
                    : getTabElement(leftTabs, SPLIT_CONTEXT_ID)
            };
        }

        function closeContextIfExists(group, contextId) {
            if (group != null &&
                typeof group.hasContext === 'function' &&
                group.hasContext(contextId) &&
                typeof group.closeContext === 'function') {
                group.closeContext(contextId, {force: true});
            }
        }

        styleDndFrame(frame, {width: '1180px', height: '520px'});

        if (typeof workspaceTabs.hasContext === 'function' &&
            workspaceTabs.hasContext(BRAVO_CONTEXT_ID)) {
            workspaceTabs.closeContext(BRAVO_CONTEXT_ID, {force: true});
        }
        if (typeof workspaceTabs.openContext === 'function') {
            workspaceTabs.openContext({
                contextId: BRAVO_CONTEXT_ID,
                title: 'Bravo',
                content: new yoomount.components.TopBar(),
                select: false
            });
        }
        if (typeof workspaceTabs.selectContext === 'function') {
            workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID);
        }

        await waitFor(function () {
            let sourcePlugin = resolveHostedPlugin(sourceHost);
            return sourcePlugin != null &&
                sourcePlugin.mounted === true &&
                sourcePlugin.mountedElement instanceof Element &&
                getTabElement(workspaceTabs, MARKDOWN_CONTEXT_ID) instanceof Element &&
                getTabElement(workspaceTabs, BRAVO_CONTEXT_ID) instanceof Element
                ? true
                : null;
        }, {
            timeoutMs: 16000,
            label: 'real dnd monaco source runtime ready'
        });

        let splitRequested = typeof workspaceTabs.requestSplitContextView === 'function' &&
            workspaceTabs.requestSplitContextView(MARKDOWN_CONTEXT_ID, {
                paneId: SPLIT_PANE_ID,
                contextId: SPLIT_CONTEXT_ID,
                position: 'after',
                select: true,
                pane: {
                    sizePx: 360,
                    minSizePx: 180
                }
            });
        splitGroup = splitRequested === true ? getPaneGroup(SPLIT_PANE_ID) : null;
        let movedToLeft = splitPane != null && typeof splitPane.moveTabbedPaneContextToNewGroup === 'function'
            ? splitPane.moveTabbedPaneContextToNewGroup(workspaceTabs, BRAVO_CONTEXT_ID, {
                paneId: 'left',
                position: 'before',
                select: true,
                pane: {
                    sizePx: 280,
                    minSizePx: 180
                }
            })
            : null;
        leftTabs = movedToLeft != null ? movedToLeft.group : null;

        await waitFor(function () {
            splitEditorShell = splitGroup != null &&
                typeof splitGroup.getContextComponent === 'function'
                ? splitGroup.getContextComponent(SPLIT_CONTEXT_ID)
                : null;
            splitHost = splitEditorShell != null &&
                typeof splitEditorShell.getChildInRole === 'function'
                ? splitEditorShell.getChildInRole('editor')
                : null;
            splitPlugin = resolveHostedPlugin(splitHost);
            return splitRequested === true &&
                splitGroup instanceof yoomount.components.TabbedPane &&
                leftTabs instanceof yoomount.components.TabbedPane &&
                splitPlugin != null &&
                splitPlugin.mounted === true &&
                splitPlugin.mountedElement instanceof Element &&
                getTabElement(splitGroup, SPLIT_CONTEXT_ID) instanceof Element &&
                getTabElement(leftTabs, BRAVO_CONTEXT_ID) instanceof Element
                ? true
                : null;
        }, {
            timeoutMs: 18000,
            label: 'real dnd monaco split runtime ready'
        });

        splitContentElement = splitEditorShell.getHtml().get();
        splitHostElement = splitHost.getHtml().get();
        splitPluginElement = splitPlugin.mountedElement;
        splitPluginModel = splitPlugin.model || null;
        originalSplitOnUnmount = typeof splitPlugin.onUnmount === 'function'
            ? splitPlugin.onUnmount
            : null;
        if (originalSplitOnUnmount != null) {
            splitPlugin.onUnmount = function (...args) {
                splitPluginUnmountCount++;
                return originalSplitOnUnmount.apply(this, args);
            };
        }
        splitEditorShell.addDocumentChangedListener({
            insert() {
                splitContentInsertCount++;
            },
            remove() {
                splitContentRemoveCount++;
            }
        });
        splitHost.addDocumentChangedListener({
            insert() {
                splitHostInsertCount++;
            },
            remove() {
                splitHostRemoveCount++;
            }
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-monaco-split-clone-transfer-then-new-group',
            frame: null,
            root: null,
            engine: engine,
            targetName: 'monaco-split-clone-transfer-then-new-group/tabs',
            direction: 'horizontal',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let leftSplitGroup = getLeftSplitGroup();
                let movedContent = leftSplitGroup instanceof yoomount.components.TabbedPane &&
                    typeof leftSplitGroup.getContextComponent === 'function'
                    ? leftSplitGroup.getContextComponent(SPLIT_CONTEXT_ID)
                    : null;
                return {
                    paneIds: getPaneIds(),
                    leftParentOk: leftTabs != null && leftTabs.getParent() === splitPane,
                    leftSplitParentOk: leftSplitGroup instanceof yoomount.components.TabbedPane &&
                        leftSplitGroup.getParent() === splitPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    monacoSplitCloneRoundtripCompletedSteps: completedSteps,
                    monacoSplitGroupRemoved: splitGroup != null && splitGroup.getParent() == null,
                    monacoSplitContentMovedToNewGroup: movedContent === splitEditorShell,
                    monacoSplitContentElementPreserved: splitEditorShell.getHtml().get() === splitContentElement,
                    monacoSplitHostElementPreserved: splitHost.getHtml().get() === splitHostElement,
                    monacoSplitPluginMounted: splitPlugin != null && splitPlugin.mounted === true,
                    monacoSplitPluginElementPreserved: splitPlugin != null &&
                        splitPlugin.mountedElement === splitPluginElement,
                    monacoSplitPluginModelPreserved: splitPlugin != null &&
                        splitPlugin.model === splitPluginModel,
                    monacoSplitPluginModelAlive: splitPluginModel != null &&
                        isModelDisposed(splitPluginModel) === false,
                    monacoSplitPluginUnmountCount: splitPluginUnmountCount,
                    monacoSplitContentConnected: splitContentElement instanceof Element &&
                        splitContentElement.isConnected === true,
                    monacoSplitHostConnected: splitHostElement instanceof Element &&
                        splitHostElement.isConnected === true,
                    monacoSplitContentInsertCount: splitContentInsertCount,
                    monacoSplitContentRemoveCount: splitContentRemoveCount,
                    monacoSplitHostInsertCount: splitHostInsertCount,
                    monacoSplitHostRemoveCount: splitHostRemoveCount
                };
            },
            cleanup() {
                if (splitPlugin != null && originalSplitOnUnmount != null) {
                    splitPlugin.onUnmount = originalSplitOnUnmount;
                }
                closeContextIfExists(getLeftSplitGroup(), SPLIT_CONTEXT_ID);
                closeContextIfExists(leftTabs, SPLIT_CONTEXT_ID);
                closeContextIfExists(leftTabs, BRAVO_CONTEXT_ID);
                closeContextIfExists(splitGroup, SPLIT_CONTEXT_ID);
                closeContextIfExists(workspaceTabs, BRAVO_CONTEXT_ID);
                if (typeof workspaceTabs.hasContext === 'function' &&
                    workspaceTabs.hasContext(MARKDOWN_CONTEXT_ID) &&
                    typeof workspaceTabs.selectContext === 'function') {
                    workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID);
                }
            }
        });
        fixture.useCdpDropSequence = true;
        fixture.getStepCount = function () {
            return 2;
        };
        fixture.completeStep = function () {
            completedSteps++;
            currentStep = Math.min(currentStep + 1, 1);
            return true;
        };
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndMonacoRepeatedNewGroupFixture(options = {}) {
        let fixtureOptions = options != null && typeof options === 'object' ? options : {};
        let yoomount = await getYoomount();
        await ensureSmokeBootstrap();

        const SPLIT_TARGET = {
            pluginId: 'WorkspaceSplit',
            instanceId: 'workspaceSplit'
        };
        const WORKSPACE_TABS_TARGET = {
            pluginId: 'WorkspaceTabs',
            instanceId: 'workspaceTabs'
        };
        const PREVIEW_TABS_TARGET = {
            pluginId: 'PreviewTabs',
            instanceId: 'previewTabs'
        };
        const HOST_TARGET = {
            pluginId: 'DevMonacoHost',
            instanceId: 'devMonacoHost'
        };
        const MARKDOWN_CONTEXT_ID = 'dev-monaco-markdown';
        const BRAVO_CONTEXT_ID = typeof fixtureOptions.bravoContextId === 'string'
            ? fixtureOptions.bravoContextId
            : 'dev-monaco-repeated-bravo';

        let debug = await getDebugApi();
        let frame = debug != null &&
            debug.runtime != null &&
            typeof debug.runtime.getFrame === 'function'
            ? debug.runtime.getFrame()
            : null;
        let splitPane = (await getSmokeRuntimeComponent(SPLIT_TARGET, 'workspace split')).component;
        let workspaceTabs = (await getSmokeRuntimeComponent(WORKSPACE_TABS_TARGET, 'workspace tabs')).component;
        let previewTabs = (await getSmokeRuntimeComponent(PREVIEW_TABS_TARGET, 'preview tabs')).component;
        let sourceHost = (await getSmokeRuntimeComponent(HOST_TARGET, 'dev monaco host')).component;
        let monacoContent = null;
        let monacoPlugin = null;
        let monacoContentElement = null;
        let monacoHostElement = null;
        let monacoPluginElement = null;
        let monacoPluginModel = null;
        let monacoOwnerContextChanges = [];
        let monacoReplaceEditorModelCount = 0;
        let monacoContentInsertCount = 0;
        let monacoContentRemoveCount = 0;
        let monacoHostInsertCount = 0;
        let monacoHostRemoveCount = 0;
        let monacoPluginUnmountCount = 0;
        let originalPluginOnUnmount = null;
        let originalPluginOnOwnerContextChanged = null;
        let originalPluginReplaceEditorModel = null;
        let firstMoveGroup = null;
        let currentStep = 0;
        let completedSteps = 0;

        function resolveHostedPlugin(host) {
            let container = host != null && host.pluginContainer != null
                ? host.pluginContainer
                : null;
            return container != null && typeof container.getPlugin === 'function'
                ? container.getPlugin()
                : null;
        }

        function isModelDisposed(model) {
            return model != null &&
                typeof model.isDisposed === 'function' &&
                model.isDisposed() === true;
        }

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabDragHandleElement(tabbedPane, contextId) {
            let element = getTabElement(tabbedPane, contextId);
            if (!(element instanceof Element)) {
                return null;
            }
            let handle = element.querySelector('[data-dnd-draghandle]');
            return handle instanceof Element ? handle : element;
        }

        function getPaneIds() {
            return splitPane != null && typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getPaneGroup(paneId) {
            return splitPane != null && typeof splitPane.getPaneComponents === 'function'
                ? splitPane.getPaneComponents(paneId)[0] || null
                : null;
        }

        function getDirectPaneElement(paneId) {
            let root = splitPane != null &&
                typeof splitPane.getHtml === 'function' &&
                splitPane.getHtml() != null &&
                typeof splitPane.getHtml().get === 'function'
                ? splitPane.getHtml().get()
                : null;
            if (!(root instanceof Element) || typeof paneId !== 'string') {
                return null;
            }
            return Array.from(root.children).find(function (element) {
                return element.getAttribute('data-ym-role') === 'split-pane-pane' &&
                    element.getAttribute('data-ym-pane-id') === paneId;
            }) || null;
        }

        function getDirectPaneMetrics(paneId) {
            let pane = getDirectPaneElement(paneId);
            if (!(pane instanceof Element)) {
                return null;
            }
            let rect = pane.getBoundingClientRect();
            return {
                paneId: paneId,
                width: rect.width,
                height: rect.height,
                childElementCount: pane.children.length
            };
        }

        function getMarkdownGroup() {
            let paneIds = getPaneIds();
            for (let i = 0; i < paneIds.length; i++) {
                let group = getPaneGroup(paneIds[i]);
                if (group instanceof yoomount.components.TabbedPane &&
                    typeof group.hasContext === 'function' &&
                    group.hasContext(MARKDOWN_CONTEXT_ID)) {
                    return group;
                }
            }
            return null;
        }

        function getMarkdownPaneId() {
            let paneIds = getPaneIds();
            let group = getMarkdownGroup();
            if (!(group instanceof yoomount.components.TabbedPane)) {
                return null;
            }
            for (let i = 0; i < paneIds.length; i++) {
                if (getPaneGroup(paneIds[i]) === group) {
                    return paneIds[i];
                }
            }
            return null;
        }

        function getGroupLabels() {
            let labels = [];
            let paneIds = getPaneIds();
            for (let i = 0; i < paneIds.length; i++) {
                let paneId = paneIds[i];
                let group = getPaneGroup(paneId);
                if (!(group instanceof yoomount.components.TabbedPane)) {
                    continue;
                }
                let descriptors = getSmokeTabDescriptors(group);
                for (let j = 0; j < descriptors.length; j++) {
                    labels.push(paneId + ':' + descriptors[j].label);
                }
            }
            return labels;
        }

        function getCurrentElements() {
            let group = getMarkdownGroup();
            return {
                source: getTabDragHandleElement(group, MARKDOWN_CONTEXT_ID),
                target: group != null && typeof group.getRoleTarget === 'function'
                    ? group.getRoleTarget('editor')
                    : null,
                dragendTarget: getTabElement(getMarkdownGroup(), MARKDOWN_CONTEXT_ID)
            };
        }

        function closeContextIfExists(group, contextId) {
            if (group != null &&
                typeof group.hasContext === 'function' &&
                group.hasContext(contextId) &&
                typeof group.closeContext === 'function') {
                group.closeContext(contextId, {force: true});
            }
        }

        function closeAllContexts(group) {
            getSmokeTabDescriptors(group).slice().forEach(function (descriptor) {
                if (descriptor != null && typeof descriptor.contextId === 'string') {
                    closeContextIfExists(group, descriptor.contextId);
                }
            });
        }

        styleDndFrame(frame, {width: '1180px', height: '520px'});

        closeContextIfExists(workspaceTabs, BRAVO_CONTEXT_ID);
        if (typeof workspaceTabs.openContext === 'function') {
            workspaceTabs.openContext({
                contextId: BRAVO_CONTEXT_ID,
                title: 'Bravo',
                content: new yoomount.components.TopBar(),
                select: false
            });
        }
        if (typeof workspaceTabs.selectContext === 'function') {
            workspaceTabs.selectContext(MARKDOWN_CONTEXT_ID);
        }

        await waitFor(function () {
            monacoContent = workspaceTabs != null &&
                typeof workspaceTabs.getContextComponent === 'function'
                ? workspaceTabs.getContextComponent(MARKDOWN_CONTEXT_ID)
                : null;
            monacoPlugin = resolveHostedPlugin(sourceHost);
            return monacoContent != null &&
                monacoPlugin != null &&
                monacoPlugin.mounted === true &&
                monacoPlugin.mountedElement instanceof Element &&
                getTabElement(workspaceTabs, MARKDOWN_CONTEXT_ID) instanceof Element &&
                getTabElement(workspaceTabs, BRAVO_CONTEXT_ID) instanceof Element
                ? true
                : null;
        }, {
            timeoutMs: 16000,
            label: 'real dnd monaco repeated new group source ready'
        });

        if (fixtureOptions.closePreviewBeforeDrag === true) {
            closeAllContexts(previewTabs);
            await waitFor(function () {
                return previewTabs.getParent() == null &&
                    getPaneIds().indexOf('end') === -1
                    ? true
                    : null;
            }, {
                timeoutMs: 4000,
                label: 'real dnd monaco repeated preview group removed'
            });
        }

        monacoContentElement = monacoContent.getHtml().get();
        monacoHostElement = sourceHost.getHtml().get();
        monacoPluginElement = monacoPlugin.mountedElement;
        monacoPluginModel = monacoPlugin.model || null;
        originalPluginOnUnmount = typeof monacoPlugin.onUnmount === 'function'
            ? monacoPlugin.onUnmount
            : null;
        originalPluginOnOwnerContextChanged = typeof monacoPlugin.onOwnerContextChanged === 'function'
            ? monacoPlugin.onOwnerContextChanged
            : null;
        originalPluginReplaceEditorModel = typeof monacoPlugin.replaceEditorModel === 'function'
            ? monacoPlugin.replaceEditorModel
            : null;
        if (originalPluginOnUnmount != null) {
            monacoPlugin.onUnmount = function (...args) {
                monacoPluginUnmountCount++;
                return originalPluginOnUnmount.apply(this, args);
            };
        }
        if (originalPluginOnOwnerContextChanged != null) {
            monacoPlugin.onOwnerContextChanged = function (event, context) {
                let beforeModel = this.model || null;
                let beforeResourceUri = this.resourceUri;
                let beforeContextId = this.contextId;
                let ownerContext = context != null && context.ownerContext != null
                    ? context.ownerContext
                    : null;
                let ownerContextData = ownerContext != null && ownerContext.contextData != null
                    ? ownerContext.contextData
                    : {};
                let result = originalPluginOnOwnerContextChanged.call(this, event, context);
                monacoOwnerContextChanges.push({
                    beforeContextId: beforeContextId,
                    afterContextId: this.contextId,
                    beforeResourceUri: beforeResourceUri,
                    afterResourceUri: this.resourceUri,
                    incomingContextId: ownerContext != null
                        ? ownerContext.tabId || ownerContext.contextId || null
                        : null,
                    incomingResourceUri: ownerContextData.resourceUri || null,
                    modelChanged: beforeModel !== (this.model || null),
                    beforeModelDisposed: isModelDisposed(beforeModel),
                    afterModelDisposed: isModelDisposed(this.model || null)
                });
                return result;
            };
        }
        if (originalPluginReplaceEditorModel != null) {
            monacoPlugin.replaceEditorModel = function (...args) {
                monacoReplaceEditorModelCount++;
                return originalPluginReplaceEditorModel.apply(this, args);
            };
        }
        monacoContent.addDocumentChangedListener({
            insert() {
                monacoContentInsertCount++;
            },
            remove() {
                monacoContentRemoveCount++;
            }
        });
        sourceHost.addDocumentChangedListener({
            insert() {
                monacoHostInsertCount++;
            },
            remove() {
                monacoHostRemoveCount++;
            }
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: fixtureOptions.type || 't10-real-dnd-monaco-repeated-new-group',
            frame: null,
            root: null,
            engine: engine,
            targetName: fixtureOptions.targetName || 'monaco-repeated-new-group/tabs',
            direction: 'horizontal',
            getElements() {
                return getCurrentElements();
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let markdownGroup = getMarkdownGroup();
                let markdownPaneId = getMarkdownPaneId();
                let movedContent = markdownGroup instanceof yoomount.components.TabbedPane &&
                    typeof markdownGroup.getContextComponent === 'function'
                    ? markdownGroup.getContextComponent(MARKDOWN_CONTEXT_ID)
                    : null;
                let paneMetrics = getPaneIds().map(function (paneId) {
                    return getDirectPaneMetrics(paneId);
                }).filter(function (metrics) {
                    return metrics != null;
                });
                let markdownPaneMetrics = getDirectPaneMetrics(markdownPaneId);
                return {
                    paneIds: getPaneIds(),
                    monacoRepeatedMarkdownPaneId: markdownPaneId,
                    monacoRepeatedDirectPaneMetrics: paneMetrics,
                    monacoRepeatedMarkdownDirectPaneOk: markdownPaneMetrics != null &&
                        markdownPaneMetrics.width > 0 &&
                        markdownPaneMetrics.height > 0 &&
                        markdownPaneMetrics.childElementCount > 0,
                    monacoRepeatedAllDirectPanesNonEmpty: paneMetrics.length === getPaneIds().length &&
                        paneMetrics.every(function (metrics) {
                            return metrics.childElementCount > 0;
                        }),
                    monacoRepeatedCompletedSteps: completedSteps,
                    monacoRepeatedFirstGroupRemoved: firstMoveGroup != null &&
                        firstMoveGroup.getParent() == null,
                    monacoRepeatedContentMovedToCurrentGroup: movedContent === monacoContent,
                    monacoRepeatedContentElementPreserved: monacoContent.getHtml().get() === monacoContentElement,
                    monacoRepeatedHostElementPreserved: sourceHost.getHtml().get() === monacoHostElement,
                    monacoRepeatedPluginMounted: monacoPlugin != null && monacoPlugin.mounted === true,
                    monacoRepeatedPluginElementPreserved: monacoPlugin != null &&
                        monacoPlugin.mountedElement === monacoPluginElement,
                    monacoRepeatedPluginModelPreserved: monacoPlugin != null &&
                        monacoPlugin.model === monacoPluginModel,
                    monacoRepeatedPluginModelAlive: monacoPluginModel != null &&
                        isModelDisposed(monacoPluginModel) === false,
                    monacoRepeatedReplaceEditorModelCount: monacoReplaceEditorModelCount,
                    monacoRepeatedOwnerContextChanges: monacoOwnerContextChanges.slice(),
                    monacoRepeatedPluginUnmountCount: monacoPluginUnmountCount,
                    monacoRepeatedContentConnected: monacoContentElement instanceof Element &&
                        monacoContentElement.isConnected === true,
                    monacoRepeatedHostConnected: monacoHostElement instanceof Element &&
                        monacoHostElement.isConnected === true,
                    monacoRepeatedContentInsertCount: monacoContentInsertCount,
                    monacoRepeatedContentRemoveCount: monacoContentRemoveCount,
                    monacoRepeatedHostInsertCount: monacoHostInsertCount,
                    monacoRepeatedHostRemoveCount: monacoHostRemoveCount,
                    monacoRepeatedPreviewRemoved: previewTabs.getParent() == null &&
                        getPaneIds().indexOf('end') === -1,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane
                };
            },
            cleanup() {
                if (monacoPlugin != null && originalPluginOnUnmount != null) {
                    monacoPlugin.onUnmount = originalPluginOnUnmount;
                }
                if (monacoPlugin != null && originalPluginOnOwnerContextChanged != null) {
                    monacoPlugin.onOwnerContextChanged = originalPluginOnOwnerContextChanged;
                }
                if (monacoPlugin != null && originalPluginReplaceEditorModel != null) {
                    monacoPlugin.replaceEditorModel = originalPluginReplaceEditorModel;
                }
                closeContextIfExists(workspaceTabs, BRAVO_CONTEXT_ID);
            }
        });
        fixture.useCdpDropSequence = true;
        fixture.getStepCount = function () {
            return 2;
        };
        fixture.resolveSourcePoint = function (sourceRect) {
            return {
                centerX: sourceRect.left + Math.min(18, Math.max(8, sourceRect.width * 0.25)),
                centerY: sourceRect.centerY
            };
        };
        fixture.completeStep = function () {
            completedSteps++;
            if (completedSteps === 1) {
                firstMoveGroup = getMarkdownGroup();
            }
            return true;
        };
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndMonacoRepeatedNewGroupAfterPreviewCloseFixture() {
        return t10RealDndMonacoRepeatedNewGroupFixture({
            type: 't10-real-dnd-monaco-repeated-new-group-after-preview-close',
            targetName: 'monaco-repeated-new-group-after-preview-close/tabs',
            closePreviewBeforeDrag: true,
            bravoContextId: 'dev-monaco-repeated-preview-close-bravo'
        });
    }

    async function t10RealDndTabReturnSplitCloneToSourceFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-return-split-clone-to-source-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let splitEditorShell = new yoomount.components.EditorShell();
        let splitHost = new yoomount.components.ExternalPluginHost();
        let sourceContentElement = null;
        let sourceHostElement = null;
        let splitContentElement = null;
        let splitHostElement = null;
        let sourceContentInsertCount = 0;
        let sourceContentRemoveCount = 0;
        let sourceHostInsertCount = 0;
        let sourceHostRemoveCount = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        splitEditorShell.addTo('editor', splitHost);
        sourceEditorShell.createSplitView = function (options = {}) {
            return {
                content: splitEditorShell,
                contextId: typeof options.targetContextId === 'string'
                    ? options.targetContextId
                    : 'ctx-alpha-split',
                title: 'Alpha',
                contextData: {
                    resourceUri: 'dev://smoke/return-split-alpha.md',
                    language: 'markdown'
                }
            };
        };

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/return-split-alpha.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        let splitRequested = workspaceTabs.requestSplitContextView('ctx-alpha', {
            paneId: 'workspace-split',
            position: 'after',
            contextId: 'ctx-alpha-split'
        });
        let splitGroup = splitRequested === true
            ? splitPane.getPaneComponents('workspace-split')[0] || null
            : null;
        sourceContentElement = sourceEditorShell.getHtml().get();
        sourceHostElement = sourceHost.getHtml().get();
        splitContentElement = splitEditorShell.getHtml().get();
        splitHostElement = splitHost.getHtml().get();
        sourceEditorShell.addDocumentChangedListener({
            insert() {
                sourceContentInsertCount++;
            },
            remove() {
                sourceContentRemoveCount++;
            }
        });
        sourceHost.addDocumentChangedListener({
            insert() {
                sourceHostInsertCount++;
            },
            remove() {
                sourceHostRemoveCount++;
            }
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.contextId + ':' + descriptor.label;
            });
            let splitLabels = splitGroup != null && splitGroup.getParent() === splitPane
                ? getSmokeTabDescriptors(splitGroup).map(function (descriptor) {
                    return 'split:' + descriptor.contextId + ':' + descriptor.label;
                })
                : [];
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.contextId + ':' + descriptor.label;
            });
            return workspaceLabels.concat(splitLabels, previewLabels);
        }

        function countWorkspaceAlphaContexts() {
            return getSmokeTabDescriptors(workspaceTabs).filter(function (descriptor) {
                return descriptor != null && descriptor.label === 'Alpha';
            }).length;
        }

        await waitFor(function () {
            let source = getTabElement(splitGroup, 'ctx-alpha-split');
            let target = getTabElement(workspaceTabs, 'ctx-alpha');
            return splitRequested === true &&
                splitGroup instanceof yoomount.components.TabbedPane &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                sourceContentElement instanceof Element &&
                sourceHostElement instanceof Element &&
                splitContentElement instanceof Element &&
                splitHostElement instanceof Element &&
                sourceContentElement.contains(sourceHostElement) &&
                splitContentElement.contains(splitHostElement) &&
                sourceHostElement.isConnected === true &&
                splitHostElement.isConnected === true &&
                countWorkspaceAlphaContexts() === 1 &&
                getPaneIds().join(',') === 'workspace,workspace-split,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab return split clone to source fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-return-split-clone-to-source',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-return-split-clone-to-source/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(splitGroup, 'ctx-alpha-split'),
                    target: getTabElement(workspaceTabs, 'ctx-alpha'),
                    dragendTarget: getTabElement(workspaceTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let incomingContent = splitGroup != null && typeof splitGroup.getContextComponent === 'function'
                    ? splitGroup.getContextComponent('ctx-alpha-split')
                    : null;
                let originalContent = typeof workspaceTabs.getContextComponent === 'function'
                    ? workspaceTabs.getContextComponent('ctx-alpha')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    splitGroupRemoved: splitGroup != null && splitGroup.getParent() == null,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    incomingSplitContextClosed: incomingContent == null,
                    workspaceAlphaContextCount: countWorkspaceAlphaContexts(),
                    originalStillInWorkspace: originalContent === sourceEditorShell,
                    originalContentElementPreserved: sourceEditorShell.getHtml().get() === sourceContentElement,
                    originalHostElementPreserved: sourceHost.getHtml().get() === sourceHostElement,
                    originalHostStillNested: sourceContentElement instanceof Element &&
                        sourceHostElement instanceof Element &&
                        sourceContentElement.contains(sourceHostElement),
                    originalContentConnected: sourceContentElement instanceof Element &&
                        sourceContentElement.isConnected === true,
                    originalHostConnected: sourceHostElement instanceof Element &&
                        sourceHostElement.isConnected === true,
                    originalContentInsertCount: sourceContentInsertCount,
                    originalContentRemoveCount: sourceContentRemoveCount,
                    originalHostInsertCount: sourceHostInsertCount,
                    originalHostRemoveCount: sourceHostRemoveCount,
                    incomingContentDetached: splitEditorShell.getParent() == null,
                    incomingContentDisconnected: splitContentElement instanceof Element &&
                        splitContentElement.isConnected === false,
                    incomingHostDisconnected: splitHostElement instanceof Element &&
                        splitHostElement.isConnected === false
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
                clearTabbedPane(splitGroup);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabOriginalToSplitCloneDuplicateFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-original-to-split-clone-duplicate-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let existingSplitEditorShell = new yoomount.components.EditorShell();
        let existingSplitHost = new yoomount.components.ExternalPluginHost();
        let sourceContentElement = null;
        let sourceHostElement = null;
        let existingContentElement = null;
        let existingHostElement = null;
        let existingContentInsertCount = 0;
        let existingContentRemoveCount = 0;
        let existingHostInsertCount = 0;
        let existingHostRemoveCount = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        existingSplitEditorShell.addTo('editor', existingSplitHost);

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/original-to-split-alpha.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-alpha-split',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/original-to-split-alpha.md',
                language: 'markdown'
            },
            content: existingSplitEditorShell
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview',
            select: false
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        sourceContentElement = sourceEditorShell.getHtml().get();
        sourceHostElement = sourceHost.getHtml().get();
        existingContentElement = existingSplitEditorShell.getHtml().get();
        existingHostElement = existingSplitHost.getHtml().get();
        existingSplitEditorShell.addDocumentChangedListener({
            insert() {
                existingContentInsertCount++;
            },
            remove() {
                existingContentRemoveCount++;
            }
        });
        existingSplitHost.addDocumentChangedListener({
            insert() {
                existingHostInsertCount++;
            },
            remove() {
                existingHostRemoveCount++;
            }
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.contextId + ':' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.contextId + ':' + descriptor.label;
            });
            return workspaceLabels.concat(previewLabels);
        }

        function countWorkspaceAlphaContexts() {
            return getSmokeTabDescriptors(workspaceTabs).filter(function (descriptor) {
                return descriptor != null && descriptor.label === 'Alpha';
            }).length;
        }

        function countPreviewAlphaContexts() {
            return getSmokeTabDescriptors(previewTabs).filter(function (descriptor) {
                return descriptor != null && descriptor.label === 'Alpha';
            }).length;
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let target = getTabElement(previewTabs, 'ctx-alpha-split');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                sourceContentElement instanceof Element &&
                sourceHostElement instanceof Element &&
                existingContentElement instanceof Element &&
                existingHostElement instanceof Element &&
                sourceContentElement.contains(sourceHostElement) &&
                existingContentElement.contains(existingHostElement) &&
                sourceHostElement.isConnected === true &&
                existingHostElement.isConnected === true &&
                countWorkspaceAlphaContexts() === 1 &&
                countPreviewAlphaContexts() === 1 &&
                getPaneIds().join(',') === 'workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab original to split clone duplicate fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-original-to-split-clone-duplicate',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-original-to-split-clone-duplicate/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabElement(previewTabs, 'ctx-alpha-split'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha-split')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let sourceContent = typeof workspaceTabs.getContextComponent === 'function'
                    ? workspaceTabs.getContextComponent('ctx-alpha')
                    : null;
                let existingContent = typeof previewTabs.getContextComponent === 'function'
                    ? previewTabs.getContextComponent('ctx-alpha-split')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sourceContextClosed: sourceContent == null,
                    workspaceAlphaContextCount: countWorkspaceAlphaContexts(),
                    previewAlphaContextCount: countPreviewAlphaContexts(),
                    existingSplitStillInPreview: existingContent === existingSplitEditorShell,
                    existingContentElementPreserved: existingSplitEditorShell.getHtml().get() === existingContentElement,
                    existingHostElementPreserved: existingSplitHost.getHtml().get() === existingHostElement,
                    existingHostStillNested: existingContentElement instanceof Element &&
                        existingHostElement instanceof Element &&
                        existingContentElement.contains(existingHostElement),
                    existingContentConnected: existingContentElement instanceof Element &&
                        existingContentElement.isConnected === true,
                    existingHostConnected: existingHostElement instanceof Element &&
                        existingHostElement.isConnected === true,
                    existingContentInsertCount: existingContentInsertCount,
                    existingContentRemoveCount: existingContentRemoveCount,
                    existingHostInsertCount: existingHostInsertCount,
                    existingHostRemoveCount: existingHostRemoveCount,
                    sourceContentDetached: sourceEditorShell.getParent() == null,
                    sourceContentDisconnected: sourceContentElement instanceof Element &&
                        sourceContentElement.isConnected === false,
                    sourceHostDisconnected: sourceHostElement instanceof Element &&
                        sourceHostElement.isConnected === false
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabOriginalOnlyToSplitCloneDuplicateFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-original-only-to-split-clone-duplicate-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let sourceEditorShell = new yoomount.components.EditorShell();
        let sourceHost = new yoomount.components.ExternalPluginHost();
        let existingSplitEditorShell = new yoomount.components.EditorShell();
        let existingSplitHost = new yoomount.components.ExternalPluginHost();
        let sourceContentElement = null;
        let sourceHostElement = null;
        let existingContentElement = null;
        let existingHostElement = null;
        let existingContentInsertCount = 0;
        let existingContentRemoveCount = 0;
        let existingHostInsertCount = 0;
        let existingHostRemoveCount = 0;

        sourceEditorShell.addTo('editor', sourceHost);
        existingSplitEditorShell.addTo('editor', existingSplitHost);

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/original-only-to-split-alpha.md',
                language: 'markdown'
            },
            content: sourceEditorShell
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-alpha-split',
            title: 'Alpha',
            contextData: {
                resourceUri: 'dev://smoke/original-only-to-split-alpha.md',
                language: 'markdown'
            },
            content: existingSplitEditorShell
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview',
            select: false
        });

        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        sourceContentElement = sourceEditorShell.getHtml().get();
        sourceHostElement = sourceHost.getHtml().get();
        existingContentElement = existingSplitEditorShell.getHtml().get();
        existingHostElement = existingSplitHost.getHtml().get();
        existingSplitEditorShell.addDocumentChangedListener({
            insert() {
                existingContentInsertCount++;
            },
            remove() {
                existingContentRemoveCount++;
            }
        });
        existingSplitHost.addDocumentChangedListener({
            insert() {
                existingHostInsertCount++;
            },
            remove() {
                existingHostRemoveCount++;
            }
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.contextId + ':' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.contextId + ':' + descriptor.label;
            });
            return workspaceLabels.concat(previewLabels);
        }

        function countWorkspaceAlphaContexts() {
            return getSmokeTabDescriptors(workspaceTabs).filter(function (descriptor) {
                return descriptor != null && descriptor.label === 'Alpha';
            }).length;
        }

        function countPreviewAlphaContexts() {
            return getSmokeTabDescriptors(previewTabs).filter(function (descriptor) {
                return descriptor != null && descriptor.label === 'Alpha';
            }).length;
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let target = getTabElement(previewTabs, 'ctx-alpha-split');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                sourceContentElement instanceof Element &&
                sourceHostElement instanceof Element &&
                existingContentElement instanceof Element &&
                existingHostElement instanceof Element &&
                sourceContentElement.contains(sourceHostElement) &&
                existingContentElement.contains(existingHostElement) &&
                sourceHostElement.isConnected === true &&
                existingHostElement.isConnected === true &&
                countWorkspaceAlphaContexts() === 1 &&
                countPreviewAlphaContexts() === 1 &&
                getPaneIds().join(',') === 'workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab original only to split clone duplicate fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-original-only-to-split-clone-duplicate',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-original-only-to-split-clone-duplicate/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabElement(previewTabs, 'ctx-alpha-split'),
                    dragendTarget: getTabElement(previewTabs, 'ctx-alpha-split')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let sourceContent = typeof workspaceTabs.getContextComponent === 'function'
                    ? workspaceTabs.getContextComponent('ctx-alpha')
                    : null;
                let existingContent = typeof previewTabs.getContextComponent === 'function'
                    ? previewTabs.getContextComponent('ctx-alpha-split')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    workspaceParentRemoved: workspaceTabs.getParent() == null,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sourceContextClosed: sourceContent == null,
                    workspaceAlphaContextCount: countWorkspaceAlphaContexts(),
                    previewAlphaContextCount: countPreviewAlphaContexts(),
                    existingSplitStillInPreview: existingContent === existingSplitEditorShell,
                    existingContentElementPreserved: existingSplitEditorShell.getHtml().get() === existingContentElement,
                    existingHostElementPreserved: existingSplitHost.getHtml().get() === existingHostElement,
                    existingHostStillNested: existingContentElement instanceof Element &&
                        existingHostElement instanceof Element &&
                        existingContentElement.contains(existingHostElement),
                    existingContentConnected: existingContentElement instanceof Element &&
                        existingContentElement.isConnected === true,
                    existingHostConnected: existingHostElement instanceof Element &&
                        existingHostElement.isConnected === true,
                    existingContentInsertCount: existingContentInsertCount,
                    existingContentRemoveCount: existingContentRemoveCount,
                    existingHostInsertCount: existingHostInsertCount,
                    existingHostRemoveCount: existingHostRemoveCount,
                    sourceContentDetached: sourceEditorShell.getParent() == null,
                    sourceContentDisconnected: sourceContentElement instanceof Element &&
                        sourceContentElement.isConnected === false,
                    sourceHostDisconnected: sourceHostElement instanceof Element &&
                        sourceHostElement.isConnected === false
                };
            },
            cleanup() {
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabEmptyMiddleGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-empty-middle-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'left',
                    minSizePx: 160
                },
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let leftTabs = new yoomount.components.TabbedPane();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();

        splitPane.addTo('left', leftTabs);
        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(leftTabs, null, {
            contextId: 'ctx-left',
            title: 'Left'
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha'
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let target = getTabElement(leftTabs, 'ctx-left');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                getPaneIds().join(',') === 'left,workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab empty middle group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-empty-middle-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-empty-middle-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabElement(leftTabs, 'ctx-left'),
                    dragendTarget: getTabElement(leftTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                return {
                    paneIds: getPaneIds(),
                    workspaceParentRemoved: workspaceTabs.getParent() == null,
                    leftParentOk: leftTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabNonEmptyMiddleGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-non-empty-middle-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'left',
                    minSizePx: 160
                },
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let leftTabs = new yoomount.components.TabbedPane();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let movedEditorShell = new yoomount.components.EditorShell();
        let movedHost = new yoomount.components.ExternalPluginHost();
        let movedContentElement = null;
        let movedHostElement = null;
        let movedContentInsertCount = 0;
        let movedContentRemoveCount = 0;
        let movedHostInsertCount = 0;
        let movedHostRemoveCount = 0;

        movedEditorShell.addTo('editor', movedHost);
        splitPane.addTo('left', leftTabs);
        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(leftTabs, null, {
            contextId: 'ctx-left',
            title: 'Left'
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            content: movedEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        movedContentElement = movedEditorShell.getHtml().get();
        movedHostElement = movedHost.getHtml().get();
        movedEditorShell.addDocumentChangedListener({
            insert() {
                movedContentInsertCount++;
            },
            remove() {
                movedContentRemoveCount++;
            }
        });
        movedHost.addDocumentChangedListener({
            insert() {
                movedHostInsertCount++;
            },
            remove() {
                movedHostRemoveCount++;
            }
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let sibling = getTabElement(workspaceTabs, 'ctx-bravo');
            let target = getTabElement(leftTabs, 'ctx-left');
            return source instanceof Element &&
                sibling instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true' &&
                movedContentElement instanceof Element &&
                movedHostElement instanceof Element &&
                movedContentElement.contains(movedHostElement) &&
                movedHostElement.isConnected === true &&
                getPaneIds().join(',') === 'left,workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab non-empty middle group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-non-empty-middle-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-non-empty-middle-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabElement(leftTabs, 'ctx-left'),
                    dragendTarget: getTabElement(leftTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let movedContent = typeof leftTabs.getContextComponent === 'function'
                    ? leftTabs.getContextComponent('ctx-alpha')
                    : null;
                let sourceSibling = getSmokeTabById(workspaceTabs, 'ctx-bravo');
                return {
                    paneIds: getPaneIds(),
                    leftParentOk: leftTabs.getParent() === splitPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sourceSiblingStillInWorkspace: sourceSibling != null,
                    movedContentInLeft: movedContent === movedEditorShell,
                    movedContentElementPreserved: movedEditorShell.getHtml().get() === movedContentElement,
                    movedHostElementPreserved: movedHost.getHtml().get() === movedHostElement,
                    movedHostStillNested: movedContentElement instanceof Element &&
                        movedHostElement instanceof Element &&
                        movedContentElement.contains(movedHostElement),
                    movedContentConnected: movedContentElement instanceof Element &&
                        movedContentElement.isConnected === true,
                    movedHostConnected: movedHostElement instanceof Element &&
                        movedHostElement.isConnected === true,
                    movedContentInsertCount: movedContentInsertCount,
                    movedContentRemoveCount: movedContentRemoveCount,
                    movedHostInsertCount: movedHostInsertCount,
                    movedHostRemoveCount: movedHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return getDndAfterPoint(targetRect, 'horizontal');
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabEmptyTargetGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-empty-target-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'left',
                    minSizePx: 160
                },
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let leftTabs = new yoomount.components.TabbedPane();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let movedEditorShell = new yoomount.components.EditorShell();
        let movedHost = new yoomount.components.ExternalPluginHost();
        let movedContentElement = null;
        let movedHostElement = null;
        let movedContentInsertCount = 0;
        let movedContentRemoveCount = 0;
        let movedHostInsertCount = 0;
        let movedHostRemoveCount = 0;

        movedEditorShell.addTo('editor', movedHost);
        splitPane.addTo('left', leftTabs);
        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            content: movedEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        movedContentElement = movedEditorShell.getHtml().get();
        movedHostElement = movedHost.getHtml().get();
        movedEditorShell.addDocumentChangedListener({
            insert() {
                movedContentInsertCount++;
            },
            remove() {
                movedContentRemoveCount++;
            }
        });
        movedHost.addDocumentChangedListener({
            insert() {
                movedHostInsertCount++;
            },
            remove() {
                movedHostRemoveCount++;
            }
        });

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabStripElement(tabbedPane) {
            let tabContainer = tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
            let element = tabContainer != null && typeof tabContainer.getRoleTarget === 'function'
                ? tabContainer.getRoleTarget('tabs')
                : null;
            return element instanceof Element ? element : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let sibling = getTabElement(workspaceTabs, 'ctx-bravo');
            let target = getTabStripElement(leftTabs);
            let targetRect = target instanceof Element ? target.getBoundingClientRect() : null;
            return source instanceof Element &&
                sibling instanceof Element &&
                target instanceof Element &&
                targetRect != null &&
                targetRect.width > 0 &&
                targetRect.height > 0 &&
                source.getAttribute('draggable') === 'true' &&
                movedContentElement instanceof Element &&
                movedHostElement instanceof Element &&
                movedContentElement.contains(movedHostElement) &&
                movedHostElement.isConnected === true &&
                getPaneIds().join(',') === 'left,workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab empty target group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-empty-target-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-empty-target-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabStripElement(leftTabs),
                    dragendTarget: getTabElement(leftTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let movedContent = typeof leftTabs.getContextComponent === 'function'
                    ? leftTabs.getContextComponent('ctx-alpha')
                    : null;
                let sourceSibling = getSmokeTabById(workspaceTabs, 'ctx-bravo');
                return {
                    paneIds: getPaneIds(),
                    leftParentOk: leftTabs.getParent() === splitPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sourceSiblingStillInWorkspace: sourceSibling != null,
                    movedContentInLeft: movedContent === movedEditorShell,
                    movedContentElementPreserved: movedEditorShell.getHtml().get() === movedContentElement,
                    movedHostElementPreserved: movedHost.getHtml().get() === movedHostElement,
                    movedHostStillNested: movedContentElement instanceof Element &&
                        movedHostElement instanceof Element &&
                        movedContentElement.contains(movedHostElement),
                    movedContentConnected: movedContentElement instanceof Element &&
                        movedContentElement.isConnected === true,
                    movedHostConnected: movedHostElement instanceof Element &&
                        movedHostElement.isConnected === true,
                    movedContentInsertCount: movedContentInsertCount,
                    movedContentRemoveCount: movedContentRemoveCount,
                    movedHostInsertCount: movedHostInsertCount,
                    movedHostRemoveCount: movedHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return {
                centerX: targetRect.centerX,
                centerY: targetRect.centerY
            };
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabEmptiedTargetGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-emptied-target-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'left',
                    minSizePx: 160
                },
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let leftTabs = new yoomount.components.TabbedPane();
        let leftAnchor = new yoomount.components.FileDropZone();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let movedEditorShell = new yoomount.components.EditorShell();
        let movedHost = new yoomount.components.ExternalPluginHost();
        let movedContentElement = null;
        let movedHostElement = null;
        let movedContentInsertCount = 0;
        let movedContentRemoveCount = 0;
        let movedHostInsertCount = 0;
        let movedHostRemoveCount = 0;
        let targetClosedBeforeDrag = false;
        let targetEmptyBeforeDrag = false;
        let targetParentAfterClose = false;
        let leftAnchorParentAfterClose = false;

        movedEditorShell.addTo('editor', movedHost);
        splitPane.addTo('left', leftTabs);
        splitPane.addTo('left', leftAnchor);
        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(leftTabs, null, {
            contextId: 'ctx-left',
            title: 'Left'
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            content: movedEditorShell
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-bravo',
            title: 'Bravo',
            select: false
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        movedContentElement = movedEditorShell.getHtml().get();
        movedHostElement = movedHost.getHtml().get();
        movedEditorShell.addDocumentChangedListener({
            insert() {
                movedContentInsertCount++;
            },
            remove() {
                movedContentRemoveCount++;
            }
        });
        movedHost.addDocumentChangedListener({
            insert() {
                movedHostInsertCount++;
            },
            remove() {
                movedHostRemoveCount++;
            }
        });

        targetClosedBeforeDrag = leftTabs.closeContext('ctx-left');
        targetEmptyBeforeDrag = getSmokeTabDescriptors(leftTabs).length === 0;
        targetParentAfterClose = leftTabs.getParent() === splitPane;
        leftAnchorParentAfterClose = leftAnchor.getParent() === splitPane;

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabStripElement(tabbedPane) {
            let tabContainer = tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
            let element = tabContainer != null && typeof tabContainer.getRoleTarget === 'function'
                ? tabContainer.getRoleTarget('tabs')
                : null;
            return element instanceof Element ? element : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let sibling = getTabElement(workspaceTabs, 'ctx-bravo');
            let target = getTabStripElement(leftTabs);
            let anchor = leftAnchor.getHtml().get();
            let targetRect = target instanceof Element ? target.getBoundingClientRect() : null;
            return targetClosedBeforeDrag === true &&
                targetEmptyBeforeDrag === true &&
                targetParentAfterClose === true &&
                leftAnchorParentAfterClose === true &&
                source instanceof Element &&
                sibling instanceof Element &&
                target instanceof Element &&
                anchor instanceof Element &&
                targetRect != null &&
                targetRect.width > 0 &&
                targetRect.height > 0 &&
                source.getAttribute('draggable') === 'true' &&
                movedContentElement instanceof Element &&
                movedHostElement instanceof Element &&
                movedContentElement.contains(movedHostElement) &&
                movedHostElement.isConnected === true &&
                getPaneIds().join(',') === 'left,workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab emptied target group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-emptied-target-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-emptied-target-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabStripElement(leftTabs),
                    dragendTarget: getTabElement(leftTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let movedContent = typeof leftTabs.getContextComponent === 'function'
                    ? leftTabs.getContextComponent('ctx-alpha')
                    : null;
                let sourceSibling = getSmokeTabById(workspaceTabs, 'ctx-bravo');
                return {
                    paneIds: getPaneIds(),
                    targetClosedBeforeDrag: targetClosedBeforeDrag,
                    targetEmptyBeforeDrag: targetEmptyBeforeDrag,
                    targetParentAfterClose: targetParentAfterClose,
                    leftAnchorParentAfterClose: leftAnchorParentAfterClose,
                    leftAnchorStillInPane: leftAnchor.getParent() === splitPane,
                    leftParentOk: leftTabs.getParent() === splitPane,
                    workspaceParentOk: workspaceTabs.getParent() === splitPane,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    sourceSiblingStillInWorkspace: sourceSibling != null,
                    movedContentInLeft: movedContent === movedEditorShell,
                    movedContentElementPreserved: movedEditorShell.getHtml().get() === movedContentElement,
                    movedHostElementPreserved: movedHost.getHtml().get() === movedHostElement,
                    movedHostStillNested: movedContentElement instanceof Element &&
                        movedHostElement instanceof Element &&
                        movedContentElement.contains(movedHostElement),
                    movedContentConnected: movedContentElement instanceof Element &&
                        movedContentElement.isConnected === true,
                    movedHostConnected: movedHostElement instanceof Element &&
                        movedHostElement.isConnected === true,
                    movedContentInsertCount: movedContentInsertCount,
                    movedContentRemoveCount: movedContentRemoveCount,
                    movedHostInsertCount: movedHostInsertCount,
                    movedHostRemoveCount: movedHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return {
                centerX: targetRect.centerX,
                centerY: targetRect.centerY
            };
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10RealDndTabLastSourceToEmptiedTargetGroupTransferFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd-tab-last-source-to-emptied-target-group-transfer-root');
        let frame = host.frame;
        let root = host.root;
        let splitPane = new yoomount.components.SplitPane({
            panes: [
                {
                    id: 'left',
                    minSizePx: 160
                },
                {
                    id: 'workspace',
                    minSizePx: 180
                },
                {
                    id: 'preview',
                    minSizePx: 180
                }
            ]
        });
        let leftTabs = new yoomount.components.TabbedPane();
        let leftAnchor = new yoomount.components.FileDropZone();
        let workspaceTabs = new yoomount.components.TabbedPane();
        let previewTabs = new yoomount.components.TabbedPane();
        let movedEditorShell = new yoomount.components.EditorShell();
        let movedHost = new yoomount.components.ExternalPluginHost();
        let movedContentElement = null;
        let movedHostElement = null;
        let movedContentInsertCount = 0;
        let movedContentRemoveCount = 0;
        let movedHostInsertCount = 0;
        let movedHostRemoveCount = 0;
        let targetClosedBeforeDrag = false;
        let targetEmptyBeforeDrag = false;
        let targetParentAfterClose = false;
        let leftAnchorParentAfterClose = false;

        movedEditorShell.addTo('editor', movedHost);
        splitPane.addTo('left', leftTabs);
        splitPane.addTo('left', leftAnchor);
        splitPane.addTo('workspace', workspaceTabs);
        splitPane.addTo('preview', previewTabs);
        frame.addTo('center', splitPane);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '860px', height: '260px'});

        addSmokeTab(leftTabs, null, {
            contextId: 'ctx-left',
            title: 'Left'
        });
        addSmokeTab(workspaceTabs, null, {
            contextId: 'ctx-alpha',
            title: 'Alpha',
            content: movedEditorShell
        });
        addSmokeTab(previewTabs, null, {
            contextId: 'ctx-preview',
            title: 'Preview'
        });

        movedContentElement = movedEditorShell.getHtml().get();
        movedHostElement = movedHost.getHtml().get();
        movedEditorShell.addDocumentChangedListener({
            insert() {
                movedContentInsertCount++;
            },
            remove() {
                movedContentRemoveCount++;
            }
        });
        movedHost.addDocumentChangedListener({
            insert() {
                movedHostInsertCount++;
            },
            remove() {
                movedHostRemoveCount++;
            }
        });

        targetClosedBeforeDrag = leftTabs.closeContext('ctx-left');
        targetEmptyBeforeDrag = getSmokeTabDescriptors(leftTabs).length === 0;
        targetParentAfterClose = leftTabs.getParent() === splitPane;
        leftAnchorParentAfterClose = leftAnchor.getParent() === splitPane;

        function getTabElement(tabbedPane, contextId) {
            let tab = getSmokeTabById(tabbedPane, contextId);
            return tab != null && typeof tab.getId === 'function'
                ? document.getElementById(tab.getId())
                : null;
        }

        function getTabStripElement(tabbedPane) {
            let tabContainer = tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
                ? tabbedPane.getTabContainer()
                : null;
            let element = tabContainer != null && typeof tabContainer.getRoleTarget === 'function'
                ? tabContainer.getRoleTarget('tabs')
                : null;
            return element instanceof Element ? element : null;
        }

        function getPaneIds() {
            return typeof splitPane.getPaneIds === 'function'
                ? splitPane.getPaneIds()
                : [];
        }

        function getGroupLabels() {
            let leftLabels = getSmokeTabDescriptors(leftTabs).map(function (descriptor) {
                return 'left:' + descriptor.label;
            });
            let workspaceLabels = getSmokeTabDescriptors(workspaceTabs).map(function (descriptor) {
                return 'workspace:' + descriptor.label;
            });
            let previewLabels = getSmokeTabDescriptors(previewTabs).map(function (descriptor) {
                return 'preview:' + descriptor.label;
            });
            return leftLabels.concat(workspaceLabels, previewLabels);
        }

        await waitFor(function () {
            let source = getTabElement(workspaceTabs, 'ctx-alpha');
            let target = getTabStripElement(leftTabs);
            let anchor = leftAnchor.getHtml().get();
            let targetRect = target instanceof Element ? target.getBoundingClientRect() : null;
            return targetClosedBeforeDrag === true &&
                targetEmptyBeforeDrag === true &&
                targetParentAfterClose === true &&
                leftAnchorParentAfterClose === true &&
                source instanceof Element &&
                target instanceof Element &&
                anchor instanceof Element &&
                targetRect != null &&
                targetRect.width > 0 &&
                targetRect.height > 0 &&
                source.getAttribute('draggable') === 'true' &&
                movedContentElement instanceof Element &&
                movedHostElement instanceof Element &&
                movedContentElement.contains(movedHostElement) &&
                movedHostElement.isConnected === true &&
                getPaneIds().join(',') === 'left,workspace,preview';
        }, {
            timeoutMs: 4000,
            label: 'real dnd tab last source to emptied target group transfer fixture'
        });

        let engine = getDndEngine(frame);
        let fixture = createRealDndFixtureApi({
            type: 't10-real-dnd-tab-last-source-to-emptied-target-group-transfer',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-last-source-to-emptied-target-group-transfer/tabs',
            direction: 'horizontal',
            getElements() {
                return {
                    source: getTabElement(workspaceTabs, 'ctx-alpha'),
                    target: getTabStripElement(leftTabs),
                    dragendTarget: getTabElement(leftTabs, 'ctx-alpha')
                };
            },
            getLabels() {
                return getGroupLabels();
            },
            augmentReport() {
                let movedContent = typeof leftTabs.getContextComponent === 'function'
                    ? leftTabs.getContextComponent('ctx-alpha')
                    : null;
                return {
                    paneIds: getPaneIds(),
                    targetClosedBeforeDrag: targetClosedBeforeDrag,
                    targetEmptyBeforeDrag: targetEmptyBeforeDrag,
                    targetParentAfterClose: targetParentAfterClose,
                    leftAnchorParentAfterClose: leftAnchorParentAfterClose,
                    leftAnchorStillInPane: leftAnchor.getParent() === splitPane,
                    leftParentOk: leftTabs.getParent() === splitPane,
                    workspaceParentRemoved: workspaceTabs.getParent() == null,
                    previewParentOk: previewTabs.getParent() === splitPane,
                    movedContentInLeft: movedContent === movedEditorShell,
                    movedContentElementPreserved: movedEditorShell.getHtml().get() === movedContentElement,
                    movedHostElementPreserved: movedHost.getHtml().get() === movedHostElement,
                    movedHostStillNested: movedContentElement instanceof Element &&
                        movedHostElement instanceof Element &&
                        movedContentElement.contains(movedHostElement),
                    movedContentConnected: movedContentElement instanceof Element &&
                        movedContentElement.isConnected === true,
                    movedHostConnected: movedHostElement instanceof Element &&
                        movedHostElement.isConnected === true,
                    movedContentInsertCount: movedContentInsertCount,
                    movedContentRemoveCount: movedContentRemoveCount,
                    movedHostInsertCount: movedHostInsertCount,
                    movedHostRemoveCount: movedHostRemoveCount
                };
            },
            cleanup() {
                clearTabbedPane(leftTabs);
                clearTabbedPane(workspaceTabs);
                clearTabbedPane(previewTabs);
            }
        });
        fixture.resolveTargetPoint = function (targetRect) {
            return {
                centerX: targetRect.centerX,
                centerY: targetRect.centerY
            };
        };

        return createDndFixtureReadyResponse(fixture, engine);
    }

    async function t10DndFileDropZoneNativePayload() {
        let yoomount = await getYoomount();
        let rootId = 't10-dnd-file-drop-zone-native-payload-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let fileDropZone = new yoomount.components.FileDropZone({
            accept: ['.md', '.json'],
            multiple: true
        });

        frame.addTo('center', fileDropZone);
        frame.setVisible(true);
        styleDndFrame(frame, {width: '420px', height: '220px'});

        let surface = await waitFor(function () {
            let componentRoot = document.getElementById(fileDropZone.getId());
            return componentRoot instanceof Element
                ? componentRoot.querySelector('[data-ym-role="file-drop-zone-surface"]')
                : null;
        }, {
            timeoutMs: 4000,
            label: 'file drop zone surface'
        });

        let rect = getRectSnapshot(surface);
        let point = {
            centerX: rect.centerX,
            centerY: rect.centerY
        };
        let markdownFile = new File(['# file drop'], 'drop.md', {type: 'text/markdown'});
        let jsonFile = new File(['{"ok":true}'], 'drop.json', {type: 'application/json'});
        let dataTransfer = createDndFileDataTransfer([markdownFile]);
        dataTransfer.items = [{
            kind: 'file',
            getAsFile() {
                return markdownFile;
            },
            webkitGetAsEntry() {
                return {
                    isFile: true,
                    file(callback) {
                        callback(markdownFile);
                    }
                };
            }
        }, {
            kind: 'file',
            getAsFile() {
                return null;
            },
            webkitGetAsEntry() {
                return {
                    isFile: true,
                    file(callback) {
                        setTimeout(function () {
                            callback(jsonFile);
                        }, 0);
                    }
                };
            }
        }];

        let hoverEvent = dispatchDrag(surface, 'dragover', dataTransfer, {
            clientX: point.centerX,
            clientY: point.centerY
        });
        let hoverState = fileDropZone.getDragState();
        let hoverPrevented = hoverEvent.defaultPrevented === true;
        let hoverDropEffect = dataTransfer.dropEffect;

        let dropEvent = dispatchDrag(surface, 'drop', dataTransfer, {
            clientX: point.centerX,
            clientY: point.centerY
        });
        await waitFor(function () {
            return fileDropZone.getDroppedFiles().length === 2;
        }, {
            timeoutMs: 1000,
            label: 'file drop entry payload'
        });
        let descriptors = fileDropZone.getDroppedFileDescriptors();
        let droppedFiles = fileDropZone.getDroppedFiles();
        let componentRoot = document.getElementById(fileDropZone.getId());
        let status = componentRoot instanceof Element
            ? componentRoot.querySelector('[data-ym-role="file-drop-zone-status"]')
            : null;

        let report = {
            type: 't10-dnd-file-drop-zone-native-payload',
            hoverState: hoverState,
            hoverPrevented: hoverPrevented,
            hoverDropEffect: hoverDropEffect,
            dropPrevented: dropEvent.defaultPrevented === true,
            descriptors: descriptors,
            rawFileCount: droppedFiles.length,
            statusText: status instanceof Element ? status.textContent : null
        };

        let frameElement = document.getElementById(frame.getId());
        if (frameElement instanceof Element) {
            frameElement.remove();
        }
        if (root instanceof Element) {
            root.remove();
        }

        report.ok = report.hoverState === 'over' &&
            report.hoverPrevented === true &&
            report.hoverDropEffect === 'copy' &&
            report.dropPrevented === true &&
            report.rawFileCount === 2 &&
            report.descriptors.length === 2 &&
            report.descriptors[0].name === 'drop.md' &&
            report.descriptors[0].size === 11 &&
            report.descriptors[1].name === 'drop.json' &&
            report.statusText === '2 files selected';

        return report;
    }

    async function t10DndRuntimeFileDropZoneAccumulation() {
        await ensureSmokeBootstrap();
        let runtimeRef = await getSmokeRuntimeComponent({
            pluginId: 'FileDropZone',
            instanceId: 'standFileDropZone'
        }, 'stand FileDropZone');
        let fileDropZone = runtimeRef.component;
        let first = new File(['one'], 'stand-one.md', {type: 'text/markdown'});
        let second = new File(['two'], 'stand-two.png', {type: 'image/png'});

        if (typeof fileDropZone.clearDroppedFiles === 'function') {
            fileDropZone.clearDroppedFiles();
        }

        let firstResult = fileDropZone.requestDropFiles([first], 'smoke');
        let secondResult = fileDropZone.requestDropFiles([second], 'smoke');

        let descriptors = fileDropZone.getDroppedFileDescriptors();
        let droppedFiles = fileDropZone.getDroppedFiles();
        let componentRoot = document.getElementById(fileDropZone.getId());
        let renderedFiles = componentRoot instanceof Element
            ? componentRoot.querySelectorAll('[data-ym-role="file-drop-zone-file"]')
            : [];
        let status = componentRoot instanceof Element
            ? componentRoot.querySelector('[data-ym-role="file-drop-zone-status"]')
            : null;

        let report = {
            type: 't10-dnd-runtime-file-drop-zone-accumulation',
            multiple: typeof fileDropZone.isMultiple === 'function' ? fileDropZone.isMultiple() : null,
            firstResult: firstResult,
            secondResult: secondResult,
            descriptors: descriptors,
            rawFileCount: droppedFiles.length,
            renderedFileCount: renderedFiles.length,
            statusText: status instanceof Element ? status.textContent : null,
            ok: false
        };

        report.ok = report.multiple === true &&
            report.firstResult === true &&
            report.secondResult === true &&
            report.rawFileCount === 2 &&
            report.descriptors.length === 2 &&
            report.descriptors[0].name === 'stand-one.md' &&
            report.descriptors[1].name === 'stand-two.png' &&
            report.renderedFileCount === 2 &&
            report.statusText === '2 files selected';

        if (typeof fileDropZone.clearDroppedFiles === 'function') {
            fileDropZone.clearDroppedFiles();
        }

        return report;
    }

    async function t4ValueComponentsStateCommandRuntime() {
        let bus = await ensureSmokeBootstrap();
        let sliderRef = await getSmokeRuntimeComponent({
            pluginId: 'Slider',
            instanceId: 'standSlider'
        }, 'stand Slider');
        let progressRef = await getSmokeRuntimeComponent({
            pluginId: 'ProgressBar',
            instanceId: 'standProgressBar'
        }, 'stand ProgressBar');
        let colorRef = await getSmokeRuntimeComponent({
            pluginId: 'ColorPicker',
            instanceId: 'standColorPicker'
        }, 'stand ColorPicker');
        let slider = sliderRef.component;
        let progressBar = progressRef.component;
        let colorPicker = colorRef.component;
        let sender = bus != null && typeof bus.getSender === 'function'
            ? bus.getSender()
            : null;

        if (sender == null || typeof sender.sendMessage !== 'function') {
            throw new Error('Runtime smoke bus sender not found');
        }

        function sendComponentCommand(name, target, meta) {
            return sender.sendMessage({
                head: 'job',
                body: {
                    name: name,
                    family: 'command',
                    room: 'workspace.controls',
                    semantic: 'semantic',
                    transient: false,
                    priority: 1,
                    meta: Object.assign({
                        target: target
                    }, meta)
                }
            });
        }

        let sliderTarget = {
            pluginId: 'Slider',
            instanceId: 'standSlider'
        };
        let progressTarget = {
            pluginId: 'ProgressBar',
            instanceId: 'standProgressBar'
        };
        let colorTarget = {
            pluginId: 'ColorPicker',
            instanceId: 'standColorPicker'
        };

        sendComponentCommand('SLIDER_SET_STATE', sliderTarget, {
            min: 10,
            max: 90,
            step: 10,
            value: 70,
            label: 'Runtime opacity',
            disabled: true
        });

        await waitFor(function () {
            let descriptor = typeof slider.getValueDescriptor === 'function'
                ? slider.getValueDescriptor()
                : null;
            let root = slider.getHtml().get();
            let input = root.querySelector('[data-ym-role="slider-input"]');
            let label = root.querySelector('[data-ym-role="slider-label"]');
            let value = root.querySelector('[data-ym-role="slider-value"]');
            return descriptor != null &&
                descriptor.min === 10 &&
                descriptor.max === 90 &&
                descriptor.step === 10 &&
                descriptor.value === 70 &&
                descriptor.label === 'Runtime opacity' &&
                descriptor.disabled === true &&
                input instanceof HTMLInputElement &&
                input.min === '10' &&
                input.max === '90' &&
                input.step === '10' &&
                input.value === '70' &&
                input.disabled === true &&
                label instanceof Element &&
                label.textContent === 'Runtime opacity' &&
                value instanceof Element &&
                value.textContent === '70';
        }, {
            timeoutMs: 4000,
            label: 'runtime slider state command'
        });

        sendComponentCommand('COLOR_PICKER_SET_STATE', colorTarget, {
            value: '#22cc88',
            alpha: 0.35,
            label: 'Runtime accent',
            disabled: true
        });

        await waitFor(function () {
            let descriptor = typeof colorPicker.getValueDescriptor === 'function'
                ? colorPicker.getValueDescriptor()
                : null;
            let root = colorPicker.getHtml().get();
            let input = root.querySelector('[data-ym-role="color-picker-input"]');
            let alphaInput = root.querySelector('[data-ym-role="color-picker-alpha-input"]');
            let alphaValue = root.querySelector('[data-ym-role="color-picker-alpha-value"]');
            let label = root.querySelector('[data-ym-role="color-picker-label"]');
            let value = root.querySelector('[data-ym-role="color-picker-value"]');
            let preview = root.querySelector('[data-ym-role="color-picker-preview"]');
            return descriptor != null &&
                descriptor.value === '#22cc88' &&
                descriptor.alpha === 0.35 &&
                descriptor.label === 'Runtime accent' &&
                descriptor.disabled === true &&
                input instanceof HTMLInputElement &&
                input.value === '#22cc88' &&
                input.disabled === true &&
                alphaInput instanceof HTMLInputElement &&
                alphaInput.value === '35' &&
                alphaInput.disabled === true &&
                alphaValue instanceof Element &&
                alphaValue.textContent === '35%' &&
                label instanceof Element &&
                label.textContent === 'Runtime accent' &&
                value instanceof Element &&
                value.textContent === '#22cc88' &&
                preview instanceof Element;
        }, {
            timeoutMs: 4000,
            label: 'runtime color picker state command'
        });

        sendComponentCommand('PROGRESS_BAR_SET_STATE', progressTarget, {
            min: 0,
            max: 200,
            value: 125,
            label: 'Runtime build',
            indeterminate: true
        });

        await waitFor(function () {
            let descriptor = typeof progressBar.getValueDescriptor === 'function'
                ? progressBar.getValueDescriptor()
                : null;
            let root = progressBar.getHtml().get();
            let label = root.querySelector('[data-ym-role="progress-bar-label"]');
            return descriptor != null &&
                descriptor.min === 0 &&
                descriptor.max === 200 &&
                descriptor.value === 125 &&
                descriptor.label === 'Runtime build' &&
                descriptor.indeterminate === true &&
                root.getAttribute('data-ym-state-indeterminate') === 'true' &&
                root.hasAttribute('aria-valuenow') === false &&
                label instanceof Element &&
                label.textContent === 'Runtime build';
        }, {
            timeoutMs: 4000,
            label: 'runtime progress bar indeterminate state command'
        });

        sendComponentCommand('PROGRESS_BAR_SET_STATE', progressTarget, {
            value: 160,
            label: 'Runtime build 80%',
            indeterminate: false
        });

        await waitFor(function () {
            let descriptor = typeof progressBar.getValueDescriptor === 'function'
                ? progressBar.getValueDescriptor()
                : null;
            let root = progressBar.getHtml().get();
            let label = root.querySelector('[data-ym-role="progress-bar-label"]');
            return descriptor != null &&
                descriptor.value === 160 &&
                descriptor.ratio === 0.8 &&
                descriptor.label === 'Runtime build 80%' &&
                descriptor.indeterminate === false &&
                root.getAttribute('data-ym-state-indeterminate') === 'false' &&
                root.getAttribute('aria-valuenow') === '160' &&
                root.style.getPropertyValue('--studio-progress-bar-ratio') === '0.8' &&
                label instanceof Element &&
                label.textContent === 'Runtime build 80%';
        }, {
            timeoutMs: 4000,
            label: 'runtime progress bar determinate state command'
        });

        let sliderRoot = slider.getHtml().get();
        let colorRoot = colorPicker.getHtml().get();
        let progressRoot = progressBar.getHtml().get();
        let sliderInput = sliderRoot.querySelector('[data-ym-role="slider-input"]');
        let sliderLabel = sliderRoot.querySelector('[data-ym-role="slider-label"]');
        let sliderValue = sliderRoot.querySelector('[data-ym-role="slider-value"]');
        let colorInput = colorRoot.querySelector('[data-ym-role="color-picker-input"]');
        let colorAlphaInput = colorRoot.querySelector('[data-ym-role="color-picker-alpha-input"]');
        let colorAlphaValue = colorRoot.querySelector('[data-ym-role="color-picker-alpha-value"]');
        let colorLabel = colorRoot.querySelector('[data-ym-role="color-picker-label"]');
        let colorValue = colorRoot.querySelector('[data-ym-role="color-picker-value"]');
        let progressLabel = progressRoot.querySelector('[data-ym-role="progress-bar-label"]');
        let sliderDescriptor = slider.getValueDescriptor();
        let colorDescriptor = colorPicker.getValueDescriptor();
        let progressDescriptor = progressBar.getValueDescriptor();
        let report = {
            type: 't4-value-components-state-command-runtime',
            slider: {
                descriptor: sliderDescriptor,
                input: sliderInput instanceof HTMLInputElement
                    ? {
                        min: sliderInput.min,
                        max: sliderInput.max,
                        step: sliderInput.step,
                        value: sliderInput.value,
                        disabled: sliderInput.disabled
                    }
                    : null,
                labelText: sliderLabel instanceof Element ? sliderLabel.textContent : null,
                valueText: sliderValue instanceof Element ? sliderValue.textContent : null
            },
            colorPicker: {
                descriptor: colorDescriptor,
                input: colorInput instanceof HTMLInputElement
                    ? {
                        value: colorInput.value,
                        disabled: colorInput.disabled
                    }
                    : null,
                alphaInput: colorAlphaInput instanceof HTMLInputElement
                    ? {
                        value: colorAlphaInput.value,
                        disabled: colorAlphaInput.disabled
                    }
                    : null,
                labelText: colorLabel instanceof Element ? colorLabel.textContent : null,
                valueText: colorValue instanceof Element ? colorValue.textContent : null,
                alphaText: colorAlphaValue instanceof Element ? colorAlphaValue.textContent : null
            },
            progressBar: {
                descriptor: progressDescriptor,
                indeterminateState: progressRoot.getAttribute('data-ym-state-indeterminate'),
                ariaValueNow: progressRoot.getAttribute('aria-valuenow'),
                ratioStyle: progressRoot.style.getPropertyValue('--studio-progress-bar-ratio'),
                labelText: progressLabel instanceof Element ? progressLabel.textContent : null
            },
            ok: false
        };

        report.ok =
            report.slider.descriptor.min === 10 &&
            report.slider.descriptor.max === 90 &&
            report.slider.descriptor.step === 10 &&
            report.slider.descriptor.value === 70 &&
            report.slider.descriptor.label === 'Runtime opacity' &&
            report.slider.descriptor.disabled === true &&
            report.slider.input != null &&
            report.slider.input.disabled === true &&
            report.slider.labelText === 'Runtime opacity' &&
            report.slider.valueText === '70' &&
            report.colorPicker.descriptor.value === '#22cc88' &&
            report.colorPicker.descriptor.label === 'Runtime accent' &&
            report.colorPicker.descriptor.disabled === true &&
            report.colorPicker.input != null &&
            report.colorPicker.input.value === '#22cc88' &&
            report.colorPicker.input.disabled === true &&
            report.colorPicker.labelText === 'Runtime accent' &&
            report.colorPicker.valueText === '#22cc88' &&
            report.colorPicker.descriptor.alpha === 0.35 &&
            report.colorPicker.alphaInput != null &&
            report.colorPicker.alphaInput.value === '35' &&
            report.colorPicker.alphaInput.disabled === true &&
            report.colorPicker.alphaText === '35%' &&
            report.progressBar.descriptor.min === 0 &&
            report.progressBar.descriptor.max === 200 &&
            report.progressBar.descriptor.value === 160 &&
            report.progressBar.descriptor.ratio === 0.8 &&
            report.progressBar.descriptor.label === 'Runtime build 80%' &&
            report.progressBar.descriptor.indeterminate === false &&
            report.progressBar.indeterminateState === 'false' &&
            report.progressBar.ariaValueNow === '160' &&
            report.progressBar.ratioStyle === '0.8' &&
            report.progressBar.labelText === 'Runtime build 80%';

        return report;
    }


    let scenarios = {
        't11-public-api': t11PublicApi,
        't5-platform-bootstrap': t5PlatformBootstrap,
        't5-alternate-product-shell-layout': t5AlternateProductShellLayout,
        't18-external-react-like-plugin-lifecycle': t18ExternalReactLikePluginLifecycle,
        't20-external-plugin-authoring-contract': t20ExternalPluginAuthoringContract,
        't19-desktop-markdown-workbench-reference': t19DesktopMarkdownWorkbenchReference,
        't19-desktop-markdown-close-upper-split-regression': t19DesktopMarkdownCloseUpperSplitRegression,
        't21-html-surface-runtime-stand': t21HtmlSurfaceRuntimeStand,
        't12-runtime-component-tree-debug-surface': t12RuntimeComponentTreeDebugSurface,
        't12-runtime-health': t12RuntimeHealth,
        't13-replay-inspector-tabs-preflight': t13ReplayInspectorTabsPreflight,
        't14-replay-inspector-tabs-execution': t14ReplayInspectorTabsExecution,
        't15-recorder-inspector-tabs-intent': t15RecorderInspectorTabsIntent,
        't16-replay-inspector-tabs-target-contract': t16ReplayInspectorTabsTargetContract,
        't17-replay-preview-tabs-room-branch': t17ReplayPreviewTabsRoomBranch,
        't4-list-renderer-runtime': t4ListRendererRuntime,
        't4-modal-dialog-runtime': t4ModalDialogRuntime,
        't4-instruments-modal-dialog-command': t4InstrumentsModalDialogCommand,
        't4-instruments-frame-operation-notice-command': t4InstrumentsFrameOperationNoticeCommand,
        't4-tree-renderer-runtime': t4TreeRendererRuntime,
        't4-table-renderer-runtime': t4TableRendererRuntime,
        't4-value-components-state-command-runtime': t4ValueComponentsStateCommandRuntime,
        't4-tabbedpane-core-api': t4TabbedPaneCoreApi,
        't4-tabbedpane-intent-api': t4TabbedPaneIntentApi,
        't10-real-dnd-palettes-reorder-fixture': t10RealDndPalettesReorderFixture,
        't10-real-dnd-palettes-reject-then-reorder-fixture': t10RealDndPalettesRejectThenReorderFixture,
        't10-real-dnd-palettes-reject-end-then-reorder-fixture': t10RealDndPalettesRejectEndThenReorderFixture,
        't10-real-dnd-palettes-transfer-fixture': t10RealDndPalettesTransferFixture,
        't10-real-dnd-dock-area-transfer-fixture': t10RealDndDockAreaTransferFixture,
        't10-real-dnd-dock-area-empty-transfer-fixture': t10RealDndDockAreaEmptyTransferFixture,
        't10-real-dnd-dock-area-empty-right-transfer-fixture': t10RealDndDockAreaEmptyRightTransferFixture,
        't10-real-dnd-horizontal-strip-reorder-fixture': t10RealDndHorizontalStripReorderFixture,
        't10-real-dnd-horizontal-strip-reject-then-reorder-fixture': t10RealDndHorizontalStripRejectThenReorderFixture,
        't10-real-dnd-horizontal-strip-reject-end-then-reorder-fixture': t10RealDndHorizontalStripRejectEndThenReorderFixture,
        't10-real-dnd-horizontal-strip-transfer-fixture': t10RealDndHorizontalStripTransferFixture,
        't10-real-dnd-horizontal-strip-empty-transfer-fixture': t10RealDndHorizontalStripEmptyTransferFixture,
        't10-real-dnd-tab-reorder-fixture': t10RealDndTabReorderFixture,
        't10-real-dnd-tab-group-transfer-fixture': t10RealDndTabGroupTransferFixture,
        't10-real-dnd-tab-group-overflow-transfer-fixture': t10RealDndTabGroupOverflowTransferFixture,
        't10-real-dnd-tab-new-group-transfer-fixture': t10RealDndTabNewGroupTransferFixture,
        't10-real-dnd-tab-nested-group-transfer-fixture': t10RealDndTabNestedGroupTransferFixture,
        't10-real-dnd-tab-dnd-created-nested-group-transfer-fixture': t10RealDndTabDndCreatedNestedGroupTransferFixture,
        't10-real-dnd-tab-runtime-dnd-created-nested-group-transfer-fixture': t10RealDndTabRuntimeDndCreatedNestedGroupTransferFixture,
        't10-real-dnd-tab-runtime-dnd-created-nested-group-roundtrip-fixture': t10RealDndTabRuntimeDndCreatedNestedGroupRoundtripFixture,
        't10-real-dnd-tab-nested-workspace-split-drop-fixture': t10RealDndTabNestedWorkspaceSplitDropFixture,
        't10-real-dnd-tab-nested-workspace-split-roundtrip-fixture': t10RealDndTabNestedWorkspaceSplitRoundtripFixture,
        't10-real-dnd-tab-nested-workspace-split-size-collision-fixture': t10RealDndTabNestedWorkspaceSplitSizeCollisionFixture,
        't10-real-dnd-tab-nested-workspace-horizontal-split-drop-fixture': t10RealDndTabNestedWorkspaceHorizontalSplitDropFixture,
        't10-real-dnd-tab-nested-workspace-mixed-transfer-fixture': t10RealDndTabNestedWorkspaceMixedTransferFixture,
        't10-real-dnd-tab-nested-workspace-horizontal-split-roundtrip-fixture': t10RealDndTabNestedWorkspaceHorizontalSplitRoundtripFixture,
        't10-real-dnd-tab-workspace-split-drop-fixture': t10RealDndTabWorkspaceSplitDropFixture,
        't10-real-dnd-tab-workspace-shield-split-drop-fixture': t10RealDndTabWorkspaceShieldSplitDropFixture,
        't10-real-dnd-tab-workspace-vertical-split-drop-fixture': t10RealDndTabWorkspaceVerticalSplitDropFixture,
        't10-real-dnd-tab-workspace-vertical-split-transfer-fixture': t10RealDndTabWorkspaceVerticalSplitTransferFixture,
        't10-real-dnd-tab-workspace-cross-group-split-drop-fixture': t10RealDndTabWorkspaceCrossGroupSplitDropFixture,
        't10-real-dnd-tab-new-group-sequential-transfer-fixture': t10RealDndTabNewGroupSequentialTransferFixture,
        't10-real-dnd-tab-split-clone-transfer-fixture': t10RealDndTabSplitCloneTransferFixture,
        't10-real-dnd-tab-duplicate-split-clone-transfer-fixture': t10RealDndTabDuplicateSplitCloneTransferFixture,
        't10-real-dnd-tab-split-clone-non-empty-source-transfer-fixture': t10RealDndTabSplitCloneNonEmptySourceTransferFixture,
        't10-real-dnd-tab-split-clone-transfer-then-new-group-fixture': t10RealDndTabSplitCloneTransferThenNewGroupFixture,
        't10-real-dnd-monaco-split-clone-transfer-then-new-group-fixture': t10RealDndMonacoSplitCloneTransferThenNewGroupFixture,
        't10-real-dnd-monaco-repeated-new-group-fixture': t10RealDndMonacoRepeatedNewGroupFixture,
        't10-real-dnd-monaco-repeated-new-group-after-preview-close-fixture': t10RealDndMonacoRepeatedNewGroupAfterPreviewCloseFixture,
        't10-real-dnd-tab-return-split-clone-to-source-fixture': t10RealDndTabReturnSplitCloneToSourceFixture,
        't10-real-dnd-tab-original-to-split-clone-duplicate-fixture': t10RealDndTabOriginalToSplitCloneDuplicateFixture,
        't10-real-dnd-tab-original-only-to-split-clone-duplicate-fixture': t10RealDndTabOriginalOnlyToSplitCloneDuplicateFixture,
        't10-real-dnd-tab-empty-middle-group-transfer-fixture': t10RealDndTabEmptyMiddleGroupTransferFixture,
        't10-real-dnd-tab-non-empty-middle-group-transfer-fixture': t10RealDndTabNonEmptyMiddleGroupTransferFixture,
        't10-real-dnd-tab-empty-target-group-transfer-fixture': t10RealDndTabEmptyTargetGroupTransferFixture,
        't10-real-dnd-tab-emptied-target-group-transfer-fixture': t10RealDndTabEmptiedTargetGroupTransferFixture,
        't10-real-dnd-tab-last-source-to-emptied-target-group-transfer-fixture': t10RealDndTabLastSourceToEmptiedTargetGroupTransferFixture,
        't10-dnd-file-drop-zone-native-payload': t10DndFileDropZoneNativePayload,
        't10-dnd-runtime-file-drop-zone-accumulation': t10DndRuntimeFileDropZoneAccumulation,
        't6-tab-list-popup': t6TabListPopup,
        't6-split-pane-tab-overflow-resize': t6SplitPaneTabOverflowResize,
        't6-split-pane-visible-resize-start': t6SplitPaneStartsResizeFromVisiblePane,
        't6-split-pane-dynamic-topology': t6SplitPaneDynamicTopology,
        't6-split-pane-tab-group-sizing': t6SplitPaneTabGroupSizing,
        't6-split-pane-nested-mixed-resize-stability': t6SplitPaneNestedMixedResizeStability,
        't6-split-pane-tab-group-context-menu-flow': t6SplitPaneTabGroupContextMenuFlow,
        't6-split-pane-tab-group-adjacent-move-flow': t6SplitPaneTabGroupAdjacentMoveFlow,
        't6-menu-bar-hover-blur': t6MenuBarHoverBlur,
        't6-menu-nested-popup-chain': t6MenuNestedPopupChain,
        't6-menu-runtime-mutations': t6MenuRuntimeMutations,
        't9-bus-classifier': t9BusClassifier
    };

    let suites = {
        core: [
            't11-public-api',
            't5-platform-bootstrap',
            't5-alternate-product-shell-layout',
            't18-external-react-like-plugin-lifecycle',
            't20-external-plugin-authoring-contract',
            't19-desktop-markdown-workbench-reference',
            't21-html-surface-runtime-stand',
            't12-runtime-component-tree-debug-surface',
            't12-runtime-health',
            't13-replay-inspector-tabs-preflight',
            't14-replay-inspector-tabs-execution',
            't15-recorder-inspector-tabs-intent',
            't16-replay-inspector-tabs-target-contract',
            't17-replay-preview-tabs-room-branch',
            't4-list-renderer-runtime',
            't4-modal-dialog-runtime',
            't4-instruments-modal-dialog-command',
            't4-instruments-frame-operation-notice-command',
            't4-tree-renderer-runtime',
            't4-table-renderer-runtime',
            't4-value-components-state-command-runtime',
            't10-dnd-file-drop-zone-native-payload',
            't10-dnd-runtime-file-drop-zone-accumulation',
            't4-tabbedpane-core-api',
            't4-tabbedpane-intent-api',
            't9-bus-classifier'
        ],
        'external-runtime': [
            't18-external-react-like-plugin-lifecycle',
            't20-external-plugin-authoring-contract',
            't19-desktop-markdown-workbench-reference'
        ],
        'ui-regression': [
            't6-tab-list-popup',
            't6-split-pane-tab-overflow-resize',
            't6-split-pane-visible-resize-start',
            't6-split-pane-dynamic-topology',
            't6-split-pane-tab-group-sizing',
            't6-split-pane-nested-mixed-resize-stability',
            't6-split-pane-tab-group-context-menu-flow',
            't6-split-pane-tab-group-adjacent-move-flow',
            't6-menu-bar-hover-blur',
            't6-menu-nested-popup-chain',
            't6-menu-runtime-mutations'
        ]
    };

    suites.full = suites.core
        .concat(suites['ui-regression']);

    window.__CH_SMOKE_SCENARIOS__ = scenarios;
    window.__CH_SMOKE_SUITES__ = suites;
    window.__CH_SMOKE_DEFAULT_SUITE__ = suites.full.slice();
})();
