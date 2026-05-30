export default {
    identity: {
        id: "DevMonacoMarkdownEditor",
        version: "0.1.0",
        title: "Dev Monaco Markdown"
    },
    runtime: {
        visual: true,
        lazyLoad: true,
        deferredEndpointAllowed: true,
        singleton: false,
        supportedProfiles: [
            "dom-bound"
        ],
        defaultProfile: "dom-bound",
        room: "workspace.dev.monaco"
    },
    transport: {
        accept: {
            DEV_MONACO_SET_MARKDOWN: {
                family: "command",
                room: "workspace.dev.monaco",
                deferredPolicy: "buffer",
                deferredBufferLimit: 8
            },
            DEV_MONACO_REQUEST_SAVE: {
                family: "command",
                room: "workspace.dev.monaco",
                deferredPolicy: "buffer",
                deferredBufferLimit: 8
            }
        },
        publish: {
            DEV_MONACO_READY: {
                family: "fact",
                room: "workspace.dev.monaco"
            },
            DEV_MONACO_CONTENT_CHANGED: {
                family: "fact",
                room: "workspace.dev.monaco"
            },
            DEV_MARKDOWN_SAVE_REQUESTED: {
                family: "command",
                room: "workspace.dev.monaco"
            }
        },
        subscribe: {}
    },
    capabilities: [],
    requires: {
        capabilities: [],
        optionalCapabilities: []
    },
    config: {
        schema: {},
        defaults: {}
    }
};
