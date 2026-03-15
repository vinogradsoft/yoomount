import DnDBehavior from "./DnDBehavior";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export default class InstrumentToolDnDBehavior extends DnDBehavior {

    createSourceSpec(component) {
        if (component == null || typeof component.getId !== "function") {
            return null;
        }

        let toolId = resolveString(component.getId());
        if (toolId == null) {
            return null;
        }

        return {
            id: "instrument-tool:" + toolId,
            type: DND_CONTENT_TYPES.INSTRUMENT_TOOL,
            allowedEffects: [DND_EFFECTS.MOVE],
            feedbackLabel() {
                let label = resolveString(typeof component.getLabel === "function" ? component.getLabel() : null);
                if (label != null) {
                    return "Instrument: " + label;
                }

                let command = resolveString(typeof component.getActionCommand === "function" ? component.getActionCommand() : null);
                if (command != null) {
                    return "Instrument: " + command;
                }

                return "Instrument";
            },
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.INSTRUMENT_TOOL,
                    data: {
                        toolId: toolId,
                        command: resolveString(typeof component.getActionCommand === "function" ? component.getActionCommand() : null),
                        label: resolveString(typeof component.getLabel === "function" ? component.getLabel() : null),
                        icon: typeof component.getIcon === "function" ? component.getIcon() : null
                    }
                };
            }
        };
    }

}
