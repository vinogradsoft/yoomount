import {
    createPlatformUiJobMessage,
    resolvePluginPlacementToggleMessageName
} from "../bus/PlatformUiMessageNames";

export default class PluginPlacementCommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data) {
        let messageName = resolvePluginPlacementToggleMessageName(data != null ? data.placementArea : null);
        if (messageName == null || this.sender == null || typeof this.sender.sendMessage !== "function") {
            return false;
        }

        this.sender.sendMessage(createPlatformUiJobMessage(messageName, {
            pluginId: data.pluginId,
            placementArea: data.placementArea
        }, {
            priority: 1
        }));
        return true;
    }

}
