export const WORKSPACE_HOST_CAPABILITY = "workspace-host";

export const WORKSPACE_HOST_CAPABILITY_DECLARATION = Object.freeze({
    name: WORKSPACE_HOST_CAPABILITY,
    scope: "global",
    room: "workspace.host",
    actions: [
        "open-context",
        "select-context",
        "close-context",
        "move-context",
        "update-context",
        "inspect-contexts",
        "inspect-hosted-context",
        "inspect-workspace-runtime",
        "inspect-editor-views"
    ]
});
