import {
    createBootstrapDebugApi,
    createDefaultYoomountArgs,
    createDefaultPlatformBootstrap,
    createYoomountApp,
    defaultDebugTarget,
    exposeBootstrapDebugApi,
    mount,
    startYoomountApp,
    startYoomountWithArgs,
    startDefaultYoomountApp
} from "./bootstrap/YoomountCompositionRoot";
import * as bootstrapApi from "./public/bootstrap";
import * as busApi from "./public/bus";
import * as componentsApi from "./public/components";
import * as planningApi from "./public/planning";
import * as themeApi from "./public/theme";

let appApi = {
    mount,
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
    mount,
    bootstrapApi as bootstrap,
    busApi as bus,
    componentsApi as components,
    themeApi as theme,
    createBootstrapDebugApi,
    createDefaultYoomountArgs,
    createDefaultPlatformBootstrap,
    createYoomountApp,
    exposeBootstrapDebugApi,
    planningApi as planning,
    startYoomountApp,
    startYoomountWithArgs,
    startDefaultYoomountApp
};

if (defaultDebugTarget) exposeBootstrapDebugApi(defaultDebugTarget);
