import DnDBehavior from "./DnDBehavior";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export default class PluginSlotDnDBehavior extends DnDBehavior {

    createSourceSpec(component) {
        if (component == null || typeof component.getId !== "function") {
            return null;
        }

        let slotId = resolveString(component.getId());
        if (slotId == null) {
            return null;
        }

        return {
            id: "slot:" + slotId,
            type: DND_CONTENT_TYPES.PLUGIN_SLOT,
            allowedEffects: [DND_EFFECTS.COPY, DND_EFFECTS.MOVE],
            feedbackLabel() {
                let label = resolveString(typeof component.getLabel === "function" ? component.getLabel() : null);
                if (label != null) {
                    return "Palette item: " + label;
                }

                let pluginId = resolveString(typeof component.getPluginId === "function" ? component.getPluginId() : null);
                if (pluginId != null) {
                    return "Palette item: " + pluginId;
                }

                return "Palette item";
            },
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {
                        slotId: slotId,
                        pluginId: resolveString(typeof component.getPluginId === "function" ? component.getPluginId() : null),
                        label: resolveString(typeof component.getLabel === "function" ? component.getLabel() : null),
                        icon: typeof component.getIcon === "function" ? component.getIcon() : null
                    }
                };
            }
        };
    }

}
