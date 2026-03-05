import {
    createBootstrapDebugApi,
    createDefaultYoomountArgs,
    createDefaultPlatformBootstrap,
    createYoomountApp,
    exposeBootstrapDebugApi,
    startYoomountApp,
    startYoomountWithArgs,
    startDefaultYoomountApp
} from "./bootstrap/YoomountCompositionRoot";
import * as bootstrapApi from "./public/bootstrap";
import * as busApi from "./public/bus";
import * as componentsApi from "./public/components";
import * as dndApi from "./public/dnd";
import * as legacyApi from "./public/legacy";
import * as planningApi from "./public/planning";

let appApi = {
    createBootstrapDebugApi,
    createDefaultYoomountArgs,
    createDefaultPlatformBootstrap,
    createYoomountApp,
    exposeBootstrapDebugApi,
    startYoomountApp,
    startYoomountWithArgs,
    startDefaultYoomountApp
};

export {
    appApi as app,
    bootstrapApi as bootstrap,
    busApi as bus,
    componentsApi as components,
    createBootstrapDebugApi,
    createDefaultYoomountArgs,
    createDefaultPlatformBootstrap,
    createYoomountApp,
    dndApi as dnd,
    exposeBootstrapDebugApi,
    legacyApi as legacy,
    planningApi as planning,
    startYoomountApp,
    startYoomountWithArgs,
    startDefaultYoomountApp
};

window.addEventListener("load", function () {
    startDefaultYoomountApp();
});
