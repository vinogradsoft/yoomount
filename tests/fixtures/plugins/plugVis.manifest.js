export default {
    identity: {
        id: "PlugVis",
        version: "0.1.0",
        title: "PlugVis"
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
            COMMAND: {
                family: "command",
                room: "workspace.palette"
            },
            COMMAND1: {
                family: "command",
                room: "workspace.palette"
            },
            COMMAND2: {
                family: "command",
                room: "workspace.palette"
            }
        },
        publish: {
            COMMANDComplite: {
                family: "fact",
                room: "workspace.palette"
            },
            COMMANDProgress: {
                family: "fact",
                room: "workspace.palette"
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
