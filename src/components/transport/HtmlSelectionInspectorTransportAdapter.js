import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    HTML_SURFACE_SELECTION_CHANGED,
    resolveHtmlSurfaceFactDescriptor
} from "../HtmlSurfaceIntentNames";

export default class HtmlSelectionInspectorTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "HTML_SELECTION_INSPECTOR_RUNTIME",
            includeSubscribe: true
        });
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {},
            publish: {},
            subscribe: {
                [HTML_SURFACE_SELECTION_CHANGED]: resolveHtmlSurfaceFactDescriptor(HTML_SURFACE_SELECTION_CHANGED)
            }
        });
    }

    getTransportHandlers() {
        return {
            accept: {},
            subscribe: {
                [HTML_SURFACE_SELECTION_CHANGED]: this.acceptSelectionChanged.bind(this)
            }
        };
    }

    acceptSelectionChanged(event) {
        let component = this.getComponent();
        if (component == null || typeof component.setSelectionDescriptor !== "function") {
            return false;
        }

        let payload = this.resolveMessageMeta(event);
        if (payload == null) {
            return false;
        }
        component.setSelectionDescriptor(payload);
        return true;
    }
}
