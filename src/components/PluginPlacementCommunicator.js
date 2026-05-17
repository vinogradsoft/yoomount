import {
    createPlatformUiJobMessage,
    resolvePluginPlacementToggleMessageName
} from "../bus/PlatformUiMessageNames";
import {
    assertHostedPluginRefIdentityConsistent,
    normalizeHostedPluginRef
} from "./HostedPluginReference";

export default class PluginPlacementCommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data) {
        let messageName = resolvePluginPlacementToggleMessageName(data != null ? data.placementArea : null);
        assertHostedPluginRefIdentityConsistent(data, "Plugin placement target identity fields must agree");
        let target = normalizeHostedPluginRef(data != null && data.target != null ? data.target : data);
        if (messageName == null
            || target == null
            || this.sender == null
            || typeof this.sender.sendMessage !== "function") {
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
