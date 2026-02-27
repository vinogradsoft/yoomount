import {startDefaultDreamApp} from "./bootstrap/DreamCompositionRoot";

export {
    createBootstrapDebugApi,
    createDefaultDreamArgs,
    createDefaultPlatformBootstrap,
    createDreamApp,
    exposeBootstrapDebugApi,
    startDreamApp,
    startDreamWithArgs,
    startDefaultDreamApp
} from "./bootstrap/DreamCompositionRoot";

window.addEventListener('load', function () {
    startDefaultDreamApp();
});
