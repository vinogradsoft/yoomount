export default {
    identity: {id: "WordCounter", version: "1.0.0", title: "Счётчик слов"},
    runtime: {
        visual: true,
        singleton: false,
        lazyLoad: true,
        supportedProfiles: ["dom-bound"],
        defaultProfile: "dom-bound"
    },
    transport: {accept: {}, publish: {}, subscribe: {}},
    capabilities: []
};
