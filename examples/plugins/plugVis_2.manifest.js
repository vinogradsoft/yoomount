export default {
    identity: {
        id: "PeenTool2",
        version: "0.1.0",
        title: "PeenTool2"
    },
    runtime: {
        visual: true,
        lazyLoad: false,
        deferredEndpointAllowed: false,
        singleton: true,
        supportedProfiles: [
            "panel-docked",
            "dom-bound"
        ],
        defaultProfile: "panel-docked"
    },
    transport: {
        accept: {
            PEEN2: {
                family: "command",
                room: "workspace.instruments"
            }
        },
        publish: {
            PEEN_INIT2: {
                family: "fact",
                room: "workspace.instruments"
            }
        },
        subscribe: {
            REGISTER_COMPLETE: {
                family: "runtime",
                room: "platform.lifecycle"
            }
        }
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
