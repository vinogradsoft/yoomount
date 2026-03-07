import TabUI from "./ui/TabUI";
import Tool from "./Tool";
import PropertyEvent from "./event/PropertyEvent";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../dnd/DnDConstants";

export default class Tab extends Tool {

    constructor() {
        super();
        this.closable = true;
        this.hostedComponent = null;
    }

    init() {
        this.handler = this.createHandler();
        this.setUI(TabUI.createUi(this));
    }

    setTooltipText(text) {
        this.model.setTooltipText(text);
    }

    getTooltipText() {
        return this.model.getTooltipText();
    }

    setClosable(closable) {
        let normalized = closable !== false;
        if (this.closable === normalized) {
            return;
        }
        let oldValue = this.closable;
        this.closable = normalized;
        let event = new PropertyEvent(this, 'CLOSABLE_CHANGED', oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    isClosable() {
        return this.closable !== false;
    }

    setHostedComponent(component) {
        this.hostedComponent = component || null;
    }

    getHostedComponent() {
        return this.hostedComponent || null;
    }

    getDnDSourceSpec() {
        let tab = this;
        return {
            id: 'tab:' + tab.getID(),
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            feedbackLabel() {
                let label = typeof tab.getLabel === 'function' ? tab.getLabel() : null;
                if (typeof label === 'string' && label.length > 0) {
                    return 'Tab: ' + label;
                }
                return 'Tab';
            },
            allowedEffects: [DND_EFFECTS.MOVE],
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: tab.getID(),
                        label: tab.getLabel()
                    }
                };
            }
        };
    }

    getDnDTargetSpec() {
        let tab = this;
        return {
            id: 'tab-target:' + tab.getID(),
            feedbackLabel() {
                let label = typeof tab.getLabel === 'function' ? tab.getLabel() : null;
                if (typeof label === 'string' && label.length > 0) {
                    return 'Insert before: ' + label;
                }
                return 'Insert before tab';
            },
            accept({session}) {
                let payload = session != null ? session.payload : null;
                let data = payload != null ? payload.data : null;
                let parent = tab.getParent();
                let canMove = parent != null
                    && (typeof parent.moveTabById === 'function'
                        || typeof parent.moveWorkspaceContextBefore === 'function'
                        || typeof parent.moveTabComponentBefore === 'function');
                if (!canMove) {
                    return {
                        accepted: false,
                        reason: 'parent-unavailable'
                    };
                }
                if (payload == null || payload.type !== DND_CONTENT_TYPES.TAB_CONTEXT) {
                    return {
                        accepted: false,
                        reason: 'unsupported-type'
                    };
                }
                if (data == null || data.contextId === tab.getID()) {
                    return {
                        accepted: false,
                        reason: 'same-source'
                    };
                }
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            },
            drop({session}) {
                let parent = tab.getParent();
                let sourceContextId = session.payload.data.contextId;
                let moved = false;
                if (parent != null && typeof parent.moveTabById === 'function') {
                    moved = parent.moveTabById(sourceContextId, tab.getID(), 'before');
                } else if (parent != null && typeof parent.moveWorkspaceContextBefore === 'function') {
                    moved = parent.moveWorkspaceContextBefore(sourceContextId, tab.getID());
                } else if (parent != null && typeof parent.moveTabComponentBefore === 'function') {
                    moved = parent.moveTabComponentBefore(sourceContextId, tab.getID());
                }
                return {
                    moved: moved,
                    sourceContextId: sourceContextId,
                    targetContextId: tab.getID()
                };
            }
        };
    }

}
