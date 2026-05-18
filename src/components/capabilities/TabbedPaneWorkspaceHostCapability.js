export function createTabbedPaneWorkspaceHostCapabilityApi(tabbedPane) {
    if (tabbedPane == null || typeof tabbedPane !== "object") {
        return null;
    }

    return {
        openContext(input = {}) {
            return tabbedPane.openContext(input);
        },
        closeContext(contextId) {
            return tabbedPane.closeContext(contextId);
        },
        selectContext(contextId) {
            return tabbedPane.selectContext(contextId);
        },
        moveContext(sourceContextId, targetContextId, position = "before") {
            return tabbedPane.moveContext(sourceContextId, targetContextId, position);
        },
        updateContext(contextId, patch) {
            return tabbedPane.updateContext(contextId, patch);
        },
        getContextDescriptors() {
            return tabbedPane.getContextDescriptors();
        },
        getContextApi(contextId = null) {
            return tabbedPane.getContextApi(contextId);
        },
        getActiveContextId() {
            return tabbedPane.getActiveContextId();
        },
        getContextComponent(contextId) {
            return tabbedPane.getContextComponent(contextId);
        },
        getSnapshotHistoryRuntime() {
            return typeof tabbedPane.getSnapshotHistoryRuntime === "function"
                ? tabbedPane.getSnapshotHistoryRuntime()
                : null;
        },
        getEditorViews() {
            if (typeof tabbedPane.getEditorViews !== "function") {
                return [];
            }
            let views = tabbedPane.getEditorViews();
            return Array.isArray(views) ? views : [];
        },
        hasContext(contextId) {
            return tabbedPane.hasContext(contextId);
        }
    };
}
