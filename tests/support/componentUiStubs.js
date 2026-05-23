let nextComponentId = 1;

class TestToolModel {

    constructor() {
        this.actionCommand = null;
        this.enabled = true;
        this.selected = false;
        this.tooltipText = undefined;
        this.stateChangeListeners = new Map();
    }

    setActionCommand(command) {
        this.actionCommand = command;
        this.fireStateChanged();
    }

    getActionCommand() {
        return this.actionCommand;
    }

    setEnabled(enabled) {
        this.enabled = enabled !== false;
        this.fireStateChanged();
    }

    isEnabled() {
        return this.enabled !== false;
    }

    setSelected(selected) {
        this.selected = selected === true;
        this.fireStateChanged();
    }

    isSelected() {
        return this.selected === true;
    }

    setTooltipText(text) {
        this.tooltipText = text;
        this.fireStateChanged();
    }

    getTooltipText() {
        return this.tooltipText;
    }

    addStateChangedListener(listener) {
        this.stateChangeListeners.set(listener, listener);
    }

    removeStateChangedListener(listener) {
        this.stateChangeListeners.delete(listener);
    }

    fireStateChanged() {
        for (let listener of this.stateChangeListeners.values()) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged();
            }
        }
    }

}

function assignComponentDefaults(component) {
    component.id = "test-component-" + nextComponentId;
    nextComponentId += 1;
    component.layoutManager = {
        layout() {
        }
    };
    component.hierarchyManager = {
        buildHierarchy() {
        }
    };
    component.html = null;
}

function createUiStub({createModel = null, defaultRole = null, defaultSpaceSelector = ""} = {}) {
    return {
        installUI(component) {
            assignComponentDefaults(component);
            if (typeof createModel === "function") {
                component.model = createModel();
            }
        },
        uninstallUI() {
        },
        resolveRole(component, role) {
            if (typeof role === 'string' && role.length > 0) {
                return role;
            }
            return defaultRole;
        },
        getDefaultRole() {
            return defaultRole;
        },
        getRoleSelector(component, role) {
            return defaultSpaceSelector || null;
        },
        getDefaultRoleSelector() {
            return defaultSpaceSelector || null;
        },
        resolveRoleTarget() {
            return null;
        },
        getBuiltinRoleTemplate() {
            return null;
        },
        getRoleTemplate() {
            return null;
        },
        getComponentTypeName() {
            return null;
        },
        rebuildHtml() {
        },
        subscribeToTheme() {
        },
        unsubscribeFromTheme() {
        },
        installDomListeners() {
        },
        uninstallDomListeners() {
        },
        unmountFromDom() {
        },
        mountToDom() {
        },
        isDomMounted() {
            return false;
        },
        getHtml(component) {
            return component.html || null;
        },
        insertChild() {
        },
        insertGhost(component, node) {
            return node || null;
        },
        removeChild() {
        },
        htmlInserted() {
        },
        htmlRemoved() {
        },
        bounds() {
        },
        transform() {
        }
    };
}

export function resetComponentUiStubState() {
    nextComponentId = 1;
}

export function createContainerUiStub(options = {}) {
    return createUiStub(options);
}

export function createToolUiStub() {
    return createUiStub({
        createModel() {
            return new TestToolModel();
        }
    });
}
