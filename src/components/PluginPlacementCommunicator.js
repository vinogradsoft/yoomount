import {
    createPlatformUiJobMessage,
    resolvePluginPlacementToggleMessageName
} from "../bus/PlatformUiMessageNames";
import {
    assertHostedPluginRefUsesTarget,
    normalizeHostedPluginRef
} from "./HostedPluginReference";

export default class PluginPlacementCommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data) {
        let messageName = resolvePluginPlacementToggleMessageName(data != null ? data.placementArea : null);
        if (messageName == null
            || this.sender == null
            || typeof this.sender.sendMessage !== "function") {
            return false;
        }
        assertHostedPluginRefUsesTarget(data, "Plugin placement target identity must be declared in target");
        let target = normalizeHostedPluginRef(data != null ? data.target : null);
        if (target == null) {
            return false;
        }

        this.sender.sendMessage(createPlatformUiJobMessage(messageName, {
            target: target,
            placementArea: data.placementArea
        }, {
            priority: 1
        }));
        return true;
    }

}
