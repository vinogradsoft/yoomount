import {
    createBootstrapDebugApi,
    createDefaultDreamArgs,
    createDefaultPlatformBootstrap,
    createDreamApp,
    exposeBootstrapDebugApi,
    startDreamApp,
    startDreamWithArgs,
    startDefaultDreamApp
} from "./bootstrap/DreamCompositionRoot";
import * as bootstrapApi from "./public/bootstrap";
import * as busApi from "./public/bus";
import * as componentsApi from "./public/components";
import * as dndApi from "./public/dnd";
import * as planningApi from "./public/planning";

let appApi = {
    createBootstrapDebugApi,
    createDefaultDreamArgs,
    createDefaultPlatformBootstrap,
    createDreamApp,
    exposeBootstrapDebugApi,
    startDreamApp,
    startDreamWithArgs,
    startDefaultDreamApp
};

export {
    appApi as app,
    bootstrapApi as bootstrap,
    busApi as bus,
    componentsApi as components,
    createBootstrapDebugApi,
    createDefaultDreamArgs,
    createDefaultPlatformBootstrap,
    createDreamApp,
    dndApi as dnd,
    exposeBootstrapDebugApi,
    planningApi as planning,
    startDreamApp,
    startDreamWithArgs,
    startDefaultDreamApp
};

window.addEventListener('load', function () {
    startDefaultDreamApp();
});
